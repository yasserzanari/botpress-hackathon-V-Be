import { Client } from "@botpress/client";

import { getBotpressStatus } from "./envBotpress";
import type { BotpressWorkflowResponse } from "../types/botpress";

function webhookUrl(): string | undefined {
  return process.env.BOTPRESS_WEBHOOK_URL?.trim();
}

function webhookSecret(): string | undefined {
  return process.env.BOTPRESS_WEBHOOK_SECRET?.trim();
}

function runtimeCredentials(): { token: string; botId: string } | undefined {
  const token = process.env.BOTPRESS_API_KEY?.trim();
  const botId = process.env.BOTPRESS_BOT_ID?.trim();
  return token && botId ? { token, botId } : undefined;
}

function workflowId(): string {
  return (process.env.BOTPRESS_WORKFLOW_ID ?? "generate_ad_campaign").trim();
}

export function isBotpressMockMode(): boolean {
  return getBotpressStatus().mode === "mock";
}

async function triggerViaWebhook(input: unknown): Promise<BotpressWorkflowResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const secret = webhookSecret();
  if (secret) {
    headers["x-bp-secret"] = secret;
  }

  const url = webhookUrl();
  if (!url) {
    return { success: false, error: "BOTPRESS_WEBHOOK_URL manquant" };
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    return {
      success: false,
      error: `Botpress webhook ${response.status}${text ? `: ${text.slice(0, 300)}` : ""}`,
    };
  }

  let data: unknown = undefined;
  const ct = response.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = undefined;
    }
  }
  return {
    success: true,
    data: data ?? { ok: true, via: "webhook", workflowId: workflowId() },
  };
}

export async function triggerBotpressWorkflow(input: unknown): Promise<BotpressWorkflowResponse> {
  if (isBotpressMockMode()) {
    return {
      success: true,
      data: {
        mocked: true,
        workflowId: workflowId(),
        input,
      },
    };
  }

  if (webhookUrl()) {
    return triggerViaWebhook(input);
  }

  return triggerViaRuntimeWorkflow(input);
}

function workflowInputPayload(input: unknown): Record<string, unknown> {
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    return input as Record<string, unknown>;
  }
  return { payload: input };
}

async function triggerViaRuntimeWorkflow(input: unknown): Promise<BotpressWorkflowResponse> {
  const creds = runtimeCredentials();
  if (!creds) {
    return { success: false, error: "BOTPRESS_API_KEY ou BOTPRESS_BOT_ID manquant" };
  }

  try {
    const client = new Client({
      token: creds.token,
      botId: creds.botId,
    });
    const { workflow } = await client.createWorkflow({
      name: workflowId(),
      input: workflowInputPayload(input),
      status: "pending",
    });
    return {
      success: true,
      data: workflow,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: message,
    };
  }
}
