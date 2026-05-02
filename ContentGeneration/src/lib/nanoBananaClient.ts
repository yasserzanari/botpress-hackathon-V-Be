import type { AdFormat } from "../types/campaign";
import { getGeminiApiKey } from "./envGemini";

/** Nano Banana 1 (stable) — voir https://ai.google.dev/gemini-api/docs/models/gemini-2.5-flash-image */
const NANO_BANANA_MODEL =
  process.env.NANO_BANANA_MODEL?.trim() || "gemini-2.5-flash-image";

export async function generateImageWithNanoBanana(prompt: string, aspectRatio: AdFormat) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      imageUrl: `https://picsum.photos/seed/${encodeURIComponent(prompt)}/1024/1024`,
      promptUsed: prompt,
      format: aspectRatio,
    };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${NANO_BANANA_MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE"],
          imageConfig: {
            aspectRatio,
            imageSize: "1K",
          },
        },
      }),
    },
  );

  const rawBody = await res.text();

  if (!res.ok) {
    console.error("[Nano Banana] HTTP", res.status, rawBody.slice(0, 1200));
    throw new Error(`Nano Banana API error: ${res.status} — ${rawBody.slice(0, 280)}`);
  }

  let data: {
    candidates?: {
      content?: {
        parts?: {
          inlineData?: { data?: string; mimeType?: string };
          inline_data?: { data?: string; mime_type?: string };
        }[];
      };
    }[];
  };
  try {
    data = JSON.parse(rawBody) as typeof data;
  } catch {
    console.error("[Nano Banana] Invalid JSON:", rawBody.slice(0, 800));
    throw new Error("Nano Banana returned invalid JSON");
  }

  const imagePart = data.candidates?.[0]?.content?.parts?.find(
    (p) => p.inlineData?.data || p.inline_data?.data,
  );
  const base64 = imagePart?.inlineData?.data ?? imagePart?.inline_data?.data;
  const mimeType = imagePart?.inlineData?.mimeType ?? imagePart?.inline_data?.mime_type ?? "image/png";
  if (!base64) {
    console.error("[Nano Banana] No image in response:", rawBody.slice(0, 1200));
    throw new Error("Nano Banana returned no image");
  }

  return {
    imageUrl: `data:${mimeType};base64,${base64}`,
    promptUsed: prompt,
    format: aspectRatio,
  };
}
