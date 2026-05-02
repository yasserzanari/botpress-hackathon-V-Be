import { useEffect, useMemo, useState } from "react";
import "./App.css";
import { BriefForm } from "./components/BriefForm";
import { CampaignResultsView, type StreamingPartial } from "./components/CampaignResultsView";
import { LoadingWorkflow, type WorkflowProgressSnapshot } from "./components/LoadingWorkflow";
import type {
  AdAngle,
  AdCopyItem,
  CampaignBrief,
  CampaignResult,
  FinalRecommendation,
  GeneratedImage,
  MarketResearch,
  MarketingAnalysis,
  ImagePromptItem,
} from "./types/campaign";

type StreamMessage =
  | {
      type: "progress";
      step: string;
      phase: string;
      label?: string;
      subtitle?: string;
      milestonesCompleted?: number;
      milestonesTotal?: number;
      activeStepNumber?: number;
      estimatedRemainingSeconds?: number;
      payload?: unknown;
    }
  | { type: "complete"; campaign: CampaignResult }
  | { type: "error"; error: string; details?: Array<{ path: (string | number)[]; code: string; message: string }> };

function App() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [campaign, setCampaign] = useState<CampaignResult | null>(null);
  const [streamPartial, setStreamPartial] = useState<StreamingPartial | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [workflowProgress, setWorkflowProgress] = useState<WorkflowProgressSnapshot | null>(null);
  const [backendConfig, setBackendConfig] = useState<{
    geminiConfigured: boolean;
    mockMode: boolean;
    botpressMode?: "mock" | "webhook" | "runtime";
    botpressWorkflowId?: string;
  } | null>(null);

  const apiUrl = useMemo(() => {
    const raw = import.meta.env.VITE_API_URL;
    const proto =
      typeof window !== "undefined" ? window.location.protocol : "http:";
    const hostname =
      typeof window !== "undefined" ? window.location.hostname : "localhost";
    const autoBase = `${proto}//${hostname}:8787`.replace(/\/$/, "");
    if (typeof raw !== "string" || raw.trim() === "") return autoBase;
    const trimmed = raw.replace(/\/$/, "");
    const loopback =
      trimmed.includes("127.0.0.1") ||
      trimmed.includes("localhost") ||
      trimmed.includes("[::1]");
    if (
      loopback &&
      hostname &&
      hostname !== "localhost" &&
      hostname !== "127.0.0.1"
    ) {
      return autoBase;
    }
    return trimmed;
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    fetch(`${apiUrl}/api/config`, { signal: ac.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{
          geminiConfigured?: boolean;
          mockMode?: boolean;
          botpressMode?: "mock" | "webhook" | "runtime";
          botpressWorkflowId?: string;
        }>;
      })
      .then((data) =>
        setBackendConfig({
          geminiConfigured: Boolean(data.geminiConfigured),
          mockMode: Boolean(data.mockMode),
          botpressMode: data.botpressMode,
          botpressWorkflowId: data.botpressWorkflowId,
        }),
      )
      .catch((err: unknown) => {
        const name = err && typeof err === "object" && "name" in err ? String((err as { name: string }).name) : "";
        if (name === "AbortError") return;
        setBackendConfig(null);
      });
    return () => ac.abort();
  }, [apiUrl]);

  function normalizeWebsite(website?: string): string {
    const value = (website ?? "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    return `https://${value}`;
  }

  useEffect(() => {
    if (!isLoading) {
      return;
    }
    const startedAt = Date.now();
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => clearInterval(interval);
  }, [isLoading]);

  function mergeProgress(prev: StreamingPartial, msg: Extract<StreamMessage, { type: "progress" }>): StreamingPartial {
    if (msg.phase !== "done" || msg.payload === undefined) return prev;

    switch (msg.step) {
      case "marketResearch":
        return { ...prev, marketResearch: msg.payload as MarketResearch };
      case "marketingAnalysis":
        return { ...prev, marketingAnalysis: msg.payload as MarketingAnalysis };
      case "adAngles":
        return { ...prev, adAngles: msg.payload as AdAngle[] };
      case "adCopy": {
        const p = msg.payload as { adAngles: AdAngle[]; adCopy: AdCopyItem[] };
        return { ...prev, adAngles: p.adAngles, adCopy: p.adCopy };
      }
      case "imagePrompts": {
        const p = msg.payload as { imagePrompts: ImagePromptItem[] };
        return { ...prev, imagePrompts: p.imagePrompts };
      }
      case "generatedImages": {
        const p = msg.payload as { images: GeneratedImage[] };
        return { ...prev, generatedImages: p.images };
      }
      case "finalRecommendation":
        return { ...prev, finalRecommendation: msg.payload as FinalRecommendation };
      case "totalSummary": {
        const p = msg.payload as { totalSummary: string };
        return { ...prev, totalSummary: p.totalSummary };
      }
      default:
        return prev;
    }
  }

  async function handleGenerate(brief: CampaignBrief) {
    setError("");
    setElapsedSeconds(0);
    setCampaign(null);

    const payload: CampaignBrief = {
      ...brief,
      company: {
        ...brief.company,
        website: normalizeWebsite(brief.company.website),
      },
    };

    setStreamPartial({ brief: payload });
    setWorkflowProgress(null);
    setIsLoading(true);

    let sawComplete = false;

    try {
      const response = await fetch(`${apiUrl}/api/campaigns/generate-stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const text = await response.text();
        console.error("[Frontend] generate-stream HTTP error:", response.status, text);
        throw new Error(`Erreur serveur (${response.status}). Voir console.`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Pas de flux de reponse (body vide).");
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

        let separatorIndex: number;
        while ((separatorIndex = buffer.indexOf("\n\n")) >= 0) {
          const rawEvent = buffer.slice(0, separatorIndex).trim();
          buffer = buffer.slice(separatorIndex + 2);

          const dataLine = rawEvent.split("\n").find((line) => line.startsWith("data:"));
          if (!dataLine) continue;
          const jsonPayload = dataLine.replace(/^data:\s?/, "").trim();
          if (!jsonPayload) continue;

          let msg: StreamMessage;
          try {
            msg = JSON.parse(jsonPayload) as StreamMessage;
          } catch (parseErr) {
            if (import.meta.env.DEV) {
              console.warn("[Frontend] SSE JSON parse skip:", parseErr, jsonPayload.slice(0, 240));
            }
            continue;
          }

          if (msg.type === "progress") {
            const m = msg as Extract<StreamMessage, { type: "progress" }>;
            const mc = m.milestonesCompleted;
            const mt = m.milestonesTotal;
            const eta = m.estimatedRemainingSeconds;
            const asn = m.activeStepNumber;
            if (
              typeof mc === "number" &&
              typeof mt === "number" &&
              typeof eta === "number" &&
              Number.isFinite(mc) &&
              Number.isFinite(mt) &&
              Number.isFinite(eta) &&
              mc >= 0 &&
              mt >= 1 &&
              eta >= 0
            ) {
              const milestonesTotal = Math.floor(mt);
              const milestonesCompleted = Math.min(Math.floor(mc), milestonesTotal);
              const estimatedRemainingSeconds = Math.round(eta);
              const activeRaw = typeof asn === "number" && Number.isFinite(asn) ? asn : milestonesCompleted;
              const activeStepNumber = Math.min(milestonesTotal, Math.max(1, Math.floor(activeRaw)));
              setWorkflowProgress({
                step: m.step,
                phase: m.phase,
                label: m.label ?? m.step,
                subtitle: m.subtitle,
                milestonesCompleted,
                milestonesTotal,
                activeStepNumber,
                estimatedRemainingSeconds,
              });
            }
            setStreamPartial((prev) => (prev ? mergeProgress(prev, msg as Extract<StreamMessage, { type: "progress" }>) : prev));
          } else if (msg.type === "complete") {
            sawComplete = true;
            setWorkflowProgress(null);
            setCampaign(msg.campaign);
            setStreamPartial(null);
          } else if (msg.type === "error") {
            console.error("[Frontend] workflow stream error:", msg);
            const detailText =
              msg.details?.map((d) => `${d.path.join(".")}: ${d.message}`).join(" | ") ?? "";
            throw new Error(detailText ? `${msg.error} — ${detailText}` : msg.error);
          }
        }
      }

      if (!sawComplete) {
        throw new Error("Flux termine sans evenement complete. Voir logs serveur.");
      }
    } catch (err) {
      console.error("[Frontend] unexpected error:", err);
      setError(err instanceof Error ? err.message : "Erreur inconnue");
      setStreamPartial(null);
      setCampaign(null);
    } finally {
      setIsLoading(false);
      setWorkflowProgress(null);
    }
  }

  const showResults = campaign !== null || streamPartial !== null;

  function handleNewCampaign() {
    setCampaign(null);
    setStreamPartial(null);
    setWorkflowProgress(null);
    setError("");
  }

  if (!showResults) {
    return (
      <main className="container">
        <header className="hero">
          <div className="hero__brand">
            <span className="hero__logo" aria-hidden="true" />
            <span className="eyebrow eyebrow--inline">MVP Hackathon</span>
          </div>
          <h1 className="hero__title">AdForge AI</h1>
          <p className="hero__subtitle">
            Brief unique {"->"} workflow Botpress {"->"} textes Gemini 3 Pro {"->"} images Nano Banana 1 {"->"}{" "}
            resultats exploitables.
          </p>
          <div className="tagline-chips">
            <span className="chip chip--accent">Gemini 3 Pro</span>
            <span className="chip chip--warm">Nano Banana 1</span>
            <span className="chip">
              Botpress ·{" "}
              {backendConfig?.botpressMode === "runtime"
                ? "Runtime API"
                : backendConfig?.botpressMode === "webhook"
                  ? "Webhook"
                  : backendConfig?.botpressMode === "mock"
                    ? "mock"
                    : "…"}
            </span>
            <span className="chip">SSE · progression live</span>
          </div>
          {backendConfig?.mockMode ? (
            <div className="warn-box">
              Le backend tourne en <strong>mode MOCK</strong> : il ne voit pas <code>GEMINI_API_KEY</code>. Cree un
              fichier <code>.env</code> a la racine du projet avec ta cle, puis redemarre{" "}
              <code>npm run dev</code>. Verifie aussi{" "}
              <a href={`${apiUrl}/api/config`} target="_blank" rel="noreferrer">
                /api/config
              </a>
              .
            </div>
          ) : backendConfig?.geminiConfigured ? (
            <p className="muted ok-hint">
              Backend connecte : generation Gemini / Nano Banana 1 active.
              {backendConfig.botpressMode === "mock" ? (
                <>
                  {" "}
                  Botpress en <strong>mock</strong> (pas de PAT / webhook) — ajoute{" "}
                  <code>BOTPRESS_API_KEY</code> + <code>BOTPRESS_BOT_ID</code> ou{" "}
                  <code>BOTPRESS_WEBHOOK_URL</code>, puis redemarre le serveur.
                </>
              ) : (
                <>
                  {" "}
                  Botpress : workflow <code>{backendConfig.botpressWorkflowId ?? "?"}</code> via{" "}
                  <strong>{backendConfig.botpressMode}</strong>.
                </>
              )}
            </p>
          ) : null}
        </header>
        {error ? <div className="error-box">{error}</div> : null}
        {isLoading ? <LoadingWorkflow elapsedSeconds={elapsedSeconds} progress={workflowProgress} /> : null}
        <BriefForm onSubmit={handleGenerate} isLoading={isLoading} />
      </main>
    );
  }

  const resultsPartial = streamPartial ?? (campaign ? { brief: campaign.brief } : null);
  if (!resultsPartial) {
    return null;
  }

  return (
    <CampaignResultsView
      partial={resultsPartial}
      isStreaming={isLoading}
      streamingElapsedSeconds={elapsedSeconds}
      workflowProgress={workflowProgress}
      savedCampaign={campaign}
      onNewCampaign={handleNewCampaign}
    />
  );
}

export default App;
