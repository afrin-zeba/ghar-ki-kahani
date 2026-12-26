import { Chat } from "@/components/Chat";
import { getFamily } from "@/lib/family";

export default async function ChatPage({ params }: { params: Promise<{ familyId: string }> }) {
  return <Chat family={await getFamily((await params).familyId)} />;
}
