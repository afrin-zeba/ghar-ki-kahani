import { getUser, supabase } from "@/lib/supabase";

/** An open chat asks here whether anything changed. Not a server action: those wait in line behind each other. */
export async function GET(_: Request, { params }: { params: Promise<{ familyId: string }> }) {
  if (!(await getUser())) return new Response(null, { status: 401 });
  const { data, error } = await (await supabase()).rpc("chat_news", { family: (await params).familyId });
  if (error) { console.error("chat news:", error.message); return new Response(null, { status: 500 }); }
  return new Response(data.version, { headers: { "cache-control": "no-store" } });
}
