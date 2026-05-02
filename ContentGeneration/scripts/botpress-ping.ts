import path from "node:path";
import { config as dotenvConfig } from "dotenv";
import { Client } from "@botpress/client";

dotenvConfig({ path: path.resolve(process.cwd(), ".env") });
dotenvConfig({ path: path.resolve(process.cwd(), ".env.local"), override: true });

async function main(): Promise<void> {
  const token = process.env.BOTPRESS_API_KEY?.trim();
  const botId = process.env.BOTPRESS_BOT_ID?.trim();
  const name = (process.env.BOTPRESS_WORKFLOW_ID ?? "generate_ad_campaign").trim();

  if (!token || !botId) {
    console.log("[botpress-ping] BOTPRESS_API_KEY ou BOTPRESS_BOT_ID absent — l’app utilisera le mode mock Botpress.");
    process.exit(0);
  }

  const client = new Client({ token, botId });
  const { workflow } = await client.createWorkflow({
    name,
    input: { ping: true, source: "npm run botpress:ping" },
    status: "pending",
  });
  console.log("[botpress-ping] OK — workflow cree:", workflow.id, workflow.status);
}

main().catch((err: unknown) => {
  console.error("[botpress-ping] Erreur:", err instanceof Error ? err.message : err);
  process.exit(1);
});
