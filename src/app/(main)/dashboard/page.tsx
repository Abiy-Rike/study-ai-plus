"use client";

import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Brain,
  Layers,
  TrendingUp,
  Clock,
  Award,
  Sparkles,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Flame,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  MessageCircleQuestion,
  Wand2,
  FileText,
  FolderKanban,
  RotateCcw,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  getDashboardAnalytics,
  type DashboardMetrics,
  type ActivityDaySummary,
} from "@/lib/db/repository";
import { db, getCurrentUserId, migrateLegacyLocalStorage, type FlashcardDeck, type QuizRecord, type SummaryRecord } from "@/lib/db";
import { format } from "date-fns";

const ClientAuthGuard = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const [isVerified, setIsVerified] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!localStorage.getItem("isLoggedIn")) {
        router.push("/login");
      } else {
        setIsVerified(true);
      }
    }
  }, [router]);

  if (!isVerified) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Sparkles className="h-10 w-10 animate-pulse text-primary" />
      </div>
    );
  }
  return <>{children}</>;
};

export default function StudentDashboardPage() {
  const [userName, setUserName] = useState("Student");
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    totalStudyTimeMinutes: 0,
    quizzesCompleted: 0,
    flashcardsReviewed: 0,
    learningStreakDays: 0,
    averageQuizScore: 0,
    savedResourcesCount: 0,
    dueFlashcardsCount: 0,
  });
  const [activityHistory, setActivityHistory] = useState<ActivityDaySummary[]>([]);
  const [recentDecks, setRecentDecks] = useState<FlashcardDeck[]>([]);
  const [recentQuizzes, setRecentQuizzes] = useState<QuizRecord[]>([]);
  const [recentSummaries, setRecentSummaries] = useState<SummaryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe(): void } | undefined;
    const refresh = () => {
      if (!active) return;
      subscription?.unsubscribe();
      subscription = liveQuery(async () => {
        const userId = getCurrentUserId();
        // Explicitly observe all relevant tables inside liveQuery scope
        await Promise.all([
          db.flashcards.where("userId").equals(userId).count(),
          db.flashcardReviews.where("userId").equals(userId).count(),
          db.flashcardDecks.where("userId").equals(userId).count(),
          db.quizzes.where("userId").equals(userId).count(),
          db.quizAttempts.where("userId").equals(userId).count(),
          db.summaries.where("userId").equals(userId).count(),
          db.learningSessions.where("userId").equals(userId).count(),
        ]);
        const analytics = await getDashboardAnalytics();

        const [decks, quizzes, summaries] = await Promise.all([
          db.flashcardDecks.where("userId").equals(userId).reverse().sortBy("updatedAt").then((r) => r.slice(0, 3)),
          db.quizzes.where("userId").equals(userId).reverse().sortBy("updatedAt").then((r) => r.slice(0, 3)),
          db.summaries.where("userId").equals(userId).reverse().sortBy("updatedAt").then((r) => r.slice(0, 3)),
        ]);

        return { analytics, decks, quizzes, summaries };
      }).subscribe({
        next: ({ analytics, decks, quizzes, summaries }) => {
          setMetrics(analytics.metrics);
          setActivityHistory(analytics.activityHistory);
          setRecentDecks(decks);
          setRecentQuizzes(quizzes);
          setRecentSummaries(summaries);
          setIsLoading(false);
        },
        error: (err) => {
          console.error("Dashboard error:", err);
          setIsLoading(false);
        },
      });
    };

    setUserName(localStorage.getItem("userName") || "Student");
    migrateLegacyLocalStorage().then(refresh);

    // Recheck every 30s, on window focus, route arrival, storage events, and activity events
    const timer = window.setInterval(refresh, 30000);
    const handleActivityUpdated = () => refresh();

    window.addEventListener("focus", refresh);
    window.addEventListener("studyai_activity_updated", handleActivityUpdated);
    window.addEventListener("storage", handleActivityUpdated);

    return () => {
      active = false;
      subscription?.unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("studyai_activity_updated", handleActivityUpdated);
      window.removeEventListener("storage", handleActivityUpdated);
    };
  }, [pathname]);

  const formattedDate = format(new Date(), "EEEE, MMMM d, yyyy");

  return (
    <ClientAuthGuard>
      <div className="space-y-8 max-w-7xl mx-auto">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-border/60">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl md:text-4xl font-extrabold font-headline text-foreground tracking-tight">
                Welcome back, {userName}
              </h1>
              {metrics.learningStreakDays > 0 && (
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-accent/20 border border-accent/40 text-foreground text-xs font-bold font-mono">
                  <Flame className="w-3.5 h-3.5 text-accent fill-accent" />
                  <span>{metrics.learningStreakDays}d streak</span>
                </div>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-1" suppressHydrationWarning>
              {formattedDate} · Your personalized academic command center
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm" className="h-9">
              <Link href="/library">
                <BookOpen className="w-4 h-4 mr-2" />
                Library
              </Link>
            </Button>
            <Button asChild size="sm" className="h-9 bg-primary text-primary-foreground font-semibold shadow-sm">
              <Link href="/quiz-session/new">
                <Brain className="w-4 h-4 mr-2" />
                New Quiz
              </Link>
            </Button>
          </div>
        </div>

        {/* Due Flashcards Alert Banner */}
        {isLoading ? null : metrics.dueFlashcardsCount > 0 ? (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-secondary/15 via-primary/10 to-secondary/15 border border-secondary/30 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-secondary text-secondary-foreground shadow-sm">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground font-headline">
                  {metrics.dueFlashcardsCount} {metrics.dueFlashcardsCount === 1 ? "Flashcard" : "Flashcards"} Due for Review
                </p>
                <p className="text-xs text-muted-foreground">
                  Strengthen your memory retention using SuperMemo SM-2 spaced repetition today.
                </p>
              </div>
            </div>
            <Button asChild size="sm" className="bg-secondary text-secondary-foreground font-semibold shrink-0">
              <Link href="/flashcards/session?review=due">Review Now</Link>
            </Button>
          </div>
        ) : null}

        {/* 15.3 Analytics Cards Grid (All from real IndexedDB records) */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {/* 1. Study Time */}
          <Card className="p-4 shadow-sm border-border/80 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-muted-foreground">Study Time</span>
              <Clock className="w-4 h-4 text-primary" />
            </div>
            <div className="space-y-0.5">
              <p className="text-2xl font-extrabold font-headline text-foreground">
                {metrics.totalStudyTimeMinutes < 60
                  ? `${metrics.totalStudyTimeMinutes}m`
                  : `${Math.floor(metrics.totalStudyTimeMinutes / 60)}h ${metrics.totalStudyTimeMinutes % 60}m`}
              </p>
              <p className="text-[11px] text-muted-foreground">Active focus time</p>
            </div>
          </Card>

          {/* 2. Quizzes Completed */}
          <Card className="p-4 shadow-sm border-border/80 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-muted-foreground">Quizzes</span>
              <Brain className="w-4 h-4 text-secondary" />
            </div>
            <div className="space-y-0.5">
              <p className="text-2xl font-extrabold font-headline text-foreground">
                {metrics.quizzesCompleted}
              </p>
              <p className="text-[11px] text-muted-foreground">Tests completed</p>
            </div>
          </Card>

          {/* 3. Cards Reviewed */}
          <Card className="p-4 shadow-sm border-border/80 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-muted-foreground">Flashcards</span>
              <Layers className="w-4 h-4 text-primary" />
            </div>
            <div className="space-y-0.5">
              <p className="text-2xl font-extrabold font-headline text-foreground">
                {metrics.flashcardsReviewed}
              </p>
              <p className="text-[11px] text-muted-foreground">Reviews recorded</p>
            </div>
          </Card>

          {/* 4. Learning Streak */}
          <Card className="p-4 shadow-sm border-border/80 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-muted-foreground">Streak</span>
              <Flame className="w-4 h-4 text-accent fill-accent" />
            </div>
            <div className="space-y-0.5">
              <p className="text-2xl font-extrabold font-headline text-foreground">
                {metrics.learningStreakDays} <span className="text-sm font-normal text-muted-foreground">days</span>
              </p>
              <p className="text-[11px] text-muted-foreground">Consecutive study</p>
            </div>
          </Card>

          {/* 5. Average Score */}
          <Card className="p-4 shadow-sm border-border/80 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-muted-foreground">Avg. Score</span>
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-0.5">
              <p className="text-2xl font-extrabold font-headline text-foreground">
                {metrics.averageQuizScore}%
              </p>
              <p className="text-[11px] text-muted-foreground">Quiz performance</p>
            </div>
          </Card>

          {/* 6. Saved Resources */}
          <Card className="p-4 shadow-sm border-border/80 bg-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-muted-foreground">Resources</span>
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            <div className="space-y-0.5">
              <p className="text-2xl font-extrabold font-headline text-foreground">
                {metrics.savedResourcesCount}
              </p>
              <p className="text-[11px] text-muted-foreground">Saved offline</p>
            </div>
          </Card>
        </div>

        {/* Middle Section: Activity Graph & Recommended Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Activity Graph (15.4) */}
          <Card className="lg:col-span-8 shadow-sm border-border/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-lg font-headline font-bold">Study Activity</CardTitle>
                <CardDescription className="text-xs">Learning sessions and events over the past 14 days</CardDescription>
              </div>
              <BarChart3 className="w-5 h-5 text-muted-foreground" />
            </CardHeader>
            <CardContent className="pt-4">
              <div className="h-64 w-full">
                {activityHistory.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activityHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(val) => {
                          const parts = val.split("-");
                          return `${parts[1]}/${parts[2]}`;
                        }}
                        fontSize={11}
                        stroke="#64748B"
                      />
                      <YAxis allowDecimals={false} fontSize={11} stroke="#64748B" />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload as ActivityDaySummary;
                            return (
                              <div className="bg-popover border text-popover-foreground p-2 rounded-lg shadow-lg text-xs">
                                <p className="font-semibold">{data.date}</p>
                                <p className="text-primary mt-0.5">{data.count} learning activity events</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                    Complete your first quiz or flashcard review to see activity tracking.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Contextual Recommended Actions (15.7) */}
          <Card className="lg:col-span-4 shadow-sm border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-headline font-bold">Recommended Next Steps</CardTitle>
              <CardDescription className="text-xs">Contextual actions based on your activity</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Link
                href="/flashcards"
                className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/80 border border-border/60 transition-colors group"
              >
                <div className="p-2 rounded-lg bg-primary/10 text-primary mt-0.5">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                    Review Flashcard Decks
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Reinforce concepts with active recall flip sessions.
                  </p>
                </div>
              </Link>

              <Link
                href="/quiz-session/new"
                className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/80 border border-border/60 transition-colors group"
              >
                <div className="p-2 rounded-lg bg-secondary/10 text-secondary mt-0.5">
                  <Brain className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-foreground group-hover:text-secondary transition-colors">
                    Generate Practice Quiz
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Upload notes or a PDF to test your exam readiness.
                  </p>
                </div>
              </Link>

              <Link
                href="/ask-mr-know/chat"
                className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/80 border border-border/60 transition-colors group"
              >
                <div className="p-2 rounded-lg bg-accent/20 text-accent-foreground mt-0.5">
                  <MessageCircleQuestion className="w-4 h-4 text-foreground" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                    Ask Mr Know
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Get step-by-step AI academic explanations.
                  </p>
                </div>
              </Link>

              <Link
                href="/planner"
                className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 hover:bg-muted/80 border border-border/60 transition-colors group"
              >
                <div className="p-2 rounded-lg bg-primary/10 text-primary mt-0.5">
                  <CalendarCheck className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                    Study Planner
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Set academic priorities and track task completion.
                  </p>
                </div>
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Continue Learning Section (15.6) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold font-headline text-foreground">
              Continue Learning
            </h2>
            <Link href="/library" className="text-xs font-semibold text-primary hover:underline">
              View All Library ({metrics.savedResourcesCount})
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Recent Decks */}
            <Card className="shadow-sm border-border/80">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-headline font-bold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  <span>Flashcards</span>
                </CardTitle>
                <Link href="/flashcards" className="text-xs text-muted-foreground hover:text-foreground">
                  Browse
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {recentDecks.length > 0 ? (
                  recentDecks.map((d) => (
                    <Link
                      key={d.id}
                      href={`/flashcards/session?deckId=${d.id}`}
                      className="block p-2.5 rounded-lg hover:bg-muted/70 transition-colors border border-transparent hover:border-border text-xs"
                    >
                      <p className="font-semibold text-foreground truncate">{d.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5" suppressHydrationWarning>
                        {d.totalCards || 10} cards · Updated {format(new Date(d.updatedAt), "MMM d")}
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground py-4 text-center">No flashcard decks yet.</p>
                )}
              </CardContent>
            </Card>

            {/* Recent Quizzes */}
            <Card className="shadow-sm border-border/80">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-headline font-bold flex items-center gap-2">
                  <Brain className="w-4 h-4 text-secondary" />
                  <span>Quizzes</span>
                </CardTitle>
                <Link href="/history" className="text-xs text-muted-foreground hover:text-foreground">
                  History
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {recentQuizzes.length > 0 ? (
                  recentQuizzes.map((q) => (
                    <Link
                      key={q.id}
                      href={`/quiz-session/new?quizId=${q.id}`}
                      className="block p-2.5 rounded-lg hover:bg-muted/70 transition-colors border border-transparent hover:border-border text-xs"
                    >
                      <p className="font-semibold text-foreground truncate">{q.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5" suppressHydrationWarning>
                        {q.questionCount || 5} questions · {format(new Date(q.createdAt), "MMM d")}
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground py-4 text-center">No quizzes taken yet.</p>
                )}
              </CardContent>
            </Card>

            {/* Recent Summaries */}
            <Card className="shadow-sm border-border/80">
              <CardHeader className="pb-3 flex flex-row items-center justify-between">
                <CardTitle className="text-base font-headline font-bold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-accent" />
                  <span>Summaries</span>
                </CardTitle>
                <Link href="/knowledge-base/manage" className="text-xs text-muted-foreground hover:text-foreground">
                  All
                </Link>
              </CardHeader>
              <CardContent className="space-y-2">
                {recentSummaries.length > 0 ? (
                  recentSummaries.map((s) => (
                    <Link
                      key={s.id}
                      href={`/knowledge-base/view/${s.id}`}
                      className="block p-2.5 rounded-lg hover:bg-muted/70 transition-colors border border-transparent hover:border-border text-xs"
                    >
                      <p className="font-semibold text-foreground truncate">{s.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {s.generatedContent.slice(0, 50)}...
                      </p>
                    </Link>
                  ))
                ) : (
                  <p className="text-xs text-muted-foreground py-4 text-center">No summaries saved yet.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </ClientAuthGuard>
  );
}

