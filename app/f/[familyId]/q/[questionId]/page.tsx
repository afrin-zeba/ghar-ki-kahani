import { notFound } from "next/navigation";
import { Suspense } from "react";
import { QuestionView } from "@/components/QuestionView";
import { getFamily } from "@/lib/family";
import { moreQuestions } from "@/lib/questions";

export default async function QuestionPage({ params }: { params: Promise<{ familyId: string; questionId: string }> }) {
  const { familyId, questionId } = await params;
  const family = await getFamily(familyId);
  const question = [...family.questions, ...moreQuestions].find((q) => q.id === questionId);
  if (!question) notFound();
  return <Suspense><QuestionView family={family} question={question} /></Suspense>;
}
