import { auth, type UserType } from "@/app/(auth)/auth";
import { entitlementsByUserType } from "@/lib/ai/entitlements";
import {
  getChatById,
  getMessageCountByUserId,
  saveChat,
} from "@/lib/db/queries";
import type { Chat } from "@/lib/db/schema";
import { ChatSDKError } from "@/lib/errors";
import { generateTitleFromUserMessage } from "@/app/(chat)/actions";
import type { ChatMessage } from "@/lib/types";
import type { VisibilityType } from "@/components/visibility-selector";

export type InitializeChatResult = {
  session: Awaited<ReturnType<typeof auth>>;
  chat: Chat | null;
  isNewChat: boolean;
};

export async function initializeChatRequest(
  id: string,
  message: ChatMessage,
  selectedVisibilityType: VisibilityType,
  titleGenerator?: (message: ChatMessage) => string
): Promise<InitializeChatResult | Response> {
  const session = await auth();

  if (!session?.user) {
    return new ChatSDKError("unauthorized:chat").toResponse();
  }

  const userType: UserType = session.user.type;

  const messageCount = await getMessageCountByUserId({
    id: session.user.id,
    differenceInHours: 24,
  });

  if (messageCount > entitlementsByUserType[userType].maxMessagesPerDay) {
    return new ChatSDKError("rate_limit:chat").toResponse();
  }

  const chat = await getChatById({ id });

  if (chat) {
    if (chat.userId !== session.user.id) {
      return new ChatSDKError("forbidden:chat").toResponse();
    }
    return { session, chat, isNewChat: false };
  }

  // Determine title: use custom generator if provided, otherwise default action
  let title: string;
  if (titleGenerator) {
    title = titleGenerator(message);
  } else {
    // Note: generateTitleFromUserMessage expects a specific message format
    // This part might need adaptation depending on exact type match
    title = await generateTitleFromUserMessage({ message });
  }

  await saveChat({
    id,
    userId: session.user.id,
    title,
    visibility: selectedVisibilityType,
  });

  return { session, chat: null, isNewChat: true };
}

