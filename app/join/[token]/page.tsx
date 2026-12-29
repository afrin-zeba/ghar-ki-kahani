import Link from "next/link";
import { redirect } from "next/navigation";
import { Join } from "@/components/Join";
import { SignIn } from "@/components/SignIn";
import { Split } from "@/components/Split";
import { toPerson } from "@/lib/family";
import type { Person } from "@/lib/types";
import { TryOut } from "@/components/TryOut";
import { getUser, isGuest, signInWorks, supabase } from "@/lib/supabase";

// An invite link is a key to the family: keep it out of search engines and other sites' logs.
export const metadata = { title: "Join your family", robots: { index: false }, referrer: "no-referrer" as const };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: invite, error } = signInWorks ? await (await supabase()).rpc("read_invite", { link: token }) : { data: null, error: null };
  if (error) throw new Error(error.message);
  if (!invite) {
    return (
      <Split print="friend">
        <h1>This invite has ended</h1>
        <p>The link is old or not complete. Ask your family to send a new one.</p>
        <Link className="btn quiet" href="/f/saxena">Look around a sample family</Link>
      </Split>
    );
  }
  if (invite.member) redirect(`/f/${invite.member}`);
  if (invite.rejected) {
    return (
      <Split print="friend">
        <h1>Not this time</h1>
        <p>Your family did not approve this. If that is a mistake, ask them for a new link.</p>
        <Link className="btn quiet" href="/f/saxena">Look around a sample family</Link>
      </Split>
    );
  }
  const user = await getUser(), guest = await isGuest();
  const from = invite.from ?? "Your family";
  return (
    <Split print="friend">
      {user && (invite.trial || !guest) // a guest needs an email for a real family
        ? <Join token={token} family={invite.family} from={from} language={invite.language} people={invite.people.map(toPerson)} free={invite.people.filter((p: Person & { free: boolean }) => p.free).map((p: Person) => p.id)} ties={invite.ties} asked={invite.asked ?? undefined} guest={guest} />
        : invite.trial ? <><div><p className="muted">{from} invited you</p><h1>Join the {invite.family} family</h1></div><TryOut join /></>
        : <SignIn title={`Join the ${invite.family} family`} lead={`${from} invited you`} />}
    </Split>
  );
}
