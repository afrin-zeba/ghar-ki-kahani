import Link from "next/link";
import { PhotoLine } from "@/components/PhotoLine";
import { getFamily } from "@/lib/family";

export default async function LinePage({ params, searchParams }: { params: Promise<{ familyId: string }>; searchParams: Promise<{ view?: string }> }) {
  const family = await getFamily((await params).familyId);
  if (!family.questions.length) {
    return (
      <main className="page">
        <h1>Your first question is on its way</h1>
        <p style={{ margin: "14px 0 24px" }}>A new one arrives every week. Bring your family in so they are here to answer it.</p>
        <Link className="btn" href={`/start?f=${family.id}&step=invite`}>Invite family</Link>
      </main>
    );
  }
  return <PhotoLine family={family} asList={(await searchParams).view === "list"} />;
}
