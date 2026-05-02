import type { AdAngle, AdCopyItem } from "../types/campaign";

interface AdCopyCardProps {
  angle: AdAngle;
  copy: AdCopyItem;
}

export function AdCopyCard({ angle, copy }: AdCopyCardProps) {
  return (
    <article className="section-card copy-card">
      <div className="copy-card__head">
        <span className="pill">{angle.angleName}</span>
        <p className="muted copy-card__insight">{angle.insight}</p>
      </div>
      <dl className="copy-fields">
        <div className="copy-field">
          <dt>Primary text</dt>
          <dd>{copy.primaryText}</dd>
        </div>
        <div className="copy-field">
          <dt>Headline</dt>
          <dd>{copy.headline}</dd>
        </div>
        <div className="copy-field">
          <dt>Description</dt>
          <dd>{copy.description}</dd>
        </div>
        <div className="copy-field">
          <dt>Caption</dt>
          <dd>{copy.caption}</dd>
        </div>
        <div className="copy-field">
          <dt>CTA</dt>
          <dd>{copy.cta}</dd>
        </div>
      </dl>
      <div className="card-actions">
        <button
          type="button"
          className="btn-ghost"
          onClick={() =>
            navigator.clipboard.writeText(
              `${copy.primaryText}\n\n${copy.headline}\n${copy.description}\n${copy.caption}\n${copy.cta}`,
            )
          }
        >
          Copier tout le bloc
        </button>
      </div>
    </article>
  );
}
