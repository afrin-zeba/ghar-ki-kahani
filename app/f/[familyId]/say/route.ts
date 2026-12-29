import { refusal, SIGN_IN, text, WENT_WRONG } from "@/lib/refusal";
import { getUser, supabase } from "@/lib/supabase";

/** Saves a chat message. Not a server action: those wait in line, and answer only once the page is built again. */
export async function POST(request: Request, { params }: { params: Promise<{ familyId: string }> }) {
  // Another site cannot send JSON here without asking first, and is never told yes.
  if (!request.headers.get("content-type")?.startsWith("application/json") || !["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return new Response(null, { status: 403 });
  if (!(await getUser())) return Response.json(SIGN_IN, { status: 401 });
  const said = await request.json().catch(() => null);
  if (typeof said?.id !== "string") return Response.json(WENT_WRONG, { status: 400 });
  const { error } = await (await supabase()).rpc("send_message", { family: (await params).familyId, message: said.id, words: text(said.words, 2000) });
  return Response.json(error ? refusal(error) : {});
}
