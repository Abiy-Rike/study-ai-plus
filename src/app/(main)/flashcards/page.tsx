"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { isCardDue } from "@/lib/db/spaced-repetition";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  Layers,
  Sparkles,
  Loader2,
  Play,
  RotateCcw,
  Trash2,
  Plus,
  BookOpen,
  Calendar,
  Clock,
  ArrowRight,
  Flame,
  Brain,
} from "lucide-react";
import {
  db,
  getCurrentUserId,
  generateUUID,
  type FlashcardDeck,
  type FlashcardItem,
} from "@/lib/db";
import { recordActivityEvent } from "@/lib/db/repository";
import { generateFlashcardsGatewayAction } from "@/app/actions";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { getKnowledgeBaseItems, type KnowledgeBaseItem } from "@/lib/knowledge-base-store";

export default function FlashcardsHubPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [dueCardsCount, setDueCardsCount] = useState<Record<string, number>>({});
  const [kbItems, setKbItems] = useState<KnowledgeBaseItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Generator form state
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("General");
  const [customText, setCustomText] = useState("");
  const [selectedKbId, setSelectedKbId] = useState<string>("none");
  const [cardCount, setCardCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [isGenerating, setIsGenerating] = useState(false);

  // Manual Card Modal state
  const [manualCardDeckId, setManualCardDeckId] = useState<string | null>(null);
  const [manualFront, setManualFront] = useState("");
  const [manualBack, setManualBack] = useState("");

  const handleToggleFavorite = async (deckId: string, currentFav: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await db.flashcardDecks.update(deckId, { isFavorite: !currentFav });
      loadDecks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportDeck = async (deck: FlashcardDeck, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const cards = await db.flashcards.where("deckId").equals(deck.id).toArray();
      const exportData = {
        deck,
        cards,
        exportedAt: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${deck.title.replace(/[^a-zA-Z0-9]/g, "_")}_deck.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({ title: "Deck exported to JSON file" });
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateQuizFromDeck = async (deck: FlashcardDeck, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const cards = await db.flashcards.where("deckId").equals(deck.id).toArray();
      if (cards.length === 0) {
        toast({ title: "Deck is empty", description: "Add or generate cards first.", variant: "destructive" });
        return;
      }
      const notes = cards.map((c) => `Q: ${c.front}\nA: ${c.back}`).join("\n\n");
      sessionStorage.setItem("quizSourceNotes", notes);
      sessionStorage.setItem("quizSourceTopic", deck.title);
      router.push(`/quiz-session/new?topic=${encodeURIComponent(deck.title)}`);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddManualCard = async () => {
    if (!manualCardDeckId || !manualFront.trim() || !manualBack.trim()) return;
    try {
      const userId = getCurrentUserId();
      const existingCount = await db.flashcards.where("deckId").equals(manualCardDeckId).count();
      const newCard: FlashcardItem = {
        id: `${manualCardDeckId}_card_${Date.now()}`,
        deckId: manualCardDeckId,
        userId,
        front: manualFront.trim(),
        back: manualBack.trim(),
        position: existingCount,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitionCount: 0,
        nextReviewAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      await db.flashcards.put(newCard);
      await db.flashcardDecks.update(manualCardDeckId, {
        totalCards: existingCount + 1,
        updatedAt: new Date().toISOString(),
      });
      toast({ title: "Flashcard added successfully" });
      setManualFront("");
      setManualBack("");
      setManualCardDeckId(null);
      loadDecks();
    } catch (err) {
      console.error(err);
    }
  };

  const loadDecks = useCallback(async () => {
    try {
      const userId = getCurrentUserId();
      const userDecks = await db.flashcardDecks.where("userId").equals(userId).reverse().sortBy("updatedAt");
      setDecks(userDecks);

      // Check due cards
      const nowIso = new Date().toISOString();
      const allCards = await db.flashcards.where("userId").equals(userId).toArray();
      const dueMap: Record<string, number> = {};
      for (const c of allCards) {
        if (isCardDue(c, nowIso)) {
          dueMap[c.deckId] = (dueMap[c.deckId] || 0) + 1;
        }
      }
      setDueCardsCount(dueMap);

      setKbItems(await getKnowledgeBaseItems());
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDecks();
  }, [loadDecks]);

  const handleStudyDeck = (deckId: string) => {
    router.push(`/flashcards/session?deckId=${deckId}`);
  };

  const handleDeleteDeck = async (deckId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this deck? This will also remove all its cards.")) return;
    try {
      await db.flashcards.where("deckId").equals(deckId).delete();
      await db.flashcardReviews.where("deckId").equals(deckId).delete();
      await db.flashcardDecks.delete(deckId);
      toast({ title: "Deck deleted" });
      loadDecks();
    } catch (err) {
      console.error(err);
    }
  };

  const generating = useRef(false);
  const handleGenerateDeck = async () => {
    if (!topic.trim() && !customText.trim() && selectedKbId === "none") {
      toast({
        title: "Content required",
        description: "Please enter a topic, paste study notes, or select a document.",
        variant: "destructive",
      });
      return;
    }

    if (generating.current) return;
    generating.current = true;
    setIsGenerating(true);
    try {
      let contentToUse = customText.trim();
      let deckTitle = topic.trim() || "Flashcard Deck";

      if (selectedKbId !== "none") {
        const kb = kbItems.find((k) => k.id === selectedKbId);
        if (kb) {
          deckTitle = kb.documentName || deckTitle;
          contentToUse = kb.summary || kb.documentContent || contentToUse;
        }
      }

      const result = await generateFlashcardsGatewayAction({
        subject, notes: contentToUse, topic: deckTitle, difficulty, count: cardCount,
      });
      if (!result.success || !Array.isArray(result.data?.cards) || !result.data.cards.length) {
        throw new Error(result.error || "Gemini returned no flashcards. Please retry.");
      }
      const cards = result.data.cards;
      if (cards.some(card => !card.front || !card.back)) throw new Error("Gemini returned an incomplete card. Please retry.");

      // Persist deck and cards to IndexedDB
      const userId = getCurrentUserId();
      const deckId = generateUUID();

      await db.transaction('rw', db.flashcardDecks, db.flashcards, async () => {
        await db.flashcardDecks.put({
          id: deckId,
          userId,
          title: deckTitle,
          subject,
          topic: deckTitle,
          difficulty,
          totalCards: cards.length,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
  
        for (let i = 0; i < cards.length; i++) {
          const c = cards[i];
          await db.flashcards.put({
            id: `${deckId}_card_${i}`,
            deckId,
            userId,
            front: c.front,
            back: c.back,
            position: i,
            easeFactor: 2.5,
            intervalDays: 0,
            repetitionCount: 0,
            nextReviewAt: new Date().toISOString(), // immediately ready for review
            createdAt: new Date().toISOString(),
          });
        }
      });

      await recordActivityEvent("flashcard_reviewed", deckId, {
        action: "created_deck",
        cards: cards.length,
      });

      toast({
        title: "Deck Created Successfully!",
        description: `Generated ${cards.length} cards. Opening study session...`,
      });

      router.push(`/flashcards/session?deckId=${deckId}`);
    } catch (err: any) {
      toast({
        title: "Generation Issue",
        description: err.message || "Failed to generate flashcards. Please check your Gemini connection.",
        variant: "destructive",
      });
    } finally {
      generating.current = false;
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-border/60">
        <div>
          <h1 className="text-3xl font-extrabold font-headline text-foreground tracking-tight flex items-center gap-2.5">
            <Layers className="w-8 h-8 text-primary" />
            <span>Smart Flashcards</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Active recall study powered by the SuperMemo SM-2 spaced repetition scheduler.
          </p>
        </div>
      </div>

      <Tabs defaultValue="my-decks" className="space-y-6">
        <TabsList className="bg-muted/70 p-1 rounded-xl">
          <TabsTrigger value="my-decks" className="rounded-lg text-xs font-semibold px-4">
            My Decks ({decks.length})
          </TabsTrigger>
          <TabsTrigger value="create" className="rounded-lg text-xs font-semibold px-4">
            + Generate New Deck
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: My Decks */}
        <TabsContent value="my-decks" className="space-y-6">
          {isLoading ? (
            <div className="py-20 flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : decks.length === 0 ? (
            <div className="text-center py-16 bg-card border rounded-3xl p-8 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Layers className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold font-headline text-foreground">No Flashcard Decks Yet</h3>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Create your first deck by generating cards from any topic, notes, or uploaded documents.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {decks.map((deck) => {
                const dueCount = dueCardsCount[deck.id] || 0;
                return (
                  <Card
                    key={deck.id}
                    onClick={() => handleStudyDeck(deck.id)}
                    className="hover:shadow-lg transition-all duration-300 border-border/80 hover:border-primary/50 cursor-pointer flex flex-col justify-between group"
                  >
                    <CardHeader className="space-y-2 pb-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-secondary/10 text-secondary">
                          {deck.subject || "General"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {dueCount > 0 && (
                            <span className="text-[11px] font-bold text-accent px-2 py-0.5 rounded-full bg-accent/20 flex items-center gap-1">
                              <Flame className="w-3 h-3 fill-accent" />
                              {dueCount} due
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => handleToggleFavorite(deck.id, Boolean(deck.isFavorite), e)}
                            className="p-1 text-muted-foreground hover:text-amber-500 rounded"
                            title={deck.isFavorite ? "Remove favorite" : "Favorite deck"}
                          >
                            <Sparkles className={`w-3.5 h-3.5 ${deck.isFavorite ? "text-amber-500 fill-amber-500" : ""}`} />
                          </button>
                        </div>
                      </div>
                      <CardTitle className="text-lg font-headline font-bold text-foreground group-hover:text-primary transition-colors">
                        {deck.title}
                      </CardTitle>
                      <CardDescription className="text-xs text-muted-foreground">
                        {deck.totalCards || 10} cards • Updated {format(new Date(deck.updatedAt), "MMM d, yyyy")}
                      </CardDescription>
                    </CardHeader>

                    <CardFooter className="pt-2 border-t border-border/40 flex items-center justify-between gap-1 flex-wrap">
                      <span className="text-xs font-semibold text-primary flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        Study Now <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                      <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={(e) => handleGenerateQuizFromDeck(deck, e)}
                          className="h-7 w-7 text-muted-foreground hover:text-secondary"
                          title="Generate Practice Quiz from this deck"
                        >
                          <Brain className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            setManualCardDeckId(deck.id);
                          }}
                          className="h-7 w-7 text-muted-foreground hover:text-primary"
                          title="Add card manually"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={(e) => handleExportDeck(deck, e)}
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          title="Export deck JSON"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={(e) => handleDeleteDeck(deck.id, e)}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          title="Delete deck"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Generate New Deck */}
        <TabsContent value="create">
          <Card className="max-w-2xl mx-auto shadow-sm border-border/80">
            <CardHeader className="space-y-1">
              <CardTitle className="text-2xl font-headline font-bold">
                Generate Smart Flashcards
              </CardTitle>
              <CardDescription className="text-sm">
                Enter your study topic or paste notes. Gemini will extract high-yield questions and definitions.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="deck-topic" className="text-sm font-semibold">
                  Study Topic / Deck Title
                </Label>
                <Input
                  id="deck-topic"
                  placeholder="e.g. Molecular Biology, Ethiopian History, Binary Trees"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  disabled={isGenerating}
                  className="h-11"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-semibold">Subject Category</Label>
                  <Input
                    placeholder="e.g. Biology, History, CS"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    disabled={isGenerating}
                    className="h-10"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold">Difficulty Level</Label>
                  <Select
                    value={difficulty}
                    onValueChange={(val: any) => setDifficulty(val)}
                    disabled={isGenerating}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Difficulty" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner / Fundamentals</SelectItem>
                      <SelectItem value="intermediate">Intermediate / Standard</SelectItem>
                      <SelectItem value="advanced">Advanced / University Exam</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Source selection */}
              {kbItems.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-sm font-semibold">
                    Generate from Knowledge Base Document (Optional)
                  </Label>
                  <Select
                    value={selectedKbId}
                    onValueChange={(val) => setSelectedKbId(val)}
                    disabled={isGenerating}
                  >
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Select a document" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None (Use custom text or topic only)</SelectItem>
                      {kbItems.map((k) => (
                        <SelectItem key={k.id} value={k.id}>
                          {k.documentName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="deck-text" className="text-sm font-semibold">
                  Pasted Notes or Source Text (Optional)
                </Label>
                <Textarea
                  id="deck-text"
                  placeholder="Paste lecture notes, textbook excerpts, or key definitions..."
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  disabled={isGenerating}
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Number of Cards</Label>
                <div className="flex gap-2">
                  {[5, 10, 15, 20].map((num) => (
                    <Button
                      key={num}
                      type="button"
                      variant={cardCount === num ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCardCount(num)}
                      disabled={isGenerating}
                      className="flex-1"
                    >
                      {num} Cards
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>

            <CardFooter className="pt-2 border-t border-border flex justify-end gap-3">
              <Button
                type="button"
                onClick={handleGenerateDeck}
                disabled={isGenerating}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-6 shadow-md"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating Flashcards...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2 text-accent" />
                    Create Deck & Start Study
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Manual Card Creation Dialog */}
      <Dialog open={Boolean(manualCardDeckId)} onOpenChange={(open) => !open && setManualCardDeckId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-headline font-bold">Add Flashcard Manually</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Front (Question / Concept)</Label>
              <Input
                placeholder="e.g. What is the powerhouse of the cell?"
                value={manualFront}
                onChange={(e) => setManualFront(e.target.value)}
                className="h-10 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Back (Answer / Definition)</Label>
              <Textarea
                placeholder="e.g. Mitochondria produces cellular ATP via oxidative phosphorylation."
                value={manualBack}
                onChange={(e) => setManualBack(e.target.value)}
                className="min-h-[100px] text-sm"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setManualCardDeckId(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleAddManualCard}
              disabled={!manualFront.trim() || !manualBack.trim()}
              className="bg-primary text-primary-foreground font-semibold"
            >
              Save Flashcard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
