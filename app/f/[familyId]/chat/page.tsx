import { Chat } from "@/components/Chat";
import { families } from "@/lib/fixtures";

export default async function ChatPage({ params }: { params: Promise<{ familyId: string }> }) {
  return <Chat family={families[(await params).familyId]} />;
}
