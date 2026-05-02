import "./loadContentGenerationDotenv.js";

/** Trimmed API key, or undefined if missing / blank */
export function getGeminiApiKey(): string | undefined {
  const raw = process.env.GEMINI_API_KEY;
  const key = typeof raw === "string" ? raw.trim() : "";
  return key.length > 0 ? key : undefined;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}
