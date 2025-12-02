import { put } from "@vercel/blob";
import Replicate from "replicate";

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

export type GeneratedImage = {
  url: string;
  base64: string;
};

export type GenerateImageOptions = {
  prompt: string;
  imageUrls?: string[];
};

export async function generateImage({
  prompt,
  imageUrls,
}: GenerateImageOptions): Promise<GeneratedImage> {
  const hasInputImages = imageUrls && imageUrls.length > 0;

  const input: Record<string, unknown> = {
    prompt,
    aspect_ratio: hasInputImages ? "match_input_image" : "4:3",
    output_format: hasInputImages ? "jpg" : "png",
  };

  if (hasInputImages) {
    input.image_input = imageUrls;
  }

  const output = await replicate.run("google/nano-banana", { input });

  // Get image from Replicate
  const imageUrl = (output as { url: () => string }).url();
  const response = await fetch(imageUrl);
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");

  // Upload to Vercel Blob for persistence
  const outputFormat = hasInputImages ? "jpg" : "png";
  const filename = `generated-${Date.now()}.${outputFormat}`;
  const blob = await put(filename, Buffer.from(arrayBuffer), {
    access: "public",
    contentType: `image/${outputFormat}`,
  });

  return {
    url: blob.url,
    base64,
  };
}
