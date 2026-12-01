"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { TutorSessionData, Question } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import {
  CheckCircle2,
  XCircle,
  Flag,
  Clock,
  RotateCcw,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Layers,
  Download,
  Flame,
} from "lucide-react";
import { setActiveTutorSession } from "@/lib/session-store";
import {
  db,
  getCurrentUserId,
  generateUUID,
} from "@/lib/db";
import { recordActivityEvent, logStudySession } from "@/lib/db/repository";
import { saveQuiz } from "@/lib/db/quizzes";
import confetti from "canvas-confetti";

interface InteractiveQuizProps {
  quizId?: string;
  sessionData: TutorSessionData;
}

export function InteractiveQuiz({ sessionData, quizId: savedId }: InteractiveQuizProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [questions, setQuestions] = useState<Question[]>(sessionData.questions || []);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Record<number, boolean>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Practice mode for incorrect questions only
  const [isReviewMode, setIsReviewMode] = useState(false);

  // Start timer
  useEffect(() => {
    if (!isFinished) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isFinished]);

  const currentQ = questions[currentIndex];
  const totalQuestions = questions.length;
  const answeredCount = Object.keys(userAnswers).length;
  const progressPercent = Math.round(((currentIndex + 1) / totalQuestions) * 100);

  const handleSelectOption = (optionIndex: number) => {
    setUserAnswers((prev) => ({
      ...prev,
      [currentIndex]: optionIndex,
    }));
  };

  const toggleFlag = () => {
    setFlaggedQuestions((prev) => ({
      ...prev,
      [currentIndex]: !prev[currentIndex],
    }));
  };

  // Submit and grade quiz
  const handleSubmitQuiz = useCallback(async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsFinished(true);

    // Calculate score
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (userAnswers[idx] === q.answer) {
        correctCount++;
      }
    });

    const percentage = Math.round((correctCount / totalQuestions) * 100);

    // Confetti celebration if score >= 70%
    if (percentage >= 70) {
      try {
        confetti({
          particleCount: 90,
          spread: 80,
          origin: { y: 0.6 },
          colors: ["#147D83", "#E8B85A", "#15803D"],
        });
      } catch {
        // ignore
      }
    }

    try {
      const userId = getCurrentUserId();
      const quizId = savedId || await saveQuiz(sessionData);
      const positions = questions.map(q => sessionData.questions.indexOf(q));
      // 3. Store Attempt in IndexedDB
      await db.quizAttempts.put({
        id: generateUUID(),
        quizId,
        userId,
        status: "completed",
        questionPositions: positions,
        answers: Object.fromEntries(Object.entries(userAnswers).map(([index, answer]) => [positions[Number(index)], answer])),
        score: correctCount,
        totalQuestions,
        percentage,
        startedAt: new Date(Date.now() - elapsedSeconds * 1000).toISOString(),
        completedAt: new Date().toISOString(),
        durationSeconds: elapsedSeconds,
      });

      // 4. Record Activity Event & Log Study Session Time
      await recordActivityEvent("quiz_submitted", quizId, {
        score: correctCount,
        totalQuestions,
        percentage,
      });
      await logStudySession("quiz", elapsedSeconds);

      // Clear active quiz session
      setActiveTutorSession(null);

      toast({
        title: "Quiz Completed & Saved!",
        description: `Score: ${correctCount}/${totalQuestions} (${percentage}%). Saved to your local library.`,
      });
    } catch (err) {
      console.error("Error saving quiz attempt:", err);
    }
  }, [questions, userAnswers, totalQuestions, sessionData, savedId, elapsedSeconds, toast]);

  const handleRetake = () => {
    setQuestions(sessionData.questions);
    setUserAnswers({});
    setFlaggedQuestions({});
    setCurrentIndex(0);
    setIsFinished(false);
    setElapsedSeconds(0);
    setIsReviewMode(false);
  };

  const handlePracticeIncorrect = () => {
    const incorrectOnly = questions.filter((q, idx) => userAnswers[idx] !== q.answer);
    if (incorrectOnly.length === 0) {
      toast({ title: "Perfect Score!", description: "You got all questions right!" });
      return;
    }
    setQuestions(incorrectOnly);
    setUserAnswers({});
    setFlaggedQuestions({});
    setCurrentIndex(0);
    setIsFinished(false);
    setElapsedSeconds(0);
    setIsReviewMode(true);
    toast({
      title: "Practicing Incorrect Questions",
      description: `Loaded ${incorrectOnly.length} questions you missed.`,
    });
  };

  const handleConvertToFlashcards = async () => {
    try {
      const userId = getCurrentUserId();
      const deckId = generateUUID();
      const deckTitle = `Quiz Cards: ${sessionData.documentName || "Review"}`;

      await db.flashcardDecks.put({
        id: deckId,
        userId,
        title: deckTitle,
        subject: "Quiz Review",
        totalCards: questions.length,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        await db.flashcards.put({
          id: `${deckId}_card_${i}`,
          deckId,
          userId,
          front: q.question,
          back: `${q.options[q.answer]}\n\n${q.explanation || ""}`,
          position: i,
          easeFactor: 2.5,
          intervalDays: 0,
          repetitionCount: 0,
          nextReviewAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        });
      }

      toast({
        title: "Flashcard Deck Created",
        description: `Created ${questions.length} cards from this quiz!`,
      });
      router.push(`/flashcards/session?deckId=${deckId}`);
    } catch (err) {
      console.error(err);
    }
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remaining = secs % 60;
    return `${mins}:${remaining < 10 ? "0" : ""}${remaining}`;
  };

  // RESULTS SCREEN (10.3)
  if (isFinished) {
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (userAnswers[idx] === q.answer) correctCount++;
    });
    const percentage = Math.round((correctCount / totalQuestions) * 100);

    return (
      <div className="max-w-4xl mx-auto space-y-8 pb-12">
        {/* Results Banner */}
        <Card className="rounded-3xl border shadow-xl bg-card overflow-hidden">
          <div className="p-8 text-center space-y-4 bg-gradient-to-b from-primary/10 via-background to-background">
            <span className="text-xs font-bold uppercase tracking-widest text-secondary">
              Quiz Attempt Finished
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold font-headline text-foreground">
              {sessionData.documentName || "Practice Quiz"}
            </h2>

            <div className="flex items-center justify-center gap-8 pt-2">
              <div className="text-center">
                <p className="text-xs text-muted-foreground font-semibold">Your Score</p>
                <p className="text-4xl font-extrabold font-headline text-primary mt-0.5">
                  {correctCount} / {totalQuestions}
                </p>
              </div>
              <div className="w-px h-12 bg-border" />
              <div className="text-center">
                <p className="text-xs text-muted-foreground font-semibold">Accuracy</p>
                <p
                  className={`text-4xl font-extrabold font-headline mt-0.5 ${
                    percentage >= 70 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"
                  }`}
                >
                  {percentage}%
                </p>
              </div>
              <div className="w-px h-12 bg-border" />
              <div className="text-center">
                <p className="text-xs text-muted-foreground font-semibold">Time Taken</p>
                <p className="text-4xl font-extrabold font-headline text-foreground mt-0.5 font-mono">
                  {formatTimer(elapsedSeconds)}
                </p>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <Button type="button" onClick={handleRetake} variant="outline" size="sm">
                <RotateCcw className="w-4 h-4 mr-2" /> Retake Entire Quiz
              </Button>
              {correctCount < totalQuestions && (
                <Button
                  type="button"
                  onClick={handlePracticeIncorrect}
                  variant="outline"
                  size="sm"
                  className="border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                >
                  <RotateCcw className="w-4 h-4 mr-2" /> Practice Missed Questions ({totalQuestions - correctCount})
                </Button>
              )}
              <Button type="button" onClick={handleConvertToFlashcards} variant="outline" size="sm">
                <Layers className="w-4 h-4 mr-2" /> Convert to Flashcard Deck
              </Button>
              <Button asChild size="sm" className="bg-primary text-primary-foreground font-semibold">
                <Link href="/dashboard">Back to Dashboard</Link>
              </Button>
            </div>
          </div>
        </Card>

        {/* Detailed Question Review Breakdown */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold font-headline text-foreground">
            Detailed Review & Explanations
          </h3>

          <div className="space-y-4">
            {questions.map((q, idx) => {
              const selected = userAnswers[idx];
              const isCorrect = selected === q.answer;

              return (
                <Card
                  key={idx}
                  className={`border transition-all ${
                    isCorrect
                      ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                      : "border-red-500/30 bg-red-500/[0.02]"
                  }`}
                >
                  <CardHeader className="pb-3 flex flex-row items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-1.5 rounded-full mt-0.5 shrink-0 ${
                          isCorrect ? "bg-emerald-500/15 text-emerald-600" : "bg-red-500/15 text-red-600"
                        }`}
                      >
                        {isCorrect ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                      </div>
                      <div>
                        <span className="text-xs font-mono font-semibold text-muted-foreground">
                          Question {idx + 1}
                        </span>
                        <h4 className="text-base font-bold text-foreground mt-0.5 font-headline">
                          {q.question}
                        </h4>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {q.options.map((opt, optIdx) => {
                        const isChosen = selected === optIdx;
                        const isTheCorrectOne = q.answer === optIdx;

                        return (
                          <div
                            key={optIdx}
                            className={`p-3 rounded-xl border flex items-center justify-between ${
                              isTheCorrectOne
                                ? "border-emerald-500 bg-emerald-500/10 font-bold text-emerald-900 dark:text-emerald-100"
                                : isChosen
                                ? "border-red-500 bg-red-500/10 font-medium text-red-900 dark:text-red-100"
                                : "border-border/60 bg-muted/20 text-muted-foreground"
                            }`}
                          >
                            <span>{opt}</span>
                            {isTheCorrectOne && (
                              <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400">
                                Correct Answer
                              </span>
                            )}
                            {isChosen && !isTheCorrectOne && (
                              <span className="text-[10px] uppercase font-bold text-red-600 dark:text-red-400">
                                Your Selection
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <div className="p-3 rounded-xl bg-muted/60 border border-border/80 text-xs text-muted-foreground space-y-1">
                        <span className="font-semibold text-foreground">Explanation:</span>
                        <p>{q.explanation}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ACTIVE QUIZ RUNNER INTERFACE (10.2)
  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* Top Header & Timer */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-headline font-bold text-lg text-foreground truncate max-w-sm sm:max-w-md">
            {sessionData.documentName || "Practice Quiz"}
          </h2>
          <span className="text-xs text-muted-foreground font-mono">
            Question {currentIndex + 1} of {totalQuestions} • {answeredCount} answered
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted border text-xs font-mono font-semibold text-foreground">
            <Clock className="w-3.5 h-3.5 text-primary" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>

          <Button
            type="button"
            variant={flaggedQuestions[currentIndex] ? "default" : "outline"}
            size="sm"
            onClick={toggleFlag}
            className="text-xs h-8"
          >
            <Flag className={`w-3.5 h-3.5 mr-1 ${flaggedQuestions[currentIndex] ? "fill-current" : ""}`} />
            {flaggedQuestions[currentIndex] ? "Flagged" : "Flag"}
          </Button>
        </div>
      </div>

      <Progress value={progressPercent} className="h-2 rounded-full" />

      {/* Question Card */}
      <Card className="rounded-3xl border shadow-xl bg-card p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-secondary">
            Multiple Choice
          </span>
          <h3 className="text-xl sm:text-2xl font-bold font-headline text-foreground leading-snug">
            {currentQ?.question}
          </h3>
        </div>

        {/* Options */}
        <RadioGroup
          value={userAnswers[currentIndex] !== undefined ? String(userAnswers[currentIndex]) : ""}
          onValueChange={(val) => handleSelectOption(Number(val))}
          className="space-y-3 pt-2"
        >
          {currentQ?.options.map((opt, optIdx) => {
            const isSelected = userAnswers[currentIndex] === optIdx;
            return (
              <Label
                key={optIdx}
                htmlFor={`opt_${optIdx}`}
                className={`flex items-center p-4 rounded-2xl border cursor-pointer transition-all ${
                  isSelected
                    ? "border-primary bg-primary/10 shadow-sm ring-1 ring-primary"
                    : "border-border/80 hover:bg-muted/50 hover:border-border"
                }`}
              >
                <RadioGroupItem value={String(optIdx)} id={`opt_${optIdx}`} className="mr-3" />
                <span className="text-sm sm:text-base font-medium text-foreground">{opt}</span>
              </Label>
            );
          })}
        </RadioGroup>
      </Card>

      {/* Question Grid Quick Navigator */}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        {questions.map((_, idx) => {
          const isAnswered = userAnswers[idx] !== undefined;
          const isCurrent = currentIndex === idx;
          const isFlagged = flaggedQuestions[idx];

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition-all relative ${
                isCurrent
                  ? "bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/40"
                  : isAnswered
                  ? "bg-secondary/20 text-secondary border border-secondary/40"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted"
              }`}
            >
              {idx + 1}
              {isFlagged && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-background" />
              )}
            </button>
          );
        })}
      </div>

      {/* Navigation & Submit Controls */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          disabled={currentIndex === 0}
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Previous
        </Button>

        {currentIndex === totalQuestions - 1 ? (
          <Button
            type="button"
            onClick={handleSubmitQuiz}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 shadow-md"
          >
            Submit Quiz ({answeredCount}/{totalQuestions})
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-5 shadow-sm"
          >
            Next <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
