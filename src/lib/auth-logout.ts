"use client";
import { signOut } from 'next-auth/react';
export async function endGoogleSession() {
  if (localStorage.getItem('studyai_google_user_id')) {
    const result = await signOut({redirect:false, redirectTo:'/login'});
    if (!result?.url) throw new Error('Sign-out failed. Please retry.');
    const response = await fetch('/api/auth/session', {cache:'no-store'});
    if (!response.ok || (await response.json())?.user) throw new Error('Session is still active. Please retry.');
    localStorage.removeItem('studyai_google_user_id');
  }
}
