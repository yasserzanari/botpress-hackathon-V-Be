import path from "node:path";
import { config as dotenvConfig } from "dotenv";

const root = process.cwd();
dotenvConfig({ path: path.resolve(root, ".env") });
dotenvConfig({ path: path.resolve(root, ".env.local"), override: true });

/** Trimmed API key, or undefined if missing / blank */
export function getGeminiApiKey(): string | undefined {
  const raw = process.env.GEMINI_API_KEY;
  const key = typeof raw === "string" ? raw.trim() : "";
  return key.length > 0 ? key : undefined;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}
