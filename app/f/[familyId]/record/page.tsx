import { Recorder } from "@/components/Recorder";
import { getFamily } from "@/lib/family";

export default async function RecordPage({ params, searchParams }: { params: Promise<{ familyId: string }>; searchParams: Promise<{ q?: string; who?: string }> }) {
  const { q, who } = await searchParams;
  const family = await getFamily((await params).familyId);
  return <Recorder key={q} family={family} questionId={q} startWith={who} />;
}
