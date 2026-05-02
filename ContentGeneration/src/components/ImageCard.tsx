import type { GeneratedImage } from "../types/campaign";

interface ImageCardProps {
  image: GeneratedImage;
}

export function ImageCard({ image }: ImageCardProps) {
  return (
    <article className="section-card asset-card">
      <div className="asset-thumb">
        {image.imageUrl ? (
          <img src={image.imageUrl} alt={image.conceptTitle} className="preview-image" />
        ) : (
          <div className="image-error">Echec generation — le prompt ci-dessous peut etre relance.</div>
        )}
      </div>
      <p className="asset-meta">
        <strong>{image.conceptTitle}</strong> · {image.format}
      </p>
      <p className="muted" style={{ fontSize: "0.9rem" }}>
        {image.conceptDescription}
      </p>
      <details className="prompt-details">
        <summary>Prompt Nano Banana 1</summary>
        <p className="prompt-snippet">{image.prompt}</p>
      </details>
      <div className="card-actions">
        {image.imageUrl ? (
          <a href={image.imageUrl} download={`adforge-${image.angleId}.png`}>
            Telecharger
          </a>
        ) : null}
        <button type="button" className="btn-ghost">
          Regenerer
        </button>
      </div>
    </article>
  );
}
