
// Summarize the Document Flow
'use server';

/**
 * @fileOverview A document summarization AI agent, StudyEthiopia AI+.
 *
 * - summarizeDocument - A function that handles the document summarization process.
 * - SummarizeDocumentInput - The input type for the summarizeDocument function.
 * - SummarizeDocumentOutput - The return type for the summarizeDocument function.
 */

import {z} from 'genkit';
import { ensureActiveGeminiKey } from '@/lib/ai/key-manager';
import { generateSummaryWithGateway } from '@/lib/ai/gateway';

const SummarizeDocumentInputSchema = z.object({
  documentContent: z
    .string()
    .describe('The text content of the document to be summarized. Can be empty if photoDataUri is provided.'),
  photoDataUri: z
    .string()
    .optional()
    .describe(
      "An optional photo related to the document, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type SummarizeDocumentInput = z.infer<typeof SummarizeDocumentInputSchema>;

const SummarizeDocumentOutputSchema = z.object({
  summary: z.string().describe('A concise summary of the document key learning points, potentially informed by an image if provided. The summary should be in clear, conversational, and motivational language, suitable for an Ethiopian student from high school to university level. Avoid AI/system self-references.'),
});
export type SummarizeDocumentOutput = z.infer<typeof SummarizeDocumentOutputSchema>;

export async function summarizeDocument(input: SummarizeDocumentInput): Promise<SummarizeDocumentOutput> {
  await ensureActiveGeminiKey();
  const result = await generateSummaryWithGateway({text: input.documentContent || '', mediaDataUri: input.photoDataUri});
  if (!result.success || !result.data) throw new Error(result.error);
  return {summary: result.data.summary};
}
