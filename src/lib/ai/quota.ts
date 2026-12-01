export const minuteMessage = 'Too many AI requests were sent recently. Please retry shortly.';
export const dailyMessage = 'Your free daily Gemini quota has been reached for this model. You can select another eligible model or resume after the quota resets.';
export const unknownQuota = 'Gemini reported a quota limit. Check the project limits in AI Studio or select another eligible model.';
export const unavailable = 'The selected Gemini model is currently unavailable.';
export const invalidKey = 'Your Gemini API key could not be verified. Please check AI Settings.';

const pacific = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles' });
type Bucket = {
  day: string; count: number; active: number; recent: { time: number; tokens: number }[];
  until: number; daily: boolean; lastError: string;
};
const runtime = globalThis as typeof globalThis & { studyAiQuota?: Map<string, Bucket> };
const buckets = runtime.studyAiQuota ||= new Map<string, Bucket>();

export function bucketFor(project: string, model: string, now = Date.now()) {
  const key = JSON.stringify([project, model]);
  const day = pacific.format(now);
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { day, count: 0, active: 0, recent: [], until: 0, daily: false, lastError: '' };
    buckets.set(key, bucket);
  }
  if (bucket.day !== day) Object.assign(bucket, { day, count: 0, daily: false });
  bucket.recent = bucket.recent.filter(entry => entry.time > now - 60000);
  return bucket;
}

export function reserve(bucket: Bucket, tokens: number, limits: { rpm: number; tpm: number; rpd: number }, now = Date.now()) {
  const safe = (n: number) => n > 0 ? Math.max(1, Math.floor(n * 0.9)) : 0;
  if (bucket.daily || bucket.count >= safe(limits.rpd)) return dailyMessage;
  if (bucket.until > now) return bucket.lastError;
  if (bucket.active >= 2 || bucket.recent.length >= safe(limits.rpm) ||
      bucket.recent.reduce((sum, item) => sum + item.tokens, tokens) > safe(limits.tpm)) return minuteMessage;
  bucket.active++;
  bucket.count++;
  bucket.recent.push({ time: now, tokens });
  return null;
}

export function record429(bucket: Bucket, error: any, retryAfter: string | null, now = Date.now()) {
  const details = JSON.stringify(error || {});
  const daily = /per.?day|daily/i.test(details);
  const minute = /per.?minute|per.?min\b|\b[rt]pm\b/i.test(details);
  const delay = Number.parseFloat(error?.details?.find?.((item: any) => item.retryDelay)?.retryDelay);
  const headerMs = retryAfter && !Number.isNaN(Number(retryAfter)) ? Number(retryAfter) * 1000 : Date.parse(retryAfter || '') - now;
  bucket.daily ||= daily;
  bucket.until = Math.max(bucket.until, now + Math.max(headerMs || 0, delay * 1000 || 0, daily ? 0 : 1000));
  if (!daily && !delay && !headerMs) bucket.until = Math.max(bucket.until, now + 60000);
  bucket.lastError = bucket.daily ? dailyMessage : minute ? minuteMessage : unknownQuota;
  return bucket.lastError;
}
