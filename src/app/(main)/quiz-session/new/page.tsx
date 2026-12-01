import { redirect } from "next/navigation";
import { QuizGallery } from "@/components/quiz-gallery";

export const metadata = { title: "Quiz Generator - Study AI+" };

export default async function QuizGeneratorPage({ searchParams }: {
  searchParams: Promise<{ quizId?: string; topic?: string; create?: string }>;
}) {
  const { quizId, topic, create } = await searchParams;
  if (quizId) redirect("/tutor?quizId=" + encodeURIComponent(quizId));
  return <QuizGallery key={topic || create || "gallery"} creating={!!topic || create === "1"} topic={topic} />;
}
