import { SUMMARY_INPUT_CHARACTERS } from './summary-limit';
import { getActiveGeminiApiKey } from './key-manager';
import { fetchAvailableGeminiModels, fingerprint, getPreferredGeminiModel, fallbackEnabled, autoSelectFreeEnabled } from './model-manager';
import { bucketFor, reserve, record429, invalidKey, unavailable } from './quota';

export interface AiGatewayResult<T = any> {
  success: boolean; data?: T; error?: string; modelUsed?: string;
  errorCode?: 'NO_KEY' | 'INVALID_KEY' | 'QUOTA_EXHAUSTED' | 'AI_TIMEOUT' | 'NETWORK_ERROR' | 'INVALID_JSON' | 'OVERLOADED' | 'UNKNOWN';
}

const projectCache = new Map<string, {project: string; expires: number}>();
export async function quotaProject(key: string): Promise<string> {
  const id = fingerprint(key);
  const bindings = JSON.parse(process.env.GEMINI_QUOTA_PROJECTS || '{}');
  if (typeof bindings[id] === 'string') return bindings[id];
  if (process.env.GEMINI_LOOKUP_PROJECT !== 'true') return 'unassigned';
  const cached = projectCache.get(id);
  if (cached && cached.expires > Date.now()) return cached.project;
  let project = 'unassigned';
  try {
    const { GoogleAuth } = await import('google-auth-library');
    const auth = new GoogleAuth({scopes: ['https://www.googleapis.com/auth/cloud-platform.read-only']});
    const access = await auth.getAccessToken();
    const url = new URL('https://apikeys.googleapis.com/v2/keys:lookupKey');
    url.searchParams.set('keyString', key);
    const response = await fetch(url, {headers: {Authorization: `Bearer ${access}`}, cache: 'no-store', signal: AbortSignal.timeout(5000)});
    if (response.ok) {
      const {parent} = await response.json();
      project = /^projects\/(\d+)\/locations\//.exec(parent)?.[1] || project;
    }
  } catch {
    // Personal projects may not grant lookup permission to the app identity.
  }
  projectCache.set(id, {project, expires: Date.now() + 1800000});
  return project;
}

