import crypto from 'crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'studyai_gemini_encrypted_token';
const DEFAULT_SECRET = 'studyai-v2-secure-encryption-secret-default-key-32b!';
function getSecretKey(): Buffer {
  const rawSecret = process.env.ENCRYPTION_SECRET || process.env.FIREBASE_TOKEN ||
    (process.env.NODE_ENV === 'production' ? null : DEFAULT_SECRET);
  if (!rawSecret) throw new Error('Configure ENCRYPTION_SECRET on the server to connect Gemini.');
  return crypto.createHash('sha256').update(rawSecret).digest();
}

/**
 * Encrypt a plaintext API key using AES-256-GCM
 */
export function encryptApiKey(apiKey: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getSecretKey(), iv);
  let encrypted = cipher.update(apiKey, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Decrypt an encrypted token
 */
export function decryptApiKey(encryptedToken: string): string | null {
  try {
    const parts = encryptedToken.split(':');
    if (parts.length !== 3) return null;
    const [ivHex, authTagHex, encrypted] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', getSecretKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    console.error('Failed to decrypt API key:', err);
    return null;
  }
}

/**
 * Validate a Gemini API key using minimal quota
 */
export async function testGeminiApiKey(apiKey: string): Promise<{
  valid: boolean;
  status: 'SUCCESS' | 'INVALID_KEY' | 'QUOTA_EXHAUSTED' | 'NETWORK_ERROR' | 'BILLING_RESTRICTION';
  message: string;
  model?: string;
}> {
  try {
    // Call Gemini models list endpoint - lightweight & standard official check
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models`, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
      cache: 'no-store',
    });

    if (response.ok) {
      return {
        valid: true,
        status: 'SUCCESS',
        message: 'Successfully connected to Google Gemini AI!',
      };
    }

    const errorBody = await response.json().catch(() => ({}));
    const errorMessage = errorBody.error?.message || response.statusText;
    const errorCode = errorBody.error?.code || response.status;

    if (errorCode === 400 || errorCode === 403 || errorMessage.toLowerCase().includes('api key not valid')) {
      return {
        valid: false,
        status: 'INVALID_KEY',
        message: 'Your Gemini API key could not be verified. Please check AI Settings.',
      };
    }

    if (errorCode === 429 || errorMessage.toLowerCase().includes('quota') || errorMessage.toLowerCase().includes('rate limit')) {
      // Per specification: Do not treat quota exhaustion as an invalid credential
      return {
        valid: false,
        status: 'QUOTA_EXHAUSTED',
        message: 'Gemini limited this verification request. Please retry shortly.',
      };
    }

    return {
      valid: false,
      status: 'BILLING_RESTRICTION',
      message: 'Gemini could not verify access for this project.',
    };
  } catch (error: any) {
    return {
      valid: false,
      status: 'NETWORK_ERROR',
      message: 'Network error connecting to Gemini API. Please check your internet connection.',
    };
  }
}

export async function getActiveGeminiApiKey(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return token ? decryptApiKey(token) : null;
}

/**
 * Guarantee an active Gemini API key is available for AI inference, or throw a clean user-facing error
 */
export async function ensureActiveGeminiKey(providedKey?: string): Promise<string> {
  let apiKey = providedKey?.trim();
  if (!apiKey) {
    apiKey = (await getActiveGeminiApiKey()) || '';
  }

  if (!apiKey || !apiKey.trim()) {
    throw new Error(
      "NO_GEMINI_KEY: No Google Gemini API key configured. Please click 'Connect Gemini AI' in the top bar or go to Settings (BYOK) to enter your free personal Gemini API key."
    );
  }

  return apiKey;
}
