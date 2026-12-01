import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { getActiveGeminiApiKey } from './key-manager';
import { invalidKey } from './quota';

export interface GeminiModelInfo {
  id: string; rawName: string; displayName: string; description: string;
  supportedGenerationMethods: string[]; inputTokenLimit?: number; outputTokenLimit?: number;
  isFreeTierEligible: boolean; capabilities: string[];
}

// Reviewed 2026-11-15. Standard text generation only. Source: ai.google.dev/gemini-api/docs/pricing
const candidates = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-4-hydrogen', 'gemini-2.5-flash', 'gemini-2.5-pro'];
const cache = new Map<string, { expires: number; models: GeminiModelInfo[] }>();
export const cleanModelId = (id: string) => id.replace(/^models\//, '').trim();
export const fingerprint = (key: string) => createHash('sha256').update(key).digest('hex');
export const getPreferredGeminiModel = async () => (await cookies()).get('studyai_preferred_gemini_model')?.value || null;
export const fallbackEnabled = async () => (await cookies()).get('studyai_model_fallback')?.value === 'true';
export async function autoSelectFreeEnabled() {
  const jar = await cookies();
  const mode = jar.get('studyai_auto_select_free')?.value;
  if (mode !== undefined) return mode === 'true';
  return !jar.get('studyai_preferred_gemini_model') && !jar.get('studyai_model_fallback');
}
export async function setPreferredGeminiModel(model: string) {
  (await cookies()).set('studyai_preferred_gemini_model', model, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 31536000 });
}

export async function fetchAvailableGeminiModels(provided?: string, refresh = false): Promise<GeminiModelInfo[]> {
  const key = provided || await getActiveGeminiApiKey();
  if (!key) return [];
  const id = fingerprint(key);
  const cached = cache.get(id);
  if (!refresh && cached && cached.expires > Date.now()) return cached.models;
  cache.delete(id);
  const models: GeminiModelInfo[] = [];
  let token = '';
  do {
    const url = new URL('https://generativelanguage.googleapis.com/v1beta/models');
    url.searchParams.set('pageSize', '1000');
    if (token) url.searchParams.set('pageToken', token);
    const res = await fetch(url, { headers: { 'x-goog-api-key': key }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error([400,401,403].includes(res.status) ? invalidKey : 'Could not refresh Gemini models. Please retry shortly.');
    const data = await res.json();
    for (const m of data.models || []) {
      const id = cleanModelId(m.name);
      if (!models.some(model => model.id === id) && candidates.includes(id) && m.supportedGenerationMethods?.includes('generateContent')) {
        models.push({ ...m, id, displayName: m.displayName || id, rawName: m.name, capabilities: ['generateContent'], isFreeTierEligible: true });
      }
    }
    token = data.nextPageToken;
  } while (token);
  models.sort((a,b) => candidates.indexOf(a.id) - candidates.indexOf(b.id));
  for (const [id, entry] of cache) if (entry.expires <= Date.now()) cache.delete(id);
  cache.set(id, { expires: Date.now() + 1800000, models });
  return models;
}
export async function resolveActiveGeminiModel(key?: string) {
  const models = await fetchAvailableGeminiModels(key);
  const preferred = await autoSelectFreeEnabled() ? null : await getPreferredGeminiModel();
  return models.find(m => m.id === preferred)?.id || models[0]?.id || '';
}
