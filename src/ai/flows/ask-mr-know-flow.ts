
'use server';
/**
 * @fileOverview Conversational AI agent "StudyEthiopia AI+" that answers questions based on provided context.
 *
 * - chatWithStudyEthiopiaAI - A function that handles a turn in the conversation.
 * - AskStudyEthiopiaAIInput - The input type for the function.
 * - AskStudyEthiopiaAIOutput - The return type for the function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { ensureActiveGeminiKey } from '@/lib/ai/key-manager';

// Define Zod schemas based on AskStudyEthiopiaAIMessage and its nested types
const MessagePartSchema = z.object({
  text: z.string().optional(),
  // inlineData could be added here if supporting images from user/AI in chat
});

const ChatMessageSchema = z.object({
  role: z.enum(['user', 'model']).describe("The role of the message sender (user or model)."),
  parts: z.array(MessagePartSchema).describe("An array of message parts, typically one text part."),
});

const AskStudyEthiopiaAIInputSchema = z.object({
  documentContent: z.string().optional().describe('The text content of the document providing context for the chat. Can be empty if photoDataUri is primary context.'),
  photoDataUri: z
    .string()
    .optional()
    .describe(
      "An optional photo related to the document, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'. Used as additional context."
    ),
  chatHistory: z.array(ChatMessageSchema).describe("The history of the conversation so far."),
  userQuery: z.string().describe("The user's latest question or message."),
  documentName: z.string().optional().describe("The name of the document being discussed, for contextual responses."),
});
export type AskStudyEthiopiaAIInput = z.infer<typeof AskStudyEthiopiaAIInputSchema>;

const AskStudyEthiopiaAIOutputSchema = z.object({
  response: z.string().describe("A helpful response to the user's message."),
});
export type AskStudyEthiopiaAIOutput = z.infer<typeof AskStudyEthiopiaAIOutputSchema>;


export async function chatWithStudyEthiopiaAI(input: AskStudyEthiopiaAIInput): Promise<AskStudyEthiopiaAIOutput | { error: string }> {
  try {
    if (!input.userQuery.trim()) {
        return { error: "Your message cannot be empty. What would you like to ask?" };
    }

    try {
      await ensureActiveGeminiKey();
    } catch {
      return {
        error: "No Google Gemini API key found. Please click 'Connect Gemini AI' in the top navigation bar or go to Settings (BYOK) to enter your free personal Gemini API key."
      };
    }

    const result = await studyEthiopiaAIChatFlow(input);
    if (!result || !result.response) {
        console.warn("AI returned a null or empty response for StudyEthiopia AI+ chat.");
        return { error: "I didn't quite catch that or couldn't formulate a response. This might be due to the context or a temporary issue. Please try rephrasing or asking again." };
    }
    return result;
  } catch (e) {
    console.error("Error in chatWithStudyEthiopiaAI flow execution:", e);
    const errorMessage = e instanceof Error ? e.message : "An unknown error occurred in the chat flow.";
    if (errorMessage.includes("quota") || errorMessage.includes("Too many AI requests") || errorMessage.includes("Please check AI Settings")) {
      return { error: errorMessage };
    }
    if (errorMessage.toLowerCase().includes("safety") || errorMessage.toLowerCase().includes("blocked")) {
        return { error: "Your message or the provided context could not be processed due to safety filters. Perhaps we can try a different phrasing or focus on another aspect of the material?"};
    }
    if (errorMessage.includes("FAILED_PRECONDITION") || errorMessage.includes("API key") || errorMessage.includes("NO_GEMINI_KEY")) {
        return { error: "No Google Gemini API key configured. Please click 'Connect Gemini AI' in the top bar to connect your personal API key." };
    }
    return { error: `I encountered an issue. Details: ${errorMessage}. Let's try that again, shall we?` };
  }
}

const tutorInstructions = `You are Mr Know, an exceptionally smart, patient, and encouraging AI tutor and mentor for students.
You have vast knowledge across all academic subjects, including computer science and programming (OOP, data structures, algorithms, web dev, Python, Java, C++, etc.), mathematics, science, engineering, history, language, and exam prep.

Key Guidelines:
1. ALWAYS answer the student's questions thoroughly, accurately, and engagingly. Never refuse to answer a question or say you are limited only to a specific document.
2. If the user asks a general or conceptual question (e.g. "what is OOP", "explain recursion", "how does photosynthesis work"), provide a clear, structured explanation with relatable examples and intuitive steps.
3. If study material, notes, a quiz, or a flashcard deck is attached, use it as helpful context or reference when relevant. If the student's question is about something not in the attached material, seamlessly draw upon your broad knowledge to teach them!
4. Support English, Amharic, Afaan Oromoo, and Tigrinya when requested, matching the student's language and educational level.`;

const studyEthiopiaAIChatFlow = ai.defineFlow(
  {
    name: 'studyEthiopiaAIChatFlow',
    inputSchema: AskStudyEthiopiaAIInputSchema,
    outputSchema: AskStudyEthiopiaAIOutputSchema,
  },
  async (input) => {
    const { output } = await ai.generate({
      system: tutorInstructions,
      messages: input.chatHistory.map(message => ({
        role: message.role,
        content: message.parts.map(part => ({ text: part.text || '' })),
      })),
      prompt: [
        ...(input.documentContent ? [{ text: `Study material (${input.documentName || 'selected source'}):\n${input.documentContent}` }] : []),
        ...(input.photoDataUri ? [{ media: { url: input.photoDataUri } }] : []),
        { text: input.userQuery },
      ],
      output: { schema: AskStudyEthiopiaAIOutputSchema },
    }); 
    
    if (!output || !output.response) {
        return { response: "I'm sorry, I couldn't generate a response for that. Could you try rephrasing your question or asking about a different part of the material?" };
    }
    return output;
  }
);

