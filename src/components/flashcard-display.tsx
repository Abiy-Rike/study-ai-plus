"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCcw, ThumbsDown, Meh, ThumbsUp, Sparkles, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StudyCard {
  id?: string;
  front: string;
  back: string;
}

interface FlashcardDisplayProps {
  card: StudyCard | undefined;
  isFlipped: boolean;
  onFlip: () => void;
  currentCardNumber: number;
  totalCards: number;
  onRate?: (rating: 1 | 2 | 3 | 4) => void;
  isAnimatedMode?: boolean;
}

export function FlashcardDisplay({
  card,
  isFlipped,
  onFlip,
  currentCardNumber,
  totalCards,
  onRate,
  isAnimatedMode = true,
}: FlashcardDisplayProps) {
  // Keyboard shortcuts listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        onFlip();
      } else if (onRate && isFlipped) {
        if (e.key === "1") onRate(1);
        else if (e.key === "2") onRate(2);
        else if (e.key === "3") onRate(3);
        else if (e.key === "4") onRate(4);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onFlip, onRate, isFlipped]);

  if (!card) {
    return (
      <div className="w-full max-w-xl mx-auto h-80 rounded-2xl border border-dashed border-border flex items-center justify-center p-8 text-center text-muted-foreground">
        Loading flashcard...
      </div>
    );
  }

  const speakText = (text: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto space-y-5">
      {/* 3D Flip Card Container */}
      <div className="perspective-1000 select-none">
        <div
          onClick={onFlip}
          className={cn(
            "relative w-full h-80 sm:h-96 rounded-3xl cursor-pointer transition-transform duration-500 ease-out preserve-3d shadow-xl",
            isAnimatedMode && isFlipped && "rotate-y-180"
          )}
        >
          {/* FRONT */}
          <div
            className={cn(
              "absolute inset-0 p-8 rounded-3xl flex flex-col justify-between backface-hidden border border-border/80 bg-gradient-to-br from-card via-card to-academic-cloud/40 text-foreground",
              !isAnimatedMode && isFlipped && "hidden"
            )}
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span className="uppercase tracking-wider px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                Question / Concept
              </span>
              <button
                type="button"
                onClick={(e) => speakText(card.front, e)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
                title="Read aloud"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <div className="my-auto text-center px-4">
              <p className="text-xl sm:text-2xl font-bold font-headline leading-relaxed text-foreground">
                {card.front}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-4 border-t border-border/40">
              <span className="font-mono">Card {currentCardNumber} of {totalCards}</span>
              <span className="text-[11px] font-medium text-secondary">Click or press Space to reveal</span>
            </div>
          </div>

          {/* BACK */}
          <div
            className={cn(
              "absolute inset-0 p-8 rounded-3xl flex flex-col justify-between backface-hidden border border-secondary/30 bg-gradient-to-br from-secondary/10 via-card to-background text-foreground",
              isAnimatedMode ? "rotate-y-180" : !isFlipped && "hidden"
            )}
          >
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="uppercase tracking-wider px-2.5 py-1 rounded-full bg-secondary/20 text-secondary">
                Answer / Definition
              </span>
              <button
                type="button"
                onClick={(e) => speakText(card.back, e)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
                title="Read aloud"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <div className="my-auto text-center px-4 overflow-y-auto max-h-48">
              <p className="text-lg sm:text-xl font-medium leading-relaxed text-foreground">
                {card.back}
              </p>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-4 border-t border-border/40">
              <span className="font-mono">Card {currentCardNumber} of {totalCards}</span>
              <span className="text-[11px] text-accent font-semibold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Rate recall below
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action / Flip Controls */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          onClick={onFlip}
          variant="outline"
          size="sm"
          className="text-xs font-semibold"
        >
          <RefreshCcw className="w-3.5 h-3.5 mr-1.5" />
          {isFlipped ? "Show Question" : "Reveal Answer"}
        </Button>

        {/* SM-2 Recall Evaluation Buttons (Visible when card is flipped) */}
        {onRate && isFlipped && (
          <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-bottom-2">
            <Button
              type="button"
              size="sm"
              onClick={() => onRate(1)}
              className="bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20 hover:bg-red-500/20 text-xs px-2.5 h-8 font-semibold"
              title="Completely forgot (Key 1)"
            >
              Again (1)
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => onRate(2)}
              className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 text-xs px-2.5 h-8 font-semibold"
              title="Difficult to recall (Key 2)"
            >
              Hard (2)
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => onRate(3)}
              className="bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 text-xs px-2.5 h-8 font-semibold"
              title="Good recall (Key 3)"
            >
              Good (3)
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => onRate(4)}
              className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 text-xs px-2.5 h-8 font-semibold"
              title="Immediate recall (Key 4)"
            >
              Easy (4)
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
