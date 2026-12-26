import { Recorder } from "@/components/Recorder";
import { families } from "@/lib/fixtures";

export default async function RecordPage({ params, searchParams }: { params: Promise<{ familyId: string }>; searchParams: Promise<{ q?: string; who?: string }> }) {
  const { q, who } = await searchParams;
  const family = families[(await params).familyId];
  return <Recorder family={family} questionId={q} startWith={who} />;
}
