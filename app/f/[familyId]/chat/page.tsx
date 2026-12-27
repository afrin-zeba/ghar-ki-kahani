import { Chat } from "@/components/Chat";
import { getFamily, openChat } from "@/lib/family";

export default async function ChatPage({ params, searchParams }: { params: Promise<{ familyId: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const family = await getFamily((await params).familyId);
  if (!family.joined) return <Chat family={family} />;
  const { messages, ...news } = await openChat(family, String((await searchParams).from));
  return <Chat family={{ ...family, messages }} news={news} />;
}
