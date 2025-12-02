export const DEFAULT_CHAT_MODEL: string = "chat-model";

export type ChatModel = {
  id: string;
  name: string;
  description: string;
};

export const chatModels: ChatModel[] = [
  {
    id: "chat-model",
    name: "Grok Vision",
    description: "Advanced multimodal model with vision and text capabilities",
  },
  {
    id: "chat-model-reasoning",
    name: "Grok Reasoning",
    description:
      "Uses advanced chain-of-thought reasoning for complex problems",
  },
  {
    id: "chat-model-image",
    name: "Nano Banana",
    description: "Image generation model from Google",
  },
];

export const MODEL_ROUTING: Record<string, string> = {
  "chat-model-image": "/api/chat/image",
};

export const DEFAULT_ENDPOINT = "/api/chat";
