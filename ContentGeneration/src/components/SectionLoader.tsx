interface SectionLoaderProps {
  title: string;
}

export function SectionLoader({ title }: SectionLoaderProps) {
  return (
    <section className="section-card section-loading" aria-busy="true">
      <div className="section-loading-head">
        <h2>{title}</h2>
        <span className="mini-spinner" aria-hidden="true" />
      </div>
      <div className="skeleton-block">
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-line-short" />
        <div className="skeleton-line" />
      </div>
      <p className="muted thinking-label">Gemini reflechit…</p>
    </section>
  );
}
