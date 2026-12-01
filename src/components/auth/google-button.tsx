"use client";
import { useEffect, useState } from 'react';
import { signIn } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('error');
    if (code) setError(['AccessDenied','OAuthCallbackError'].includes(code) ? 'Google sign-in was canceled or could not be completed. Please try again.' : 'Google sign-in could not finish. Check the configured callback URL and try again.');
  }, []);
  async function start() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth/providers');
      if (!response.ok) throw new Error('Google sign-in is unavailable. Check the server OAuth configuration and AUTH_PUBLIC_ORIGIN.');
      const requested = new URLSearchParams(window.location.search).get('callbackUrl') || '/dashboard';
      const target = new URL(requested, window.location.origin);
      await signIn('google', {redirectTo: target.origin === window.location.origin ? target.href : '/dashboard'});
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not start Google sign-in.'); setBusy(false); }
  }
  return <div className="space-y-3">
    <Button type="button" variant="outline" className="w-full h-11 gap-3 font-semibold" disabled={busy} onClick={start}>
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.06.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.41 13.92A6 6 0 0 1 6.1 12c0-.67.11-1.32.31-1.92V7.49H3.06A10 10 0 0 0 2 12c0 1.61.38 3.14 1.06 4.51l3.35-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.5 3.82 1.49l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.49l3.35 2.59C7.2 7.72 9.4 5.96 12 5.96Z"/></svg>}
      {busy ? 'Connecting to Google…' : 'Continue with Google'}
    </Button>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
  </div>;
}
