import { advance } from "@/lib/pipeline";
import { getUser } from "@/lib/supabase";

/** An open page asks for the next step here. Not a server action: those wait in line, and a step can take 20 seconds. */
export async function POST(_: Request, { params }: { params: Promise<{ familyId: string }> }) {
  if (!(await getUser())) return new Response(null, { status: 401 });
  try { return Response.json(await advance((await params).familyId)); }
  catch (e) { console.error("next step:", (e as Error).message); return new Response(null, { status: 500 }); }
}
