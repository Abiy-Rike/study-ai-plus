"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
import { useToast } from "@/hooks/use-toast";
import {
  FolderKanban,
  PlusCircle,
  FileText,
  Search,
  Eye,
  Edit,
  Trash2,
  Brain,
  Layers,
  MessageCircleQuestion,
  Loader2,
  Download,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  db,
  getCurrentUserId,
  migrateLegacyLocalStorage,
  type SummaryRecord,
} from "@/lib/db";
import { format } from "date-fns";

export default function ManageSummariesPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [summaries, setSummaries] = useState<SummaryRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const loadSummaries = useCallback(async () => {
    try {
      await migrateLegacyLocalStorage();
      const userId = getCurrentUserId();
      const list = await db.summaries.where("userId").equals(userId).reverse().sortBy("updatedAt");
      setSummaries(list);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummaries();
  }, [loadSummaries]);

  const handleDelete = async (id: string) => {
    try {
      await db.summaries.delete(id);
      toast({ title: "Summary removed" });
      loadSummaries();
      window.dispatchEvent(new CustomEvent("studyai_activity_updated"));
    } catch (err) {
      console.error(err);
    }
  };

  const handleConvertToQuiz = (item: SummaryRecord) => {
    sessionStorage.setItem("quizSourceNotes", item.editedContent || item.generatedContent || "");
    sessionStorage.setItem("quizSourceTopic", item.title);
    router.push(`/quiz-session/new?topic=${encodeURIComponent(item.title)}`);
  };

  const handleConvertToFlashcards = (item: SummaryRecord) => {
    sessionStorage.setItem("flashcardsSourceNotes", item.editedContent || item.generatedContent || "");
    sessionStorage.setItem("flashcardsSourceTopic", item.title);
    router.push(`/flashcards?topic=${encodeURIComponent(item.title)}`);
  };

  const filtered = summaries.filter(
    (s) =>
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.generatedContent && s.generatedContent.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.subject && s.subject.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
            <FolderKanban className="w-8 h-8 text-primary" />
            <span>AI Summaries & Knowledge Base</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse, search, edit, and convert your saved summaries into quizzes and flashcards.
          </p>
        </div>

        <Button asChild className="bg-primary text-primary-foreground font-semibold shadow-sm shrink-0">
          <Link href="/knowledge-base/new">
            <PlusCircle className="w-4 h-4 mr-2" />
            New Summary / Upload
          </Link>
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative flex items-center max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none" />
        <Input
          placeholder="Search saved summaries..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-10 bg-background"
        />
      </div>

      {/* Summaries Grid */}
      {isLoading ? (
        <div className="py-20 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-card border rounded-3xl p-8 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <FileText className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold font-headline text-foreground">
              {searchQuery ? `No summaries matching "${searchQuery}"` : "No Summaries Saved Yet"}
            </h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              Upload study PDFs, paste lecture notes, or record audio to generate structured AI summaries.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/knowledge-base/new">+ Upload New Content</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <Card
              key={item.id}
              className="hover:shadow-lg transition-all duration-300 border-border/80 hover:border-primary/50 flex flex-col justify-between"
            >
              <CardHeader className="space-y-2 pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-secondary/10 text-secondary">
                    {item.summaryType || "Summary"}
                  </span>
                  <span className="text-xs text-muted-foreground font-mono">
                    {format(new Date(item.updatedAt || item.createdAt), "MMM d, yyyy")}
                  </span>
                </div>
                <CardTitle className="text-lg font-headline font-bold text-foreground truncate">
                  {item.title}
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground line-clamp-3">
                  {item.editedContent || item.generatedContent}
                </CardDescription>
              </CardHeader>

              <div className="px-6 pb-2 flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleConvertToQuiz(item)}
                  className="flex-1 h-7 text-[11px] text-primary border-primary/20 hover:bg-primary/10 font-medium"
                >
                  <Brain className="w-3 h-3 mr-1" /> Generate Quiz
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleConvertToFlashcards(item)}
                  className="flex-1 h-7 text-[11px] text-secondary border-secondary/20 hover:bg-secondary/10 font-medium"
                >
                  <Layers className="w-3 h-3 mr-1" /> Flashcards
                </Button>
              </div>

              <CardFooter className="pt-3 border-t border-border/40 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                    <Link href={`/knowledge-base/view/${item.id}`}>
                      <Eye className="w-3.5 h-3.5 mr-1" /> View
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                    <Link href={`/knowledge-base/edit/${item.id}`}>
                      <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                    </Link>
                  </Button>
                </div>

                <div className="flex items-center gap-1">
                  <Button asChild variant="ghost" size="icon" className="h-8 w-8 text-secondary" title="Chat with Mr Know">
                    <Link href={`/ask-mr-know/chat?kbId=${item.id}`}>
                      <MessageCircleQuestion className="w-4 h-4" />
                    </Link>
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Summary?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete &quot;{item.title}&quot;? This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(item.id)} className="bg-destructive text-destructive-foreground">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