const pending = new Set<string>();
export async function callGeminiApi(contents: any[], systemInstruction?: string, responseSchema?: any, testModel?: string, autoModeOverride?: boolean): Promise<AiGatewayResult<string>> {
  const fail = (error: string, errorCode: AiGatewayResult['errorCode'] = 'UNKNOWN') => ({ success: false, error, errorCode });
  try {
    const key = await getActiveGeminiApiKey();
    if (!key) return fail('Connect your Gemini API key in AI Settings.', 'NO_KEY');
    const models = await fetchAvailableGeminiModels(key);
    const autoMode = autoModeOverride ?? (!testModel && await autoSelectFreeEnabled());
    const preferred = testModel || (autoMode ? undefined : await getPreferredGeminiModel());
    const first = models.find(m => m.id === preferred) || (!testModel && models[0]);
    if (!first) return fail(unavailable);
    const project = await quotaProject(key);
    const profiles = JSON.parse(process.env.GEMINI_QUOTA_LIMITS || '{}');
    const body = JSON.stringify({
      contents, systemInstruction: systemInstruction ? {parts: [{ text: systemInstruction }]} : undefined,
      generationConfig: { temperature: 0.4, maxOutputTokens: testModel ? 32 : 4096,
        responseMimeType: responseSchema ? 'application/json' : 'text/plain' }
    });
    if (body.length > 8000000) return fail('Please use a smaller document or image.');
    const textBytes = Buffer.byteLength(JSON.stringify(contents.map(c => c.parts.map((p: any) => p.text || '')))) + Buffer.byteLength(systemInstruction || '');
    if (textBytes > 128000) return fail('Please split this text into smaller sections.');
    const tokens = textBytes + (body.includes('"inlineData"') ? 4096 : 0);
    const requestId = fingerprint(key + body + first.id);
    if (pending.has(requestId)) return fail('This request is already being generated.');
    pending.add(requestId);
    try {
      const order = [first];
      if (autoMode) order.push(...models.filter(m => m.id !== first.id && m.isFreeTierEligible));
      else if (!testModel && await fallbackEnabled()) order.push(...models.filter(m => m.id !== first.id && m.id.includes('lite')).slice(0, 1));
      let quotaError = '';
      let overloaded = false;
      for (const model of order) {
        const bucket = bucketFor(project, model.id);
        const limits = profiles[project]?.[model.id] || { rpm: 5, rpd: 20, tpm: 64000 };
        const denied = reserve(bucket, tokens, limits);
        if (denied) { bucket.lastError = denied; quotaError ||= denied; continue; }
        try {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent`, {
            method: 'POST', body, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            signal: AbortSignal.timeout(45000), cache: 'no-store'
          });
          const result = await response.json().catch(() => ({}));
          if (response.status === 429) {
            quotaError = record429(bucket, result.error, response.headers.get('retry-after'));
            if (!autoMode && model.id !== first.id) break;
            continue;
          }
          if (response.status === 503) {
            overloaded = true;
            bucket.lastError = 'Gemini is temporarily overloaded. Please retry shortly.';
            const retry = response.headers.get('retry-after');
            const delay = retry && Number.isFinite(Number(retry)) ? Number(retry) * 1000 : Date.parse(retry || '') - Date.now();
            bucket.until = Date.now() + Math.max(1000, delay || 30000);
            continue;
          }
          if ([401,403].includes(response.status) || /API_KEY_INVALID|api key not valid/i.test(JSON.stringify(result.error))) return fail(invalidKey, 'INVALID_KEY');
          if (response.status === 404) return fail(unavailable);
          if (!response.ok) return fail('Gemini could not complete this request. Please try again.');
          const text = result.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text || '').join('');
          return text ? { success: true, data: text, modelUsed: model.id } : fail('Gemini returned no answer. Please try a shorter prompt.');
        } finally { bucket.active--; }
      }
      return overloaded ? fail('Available Gemini models are temporarily busy or quota-limited. Please retry shortly.', 'OVERLOADED') : fail(quotaError, 'QUOTA_EXHAUSTED');
    } finally { pending.delete(requestId); }
  } catch (err) {
    if (err instanceof Error && err.message === invalidKey) return fail(invalidKey, 'INVALID_KEY');
    return fail('Could not reach Gemini. Please retry shortly.', 'NETWORK_ERROR');
  }
}
/**
 * 1. Plain text generation
 */
export async function generateText(
  prompt: string,
  systemInstruction?: string,
  mediaDataUri?: string
): Promise<AiGatewayResult<string>> {
  const parts: any[] = [{ text: prompt }];

  if (mediaDataUri && mediaDataUri.includes('base64,')) {
    const [header, base64Data] = mediaDataUri.split('base64,');
    const mimeMatch = header.match(/data:([^;]+);/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    parts.push({
      inlineData: {
        mimeType,
        data: base64Data,
      },
    });
  }

  return callGeminiApi([{ role: 'user', parts }], systemInstruction);
}

/**
 * 2. Structured JSON generation
 */
export async function generateStructuredJSON<T = any>(
  prompt: string,
  systemInstruction?: string,
  mediaDataUri?: string
): Promise<AiGatewayResult<T>> {
  const parts: any[] = [{ text: prompt }];

  if (mediaDataUri && mediaDataUri.includes('base64,')) {
    const [header, base64Data] = mediaDataUri.split('base64,');
    const mimeMatch = header.match(/data:([^;]+);/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    parts.push({
      inlineData: {
        mimeType,
        data: base64Data,
      },
    });
  }

  const result = await callGeminiApi(
    [{ role: 'user', parts }],
    systemInstruction,
    true
  );

  if (!result.success || !result.data) {
    return { success: false, error: result.error, errorCode: result.errorCode };
  }

  let cleanJson = result.data.trim();
  try {
    if (cleanJson.startsWith('```json')) {
      cleanJson = cleanJson.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    } else if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```\s*/, '').replace(/\s*```$/, '');
    }

    if (!cleanJson.startsWith('{') && !cleanJson.startsWith('[')) {
      const firstBrace = cleanJson.indexOf('{');
      const firstBracket = cleanJson.indexOf('[');
      let startIndex = -1;
      if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
        startIndex = firstBrace;
      } else if (firstBracket !== -1) {
        startIndex = firstBracket;
      }

      const lastBrace = cleanJson.lastIndexOf('}');
      const lastBracket = cleanJson.lastIndexOf(']');
      let endIndex = -1;
      if (lastBrace !== -1 && (lastBracket === -1 || lastBrace > lastBracket)) {
        endIndex = lastBrace;
      } else if (lastBracket !== -1) {
        endIndex = lastBracket;
      }

      if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
        cleanJson = cleanJson.substring(startIndex, endIndex + 1);
      }
    }

    const parsed = JSON.parse(cleanJson);
    return { success: true, data: parsed as T };
  } catch (err) {
    try {
      const sanitized = cleanJson
        .replace(/,\s*}/g, '}')
        .replace(/,\s*]/g, ']');
      const parsed = JSON.parse(sanitized);
      return { success: true, data: parsed as T };
    } catch {
      return {
        success: false,
        error: 'The AI model generated invalid JSON format. Please retry.',
        errorCode: 'INVALID_JSON',
      };
    }
  }
}

