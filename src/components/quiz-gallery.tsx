"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Brain,
  Plus,
  Trash2,
  Play,
  Sparkles,
  BookOpen,
  Search,
  ArrowLeft,
  Loader2,
  FileText,
  Calendar,
  Layers,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import dynamic from "next/dynamic";
import {
  db,
  getCurrentUserId,
  migrateLegacyLocalStorage,
  type QuizRecord,
} from "@/lib/db";
import { deleteQuiz, saveQuiz } from "@/lib/db/quizzes";
import {
  getKnowledgeBaseItems,
  type KnowledgeBaseItem,
} from "@/lib/knowledge-base-store";
import { generateQuizSessionFromKBItem } from "@/app/actions";
import { format } from "date-fns";

const ContentUploader = dynamic(
  () => import("@/components/content-uploader").then((m) => m.ContentUploader),
  { ssr: false }
);

export function QuizGallery({
  creating: initialCreating,
  topic,
}: {
  creating: boolean;
  topic?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [quizzes, setQuizzes] = useState<QuizRecord[]>([]);
  const [summaries, setSummaries] = useState<KnowledgeBaseItem[]>([]);
  const [isCreating, setIsCreating] = useState(initialCreating || !!topic);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingQuizzes, setIsLoadingQuizzes] = useState(true);
  const [isGeneratingFromSummaryId, setIsGeneratingFromSummaryId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      await migrateLegacyLocalStorage();
      const userId = getCurrentUserId();
      const [quizRecords, kbItems] = await Promise.all([
        db.quizzes.where("userId").equals(userId).reverse().sortBy("createdAt"),
        getKnowledgeBaseItems(),
      ]);
      setQuizzes(quizRecords);
      setSummaries(kbItems);
    } catch (err) {
      console.error("Failed to load quizzes:", err);
    } finally {
      setIsLoadingQuizzes(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDelete = async (quizId: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete the quiz "${title}"?`)) return;
    try {
      await deleteQuiz(quizId);
      toast({
        title: "Quiz Deleted",
        description: `"${title}" has been removed from your library.`,
      });
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      window.dispatchEvent(new CustomEvent("studyai_activity_updated"));
    } catch {
      toast({
        title: "Error",
        description: "Could not delete quiz.",
        variant: "destructive",
      });
    }
  };

  const handleGenerateFromSummary = async (item: KnowledgeBaseItem) => {
    try {
      setIsGeneratingFromSummaryId(item.id);
      toast({
        title: "Generating Quiz...",
        description: `Creating practice questions from "${item.documentName}".`,
      });

      const result = await generateQuizSessionFromKBItem({
        documentName: item.documentName,
        documentContent: item.summary || item.documentContent,
        summary: item.summary,
        mediaDataUri: item.mediaDataUri,
      });

      if ("error" in result) {
        toast({
          title: "Quiz Generation Error",
          description: result.error,
          variant: "destructive",
        });
        return;
      }

      const quizId = await saveQuiz(result);
      window.dispatchEvent(new CustomEvent("studyai_activity_updated"));

      toast({
        title: "Quiz Ready!",
        description: `Generated ${result.questions.length} questions from "${result.documentName}".`,
      });

      router.push(`/tutor?quizId=${encodeURIComponent(quizId)}`);
    } catch (err: any) {
      toast({
        title: "Generation Failed",
        description: err.message || "Failed to generate quiz from summary.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingFromSummaryId(null);
    }
  };

  const filteredQuizzes = quizzes.filter((q) =>
    q.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <section className="space-y-6 max-w-6xl mx-auto">
      {/* Top Prominent Action Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-border/70">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Brain className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight">
              Quiz Generator
            </h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Create AI-powered multiple-choice quizzes, test your knowledge, or practice with your saved quizzes.
          </p>
        </div>

        {/* The prominent button above all */}
        <div className="flex items-center gap-3">
          {isCreating ? (
            <Button
              variant="outline"
              onClick={() => setIsCreating(false)}
              className="font-semibold shadow-xs"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> View Saved Quizzes
            </Button>
          ) : (
            <Button
              onClick={() => setIsCreating(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md px-5"
            >
              <Plus className="w-4 h-4 mr-2" /> Create Quiz
            </Button>
          )}
        </div>
      </header>

      {/* Creation Mode */}
      {isCreating ? (
        <div className="space-y-6">
          <Tabs defaultValue={topic ? "upload" : "summaries"} className="w-full">
            <TabsList className="grid w-full grid-cols-2 max-w-md">
              <TabsTrigger value="summaries" className="flex items-center gap-2">
                <FileText className="w-4 h-4" /> From Saved Summaries
              </TabsTrigger>
              <TabsTrigger value="upload" className="flex items-center gap-2">
                <Plus className="w-4 h-4" /> Upload Notes / File
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: From Saved AI Summaries */}
            <TabsContent value="summaries" className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground font-headline">
                    Select a Saved Summary to Generate a Quiz
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Choose a summary saved on this device to create practice questions.
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm" className="text-xs text-primary">
                  <Link href="/knowledge-base/manage">Manage Summaries &rarr;</Link>
                </Button>
              </div>

              {summaries.length === 0 ? (
                <div className="text-center py-12 bg-card border rounded-2xl p-6 space-y-3">
                  <FileText className="w-10 h-10 text-muted-foreground mx-auto" />
                  <p className="text-sm font-semibold text-foreground">No saved summaries found</p>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    You haven&apos;t saved any AI summaries yet. You can upload a document directly in the other tab or visit AI Summaries.
                  </p>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/knowledge-base/new">+ Create New Summary</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {summaries.map((item) => (
                    <Card
                      key={item.id}
                      className="hover:border-primary/60 transition-all shadow-xs flex flex-col justify-between"
                    >
                      <CardHeader className="p-4 pb-2">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                          <span className="font-semibold uppercase tracking-wider text-secondary">
                            Saved Summary
                          </span>
                          <span>
                            {format(new Date(item.updatedAt || item.createdAt), "MMM d, yyyy")}
                          </span>
                        </div>
                        <CardTitle className="text-base font-bold font-headline mt-1 line-clamp-1">
                          {item.documentName}
                        </CardTitle>
                        <CardDescription className="text-xs line-clamp-3 mt-1">
                          {item.summary}
                        </CardDescription>
                      </CardHeader>
                      <CardFooter className="p-4 pt-3 border-t flex items-center justify-between">
                        <Button asChild variant="ghost" size="sm" className="h-8 text-xs px-2">
                          <Link href={`/knowledge-base/view/${item.id}`}>View Notes</Link>
                        </Button>
                        <Button
                          size="sm"
                          disabled={isGeneratingFromSummaryId !== null}
                          onClick={() => handleGenerateFromSummary(item)}
                          className="h-8 text-xs bg-primary text-primary-foreground font-semibold"
                        >
                          {isGeneratingFromSummaryId === item.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                              Generating...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                              Generate Quiz
                            </>
                          )}
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Tab 2: Upload Documents / Notes */}
            <TabsContent value="upload" className="mt-6">
              <ContentUploader topic={topic} />
            </TabsContent>
          </Tabs>
        </div>
      ) : (
        /* Saved Quizzes Gallery Mode */
        <div className="space-y-6">
          {/* Search bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                placeholder="Search saved quizzes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs bg-background"
              />
            </div>
            <div className="text-xs text-muted-foreground">
              {quizzes.length} {quizzes.length === 1 ? "Quiz" : "Quizzes"} Stored Locally
            </div>
          </div>

          {isLoadingQuizzes ? (
            <div className="py-16 flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filteredQuizzes.length === 0 ? (
            <div className="text-center py-16 bg-card border rounded-3xl p-8 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Brain className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold font-headline text-foreground">
                  {searchQuery ? `No quizzes matching "${searchQuery}"` : "No Saved Quizzes Yet"}
                </h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Click the &quot;Create Quiz&quot; button above to generate practice questions from your documents or saved summaries.
                </p>
              </div>
              <Button
                onClick={() => setIsCreating(true)}
                className="bg-primary text-primary-foreground font-semibold"
              >
                <Plus className="w-4 h-4 mr-2" /> Create Your First Quiz
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredQuizzes.map((q) => (
                <Card
                  key={q.id}
                  className="hover:border-primary/60 transition-all duration-200 shadow-xs flex flex-col justify-between group"
                >
                  <CardHeader className="p-5 pb-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary">
                        <Brain className="w-3.5 h-3.5" />
                        {q.questionCount ?? 0} Questions
                      </span>
                      <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(q.createdAt), "MMM d, yyyy")}
                      </span>
                    </div>

                    <CardTitle className="text-lg font-bold font-headline mt-2 text-foreground line-clamp-2">
                      {q.title}
                    </CardTitle>

                    {q.configuration?.summary && (
                      <CardDescription className="text-xs text-muted-foreground line-clamp-2 mt-1">
                        {q.configuration.summary}
                      </CardDescription>
                    )}
                  </CardHeader>

                  <CardFooter className="p-5 pt-3 border-t border-border/50 flex items-center justify-between gap-2">
                    <Button
                      asChild
                      size="sm"
                      className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold flex-1 h-8 text-xs"
                    >
                      <Link href={`/tutor?quizId=${encodeURIComponent(q.id)}`}>
                        <Play className="w-3.5 h-3.5 mr-1.5 fill-current" /> Take Quiz
                      </Link>
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => handleDelete(q.id, q.title, e)}
                      title="Delete quiz"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

