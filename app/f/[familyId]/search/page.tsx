import Link from "next/link";
import { Search } from "@/components/Search";
import { getFamily } from "@/lib/family";

export default async function SearchPage({ params }: { params: Promise<{ familyId: string }> }) {
  const family = await getFamily((await params).familyId);
  return (
    <main className="page">
      <Link href={`/f/${family.id}/timeline`} className="muted">← Timeline</Link>
      <h1 style={{ margin: "14px 0 22px" }}>Search the stories</h1>
      <Search family={family} />
    </main>
  );
}
