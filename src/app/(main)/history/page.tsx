"use client";

import { useEffect, useState, useCallback } from "react";
import { DocumentHistoryCard } from "@/components/document-history-card";
import { getLearningHistory, type HistoryItem } from "@/lib/session-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Link from "next/link";
import {
  BookOpenCheck,
  History as HistoryIcon,
  Home,
  Search,
  Brain,
  Layers,
  FileText,
  CalendarCheck,
  Clock,
  Sparkles,
  Filter,
  Trash2,
} from "lucide-react";
import { db, getCurrentUserId, migrateLegacyLocalStorage, type ActivityEvent } from "@/lib/db";
import { format } from "date-fns";

const ClientAuthGuard = ({ children }: { children: React.ReactNode }) => {
  const [isVerified, setIsVerified] = useState(false);
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!localStorage.getItem("isLoggedIn")) {
        window.location.href = "/login";
      } else {
        setIsVerified(true);
      }
    }
  }, []);
  if (!isVerified) return null;
  return <>{children}</>;
};

export default function HistoryPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [activeTab, setActiveTab] = useState("quizzes");
  const [searchQuery, setSearchQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<"all" | "today" | "week" | "month">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(true);

  const loadAllHistory = useCallback(async () => {
    try {
      await migrateLegacyLocalStorage();
      const userId = getCurrentUserId();

      // 1. Fetch Legacy Quiz History
      const legacyItems = getLearningHistory();

      // 2. Fetch IndexedDB Quiz Attempts
      const attempts = await db.quizAttempts.where("userId").equals(userId).reverse().sortBy("completedAt");
      const idbItems: HistoryItem[] = [];

      for (const att of attempts) {
        if (att.status !== "completed") continue;
        const quiz = await db.quizzes.get(att.quizId);
        const allQuestions = await db.quizQuestions.where("quizId").equals(att.quizId).sortBy("position");
        const questions = att.questionPositions ? allQuestions.filter(q => att.questionPositions!.includes(q.position)) : allQuestions;
        if (quiz && questions.length > 0) {
          idbItems.push({
            id: att.id,
            documentName: quiz.title,
            summary: `Completed in ${Math.floor((att.durationSeconds || 0) / 60)}m ${(att.durationSeconds || 0) % 60}s. Final score: ${att.score}/${att.totalQuestions} (${att.percentage}%).`,
            documentContent: "",
            questions: questions.map((q) => ({
              question: q.prompt,
              options: q.options,
              answer: typeof q.correctAnswer === "number" ? q.correctAnswer : 0,
              explanation: q.explanation,
            })),
            userAnswers: questions.map(q => {
              const answer = att.answers[q.id] ?? att.answers[q.position];
              return answer === undefined ? null : Number(answer);
            }),
            score: att.score,
            completedAt: att.completedAt || att.startedAt,
          });
        }
      }

      // Merge avoiding duplicate IDs
      const combined = [...idbItems];
      for (const leg of legacyItems) {
        if (!combined.some((c) => c.documentName === leg.documentName && Math.abs(new Date(c.completedAt).getTime() - new Date(leg.completedAt).getTime()) < 60000)) {
          combined.push(leg);
        }
      }

      setHistory(combined);

      // 3. Fetch Chronological Activity Events
      const allEvents = await db.activityEvents.where("userId").equals(userId).reverse().sortBy("timestamp");
      setEvents(allEvents);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllHistory();
  }, [loadAllHistory]);

  const handleDeleteAttempt = async (id: string) => {
    try {
      await db.quizAttempts.delete(id);
      loadAllHistory();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredHistory = history.filter((h) =>
    h.documentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    h.summary.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Activity filter logic
  const filteredEvents = events.filter((e) => {
    if (typeFilter !== "all" && !e.eventType.includes(typeFilter)) return false;

    if (timeFilter === "today") {
      const today = new Date().toISOString().split("T")[0];
      return e.timestamp.startsWith(today);
    }
    if (timeFilter === "week") {
      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      return e.timestamp >= weekAgo;
    }
    if (timeFilter === "month") {
      const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString();
      return e.timestamp >= monthAgo;
    }
    return true;
  });

  const getEventBadge = (type: string) => {
    if (type.includes("quiz")) return { label: "Quiz", color: "bg-secondary/15 text-secondary" };
    if (type.includes("flashcard")) return { label: "Flashcards", color: "bg-primary/15 text-primary" };
    if (type.includes("note")) return { label: "Note", color: "bg-amber-500/15 text-amber-700 dark:text-amber-400" };
    if (type.includes("task")) return { label: "Goal", color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" };
    return { label: "Study", color: "bg-muted text-muted-foreground" };
  };

  return (
    <ClientAuthGuard>
      <div className="max-w-4xl mx-auto space-y-8 pb-12">
        <div className="flex flex-col items-center text-center space-y-3 pb-2 border-b border-border/60">
          <div className="p-3 rounded-2xl bg-primary/10 text-primary">
            <HistoryIcon className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight">
            Completed Quizzes
          </h1>
          <p className="text-sm text-muted-foreground max-w-md">
            Review past test attempts, mistake explanations, and your chronological academic timeline.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <TabsList className="bg-muted/70 p-1 rounded-xl">
              <TabsTrigger value="quizzes" className="rounded-lg text-xs font-semibold px-4">
                <Brain className="w-3.5 h-3.5 mr-1.5" /> Completed Quizzes ({filteredHistory.length})
              </TabsTrigger>
              <TabsTrigger value="timeline" className="rounded-lg text-xs font-semibold px-4">
                <Clock className="w-3.5 h-3.5 mr-1.5" /> Activity Timeline ({filteredEvents.length})
              </TabsTrigger>
            </TabsList>

            {activeTab === "quizzes" && (
              <div className="relative flex items-center w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 pointer-events-none" />
                <Input
                  placeholder="Search quizzes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-9 bg-background rounded-lg text-xs"
                />
              </div>
            )}
          </div>

          {/* TAB 1: Quiz History */}
          <TabsContent value="quizzes" className="space-y-6">
            {isLoading ? (
              <div className="py-20 text-center space-y-2">
                <p className="text-sm text-muted-foreground">Loading quiz records...</p>
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="text-center py-16 bg-card border rounded-3xl p-8 space-y-4">
                <BookOpenCheck className="mx-auto h-16 w-16 text-muted-foreground/60" />
                <h3 className="text-lg font-bold font-headline text-foreground">
                  {searchQuery ? `No records matching "${searchQuery}"` : "No Quiz Attempts Recorded Yet"}
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Take a practice quiz or upload notes to test your mastery and record attempts here.
                </p>
                <Button asChild className="bg-primary text-primary-foreground font-semibold">
                  <Link href="/quiz-session/new">
                    <Brain className="w-4 h-4 mr-2" /> Start Practice Quiz
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-6">
                {filteredHistory.map((item) => (
                  <div key={item.id} className="relative group">
                    <DocumentHistoryCard item={item} />
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: Activity Timeline (FEATURE 11) */}
          <TabsContent value="timeline" className="space-y-6">
            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-card border text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-muted-foreground">Date:</span>
                {(["all", "today", "week", "month"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimeFilter(t)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      timeFilter === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {t === "all" ? "All Time" : t === "today" ? "Today" : t === "week" ? "This Week" : "This Month"}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-semibold text-muted-foreground">Type:</span>
                {[
                  { id: "all", label: "All" },
                  { id: "quiz", label: "Quizzes" },
                  { id: "flashcard", label: "Flashcards" },
                  { id: "note", label: "Notes" },
                  { id: "task", label: "Goals" },
                ].map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setTypeFilter(type.id)}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      typeFilter === type.id ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Timeline Stream */}
            {filteredEvents.length === 0 ? (
              <div className="p-12 text-center bg-card border rounded-2xl text-xs text-muted-foreground">
                No activity events matching your current filter.
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {filteredEvents.map((evt) => {
                  const badge = getEventBadge(evt.eventType);
                  return (
                    <div key={evt.id} className="relative flex items-start gap-3">
                      <div className="absolute -left-6 top-1 w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-background" />
                      <div className="flex-1 p-3 rounded-xl bg-card border shadow-2xs flex items-center justify-between gap-4 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${badge.color}`}>
                              {badge.label}
                            </span>
                            <span className="font-semibold text-foreground">
                              {evt.payload?.title || evt.eventType.replace(/_/g, " ")}
                            </span>
                          </div>
                          {evt.payload?.score !== undefined && (
                            <p className="text-muted-foreground text-[11px]">
                              Result: {evt.payload.score}/{evt.payload.totalQuestions} ({evt.payload.percentage}%)
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                          {format(new Date(evt.timestamp), "MMM d, h:mm a")}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </ClientAuthGuard>
  );
}

