import type { FinalRecommendation } from "../types/campaign";

interface RecommendationPanelProps {
  recommendation: FinalRecommendation;
}

export function RecommendationPanel({ recommendation }: RecommendationPanelProps) {
  return (
    <section className="section-card reco-panel">
      <h2 className="section-card__title">Recommandation de test</h2>
      <p className="reco-lead">
        <strong>Premier test :</strong> {recommendation.firstTest}
      </p>
      <div className="reco-block">
        <div className="reco-label">Pourquoi</div>
        <p>{recommendation.why}</p>
      </div>
      <div className="reco-block">
        <div className="reco-label">Budget suggere</div>
        <p>{recommendation.budgetRecommendation}</p>
      </div>
      <div className="reco-block">
        <div className="reco-label">Audiences a tester</div>
        <ul className="reco-chips">
          {recommendation.audiencesToTest.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </div>
      <div className="reco-block">
        <div className="reco-label">Metriques cles</div>
        <ul className="reco-chips">
          {recommendation.keyMetrics.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
      <div className="reco-block">
        <div className="reco-label">Prochaine iteration</div>
        <ul className="reco-chips">
          {recommendation.nextIterationTips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
