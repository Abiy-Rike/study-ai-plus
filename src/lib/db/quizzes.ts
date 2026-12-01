import { db, generateUUID, getCurrentUserId } from "@/lib/db";
import type { TutorSessionData } from "@/lib/session-store";

export async function saveQuiz(session: TutorSessionData) {
  const id = generateUUID();
  const userId = getCurrentUserId();
  const now = new Date().toISOString();
  await db.transaction("rw", db.quizzes, db.quizQuestions, async () => {
    await db.quizzes.add({
      id, userId, title: session.documentName, questionCount: session.questions.length,
      configuration: { summary: session.summary }, createdAt: now, updatedAt: now,
    });
    await db.quizQuestions.bulkAdd(session.questions.map((question, position) => ({
      id: id + "_q" + position, quizId: id, userId, position,
      questionType: "multiple_choice" as const, prompt: question.question, options: question.options,
      correctAnswer: question.answer, explanation: question.explanation,
    })));
  });
  return id;
}

export async function loadQuiz(id: string): Promise<TutorSessionData | null> {
  const userId = getCurrentUserId();
  const quiz = await db.quizzes.get(id);
  if (!quiz || quiz.userId !== userId) return null;
  const rows = await db.quizQuestions.where("quizId").equals(id).and(q => q.userId === userId).sortBy("position");
  if (!rows.length) return null;
  return {
    documentName: quiz.title, summary: quiz.configuration?.summary || "",
    questions: rows.map(q => ({
      question: q.prompt, options: q.options, answer: Number(q.correctAnswer), explanation: q.explanation,
    })),
  };
}

export async function deleteQuiz(id: string): Promise<void> {
  const userId = getCurrentUserId();
  await db.transaction("rw", db.quizzes, db.quizQuestions, db.quizAttempts, async () => {
    await db.quizzes.where("id").equals(id).and(q => q.userId === userId).delete();
    await db.quizQuestions.where("quizId").equals(id).and(q => q.userId === userId).delete();
    await db.quizAttempts.where("quizId").equals(id).and(q => q.userId === userId).delete();
  });
}

