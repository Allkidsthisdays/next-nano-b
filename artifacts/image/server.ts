import { generateImage } from "@/lib/ai/replicate";
import { createDocumentHandler } from "@/lib/artifacts/server";

export const imageDocumentHandler = createDocumentHandler<"image">({
  kind: "image",
  onCreateDocument: async ({ title, dataStream }) => {
    dataStream.write({
      type: "data-imageDelta",
      data: "",
      transient: true,
    });

    const { base64 } = await generateImage({ prompt: title });

    dataStream.write({
      type: "data-imageDelta",
      data: base64,
      transient: true,
    });

    return base64;
  },
  onUpdateDocument: async ({ description, dataStream }) => {
    dataStream.write({
      type: "data-imageDelta",
      data: "",
      transient: true,
    });

    const { base64 } = await generateImage({ prompt: description });

    dataStream.write({
      type: "data-imageDelta",
      data: base64,
      transient: true,
    });

    return base64;
  },
});
