import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuestionView } from "@/components/QuestionView";
import { getFamily, openStories } from "@/lib/family";
import { moreQuestions } from "@/lib/questions";

export default async function QuestionPage({ params }: { params: Promise<{ familyId: string; questionId: string }> }) {
  const { familyId, questionId } = await params;
  const family = await getFamily(familyId);
  const question = [...family.questions, ...moreQuestions].find((q) => q.id === questionId);
  if (!question) notFound();
  const stories = await openStories(family, family.stories.filter((s) => s.questionId === questionId));
  return <Suspense><QuestionView family={{ ...family, stories }} question={question} /></Suspense>;
}
