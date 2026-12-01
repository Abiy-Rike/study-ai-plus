"use client";

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useToast } from "@/hooks/use-toast";
import { getActiveCodeWizSession, setActiveCodeWizSession, type ActiveCodeWizSessionData } from '@/lib/session-store';
import { analyzeCodeAction, optimizeCodeAction, processCodeGatewayAction, type AnalyzeCodeActionInput, type OptimizeCodeActionInput } from '@/app/actions';
import { Wand2, Loader2, Zap, Sparkles, AlertTriangle, Volume2, VolumeX, ArrowLeft, Home, Copy, Download, Save, ShieldAlert, Code2, Check, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

const ClientAuthGuard = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (!localStorage.getItem('isLoggedIn')) {
        router.push('/login');
      } else {
        setIsVerified(true);
      }
    }
  }, [router]);

  if (!isVerified) return null;
  return <>{children}</>;
};

export default function CodeWizSessionPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [sessionData, setSessionData] = useState<ActiveCodeWizSessionData | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [copiedOriginal, setCopiedOriginal] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    
    // Initialize speech synthesis
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      const loadVoices = () => {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          setVoicesLoaded(true);
        } else {
          window.speechSynthesis.addEventListener('voiceschanged', loadVoices, { once: true });
        }
      };
      loadVoices();
    }
    
    const data = getActiveCodeWizSession();
    if (data) {
      setSessionData({ ...data, isLoadingAi: false, currentOperation: null });
    } else {
      setError("No active Code Wiz session found. Please start a new session.");
      setActiveCodeWizSession(null);
    }
    setIsLoadingPage(false);
    
    return () => {
      setIsMounted(false);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speak = useCallback((text: string) => {
    if (!isMounted || !sessionData || sessionData.isTtsMuted || !voicesLoaded || typeof window === 'undefined' || !window.speechSynthesis) {
      return;
    }
    
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    
    const newUtterance = new SpeechSynthesisUtterance(text);
    newUtterance.lang = 'en-US';
    newUtterance.rate = 0.95;
    newUtterance.volume = 1.0;
    
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const preferredVoice = voices.find(v => 
        v.lang.startsWith('en') && 
        (v.name.includes('Google') || v.name.includes('Microsoft') || v.name.includes('Samantha') || v.name.includes('Alex'))
      );
      newUtterance.voice = preferredVoice || voices.find(v => v.lang.startsWith('en')) || voices[0];
    }

    utteranceRef.current = newUtterance;
    window.speechSynthesis.speak(newUtterance);
  }, [isMounted, sessionData, voicesLoaded]);

  const updateSession = (updates: Partial<ActiveCodeWizSessionData>) => {
    setSessionData(prev => {
      if (!prev) return null;
      const newState = { ...prev, ...updates };
      setActiveCodeWizSession(newState);
      return newState;
    });
  };

  const handleOperation = async (operation: 'analyze' | 'explain' | 'optimize' | 'debug' | 'refactor' | 'generate' | 'explain_error' | 'convert' | 'exercise') => {
    if (!sessionData || sessionData.isLoadingAi) return;

    updateSession({ 
      isLoadingAi: true, 
      currentOperation: operation as any, 
      analysis: undefined, 
      explanation: undefined, 
      optimizedCode: undefined, 
      optimizationSummary: undefined 
    });

    let textToSpeak = "";

    try {
      if (operation === 'analyze') {
        const input = { code: sessionData.originalCode, languageHint: sessionData.languageHint };
        const result = await analyzeCodeAction(input as AnalyzeCodeActionInput);
        if (!('error' in result) && result.analysis) {
          updateSession({ analysis: result.analysis });
          textToSpeak = result.analysis;
        } else if ('error' in result) {
          toast({ title: `Error during ${operation}`, description: result.error, variant: "destructive" });
        }
      } else if (operation === 'optimize') {
        const input = { code: sessionData.originalCode, languageHint: sessionData.languageHint };
        const result = await optimizeCodeAction(input as OptimizeCodeActionInput);
        if (!('error' in result) && result.optimizationSummary) {
          updateSession({ optimizedCode: result.optimizedCode, optimizationSummary: result.optimizationSummary });
          textToSpeak = result.optimizationSummary;
        } else if ('error' in result) {
          toast({ title: `Error during ${operation}`, description: result.error, variant: "destructive" });
        }
      } else {
        const res = await processCodeGatewayAction({
          code: sessionData.originalCode,
          language: sessionData.languageHint || 'plaintext',
          mode: operation as any,
        });

        if (res.success && res.data) {
          updateSession({
            explanation: res.data.resultText,
            optimizedCode: res.data.codeSnippet,
            optimizationSummary: res.data.summary,
          });
          textToSpeak = res.data.summary || res.data.resultText.slice(0, 300);
        } else {
          toast({
            title: `Code Wiz ${operation}`,
            description: res.error || "Could not complete operation.",
            variant: "destructive",
          });
        }
      }

      if (textToSpeak) {
        speak(textToSpeak);
        try {
          const { db, getCurrentUserId, generateUUID } = await import('@/lib/db');
          const { recordActivityEvent } = await import('@/lib/db/repository');
          const userId = getCurrentUserId();
          await db.studyNotes.put({
            id: generateUUID(),
            userId,
            subject: `Code Wiz (${sessionData.languageHint || 'Code'})`,
            title: `Code Wiz ${operation.toUpperCase()} - ${new Date().toLocaleTimeString()}`,
            content: `### Original Code\n\`\`\`${sessionData.languageHint || ''}\n${sessionData.originalCode}\n\`\`\`\n\n### ${operation.toUpperCase()} Result\n${textToSpeak}`,
            tags: ['code-wiz', operation, sessionData.languageHint || 'general'],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          await recordActivityEvent('study_session_started', `codewiz_${operation}`, { mode: operation, feature: 'code-wiz' });
        } catch {
          // Ignore secondary logging issues
        }
      }
    } catch (err: any) {
      console.error(err);
      toast({
        title: "AI Inference Failed",
        description: err.message || "Please check your Gemini connection in AI Settings.",
        variant: "destructive",
      });
    } finally {
      updateSession({ isLoadingAi: false });
    }
  };

  const handleDownloadSnippet = () => {
    if (!sessionData) return;
    const content = sessionData.optimizedCode || sessionData.originalCode;
    const ext = sessionData.languageHint === 'python' || sessionData.languageHint === 'py' ? 'py'
      : sessionData.languageHint === 'javascript' || sessionData.languageHint === 'js' ? 'js'
      : sessionData.languageHint === 'typescript' || sessionData.languageHint === 'ts' ? 'ts'
      : 'txt';
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `code_wiz_${Date.now()}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "Downloaded Code Snippet" });
  };

  const handleSaveSnippet = async () => {
    if (!sessionData) return;
    try {
      const { db, getCurrentUserId, generateUUID } = await import('@/lib/db');
      const userId = getCurrentUserId();
      await db.studyNotes.put({
        id: generateUUID(),
        userId,
        subject: `Code Snippet (${sessionData.languageHint || 'Code'})`,
        title: `Saved Snippet - ${new Date().toLocaleDateString()}`,
        content: `\`\`\`${sessionData.languageHint || ''}\n${sessionData.optimizedCode || sessionData.originalCode}\n\`\`\``,
        tags: ['code-snippet', sessionData.languageHint || 'general'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      toast({
        title: "Saved to Library & Notes",
        description: "Your code has been permanently saved for future practice.",
      });
    } catch (err) {
      console.error(err);
      toast({ title: "Could not save snippet", description: "Check your browser storage and try again.", variant: "destructive" });
    }
  };

  const toggleMute = () => {
    if (!sessionData) return;
    const newMuteState = !sessionData.isTtsMuted;
    updateSession({ isTtsMuted: newMuteState });
    if (newMuteState && typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    toast({ title: newMuteState ? "TTS Muted" : "TTS Voice Enabled" });
  };
  
  const copyToClipboard = (textToCopy?: string, isOriginal: boolean = false) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        if (isOriginal) {
          setCopiedOriginal(true);
          setTimeout(() => setCopiedOriginal(false), 2000);
        } else {
          setCopiedOutput(true);
          setTimeout(() => setCopiedOutput(false), 2000);
        }
        toast({ title: "Copied to clipboard!" });
      })
      .catch(() => toast({ title: "Copy Failed", description: "Could not copy to clipboard.", variant: "destructive" }));
  };

  const handleEndSession = () => {
    setActiveCodeWizSession(null);
    router.push('/code-wiz');
  };

  if (isLoadingPage) {
    return (
      <ClientAuthGuard>
        <div className="container mx-auto py-8 space-y-6">
          <Skeleton className="h-12 w-3/4 mx-auto" />
          <div className="grid md:grid-cols-2 gap-6">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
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
              <p>{error || "Could not load Code Wiz session data."}</p>
              <Button onClick={() => router.push('/code-wiz')} className="mt-4">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to Code Input
              </Button>
            </CardContent>
          </Card>
        </div>
      </ClientAuthGuard>
    );
  }
  
  let resultTitle = "AI Output";
  let resultTextContent: string | undefined = "";
  const codeToDisplayInResult = sessionData.optimizedCode;

  if (sessionData.analysis) {
    resultTitle = "Code Analysis";
    resultTextContent = sessionData.analysis;
  } else if (sessionData.explanation) {
    const op = (sessionData as any).currentOperation;
    resultTitle = op === 'debug' ? "Bug Analysis & Fix" 
      : op === 'refactor' ? "Refactored Solution"
      : op === 'exercise' ? "Practice Exercises"
      : "Code Explanation";
    resultTextContent = sessionData.explanation;
  } else if (sessionData.optimizationSummary) {
    resultTitle = "Optimization Summary";
    resultTextContent = sessionData.optimizationSummary;
  }

  return (
    <ClientAuthGuard>
      <div className="mx-auto w-full max-w-7xl space-y-5 pb-12">
        {/* 1. Compact Header Bar (replaces giant card to maximize workable workspace) */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-2xl bg-card border border-border/80 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0 shadow-sm">
              <Wand2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-headline text-2xl font-bold tracking-tight text-foreground">
                  Code Wiz Session
                </h1>
                {sessionData.languageHint && (
                  <span className="text-xs font-mono font-semibold uppercase px-2.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25">
                    {sessionData.languageHint}
                  </span>
                )}
                {sessionData.isLoadingAi && (
                  <span className="flex items-center text-xs font-semibold text-secondary animate-pulse gap-1.5 px-2 py-0.5 rounded-full bg-secondary/10">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    AI Working...
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Multi-mode AI engineering companion for computer science students
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button onClick={handleEndSession} variant="outline" size="sm" className="h-9 px-3 text-xs">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> New Code Input
            </Button>
            <Button onClick={() => router.push('/dashboard')} variant="ghost" size="sm" className="h-9 px-3 text-xs text-muted-foreground hover:text-foreground">
              <Home className="mr-1.5 h-3.5 w-3.5" /> Dashboard
            </Button>
          </div>
        </div>

        {/* 2. Workable Code Workspace (Two Spacious Side-by-Side Panels) */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Left Panel: Original Code */}
          <Card className="flex flex-col shadow-sm border-border/80 bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/60 px-5 py-3 bg-muted/20">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-primary" />
                <CardTitle className="text-base font-bold font-headline">Original Code</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => copyToClipboard(sessionData.originalCode, true)}
                title="Copy code"
              >
                {copiedOriginal ? <Check className="h-3.5 w-3.5 text-green-500 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                {copiedOriginal ? "Copied" : "Copy"}
              </Button>
            </CardHeader>
            <CardContent className="h-[ clamp(22rem, 50vh, 34rem) ] overflow-y-auto p-4 bg-muted/10 font-mono text-sm">
              <pre className="whitespace-pre-wrap break-all text-xs sm:text-sm text-foreground/90 font-mono bg-muted/30 p-4 rounded-xl border border-border/40 leading-relaxed">
                {sessionData.originalCode}
              </pre>
            </CardContent>
          </Card>

          {/* Right Panel: AI Output & Explanation */}
          <Card className="flex flex-col shadow-sm border-border/80 bg-card overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/60 px-5 py-3 bg-muted/20">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-secondary" />
                <CardTitle className="text-base font-bold font-headline text-foreground">{resultTitle}</CardTitle>
              </div>
              <div className="flex items-center gap-1">
                {(resultTextContent || codeToDisplayInResult) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => copyToClipboard(resultTextContent || codeToDisplayInResult, false)}
                    title="Copy AI Output"
                  >
                    {copiedOutput ? <Check className="h-3.5 w-3.5 text-green-500 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                    {copiedOutput ? "Copied" : "Copy"}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={toggleMute}
                  title={sessionData.isTtsMuted ? "Enable Voice Reading" : "Mute Voice"}
                >
                  {sessionData.isTtsMuted ? <VolumeX className="h-4 w-4 text-muted-foreground" /> : <Volume2 className="h-4 w-4 text-secondary" />}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="h-[ clamp(22rem, 50vh, 34rem) ] overflow-y-auto p-5 leading-relaxed text-sm">
              {sessionData.isLoadingAi && (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-3 py-12">
                  <div className="p-3 rounded-full bg-primary/10 text-primary">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                  <p className="font-semibold text-foreground text-base">Processing with Gemini AI...</p>
                  <p className="text-xs text-muted-foreground max-w-xs text-center">
                    Analyzing syntax, performance complexity, and educational concepts.
                  </p>
                </div>
              )}

              {!sessionData.isLoadingAi && !resultTextContent && !codeToDisplayInResult && (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground space-y-3 py-12">
                  <div className="p-3 rounded-full bg-secondary/10 text-secondary">
                    <Sparkles className="h-8 w-8" />
                  </div>
                  <p className="font-semibold text-foreground text-base">Select an action below</p>
                  <p className="text-xs text-muted-foreground max-w-xs text-center">
                    Choose Explain, Debug, Refactor, or Practice Exercises to analyze your code.
                  </p>
                </div>
              )}

              {!sessionData.isLoadingAi && resultTextContent && (
                <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap break-words text-foreground/90 space-y-3">
                  {resultTextContent}
                </div>
              )}

              {!sessionData.isLoadingAi && codeToDisplayInResult && (
                <div className="mt-4 pt-4 border-t border-border/60">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Revised Solution</h4>
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => copyToClipboard(codeToDisplayInResult)}>
                      <Copy className="h-3 w-3 mr-1" /> Copy Code
                    </Button>
                  </div>
                  <pre className="text-xs font-mono bg-muted/40 p-3.5 rounded-xl border border-border/50 text-foreground/95 overflow-x-auto">
                    {codeToDisplayInResult}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 3. Dedicated Action Toolbar (Guaranteed clickable, unobstructed, prominent) */}
        <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={() => handleOperation('explain')}
              disabled={sessionData.isLoadingAi}
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-sm h-10 px-4"
            >
              {sessionData.isLoadingAi && sessionData.currentOperation === 'explain' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4 text-accent" />
              )}
              Explain Code
            </Button>

            <Button
              onClick={() => handleOperation('debug')}
              disabled={sessionData.isLoadingAi}
              size="sm"
              variant="outline"
              className="text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10 font-medium h-10 px-4"
            >
              {sessionData.isLoadingAi && (sessionData.currentOperation as any) === 'debug' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ShieldAlert className="mr-2 h-4 w-4" />
              )}
              Debug & Fix
            </Button>

            <Button
              onClick={() => handleOperation('refactor')}
              disabled={sessionData.isLoadingAi}
              size="sm"
              variant="outline"
              className="text-secondary border-secondary/30 hover:bg-secondary/10 font-medium h-10 px-4"
            >
              {sessionData.isLoadingAi && (sessionData.currentOperation as any) === 'refactor' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Zap className="mr-2 h-4 w-4" />
              )}
              Refactor
            </Button>

            <Button
              onClick={() => handleOperation('exercise')}
              disabled={sessionData.isLoadingAi}
              size="sm"
              variant="outline"
              className="text-foreground hover:bg-muted font-medium h-10 px-4"
            >
              {sessionData.isLoadingAi && (sessionData.currentOperation as any) === 'exercise' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Code2 className="mr-2 h-4 w-4 text-primary" />
              )}
              Practice Exercises
            </Button>
          </div>

          <div className="flex items-center gap-2 border-t md:border-t-0 pt-3 md:pt-0 border-border/40 shrink-0">
            <Button
              onClick={handleSaveSnippet}
              size="sm"
              variant="outline"
              className="text-xs h-9 px-3"
            >
              <Save className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" /> Save to Library
            </Button>

            <Button
              onClick={handleDownloadSnippet}
              size="sm"
              variant="outline"
              className="text-xs h-9 px-3"
            >
              <Download className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" /> Download
            </Button>
          </div>
        </div>
      </div>
    </ClientAuthGuard>
  );
}