/**
 * 3. Smart Flashcards Generator
 */
export interface GeneratedCard {
  front: string;
  back: string;
  hint?: string;
}

export async function generateFlashcardsWithGateway(input: {
  subject: string;
  topic: string;
  notes?: string;
  count?: number;
  difficulty?: string;
  language?: string;
}): Promise<AiGatewayResult<{ cards: GeneratedCard[]; deckTitle: string }>> {
  const count = Math.min(Math.max(input.count || 10, 3), 30);
  const prompt = `You are Study AI+, an expert academic tutor.
Generate ${count} high-yield flashcards for:
- Subject: ${input.subject || 'General Academic'}
- Topic: ${input.topic}
- Difficulty: ${input.difficulty || 'Intermediate'}
- Language: ${input.language || 'English'}
${input.notes ? `\nStudy Notes/Source Material:\n"""\n${input.notes.slice(0, 10000)}\n"""` : ''}

Respond ONLY with a JSON object in this exact schema:
{
  "deckTitle": "A concise, engaging academic title for this deck",
  "cards": [
    {
      "front": "Concise, precise question or prompt",
      "back": "Clear, comprehensive, and accurate explanation/answer",
      "hint": "Optional short clue"
    }
  ]
}`;

  return generateStructuredJSON<{ cards: GeneratedCard[]; deckTitle: string }>(
    prompt,
    'You are an elite educational flashcard author. Always return valid JSON only.'
  );
}

/**
 * 4. AI Quiz Generator (Multiple types)
 */
export interface GeneratedQuizQuestion {
  question: string;
  type: 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'short_answer';
  options: string[];
  correctAnswerIndex: number;
  correctAnswerText: string;
  explanation: string;
}

export async function generateQuizWithGateway(input: {
  subject: string;
  topic: string;
  difficulty?: string;
  count?: number;
  questionType?: string;
  sourceNotes?: string;
}): Promise<AiGatewayResult<{ quizTitle: string; timeLimitMinutes: number; questions: GeneratedQuizQuestion[] }>> {
  const count = Math.min(Math.max(input.count || 5, 3), 25);
  const prompt = `You are Study AI+, a senior examination creator for students.
Create a rigorous ${count}-question quiz for:
- Subject: ${input.subject || 'General'}
- Topic: ${input.topic}
- Difficulty: ${input.difficulty || 'Intermediate'}
- Question Type Preference: ${input.questionType || 'mixed'}
${input.sourceNotes ? `\nSource Material/Notes:\n"""\n${input.sourceNotes.slice(0, 10000)}\n"""` : ''}

Return ONLY valid JSON matching this schema:
{
  "quizTitle": "Clear academic title for this quiz",
  "timeLimitMinutes": ${Math.max(5, count * 2)},
  "questions": [
    {
      "question": "Clear, unambiguous question stem",
      "type": "multiple_choice",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswerIndex": 0,
      "correctAnswerText": "Option A",
      "explanation": "Detailed explanation of why this answer is correct and why other options are incorrect."
    }
  ]
}

Ensure 4 distinct options for multiple choice questions, and randomize correct answer positions.`;

  return generateStructuredJSON<{ quizTitle: string; timeLimitMinutes: number; questions: GeneratedQuizQuestion[] }>(
    prompt,
    'You are a professional educational psychometrician. Output valid JSON only.'
  );
}

/**
 * 5. Document & Text Summarizer
 */
export interface GeneratedSummary {
  title: string;
  summary: string;
  keyConcepts: string[];
  importantDefinitions: Array<{ term: string; definition: string }>;
  mainTakeaways: string[];
}

