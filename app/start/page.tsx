import Link from "next/link";
import { redirect } from "next/navigation";
import { Split } from "@/components/Split";
import { Start } from "@/components/Start";
import { getFamily, myFamily } from "@/lib/family";
import { getUser, isGuest, signInWorks } from "@/lib/supabase";

export default async function StartPage({ searchParams }: { searchParams: Promise<{ f?: string | string[]; step?: string }> }) {
  if (!signInWorks) {
    return (
      <Split print="radio">
        <h1>Sign-in is resting</h1>
        <p>It is not available right now. You can still look around a sample family.</p>
        <Link className="btn" href="/f/saxena">Look around</Link>
      </Split>
    );
  }
  const { f, step } = await searchParams;
  if (!(await getUser())) return <Start step="email" />;
  const family = typeof f === "string" ? await getFamily(f) : undefined;
  // The sample family cannot be changed, so from there people begin their own.
  if (family?.joined) return <Start step={step === "invite" ? "invite" : "people"} family={family} />;
  if (await isGuest()) return <Start step="email" />; // their own family needs an email
  const mine = await myFamily();
  if (mine) redirect(`/f/${mine}`);
  return <Start step="family" />;
}
