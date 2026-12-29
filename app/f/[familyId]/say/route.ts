import { refusal, SIGN_IN, text, WENT_WRONG } from "@/lib/refusal";
import { supabase } from "@/lib/supabase";

/** Saves a chat message. Not a server action: those wait in line, and answer only once the page is built again. The database checks who is asking, so nothing here or in proxy.ts asks first. */
export async function POST(request: Request, { params }: { params: Promise<{ familyId: string }> }) {
  // Another site cannot send JSON here without asking first, and is never told yes.
  if (!request.headers.get("content-type")?.startsWith("application/json") || !["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return new Response(null, { status: 403 });
  const said = await request.json().catch(() => null);
  if (typeof said?.id !== "string") return Response.json(WENT_WRONG, { status: 400 });
  const db = await supabase(), began = performance.now();
  const { error, status } = await db.rpc("send_message", { family: (await params).familyId, message: said.id, words: text(said.words, 2000) });
  const headers = { "Server-Timing": `save;dur=${Math.round(performance.now() - began)}` };
  if (status === 401 || error?.code === "42501") return Response.json(SIGN_IN, { status: 401, headers });
  return Response.json(error ? refusal(error) : {}, { headers });
}
