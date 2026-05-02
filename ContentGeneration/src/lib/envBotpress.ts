export type BotpressConnectionMode = "mock" | "webhook" | "runtime";

/** Charge `.env` avant lecture (via `envGemini`) lorsque ce module est importé après lui sur le serveur. */
export function getBotpressStatus(): {
  mode: BotpressConnectionMode;
  workflowId: string;
} {
  const workflowId = (process.env.BOTPRESS_WORKFLOW_ID ?? "generate_ad_campaign").trim();
  const webhook = process.env.BOTPRESS_WEBHOOK_URL?.trim();
  if (webhook) {
    return { mode: "webhook", workflowId };
  }
  const key = process.env.BOTPRESS_API_KEY?.trim();
  const bot = process.env.BOTPRESS_BOT_ID?.trim();
  if (key && bot) {
    return { mode: "runtime", workflowId };
  }
  return { mode: "mock", workflowId };
}
