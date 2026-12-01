"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { searchLibrary } from "@/lib/db/repository";
import { Search, Layers, Brain, FileText, DatabaseZap, ArrowRight, Loader2 } from "lucide-react";
import type { FlashcardDeck, QuizRecord, SummaryRecord, StudyNote } from "@/lib/db";

interface GlobalSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearchDialog({ open, onOpenChange }: GlobalSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{
    decks: FlashcardDeck[];
    quizzes: QuizRecord[];
    summaries: SummaryRecord[];
    notes: StudyNote[];
  }>({ decks: [], quizzes: [], summaries: [], notes: [] });
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    handleSearch("");
  }, [open]);

  const handleSearch = async (q: string) => {
    setIsSearching(true);
    try {
      const res = await searchLibrary(q);
      setResults(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleNavigate = (path: string) => {
    onOpenChange(false);
    router.push(path);
  };

  const totalResults =
    results.decks.length +
    results.quizzes.length +
    results.summaries.length +
    results.notes.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 overflow-hidden rounded-2xl shadow-2xl border">
        <DialogHeader className="p-4 border-b border-border bg-muted/30">
          <div className="relative flex items-center">
            <Search className="w-5 h-5 text-muted-foreground absolute left-3 pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                handleSearch(e.target.value);
              }}
              placeholder="Search flashcards, quizzes, notes, summaries..."
              className="pl-10 h-11 bg-background border-none focus-visible:ring-0 text-base"
              autoFocus
            />
            {isSearching && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground absolute right-3" />}
          </div>
        </DialogHeader>

        <div className="max-h-[380px] overflow-y-auto p-4 space-y-4">
          {totalResults === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {query ? `No learning resources matching "${query}"` : "Type to search your local learning library."}
            </div>
          ) : (
            <>
              {/* Decks */}
              {results.decks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-primary" />
                    <span>Flashcard Decks ({results.decks.length})</span>
                  </div>
                  {results.decks.slice(0, 3).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => handleNavigate("/flashcards")}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-muted/70 flex items-center justify-between text-sm transition-colors group"
                    >
                      <span className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {d.title}
                      </span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}

              {/* Quizzes */}
              {results.quizzes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-accent" />
                    <span>Quizzes ({results.quizzes.length})</span>
                  </div>
                  {results.quizzes.slice(0, 3).map((q) => (
                    <button
                      key={q.id}
                      onClick={() => handleNavigate("/tutor?quizId=" + encodeURIComponent(q.id))}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-muted/70 flex items-center justify-between text-sm transition-colors group"
                    >
                      <span className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {q.title}
                      </span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}

              {/* Summaries */}
              {results.summaries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 flex items-center gap-1.5">
                    <DatabaseZap className="w-3.5 h-3.5 text-secondary" />
                    <span>Summaries ({results.summaries.length})</span>
                  </div>
                  {results.summaries.slice(0, 3).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleNavigate("/knowledge-base/manage")}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-muted/70 flex items-center justify-between text-sm transition-colors group"
                    >
                      <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate max-w-[80%]">
                        {s.title}
                      </span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}

              {/* Notes */}
              {results.notes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-secondary" />
                    <span>Study Notes ({results.notes.length})</span>
                  </div>
                  {results.notes.slice(0, 3).map((n) => (
                    <button
                      key={n.id}
                      onClick={() => handleNavigate("/notes")}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-muted/70 flex items-center justify-between text-sm transition-colors group"
                    >
                      <span className="font-medium text-foreground group-hover:text-primary transition-colors truncate max-w-[80%]">
                        {n.title}
                      </span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-3 bg-muted/40 border-t border-border flex items-center justify-between text-xs text-muted-foreground px-4">
          <span>Search your local-first IndexedDB database</span>
          <span className="font-mono text-[10px] bg-background border px-1.5 py-0.5 rounded">ESC to close</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
