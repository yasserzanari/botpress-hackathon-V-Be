import type { PropsWithChildren } from "react";

interface FormSectionProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
}

export function FormSection({ title, subtitle, children }: FormSectionProps) {
  return (
    <section className="section-card section-card--form">
      <h2 className="section-card__title">{title}</h2>
      {subtitle ? <p className="muted section-card__subtitle">{subtitle}</p> : null}
      <div className="section-content">{children}</div>
    </section>
  );
}
