import { requireActive } from "@/lib/auth";
import { ChatRoom } from "@/components/ChatRoom";

export const metadata = { title: "Chat" };

export default async function Chat() {
  const user = await requireActive();
  return <ChatRoom myId={user.id} />;
}
