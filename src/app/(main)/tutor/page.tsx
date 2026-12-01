
"use client";

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { InteractiveQuiz } from '@/components/interactive-quiz';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { loadQuiz } from '@/lib/db/quizzes';
import { getActiveTutorSession, TutorSessionData } from '@/lib/session-store';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, Image as ImageIcon, Home } from 'lucide-react'; // Added Home
import { redirect } from 'next/navigation';
import Image from 'next/image';

const ClientAuthGuard = ({ children }: { children: React.ReactNode }) => {
  if (typeof window !== 'undefined' && !localStorage.getItem('isLoggedIn')) {
    redirect('/login');
  }
  return <>{children}</>;
};

export default function TutorPage() {
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><QuizSession /></Suspense>;
}

function QuizSession() {
  const quizId = useSearchParams().get("quizId") || undefined;
  const router = useRouter();
  const [sessionData, setSessionData] = useState<TutorSessionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    async function open() {
      const data = quizId ? await loadQuiz(quizId) : getActiveTutorSession();
      if (active) {
        setSessionData(data);
        if (!data) setError("Quiz could not be found on this device.");
      }
    }
    open().catch(() => { if (active) setError("Could not open quiz."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [quizId]);

  if (isLoading) {
    return (
      <ClientAuthGuard>
        <div className="container mx-auto py-8 space-y-6">
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </ClientAuthGuard>
    );
  }

  if (error || !sessionData) {
    return (
      <ClientAuthGuard>
        <div className="container mx-auto py-8 flex flex-col items-center justify-center min-h-[60vh]">
          <Card className="w-full max-w-md text-center p-6 shadow-lg">
            <CardHeader>
              <AlertTriangle className="mx-auto h-12 w-12 text-destructive" />
              <CardTitle className="text-destructive mt-2">Session Error</CardTitle>
            </CardHeader>
            <CardContent>
              <p>{error || "Could not load session data."}</p>
              <Button onClick={() => router.push('/dashboard')} className="mt-4">
                <Home className="mr-2 h-4 w-4" /> Go to Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </ClientAuthGuard>
    );
  }
  
  return (
    <ClientAuthGuard>
      <div className="container mx-auto py-8 space-y-8">
        {/* AvatarPlaceholder and Image display Card removed as per request */}
        <InteractiveQuiz key={quizId} quizId={quizId} sessionData={{
          ...sessionData,
          documentContent: sessionData.documentContent || "",
        }} />
      </div>
    </ClientAuthGuard>
  );
}
