import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuestionView } from "@/components/QuestionView";
import { families } from "@/lib/fixtures";
import { moreQuestions } from "@/lib/questions";

export default async function QuestionPage({ params }: { params: Promise<{ familyId: string; questionId: string }> }) {
  const { familyId, questionId } = await params;
  const family = families[familyId];
  const question = family && [...family.questions, ...moreQuestions].find((q) => q.id === questionId);
  if (!question) notFound();
  return <Suspense><QuestionView family={family} question={question} /></Suspense>;
}