export async function generateSummaryWithGateway(input: {
  text: string;
  mode?: 'short' | 'detailed' | 'bullet_points' | 'exam_notes' | 'key_concepts' | 'simple';
  title?: string;
  mediaDataUri?: string;
}): Promise<AiGatewayResult<GeneratedSummary>> {
  const mode = input.mode || 'detailed';
  const prompt = `You are Study AI+, an elite educational summarizer.
Summarize the following content using mode: "${mode}".
${input.title ? `Document Title: ${input.title}` : ''}

${input.text?.trim() ? `Text to summarize:
"""
${input.text.slice(0, SUMMARY_INPUT_CHARACTERS)}
"""` : 'Please summarize the key educational concepts from the attached image.'}

Return ONLY a JSON object in this exact schema:
{
  "title": "Comprehensive academic title",
  "summary": "The main summary text formatted in clean markdown",
  "keyConcepts": ["Concept 1", "Concept 2", "Concept 3"],
  "importantDefinitions": [
    {"term": "Term 1", "definition": "Clear concise definition"}
  ],
  "mainTakeaways": ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3"]
}`;

  return generateStructuredJSON<GeneratedSummary>(
    prompt,
    'You are an expert academic research synthesizer. Always return valid JSON only.',
    input.mediaDataUri
  );
}

/**
 * 6. Code Wiz: Multi-mode Programming Assistant
 */
export async function processCodeWithGateway(input: {
  code: string;
  language: string;
  mode: 'explain' | 'generate' | 'debug' | 'refactor' | 'explain_error' | 'convert' | 'exercise';
  targetLanguage?: string;
  userInstruction?: string;
}): Promise<AiGatewayResult<{ resultText: string; codeSnippet?: string; summary: string }>> {
  const prompt = `You are Code Wiz, an elite software engineering tutor for computer science students.
Task: ${input.mode.toUpperCase()}
Programming Language: ${input.language}
${input.targetLanguage ? `Target Language: ${input.targetLanguage}` : ''}
${input.userInstruction ? `Specific Instructions: ${input.userInstruction}` : ''}

Code:
\`\`\`${input.language}
${input.code.slice(0, 20000)}
\`\`\`

Return ONLY a JSON object matching this schema:
{
  "summary": "Brief 1-2 sentence executive summary of the response",
  "resultText": "Comprehensive explanation formatted in beautiful GitHub markdown with code blocks, line-by-line breakdown, time/space complexity analysis, and educational best practices",
  "codeSnippet": "The complete, revised/optimized/converted working code snippet without markdown backticks"
}`;

  return generateStructuredJSON<{ resultText: string; codeSnippet?: string; summary: string }>(
    prompt,
    'You are an expert software developer and CS professor. Output valid JSON only.'
  );
}

/**
 * 7. AI Study Plan Generator
 */
export interface GeneratedStudyPlan {
  goal: string;
  subject: string;
  overview: string;
  schedule: Array<{
    period: string; // e.g. "Day 1" or "Week 1"
    focusTopic: string;
    tasks: Array<{
      title: string;
      estimatedMinutes: number;
      priority: 'low' | 'medium' | 'high';
      suggestedDayOffset: number; // days from now
    }>;
  }>;
}

export async function generateStudyPlanWithGateway(input: {
  goal: string;
  subject: string;
  timeAllocation: string;
  targetDate?: string;
  difficulty?: string;
}): Promise<AiGatewayResult<GeneratedStudyPlan>> {
  const prompt = `You are Study AI+, a professional academic coach and educational psychologist.
Create a personalized, realistic, structured study plan for:
- Learning Goal: ${input.goal}
- Subject: ${input.subject}
- Available Study Time: ${input.timeAllocation}
- Target Completion Date: ${input.targetDate || 'Within 2 weeks'}
- Difficulty Level: ${input.difficulty || 'Intermediate'}

Break this down into achievable, sequential milestones with specific actionable study tasks.

Return ONLY a JSON object matching this schema:
{
  "goal": "${input.goal}",
  "subject": "${input.subject}",
  "overview": "Encouraging pedagogical overview of the study strategy and milestones",
  "schedule": [
    {
      "period": "Week 1: Foundations",
      "focusTopic": "Core concepts and key formulas",
      "tasks": [
        {
          "title": "Specific task action (e.g. Read chapter 1, practice 15 questions)",
          "estimatedMinutes": 45,
          "priority": "high",
          "suggestedDayOffset": 1
        }
      ]
    }
  ]
}`;

  return generateStructuredJSON<GeneratedStudyPlan>(
    prompt,
    'You are an expert educational curriculum planner. Output valid JSON only.'
  );
}

