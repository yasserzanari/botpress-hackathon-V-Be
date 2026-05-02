import { getGeminiApiKey } from "./envGemini";

interface GeminiTextOptions {
  systemInstruction?: string;
  useGoogleSearch?: boolean;
  /** Default application/json for structured outputs; use text/plain for free-form copy tests */
  responseMimeType?: "application/json" | "text/plain";
}

const GEMINI_TEXT_MODEL = process.env.GEMINI_TEXT_MODEL?.trim() || "gemini-3.1-pro-preview";
const GEMINI_TEXT_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_TEXT_MODEL}:generateContent`;

export function isMockModeEnabled(): boolean {
  return !getGeminiApiKey();
}

export async function generateGeminiText(
  prompt: string,
  options?: GeminiTextOptions,
): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return `MOCK_RESPONSE::${prompt.slice(0, 80)}`;
  }

  const res = await fetch(GEMINI_TEXT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: options?.systemInstruction
        ? { parts: [{ text: options.systemInstruction }] }
        : undefined,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: options?.useGoogleSearch
        ? [{ google_search: { searchTypes: { webSearch: {} } } }]
        : undefined,
      generationConfig: {
        responseMimeType: options?.responseMimeType ?? "application/json",
        temperature: 0.5,
      },
    }),
  });

  const rawBody = await res.text();

  if (!res.ok) {
    console.error("[Gemini] HTTP", res.status, rawBody.slice(0, 1200));
    throw new Error(`Gemini API error: ${res.status} — ${rawBody.slice(0, 280)}`);
  }

  let data: { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  try {
    data = JSON.parse(rawBody) as typeof data;
  } catch {
    console.error("[Gemini] Invalid JSON body:", rawBody.slice(0, 800));
    throw new Error("Gemini API returned invalid JSON");
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    console.error("[Gemini] Empty candidates/parts:", rawBody.slice(0, 1200));
    throw new Error("Gemini API returned empty response (voir logs serveur)");
  }

  return text;
}
