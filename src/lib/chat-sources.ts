import { db, type ChatSource } from "@/lib/db";

export async function listChatSources(userId: string) {
  const [summaries, quizzes, decks] = await Promise.all([
    db.summaries.where("userId").equals(userId).toArray(),
    db.quizzes.where("userId").equals(userId).toArray(),
    db.flashcardDecks.where("userId").equals(userId).toArray(),
  ]);
  return [
    ...summaries.map(item => ({ kind: "summary" as const, id: item.id, title: item.title })),
    ...quizzes.map(item => ({ kind: "quiz" as const, id: item.id, title: item.title })),
    ...decks.map(item => ({ kind: "deck" as const, id: item.id, title: item.title })),
  ];
}

export async function readChatSource(source: ChatSource, userId: string) {
  const missing = "This source is no longer available. Start a new chat to choose another source.";
  if (source.kind === "summary") {
    const item = await db.summaries.get(source.id);
    if (!item || item.userId !== userId) throw new Error(missing);
    return {
      documentName: item.title,
      documentContent: [item.editedContent ?? item.generatedContent, item.originalSourceReference].filter(Boolean).join("\n\n").slice(0, 64000),
      photoDataUri: item.sourceMetadata?.mediaDataUri,
    };
  }
  if (source.kind === "quiz") {
    const quiz = await db.quizzes.get(source.id);
    if (!quiz || quiz.userId !== userId) throw new Error(missing);
    const questions = await db.quizQuestions.where("quizId").equals(source.id).filter(q => q.userId === userId).sortBy("position");
    return {
      documentName: quiz.title,
      documentContent: questions.map(q => [
        q.prompt, ...q.options, "Answer: " + (typeof q.correctAnswer === "number" ? q.options[q.correctAnswer] ?? q.correctAnswer : q.correctAnswer), q.explanation,
      ].filter(Boolean).join("\n")).join("\n\n").slice(0, 64000),
    };
  }
  const deck = await db.flashcardDecks.get(source.id);
  if (!deck || deck.userId !== userId) throw new Error(missing);
  const cards = await db.flashcards.where("deckId").equals(source.id).filter(card => card.userId === userId).sortBy("position");
  return {
    documentName: deck.title,
    documentContent: cards.map(card => card.front + "\n" + card.back).join("\n\n").slice(0, 64000),
  };
}
