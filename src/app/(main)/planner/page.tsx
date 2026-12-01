"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  CalendarCheck,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Clock,
  Flame,
  AlertCircle,
  Flag,
  Sparkles,
  Loader2,
  Calendar,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { generateStudyPlanGatewayAction } from "@/app/actions";
import {
  db,
  getCurrentUserId,
  generateUUID,
  type StudyTask,
} from "@/lib/db";
import { recordActivityEvent } from "@/lib/db/repository";
import { format } from "date-fns";

export default function StudyPlannerPage() {
  const { toast } = useToast();

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [dueDate, setDueDate] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // AI Plan Generator state
  const [isAiPlanOpen, setIsAiPlanOpen] = useState(false);
  const [aiGoal, setAiGoal] = useState("");
  const [aiSubject, setAiSubject] = useState("Biology");
  const [aiTime, setAiTime] = useState("1 hour per day");
  const [aiTargetDate, setAiTargetDate] = useState("");
  const [aiDifficulty, setAiDifficulty] = useState("intermediate");
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);

  const handleGenerateAiPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiGoal.trim()) {
      toast({ title: "Goal required", description: "Please enter your target study goal.", variant: "destructive" });
      return;
    }
    setIsGeneratingPlan(true);
    try {
      const res = await generateStudyPlanGatewayAction({
        goal: aiGoal.trim(),
        subject: aiSubject,
        timeAllocation: aiTime,
        targetDate: aiTargetDate,
        difficulty: aiDifficulty,
      });

      if (res.success && res.data) {
        const userId = getCurrentUserId();
        const plan = res.data;

        // Batch insert generated tasks into IndexedDB
        let insertedCount = 0;
        const now = Date.now();
        for (const period of plan.schedule) {
          for (let i = 0; i < period.tasks.length; i++) {
            const taskItem = period.tasks[i];
            const dueDays = taskItem.suggestedDayOffset || insertedCount + 1;
            const dueAt = new Date(now + dueDays * 86400000).toISOString();

            await db.studyTasks.put({
              id: generateUUID(),
              userId,
              subject: aiSubject,
              title: `${period.period}: ${taskItem.title}`,
              priority: taskItem.priority || "medium",
              status: "pending",
              dueAt,
              createdAt: new Date().toISOString(),
            });
            insertedCount++;
          }
        }

        toast({
          title: "AI Study Plan Created!",
          description: `Generated and scheduled ${insertedCount} academic tasks in your planner.`,
        });
        setIsAiPlanOpen(false);
        setAiGoal("");
        loadTasks();
      } else {
        toast({
          title: "Could Not Generate Plan",
          description: res.error || "Please check your Gemini connection and try again.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const loadTasks = useCallback(async () => {
    try {
      const userId = getCurrentUserId();
      const list = await db.studyTasks.where("userId").equals(userId).reverse().sortBy("createdAt");
      setTasks(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const userId = getCurrentUserId();
      const newTask: StudyTask = {
        id: generateUUID(),
        userId,
        title: title.trim(),
        subject: subject.trim() || "General",
        priority,
        status: "pending",
        dueAt: dueDate ? new Date(dueDate).toISOString() : undefined,
        createdAt: new Date().toISOString(),
      };

      await db.studyTasks.put(newTask);
      toast({ title: "Task added to planner" });
      setTitle("");
      setSubject("");
      setDueDate("");
      setIsAdding(false);
      loadTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTask = async (task: StudyTask) => {
    const newStatus = task.status === "completed" ? "pending" : "completed";
    try {
      await db.studyTasks.update(task.id, {
        status: newStatus,
        completedAt: newStatus === "completed" ? new Date().toISOString() : undefined,
      });

      if (newStatus === "completed") {
        await recordActivityEvent("study_task_completed", task.id, { title: task.title });
        toast({ title: "Task completed! Great job!" });
      }

      loadTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await db.studyTasks.delete(id);
      loadTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (filter === "pending") return t.status !== "completed";
    if (filter === "completed") return t.status === "completed";
    return true;
  });

  const completedCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
            <CalendarCheck className="w-8 h-8 text-primary" />
            <span>Study Planner & Goals</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Organize academic priorities, assignment deadlines, and exam revision milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsAiPlanOpen(true)}
            className="text-xs text-secondary border-secondary/30 hover:bg-secondary/10 shrink-0 font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-accent" /> AI Plan Generator
          </Button>
          <Button
            onClick={() => setIsAdding(!isAdding)}
            className="bg-primary text-primary-foreground font-semibold shadow-sm shrink-0 text-xs"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Add Study Goal
          </Button>
        </div>
      </div>

      {/* Add Task Box */}
      {isAdding && (
        <Card className="border shadow-md rounded-2xl bg-card animate-in fade-in slide-in-from-top-2">
          <form onSubmit={handleAddTask}>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-headline font-bold">New Study Goal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="task-title" className="text-xs font-semibold">Goal / Task Title</Label>
                <Input
                  id="task-title"
                  placeholder="e.g. Read Chapters 4-6 of Biology, Practice 20 Calculus Questions"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-10"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Subject</Label>
                  <Input
                    placeholder="e.g. Math, History"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Priority</Label>
                  <Select value={priority} onValueChange={(val: any) => setPriority(val)}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low Priority</SelectItem>
                      <SelectItem value="medium">Medium Priority</SelectItem>
                      <SelectItem value="high">High Priority</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Target Due Date</Label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </CardContent>
            <CardFooter className="pt-2 border-t border-border flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setIsAdding(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="bg-primary text-primary-foreground font-semibold">
                Save Goal
              </Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 bg-muted/60 p-1 rounded-xl">
          <Button
            type="button"
            variant={filter === "all" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("all")}
            className="text-xs h-8 rounded-lg"
          >
            All ({tasks.length})
          </Button>
          <Button
            type="button"
            variant={filter === "pending" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("pending")}
            className="text-xs h-8 rounded-lg"
          >
            Pending ({tasks.length - completedCount})
          </Button>
          <Button
            type="button"
            variant={filter === "completed" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setFilter("completed")}
            className="text-xs h-8 rounded-lg"
          >
            Completed ({completedCount})
          </Button>
        </div>

        <span className="text-xs text-muted-foreground font-medium">
          {completedCount} of {tasks.length} goals achieved
        </span>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="py-16 text-center border rounded-3xl bg-card space-y-2">
            <CalendarCheck className="w-12 h-12 mx-auto text-muted-foreground/60" />
            <p className="text-sm font-semibold text-foreground">No study goals in this view</p>
            <p className="text-xs text-muted-foreground">Click &quot;Add Study Goal&quot; above to plan your learning session.</p>
          </div>
        ) : (
          filteredTasks.map((t) => {
            const isCompleted = t.status === "completed";
            return (
              <div
                key={t.id}
                className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                  isCompleted
                    ? "bg-muted/30 border-border/60 opacity-75"
                    : "bg-card border-border hover:border-primary/40 shadow-xs"
                }`}
              >
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleTask(t)}
                    className="text-muted-foreground hover:text-primary transition-colors shrink-0"
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5 text-muted-foreground" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isCompleted ? "line-through text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      {t.title}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span className="font-medium text-secondary">{t.subject || "General"}</span>
                      {t.dueAt && (
                        <span className="flex items-center gap-1 font-mono text-[11px]">
                          <Clock className="w-3 h-3" />
                          Due {format(new Date(t.dueAt), "MMM d")}
                        </span>
                      )}
                      <span
                        className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          t.priority === "high"
                            ? "bg-red-500/10 text-red-600"
                            : t.priority === "medium"
                            ? "bg-amber-500/10 text-amber-600"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {t.priority}
                      </span>
                    </div>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteTask(t.id)}
                  className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })
        )}
      </div>

      {/* AI Study Plan Modal */}
      <Dialog open={isAiPlanOpen} onOpenChange={setIsAiPlanOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleGenerateAiPlan}>
            <DialogHeader>
              <DialogTitle className="text-xl font-headline font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-accent" />
                <span>AI Study Plan Generator</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Provide your exam or learning milestone. Gemini will construct a structured, achievable task schedule in your planner.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Learning Objective / Target Exam</Label>
                <Input
                  placeholder="e.g. Master Calculus Limits & Derivatives for Midterm"
                  value={aiGoal}
                  onChange={(e) => setAiGoal(e.target.value)}
                  disabled={isGeneratingPlan}
                  className="h-10 text-sm"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Subject</Label>
                  <Input
                    placeholder="e.g. Mathematics, Biology"
                    value={aiSubject}
                    onChange={(e) => setAiSubject(e.target.value)}
                    disabled={isGeneratingPlan}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Available Study Time</Label>
                  <Input
                    placeholder="e.g. 1 hour/day, 4 hrs/week"
                    value={aiTime}
                    onChange={(e) => setAiTime(e.target.value)}
                    disabled={isGeneratingPlan}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Target Completion Date</Label>
                  <Input
                    type="date"
                    value={aiTargetDate}
                    onChange={(e) => setAiTargetDate(e.target.value)}
                    disabled={isGeneratingPlan}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Difficulty</Label>
                  <Select value={aiDifficulty} onValueChange={setAiDifficulty} disabled={isGeneratingPlan}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Difficulty" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2 border-t gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setIsAiPlanOpen(false)} disabled={isGeneratingPlan}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isGeneratingPlan || !aiGoal.trim()}
                className="bg-primary text-primary-foreground font-semibold"
              >
                {isGeneratingPlan ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Constructing Plan...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2 text-accent" /> Generate & Schedule Tasks
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
