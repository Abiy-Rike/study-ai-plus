"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BarChart3,
  Clock,
  Brain,
  Layers,
  Flame,
  TrendingUp,
  BookOpen,
  Calendar,
  CheckCircle2,
  Loader2,
  Activity,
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
import { db, getCurrentUserId, type ActivityEvent } from "@/lib/db";
import { format } from "date-fns";

export default function AnalyticsPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [activityHistory, setActivityHistory] = useState<ActivityDaySummary[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [extraStats, setExtraStats] = useState({
    totalSessions: 0,
    summariesCount: 0,
    notesCount: 0,
    tasksCount: 0,
  });
  const [quizScoreTrend, setQuizScoreTrend] = useState<Array<{ name: string; score: number }>>([]);
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d" | "all">("14d" as any);
  const [isLoading, setIsLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    try {
      const data = await getDashboardAnalytics();
      setMetrics(data.metrics);
      setActivityHistory(data.activityHistory);

      const userId = getCurrentUserId();
      const [recentEvents, sessions, summaries, notes, tasks, attempts] = await Promise.all([
        db.activityEvents.where("userId").equals(userId).reverse().sortBy("timestamp").then((r) => r.slice(0, 20)),
        db.learningSessions.where("userId").equals(userId).count(),
        db.summaries.where("userId").equals(userId).count(),
        db.studyNotes.where("userId").equals(userId).count(),
        db.studyTasks.where("userId").equals(userId).filter((t) => t.status === "completed").count(),
        db.quizAttempts.where("userId").equals(userId).sortBy("completedAt"),
      ]);

      setEvents(recentEvents);
      setExtraStats({
        totalSessions: sessions,
        summariesCount: summaries,
        notesCount: notes,
        tasksCount: tasks,
      });

      // Score trend for recent attempts
      const trend = attempts.slice(-10).map((a, i) => ({
        name: `Test ${i + 1}`,
        score: a.percentage,
      }));
      setQuizScoreTrend(trend);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const getEventTitle = (e: ActivityEvent) => {
    switch (e.eventType) {
      case "quiz_submitted":
        return `Quiz Submitted: ${e.payload?.score ?? ""}/${e.payload?.totalQuestions ?? ""} (${e.payload?.percentage ?? "" }%)`;
      case "flashcard_reviewed":
        return `Flashcard Review Session`;
      case "note_created":
        return `Created Study Note: "${e.payload?.title || "Note"}"`;
      case "study_task_completed":
        return `Goal Completed: "${e.payload?.title || "Task"}"`;
      case "study_session_completed":
        return `Completed ${e.payload?.durationMinutes || 0}m focus session`;
      default:
        return e.eventType.replace(/_/g, " ");
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="pb-2 border-b border-border/60">
        <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
          <BarChart3 className="w-8 h-8 text-primary" />
          <span>Learning Analytics & Progress</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Measurable academic progress calculated directly from your local study records.
        </p>
      </div>

      {isLoading || !metrics ? (
        <div className="py-24 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Top 4 KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5 shadow-sm border-border/80 bg-card">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-semibold text-muted-foreground">Total Study Time</span>
                <Clock className="w-4 h-4 text-primary" />
              </div>
              <p className="text-3xl font-extrabold font-headline text-foreground">
                {metrics.totalStudyTimeMinutes < 60
                  ? `${metrics.totalStudyTimeMinutes}m`
                  : `${Math.floor(metrics.totalStudyTimeMinutes / 60)}h ${metrics.totalStudyTimeMinutes % 60}m`}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">Active focused learning</p>
            </Card>

            <Card className="p-5 shadow-sm border-border/80 bg-card">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-semibold text-muted-foreground">Learning Streak</span>
                <Flame className="w-4 h-4 text-accent fill-accent" />
              </div>
              <p className="text-3xl font-extrabold font-headline text-foreground">
                {metrics.learningStreakDays} <span className="text-sm font-normal text-muted-foreground">days</span>
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">Consecutive daily activity</p>
            </Card>

            <Card className="p-5 shadow-sm border-border/80 bg-card">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-semibold text-muted-foreground">Quiz Accuracy</span>
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <p className="text-3xl font-extrabold font-headline text-foreground">
                {metrics.averageQuizScore}%
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                Across {metrics.quizzesCompleted} tests taken
              </p>
            </Card>

            <Card className="p-5 shadow-sm border-border/80 bg-card">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-semibold text-muted-foreground">Flashcards Studied</span>
                <Layers className="w-4 h-4 text-secondary" />
              </div>
              <p className="text-3xl font-extrabold font-headline text-foreground">
                {metrics.flashcardsReviewed}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">
                {metrics.dueFlashcardsCount} cards due for recall
              </p>
            </Card>
          </div>

          {/* Secondary 5 Academic Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-3.5 rounded-xl border bg-card/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Study Sessions</span>
              <p className="text-xl font-bold font-headline text-foreground mt-0.5">{extraStats.totalSessions}</p>
            </div>
            <div className="p-3.5 rounded-xl border bg-card/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Summaries Saved</span>
              <p className="text-xl font-bold font-headline text-foreground mt-0.5">{extraStats.summariesCount}</p>
            </div>
            <div className="p-3.5 rounded-xl border bg-card/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Study Notes</span>
              <p className="text-xl font-bold font-headline text-foreground mt-0.5">{extraStats.notesCount}</p>
            </div>
            <div className="p-3.5 rounded-xl border bg-card/60">
              <span className="text-[11px] text-muted-foreground font-semibold">Goals Completed</span>
              <p className="text-xl font-bold font-headline text-foreground mt-0.5">{extraStats.tasksCount}</p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Activity Graph */}
            <Card className="lg:col-span-7 shadow-sm border-border/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-headline font-bold">
                  Daily Study Activity
                </CardTitle>
                <CardDescription className="text-xs">
                  Count of quizzes, card reviews, and note sessions by date
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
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
                              <div className="bg-popover border text-popover-foreground p-2.5 rounded-xl shadow-lg text-xs">
                                <p className="font-semibold">{data.date}</p>
                                <p className="text-primary mt-1">{data.count} learning activities</p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar dataKey="count" fill="hsl(var(--secondary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Quiz Score Trend */}
            <Card className="lg:col-span-5 shadow-sm border-border/80">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-headline font-bold">
                  Quiz Score Trend (%)
                </CardTitle>
                <CardDescription className="text-xs">
                  Percentage scores across your recent completed quizzes
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  {quizScoreTrend.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={quizScoreTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                        <XAxis dataKey="name" fontSize={11} stroke="#64748B" />
                        <YAxis domain={[0, 100]} fontSize={11} stroke="#64748B" />
                        <Tooltip />
                        <Bar dataKey="score" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                      Complete quizzes to see your score trajectory.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Activity Log */}
          <Card className="shadow-sm border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-headline font-bold flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary" />
                <span>Recent Learning Event Log</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Verifiable activity events stored in your local IndexedDB log
              </CardDescription>
            </CardHeader>
            <CardContent>
              {events.length === 0 ? (
                <p className="text-xs text-muted-foreground py-8 text-center">
                  No activity events logged yet. Complete a quiz or review flashcards to populate the log.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {events.map((e) => (
                    <div
                      key={e.id}
                      className="p-3 rounded-xl border border-border/70 bg-muted/20 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                        <span className="font-medium text-foreground">{getEventTitle(e)}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {format(new Date(e.timestamp), "MMM d, HH:mm")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
