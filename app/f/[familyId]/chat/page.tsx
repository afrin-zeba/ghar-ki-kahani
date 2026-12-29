import { Chat } from "@/components/Chat";
import { getFamily, openChat } from "@/lib/family";

export default async function ChatPage({ params, searchParams }: { params: Promise<{ familyId: string }>; searchParams: Promise<{ from?: string | string[] }> }) {
  const { familyId } = await params;
  const opening = openChat(familyId, String((await searchParams).from)); // beside the family, not after it
  opening.catch(() => {}); // when the family refuses, that is the answer to give
  const family = await getFamily(familyId), chat = await opening;
  if (!chat) return <Chat family={family} />;
  const { messages, ...news } = chat;
  return <Chat family={{ ...family, messages }} news={news} />;
}
