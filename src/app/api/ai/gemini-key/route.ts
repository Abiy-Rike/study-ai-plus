import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  encryptApiKey,
  testGeminiApiKey,
  getActiveGeminiApiKey,
} from '@/lib/ai/key-manager';
import { resolveActiveGeminiModel } from '@/lib/ai/model-manager';

const COOKIE_NAME = 'studyai_gemini_encrypted_token';

export async function GET() {
  try {
    const activeKey = await getActiveGeminiApiKey();

    if (activeKey) {
      const activeModel = await resolveActiveGeminiModel(activeKey).catch(() => "");
      const masked = activeKey.slice(0, 4) + '••••••••••••' + activeKey.slice(-4);
      return NextResponse.json({
        connected: true,
        source: 'user_provided',
        maskedKey: masked,
        model: activeModel,
      });
    }

    return NextResponse.json({
      connected: false,
    });
  } catch (error: any) {
    return NextResponse.json({ connected: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const apiKey = body.apiKey?.trim();

    if (!apiKey) {
      return NextResponse.json({ error: 'API key is required.' }, { status: 400 });
    }

    // Validate key
    const testResult = await testGeminiApiKey(apiKey);
    if (!testResult.valid) {
      return NextResponse.json(testResult, { status: 400 });
    }

    // Encrypt and store in HTTP-only secure cookie
    const encrypted = encryptApiKey(apiKey);
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, encrypted, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365, // 1 year
    });


    return NextResponse.json({
      success: true,
      status: testResult.status,
      message: testResult.message,
      model: testResult.model,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_NAME);
    cookieStore.delete("studyai_model_fallback");
    cookieStore.delete("studyai_auto_select_free");
    cookieStore.delete("studyai_preferred_gemini_model");
    return NextResponse.json({ success: true, message: 'AI Assistant disconnected.' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
