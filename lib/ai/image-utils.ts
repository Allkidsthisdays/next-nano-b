import type { ChatMessage } from "@/lib/types";

/**
 * Keywords that suggest the user wants to edit/modify an existing image
 * rather than generate a completely new one.
 * 
 * basically we should use llm to determine user needs but for now we will use this simple list.
 */
const EDIT_KEYWORDS = [
  "add",
  "change",
  "modify",
  "edit",
  "adjust",
  "make it",
  "update",
  "remove",
  "replace",
  "fix",
  "improve",
  "enhance",
  "same",
  "this",
  "keep",
  "but",
  "instead",
  "more",
  "less",
  "different color",
];

export function extractPromptFromMessage(message: ChatMessage): string {
  const textPart = message.parts.find((part) => part.type === "text");
  return textPart && "text" in textPart ? textPart.text : "";
}

export function extractImageUrlsFromMessage(message: ChatMessage): string[] {
  return message.parts
    .filter(
      (part) => part.type === "file" && part.mediaType?.startsWith("image/")
    )
    .map((part) => (part as { url: string }).url);
}

export function generateImageTitle(prompt: string): string {
  const truncated = prompt.slice(0, 50);
  return truncated.length < prompt.length ? `${truncated}...` : truncated;
}

export function extractImageUrlFromMarkdown(text: string): string | null {
  const match = text.match(/!\[.*?\]\((https?:\/\/[^)]+)\)/);
  return match ? match[1] : null;
}

export function isEditingPrompt(prompt: string): boolean {
  return EDIT_KEYWORDS.some((keyword) => prompt.toLowerCase().includes(keyword));
}

