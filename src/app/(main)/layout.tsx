import { AppShell } from "@/components/layout/app-shell";
import { SessionBridge } from "@/components/auth/session-bridge";
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Gemini AI Tutor' };
export default function MainAppLayout({children}: {children: React.ReactNode}) {
  return <SessionBridge><AppShell>{children}</AppShell></SessionBridge>;
}
