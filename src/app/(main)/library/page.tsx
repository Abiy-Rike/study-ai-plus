"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BookOpen,
  Search,
  Layers,
  Brain,
  FileText,
  FolderKanban,
  ArrowRight,
  Loader2,
  Calendar,
} from "lucide-react";
import {
  db,
  getCurrentUserId,
  type FlashcardDeck,
  type QuizRecord,
  type SummaryRecord,
  type StudyNote,
  type CodeArtifact,
  type ChatSession,
} from "@/lib/db";
import { searchLibrary } from "@/lib/db/repository";
import { format } from "date-fns";

export default function LearningLibraryPage() {
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [results, setResults] = useState<{
    decks: FlashcardDeck[];
    quizzes: QuizRecord[];
    summaries: SummaryRecord[];
    notes: StudyNote[];
    codeArtifacts: CodeArtifact[];
    chats: ChatSession[];
  }>({ decks: [], quizzes: [], summaries: [], notes: [], codeArtifacts: [], chats: [] });
  const [isLoading, setIsLoading] = useState(true);

  const fetchResources = useCallback(async (q: string) => {
    try {
      const data = await searchLibrary(q);
      setResults(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchResources(query);
  }, [fetchResources, query]);

  const totalCount =
    results.decks.length +
    results.quizzes.length +
    results.summaries.length +
    results.notes.length +
    results.codeArtifacts.length +
    results.chats.length;

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
            <BookOpen className="w-8 h-8 text-primary" />
            <span>Central Learning Library</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Browse and search all your saved educational materials stored locally in IndexedDB.
          </p>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative flex items-center max-w-lg">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 pointer-events-none" />
        <Input
          placeholder="Search flashcards, quizzes, notes, summaries..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9 h-11 bg-background text-sm rounded-xl"
        />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/70 p-1 rounded-xl">
          <TabsTrigger value="all" className="rounded-lg text-xs font-semibold px-4">
            All ({totalCount})
          </TabsTrigger>
          <TabsTrigger value="flashcards" className="rounded-lg text-xs font-semibold px-4">
            Flashcards ({results.decks.length})
          </TabsTrigger>
          <TabsTrigger value="quizzes" className="rounded-lg text-xs font-semibold px-4">
            Quizzes ({results.quizzes.length})
          </TabsTrigger>
          <TabsTrigger value="summaries" className="rounded-lg text-xs font-semibold px-4">
            Summaries ({results.summaries.length})
          </TabsTrigger>
          <TabsTrigger value="notes" className="rounded-lg text-xs font-semibold px-4">
            Notes ({results.notes.length})
          </TabsTrigger>
          <TabsTrigger value="code" className="rounded-lg text-xs font-semibold px-4">
            Code ({results.codeArtifacts.length})
          </TabsTrigger>
          <TabsTrigger value="chats" className="rounded-lg text-xs font-semibold px-4">
            AI Chats ({results.chats.length})
          </TabsTrigger>
        </TabsList>

        {isLoading ? (
          <div className="py-20 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : totalCount === 0 ? (
          <div className="text-center py-16 bg-card border rounded-3xl p-8 space-y-4">
            <BookOpen className="w-12 h-12 mx-auto text-muted-foreground/60" />
            <h3 className="text-base font-bold font-headline text-foreground">
              {query ? `No items found matching "${query}"` : "Your library is empty"}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Create flashcards, complete quizzes, or save notes to build your academic library.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Flashcard Section */}
            {(activeTab === "all" || activeTab === "flashcards") && results.decks.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Layers className="w-4 h-4" />
                  <span>Flashcard Decks ({results.decks.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.decks.map((deck) => (
                    <Link
                      key={deck.id}
                      href={`/flashcards/session?deckId=${deck.id}`}
                      className="p-4 rounded-2xl border border-border/80 bg-card hover:border-primary/50 hover:shadow-md transition-all group block"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary">
                        {deck.subject || "General"}
                      </span>
                      <h4 className="font-headline font-bold text-base text-foreground mt-2 truncate group-hover:text-primary transition-colors">
                        {deck.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        {deck.totalCards || 10} cards • Updated {format(new Date(deck.updatedAt), "MMM d")}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Quizzes Section */}
            {(activeTab === "all" || activeTab === "quizzes") && results.quizzes.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-secondary">
                  <Brain className="w-4 h-4" />
                  <span>Quizzes ({results.quizzes.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.quizzes.map((quiz) => (
                    <Link
                      key={quiz.id}
                      href={"/tutor?quizId=" + encodeURIComponent(quiz.id)}
                      className="p-4 rounded-2xl border border-border/80 bg-card hover:border-secondary/50 hover:shadow-md transition-all group block"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary/10 text-secondary">
                        Quiz
                      </span>
                      <h4 className="font-headline font-bold text-base text-foreground mt-2 truncate group-hover:text-secondary transition-colors">
                        {quiz.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        {quiz.questionCount || 5} questions • {format(new Date(quiz.createdAt), "MMM d")}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Summaries Section */}
            {(activeTab === "all" || activeTab === "summaries") && results.summaries.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                  <FolderKanban className="w-4 h-4" />
                  <span>Summaries ({results.summaries.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.summaries.map((summary) => (
                    <Link
                      key={summary.id}
                      href={`/knowledge-base/view/${summary.id}`}
                      className="p-4 rounded-2xl border border-border/80 bg-card hover:border-accent/50 hover:shadow-md transition-all group block"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-accent/20 text-accent-foreground font-mono">
                        Summary
                      </span>
                      <h4 className="font-headline font-bold text-base text-foreground mt-2 truncate group-hover:text-primary transition-colors">
                        {summary.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {summary.editedContent || summary.generatedContent}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Notes Section */}
            {(activeTab === "all" || activeTab === "notes") && results.notes.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-secondary">
                  <FileText className="w-4 h-4" />
                  <span>Study Notes ({results.notes.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.notes.map((note) => (
                    <Link
                      key={note.id}
                      href="/notes"
                      className="p-4 rounded-2xl border border-border/80 bg-card hover:border-secondary/50 hover:shadow-md transition-all group block"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary/10 text-secondary">
                        {note.subject || "General"}
                      </span>
                      <h4 className="font-headline font-bold text-base text-foreground mt-2 truncate group-hover:text-primary transition-colors">
                        {note.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {note.content || "Empty note"}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Code Snippets Section */}
            {(activeTab === "all" || activeTab === "code") && results.codeArtifacts.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <span className="font-mono">{`</>`}</span>
                  <span>Code Snippets ({results.codeArtifacts.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.codeArtifacts.map((code) => (
                    <Link
                      key={code.id}
                      href="/code-wiz"
                      className="p-4 rounded-2xl border border-border/80 bg-card hover:border-primary/50 hover:shadow-md transition-all group block"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary">
                        {code.language || "Code"}
                      </span>
                      <h4 className="font-headline font-bold text-base text-foreground mt-2 truncate group-hover:text-primary transition-colors">
                        {code.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 font-mono">
                        {code.code.slice(0, 80)}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* AI Chats Section */}
            {(activeTab === "all" || activeTab === "chats") && results.chats.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-secondary">
                  <span>AI Tutor Conversations ({results.chats.length})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {results.chats.map((chat) => (
                    <Link
                      key={chat.id}
                      href="/ask-mr-know/chat"
                      className="p-4 rounded-2xl border border-border/80 bg-card hover:border-secondary/50 hover:shadow-md transition-all group block"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-secondary/10 text-secondary">
                        Chat Session
                      </span>
                      <h4 className="font-headline font-bold text-base text-foreground mt-2 truncate group-hover:text-secondary transition-colors">
                        {chat.title}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        Updated {format(new Date(chat.updatedAt), "MMM d, yyyy")}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Tabs>
    </div>
  );
}
