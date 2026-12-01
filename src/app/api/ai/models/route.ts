import { cookies } from 'next/headers';
import { quotaProject } from '@/lib/ai/gateway';
import { bucketFor } from '@/lib/ai/quota';
import { fallbackEnabled, autoSelectFreeEnabled } from '@/lib/ai/model-manager';
import { NextRequest, NextResponse } from 'next/server';
import { getActiveGeminiApiKey } from '@/lib/ai/key-manager';
import {
  fetchAvailableGeminiModels,
  getPreferredGeminiModel,
  setPreferredGeminiModel,
  cleanModelId,
} from '@/lib/ai/model-manager';

export async function GET(req: NextRequest) {
  try {
    const apiKey = await getActiveGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json({
        connected: false,
        activeModel: '',
        preferredModel: null,
        availableModels: [],
      });
    }

    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    const [availableModels, preferredModel] = await Promise.all([
      fetchAvailableGeminiModels(apiKey, forceRefresh),
      getPreferredGeminiModel(),
    ]);

    const autoSelectFree = await autoSelectFreeEnabled();
    const activeModel = (!autoSelectFree && availableModels.find(m => m.id === preferredModel)?.id) || availableModels[0]?.id || "";
    const usage = bucketFor(await quotaProject(apiKey), activeModel);
    return NextResponse.json({
      autoSelectFree, fallbackModels: availableModels.map(m => m.id),
      fallback: await fallbackEnabled(), lastError: usage.lastError, requestsToday: usage.count,
      connected: true,
      activeModel,
      preferredModel,
      availableModels,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.autoSelectFree !== undefined && typeof body.autoSelectFree !== 'boolean') return NextResponse.json({error: 'Invalid selection mode.'}, {status: 400});
    const modelId = typeof body.modelId === 'string' ? body.modelId.trim() : '';

    if (!modelId) {
      return NextResponse.json({ error: 'Model ID is required.' }, { status: 400 });
    }

    const cleaned = cleanModelId(modelId);
    if (!(await fetchAvailableGeminiModels()).some(m => m.id === cleaned)) return NextResponse.json({error: "Choose a verified model."}, {status: 400});
    if (typeof body.fallback === "boolean") (await cookies()).set("studyai_model_fallback", String(body.fallback), {httpOnly:true, path:"/", sameSite:"lax", maxAge:31536000});
    if (typeof body.autoSelectFree === 'boolean') {
      const jar = await cookies();
      jar.set('studyai_auto_select_free', String(body.autoSelectFree), {httpOnly:true, path:'/', sameSite:'lax', maxAge:31536000});
      jar.set('studyai_model_fallback', 'false', {httpOnly:true, path:'/', sameSite:'lax', maxAge:31536000});
    }
    await setPreferredGeminiModel(cleaned);

    return NextResponse.json({
      success: true,
      message: `Preferred model updated to ${cleaned}`,
      activeModel: cleaned,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
