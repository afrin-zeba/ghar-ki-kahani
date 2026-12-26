import Link from "next/link";
import { PhotoLine } from "@/components/PhotoLine";
import { families } from "@/lib/fixtures";

export default async function LinePage({ params }: { params: Promise<{ familyId: string }> }) {
  const family = families[(await params).familyId];
  if (!family.questions.length) {
    return (
      <main className="page">
        <h1>Your first question is on its way</h1>
        <p style={{ margin: "14px 0 24px" }}>A new one arrives every week. Bring your family in so they are here to answer it.</p>
        <Link className="btn" href="/start?step=invite">Invite family</Link>
      </main>
    );
  }
  return <PhotoLine family={family} />;
}
