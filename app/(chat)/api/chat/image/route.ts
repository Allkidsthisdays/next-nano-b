import { generateImage } from "@/lib/ai/replicate";
import {
  extractImageUrlFromMarkdown,
  extractImageUrlsFromMessage,
  extractPromptFromMessage,
  generateImageTitle,
  isEditingPrompt,
} from "@/lib/ai/image-utils";
import { initializeChatRequest } from "@/lib/chat/request-handler";
import type { VisibilityType } from "@/components/visibility-selector";
import { getMessagesByChatId, saveMessages } from "@/lib/db/queries";
import { ChatSDKError } from "@/lib/errors";
import type { ChatMessage } from "@/lib/types";
import { generateUUID } from "@/lib/utils";

export const maxDuration = 120;

function createAISDKStream(
  content: string,
  messageId: string
): ReadableStream {
  const encoder = new TextEncoder();

  return new ReadableStream({
    start(controller) {
      const sendEvent = (event: Record<string, unknown> | string) => {
        if (typeof event === "string") {
          controller.enqueue(encoder.encode(`data: ${event}\n\n`));
        } else {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        }
      };

      sendEvent({ type: "start-step" });
      sendEvent({ type: "text-start", id: messageId });

      const words = content.split(" ");
      for (const word of words) {
        sendEvent({ type: "text-delta", id: messageId, delta: word + " " });
      }

      sendEvent({ type: "text-end", id: messageId });
      sendEvent({ type: "finish-step" });
      sendEvent({ type: "finish" });
      sendEvent("[DONE]");

      controller.close();
    },
  });
}

export async function POST(request: Request) {
  let requestBody: {
    id: string;
    message: ChatMessage;
    selectedVisibilityType: VisibilityType;
  };

  try {
    requestBody = await request.json();
  } catch {
    return new ChatSDKError("bad_request:api").toResponse();
  }

  try {
    const { id, message, selectedVisibilityType } = requestBody;

    const initResult = await initializeChatRequest(
      id,
      message,
      selectedVisibilityType,
      (msg) => {
        const prompt = extractPromptFromMessage(msg);
        return generateImageTitle(prompt);
      }
    );

    if (initResult instanceof Response) {
      return initResult;
    }

    const { session, chat } = initResult;

    const prompt = extractPromptFromMessage(message);
    let imageUrls = extractImageUrlsFromMessage(message);

    if (chat) {
      // If no attached images but prompt suggests editing, look for previous generated image
      if (imageUrls.length === 0 && isEditingPrompt(prompt)) {
        const previousMessages = await getMessagesByChatId({ id });
        
        // Find the most recent assistant message with an image
        for (let i = previousMessages.length - 1; i >= 0; i--) {
          const msg = previousMessages[i];
          if (msg.role === "assistant") {
            const parts = msg.parts as Array<{ type: string; text?: string }>;
            const textPart = parts.find((p) => p.type === "text");
            if (textPart?.text) {
              const imageUrl = extractImageUrlFromMarkdown(textPart.text);
              if (imageUrl) {
                imageUrls = [imageUrl];
                break;
              }
            }
          }
        }
      }
    }

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: message.id,
          role: "user",
          parts: message.parts,
          attachments: [],
          createdAt: new Date(),
        },
      ],
    });

    // Generate image
    let imageMarkdown: string;
    try {
      const { url } = await generateImage({
        prompt,
        imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
      });
      
      const action = imageUrls.length > 0 ? "Modified" : "Generated";
      imageMarkdown = `![${action} Image](${url})`;
    } catch (error) {
      imageMarkdown = "Failed to generate image. Please try again.";
    }

    const assistantMessageId = generateUUID();
    await saveMessages({
      messages: [
        {
          chatId: id,
          id: assistantMessageId,
          role: "assistant",
          parts: [{ type: "text", text: imageMarkdown }],
          attachments: [],
          createdAt: new Date(),
        },
      ],
    });

    return new Response(createAISDKStream(imageMarkdown, assistantMessageId), {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }

    return new ChatSDKError("offline:chat").toResponse();
  }
}
