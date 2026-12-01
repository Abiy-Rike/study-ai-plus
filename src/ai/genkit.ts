import { genkit } from 'genkit';
import { callGeminiApi } from '@/lib/ai/gateway';

export const ai = genkit({ model: 'studyai/gemini' });
ai.defineModel({
  name: 'studyai/gemini',
  supports: { media: true, systemRole: true, multiturn: true, output: ['text', 'json'] }
}, async request => {
  const system = request.messages.filter(m => m.role === 'system').flatMap(m => m.content.map(p => p.text)).join('\n');
  const contents = request.messages.filter(m => m.role !== 'system').map(m => ({
    role: m.role, parts: m.content.map(p => {
      if (!p.media) return {text: p.text || ''};
      const match = /^data:([^;]+);base64,([\s\S]+)$/.exec(p.media.url);
      if (!match) throw new Error('Please attach the image again.');
      return {inlineData: {mimeType: match[1], data: match[2]}};
    })
  }));
  const schema = request.output?.schema;
  const instruction = schema ? system + '\nReturn JSON matching this schema: ' + JSON.stringify(schema) : system;
  const result = await callGeminiApi(contents, instruction, schema);
  if (!result.success) throw new Error(result.error);
  return {message: {role: 'model', content: [{text: result.data!}]}, finishReason: 'stop'};
});
