import { useId } from "react";

export interface WorkflowProgressSnapshot {
  step: string;
  phase: string;
  label: string;
  subtitle?: string;
  milestonesCompleted: number;
  milestonesTotal: number;
  activeStepNumber: number;
  estimatedRemainingSeconds: number;
}

const PIPELINE_LABELS: { step: string; text: string }[] = [
  { step: "botpress", text: "Botpress workflow trigger" },
  { step: "marketResearch", text: "Market research (Gemini 3 Pro + search tool)" },
  { step: "marketingAnalysis", text: "Marketing analysis" },
  { step: "adAngles", text: "Angles + copy — angles" },
  { step: "adCopy", text: "Angles + copy — rédaction" },
  { step: "imagePrompts", text: "Image concepts + prompts" },
  { step: "generatedImages", text: "Nano Banana 1 image generation" },
  { step: "finalRecommendation", text: "Final recommendation" },
  { step: "totalSummary", text: "Total summary (last LLM)" },
];

function formatEta(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m <= 0) return `${r}s`;
  return `${m} min ${r.toString().padStart(2, "0")} s`;
}

interface LoadingWorkflowProps {
  elapsedSeconds: number;
  progress: WorkflowProgressSnapshot | null;
}

export function LoadingWorkflow({ elapsedSeconds, progress }: LoadingWorkflowProps) {
  const titleId = useId();
  const elapsedSafe = Number.isFinite(elapsedSeconds) && elapsedSeconds >= 0 ? elapsedSeconds : 0;
  const total = Math.max(1, progress?.milestonesTotal ?? 1);
  const completed = Math.max(0, progress?.milestonesCompleted ?? 0);
  const ratio = completed / total;
  const pct = Number.isFinite(ratio) ? Math.min(100, Math.round(ratio * 100)) : 0;
  const remainingMajor = Math.max(0, total - completed);
  const etaSeconds =
    progress && Number.isFinite(progress.estimatedRemainingSeconds)
      ? Math.max(0, progress.estimatedRemainingSeconds)
      : null;
  const etaLabel = etaSeconds !== null ? formatEta(etaSeconds) : "…";

  const idxCur = progress ? PIPELINE_LABELS.findIndex((p) => p.step === progress.step) : -1;

  return (
    <div className="workflow-loading-overlay" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="workflow-loading-panel section-card">
        <div className="workflow-loading-head">
          <div>
            <h3 id={titleId}>Génération campagne · generate_ad_campaign</h3>
            <p className="muted workflow-loading-sub">
              Flux serveur aligné sur les logs{" "}
              <code>[generate_ad_campaign]</code>
            </p>
          </div>
          <div className="loader-spinner" aria-hidden="true" />
        </div>

        <div className="workflow-loading-metrics">
          <div className="workflow-metric">
            <span className="workflow-metric__label">Progression</span>
            <strong className="workflow-metric__value">
              {progress ? `${completed} / ${total}` : "…"}
            </strong>
            <span className="muted workflow-metric__hint">jalons majeurs (inclut chaque image Nano Banana)</span>
          </div>
          <div className="workflow-metric">
            <span className="workflow-metric__label">Étapes restantes (estim.)</span>
            <strong className="workflow-metric__value">{progress ? remainingMajor : "…"}</strong>
          </div>
          <div className="workflow-metric">
            <span className="workflow-metric__label">Temps écoulé</span>
            <strong className="workflow-metric__value">{formatEta(elapsedSafe)}</strong>
          </div>
          <div className="workflow-metric workflow-metric--accent">
            <span className="workflow-metric__label">Temps restant estimé</span>
            <strong className="workflow-metric__value">{etaLabel}</strong>
            <span className="muted workflow-metric__hint">basé sur les durées moyennes par étape (serveur)</span>
          </div>
        </div>

        <div className="progress-track workflow-loading-track">
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <div className="workflow-current-box">
          <p className="workflow-current-phase">
            Étape active ·{" "}
            <strong>
              {progress ? `${progress.activeStepNumber} / ${progress.milestonesTotal}` : "…"}
            </strong>
          </p>
          <p className="workflow-current-label">{progress?.label ?? "Connexion au flux SSE…"}</p>
          {progress?.subtitle ? <p className="workflow-current-sub muted">{progress.subtitle}</p> : null}
        </div>

        <div className="workflow-pipeline">
          <p className="muted workflow-pipeline-title">Pipeline generate_ad_campaign</p>
          <ol className="workflow-pipeline-list">
            {PIPELINE_LABELS.map((item, idx) => {
              let done = false;
              let active = false;
              if (progress && idxCur >= 0) {
                done =
                  idx < idxCur ||
                  (idx === idxCur &&
                    progress.phase === "done" &&
                    progress.step !== "generatedImages");
                active = idx === idxCur && !done;
              }
              return (
                <li
                  key={item.step}
                  className={`workflow-pipeline-item ${done ? "done" : ""} ${active ? "active" : ""}`}
                >
                  <span className="workflow-pipeline-dot" aria-hidden="true" />
                  <span>{item.text}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
