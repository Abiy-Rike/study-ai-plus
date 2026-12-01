"use client";

import { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Layers,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Clock,
  Eye,
} from "lucide-react";
import { FlashcardDisplay, type StudyCard } from "@/components/flashcard-display";
import {
  db,
  getCurrentUserId,
  generateUUID,
  type FlashcardDeck,
  type FlashcardItem,
} from "@/lib/db";
import { calculateSM2, isCardDue } from "@/lib/db/spaced-repetition";
import { recordActivityEvent, logStudySession } from "@/lib/db/repository";
import { getActiveFlashcardSession } from "@/lib/session-store";
import confetti from "canvas-confetti";

function FlashcardStudySessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dueOnly = searchParams.get("review") === "due";
  const deckId = searchParams.get("deckId");
  const { toast } = useToast();

  const [deck, setDeck] = useState<FlashcardDeck | null>(null);
  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isAnimatedMode, setIsAnimatedMode] = useState(true);
  const [isCompleted, setIsCompleted] = useState(false);
  const reviewed = useRef(new Set<string>());
  const saving = useRef(false);
  const [isLoading, setIsLoading] = useState(true);

  // Time tracker for active study time
  const startTimeRef = useRef<number>(Date.now());

  const loadSessionCards = useCallback(async () => {
    try {
      const userId = getCurrentUserId();

      if (dueOnly) {
        const now = new Date().toISOString();
        const due = await db.flashcards.where("userId").equals(userId).filter(card => isCardDue(card, now)).sortBy("nextReviewAt");
        setCards(due);
        return;
      }
      if (deckId) {
        // Load deck and cards from IndexedDB
        const d = await db.flashcardDecks.get(deckId);
        if (d) setDeck(d);

        const cardItems = await db.flashcards.where("deckId").equals(deckId).sortBy("position");
        if (cardItems.length > 0) {
          setCards(cardItems);
          setIsLoading(false);
          return;
        }
      }

      // Fallback: check legacy activeFlashcardSession in localStorage
      const legacySession = getActiveFlashcardSession();
      if (legacySession && legacySession.flashcards && legacySession.flashcards.length > 0) {
        setDeck({
          id: "temp_deck",
          userId,
          title: legacySession.documentName || "Study Session",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        const converted: FlashcardItem[] = legacySession.flashcards.map((f, i) => ({
          id: `temp_card_${i}`,
          deckId: "temp_deck",
          userId,
          front: f.term,
          back: f.definition,
          position: i,
          createdAt: new Date().toISOString(),
        }));
        setCards(converted);
        setIsLoading(false);
        return;
      }

      // No cards found
      setCards([]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [deckId, dueOnly]);

  useEffect(() => {
    loadSessionCards();
    startTimeRef.current = Date.now();

    return () => {
      // Log active study duration on unmount
      const durationSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
      if (durationSeconds > 5) {
        logStudySession("flashcards", durationSeconds);
      }
    };
  }, [loadSessionCards]);

  const handleNext = () => {
    setIsFlipped(false);
    if (currentIndex < cards.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      triggerCompletion();
    }
  };

  const handlePrev = () => {
    setIsFlipped(false);
    if (saving.current) return;
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleShuffle = () => {
    if (saving.current || isCompleted) return;
    setIsFlipped(false);
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    toast({ title: "Cards Shuffled" });
  };

  const triggerCompletion = () => {
    setIsCompleted(true);
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ["#147D83", "#E8B85A", "#123D63", "#6B78A8"],
      });
    } catch {
      // ignore
    }
  };

  const reviewCard = async (rating?: 1 | 2 | 3 | 4) => {
    const card = cards[currentIndex];
    if (!card || saving.current || isCompleted) return;
    if (reviewed.current.has(card.id)) {
      handleNext();
      return;
    }

    saving.current = true;
    try {
      if (card.deckId !== "temp_deck") {
        const userId = getCurrentUserId();
        await db.transaction("rw", db.flashcards, db.flashcardReviews, async () => {
          const stored = await db.flashcards.get(card.id);
          if (!stored || stored.userId !== userId) throw new Error("Card is unavailable");
          const reviewedAt = new Date().toISOString();
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          const schedule = rating ? calculateSM2({ ...stored, rating }) : {
            repetitionCount: stored.repetitionCount ?? 0,
            easeFactor: stored.easeFactor ?? 2.5,
            intervalDays: stored.intervalDays || 1,
            nextReviewAt: stored.nextReviewAt && stored.nextReviewAt > reviewedAt ? stored.nextReviewAt : tomorrow.toISOString(),
          };
          await db.flashcards.update(card.id, { ...schedule, lastReviewedAt: reviewedAt });
          await db.flashcardReviews.add({
            id: generateUUID(), cardId: card.id, deckId: stored.deckId, userId, rating, reviewedAt, ...schedule,
          });
        });
        await recordActivityEvent("flashcard_reviewed", card.id, { deckId: card.deckId, rating });
      }
      reviewed.current.add(card.id);
      handleNext();
    } catch {
      toast({ title: "Review could not be saved", description: "Please try this card again.", variant: "destructive" });
    } finally {
      saving.current = false;
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center space-y-3">
        <Layers className="w-10 h-10 animate-bounce mx-auto text-primary" />
        <p className="text-sm text-muted-foreground">Preparing your flashcards...</p>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-20 space-y-4">
        <h2 className="text-xl font-bold font-headline">{dueOnly ? "All caught up" : "No cards in this deck"}</h2>
        <p className="text-sm text-muted-foreground">
          {dueOnly ? "You have no flashcards due for review." : "Generate new cards or choose a different deck from the hub."}
        </p>
        <Button asChild>
          <Link href="/flashcards">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Flashcards
          </Link>
        </Button>
      </div>
    );
  }

  const currentCard = cards[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / cards.length) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* Session Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <Button asChild variant="ghost" size="sm" className="text-xs">
          <Link href="/flashcards">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Decks
          </Link>
        </Button>

        <div className="text-center">
          <h2 className="font-headline font-bold text-base text-foreground truncate max-w-xs sm:max-w-md">
            {dueOnly ? "Due Flashcard Review" : deck?.title || "Flashcard Session"}
          </h2>
          <span className="text-xs text-muted-foreground font-mono">
            {currentIndex + 1} of {cards.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleShuffle}
            title="Shuffle cards"
            className="h-8 w-8 text-muted-foreground"
          >
            <Shuffle className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsAnimatedMode(!isAnimatedMode)}
            title={isAnimatedMode ? "Switch to accessible flat mode" : "Switch to 3D flip animation"}
            className="h-8 w-8 text-muted-foreground"
          >
            <Eye className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <Progress value={progressPercent} className="h-2 rounded-full" />

      {/* Completed State */}
      {isCompleted ? (
        <Card className="text-center py-16 px-6 space-y-6 rounded-3xl border shadow-xl bg-card">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h3 className="text-2xl font-extrabold font-headline text-foreground">
              Study Round Complete!
            </h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              You reviewed {reviewed.current.size} {reviewed.current.size === 1 ? "flashcard" : "flashcards"} in this round.
            </p>
          </div>

          <div className="flex items-center justify-center gap-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reviewed.current.clear();
                setIsCompleted(false);
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
            >
              <RotateCcw className="w-4 h-4 mr-2" /> Study Again
            </Button>
            <Button asChild className="bg-primary text-primary-foreground font-semibold">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Card Component */}
          <FlashcardDisplay
            card={{ front: currentCard.front, back: currentCard.back }}
            isFlipped={isFlipped}
            onFlip={() => setIsFlipped(!isFlipped)}
            currentCardNumber={currentIndex + 1}
            totalCards={cards.length}
            onRate={reviewCard}
            isAnimatedMode={isAnimatedMode}
          />

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrev}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Previous
            </Button>

            <span className="text-xs text-muted-foreground hidden sm:inline">
              Use keys 1-4 to rate recall when flipped
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => reviewCard()}
            >
              {currentIndex === cards.length - 1 ? "Finish Review" : "Next"} <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export default function FlashcardStudySessionPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground">Loading study session...</p>
          </div>
        </div>
      }
    >
      <FlashcardStudySessionContent />
    </Suspense>
  );
}
