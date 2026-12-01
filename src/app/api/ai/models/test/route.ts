import { callGeminiApi } from '@/lib/ai/gateway';
import { NextRequest, NextResponse } from 'next/server';
import { getActiveGeminiApiKey } from '@/lib/ai/key-manager';
import { resolveActiveGeminiModel } from '@/lib/ai/model-manager';

export async function POST(req: NextRequest) {
  try {
    const apiKey = await getActiveGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json({ success: false, error: 'No active Google Gemini key connected.' }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const targetModel = (typeof body.modelId === 'string' ? body.modelId.trim() : '') || (await resolveActiveGeminiModel(apiKey));

    const start = Date.now();
    const result = await callGeminiApi([{role: "user", parts: [{text: "Reply OK"}]}], undefined, undefined, targetModel, body.autoSelectFree === true);
    const testResult = { success: result.success, error: result.error, modelUsed: result.modelUsed, latencyMs: Date.now() - start };
    return NextResponse.json(testResult);
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
  }
}
