const steps = [
  "Analyse du brief",
  "Market research (Google Search API)",
  "Generation des angles",
  "Redaction des textes",
  "Propositions visuelles (skill image)",
  "Generation des images",
  "Recommandation finale",
  "Resume global final",
];

interface LoadingWorkflowProps {
  elapsedSeconds: number;
  estimatedTotalSeconds?: number;
}

export function LoadingWorkflow({
  elapsedSeconds,
  estimatedTotalSeconds = 70,
}: LoadingWorkflowProps) {
  const progress = Math.min(100, Math.round((elapsedSeconds / estimatedTotalSeconds) * 100));
  const remainingSeconds = Math.max(0, estimatedTotalSeconds - elapsedSeconds);
  const activeStepIndex = Math.min(
    steps.length - 1,
    Math.floor((progress / 100) * steps.length),
  );

  return (
    <div className="section-card loading-card">
      <div className="loading-head">
        <h3>Workflow en cours</h3>
        <div className="loader-spinner" aria-hidden="true" />
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <p className="muted loading-meta">
        Progression estimee: {progress}% | Temps restant estime: {remainingSeconds}s
      </p>
      <div className="timeline">
        {steps.map((step, index) => (
          <div
            key={step}
            className={`timeline-item ${index === activeStepIndex ? "active" : ""} ${
              index < activeStepIndex ? "done" : ""
            }`}
          >
            <span className="step-index">{index + 1}</span>
            <span>{step}</span>
          </div>
        ))}
      </div>
      <p className="muted">Botpress orchestre les etapes et les wrappers API.</p>
    </div>
  );
}
