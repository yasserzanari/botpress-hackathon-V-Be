import { AdCopyCard } from "./AdCopyCard";
import { InstagramPreviewGrid } from "./InstagramPreview";
import { LoadingWorkflow, type WorkflowProgressSnapshot } from "./LoadingWorkflow";
import { RecommendationPanel } from "./RecommendationPanel";
import { ResultGallery } from "./ResultGallery";
import { SectionLoader } from "./SectionLoader";
import type {
  AdAngle,
  AdCopyItem,
  CampaignBrief,
  CampaignResult,
  FinalRecommendation,
  GeneratedImage,
  ImagePromptItem,
  MarketResearch,
  MarketingAnalysis,
} from "../types/campaign";

export interface StreamingPartial {
  brief: CampaignBrief;
  marketResearch?: MarketResearch;
  marketingAnalysis?: MarketingAnalysis;
  adAngles?: AdAngle[];
  adCopy?: AdCopyItem[];
  imagePrompts?: ImagePromptItem[];
  generatedImages?: GeneratedImage[];
  finalRecommendation?: FinalRecommendation;
  totalSummary?: string;
}

interface CampaignResultsViewProps {
  partial: StreamingPartial;
  isStreaming: boolean;
  /** Temps écoulé depuis le début du flux SSE (barre de progression). */
  streamingElapsedSeconds?: number;
  workflowProgress?: WorkflowProgressSnapshot | null;
  savedCampaign?: CampaignResult | null;
  onNewCampaign: () => void;
}

export function CampaignResultsView({
  partial,
  isStreaming,
  streamingElapsedSeconds = 0,
  workflowProgress = null,
  savedCampaign,
  onNewCampaign,
}: CampaignResultsViewProps) {
  const display = savedCampaign
    ? {
        brief: savedCampaign.brief,
        totalSummary: savedCampaign.totalSummary,
        marketResearch: savedCampaign.marketResearch,
        marketingAnalysis: savedCampaign.marketingAnalysis,
        adAngles: savedCampaign.adAngles,
        adCopy: savedCampaign.adCopy,
        generatedImages: savedCampaign.generatedImages,
        finalRecommendation: savedCampaign.finalRecommendation,
      }
    : {
        brief: partial.brief,
        totalSummary: partial.totalSummary,
        marketResearch: partial.marketResearch,
        marketingAnalysis: partial.marketingAnalysis,
        adAngles: partial.adAngles,
        adCopy: partial.adCopy,
        generatedImages: partial.generatedImages,
        finalRecommendation: partial.finalRecommendation,
      };

  const loading = (hasData: boolean) => isStreaming && !hasData;

  const competitorLine = (display.marketResearch?.competitorInsights ?? []).join(" | ");
  const audienceSignalsLine = (display.marketResearch?.audienceSignals ?? []).join(" | ");
  const opportunitiesLine = (display.marketResearch?.opportunities ?? []).join(" | ");

  return (
    <main className="container results-layout">
      {isStreaming ? (
        <LoadingWorkflow elapsedSeconds={streamingElapsedSeconds} progress={workflowProgress} />
      ) : null}

      <header className="header-row results-page-head">
        <div className="hero">
          <span className="eyebrow">AdForge AI · Livrables</span>
          <h1 className="hero__title">Resultats campagne</h1>
          <p className="muted hero__subtitle" style={{ marginTop: "6px" }}>
            {display.brief.company.companyName}
          </p>
          {isStreaming ? (
            <p className="muted streaming-badge">
              Generation en cours… les sections se remplissent au fur et a mesure.
            </p>
          ) : null}
        </div>
        <button type="button" className="btn-outline-light" onClick={onNewCampaign} disabled={isStreaming}>
          Nouvelle campagne
        </button>
      </header>

      {loading(Boolean(display.totalSummary)) ? (
        <SectionLoader title="Resume du travail total (Gemini 3 Pro)" />
      ) : (
        <section className="section-card">
          <h2 className="section-card__title">Resume du travail total</h2>
          <p>{display.totalSummary ?? ""}</p>
        </section>
      )}

      <section className="section-card">
        <h2 className="section-card__title">Resume du brief</h2>
        <p>
          <strong>Offre:</strong> {display.brief.company.mainOffer}
        </p>
        <p>
          <strong>Audience:</strong> {display.brief.audience.idealCustomer}
        </p>
        <p>
          <strong>Objectif:</strong> {display.brief.objective.type}
        </p>
      </section>

      {loading(Boolean(display.marketResearch)) ? (
        <SectionLoader title="Market Research (Gemini 3 Pro + recherche)" />
      ) : (
        display.marketResearch && (
          <section className="section-card">
            <h2 className="section-card__title">Market Research</h2>
            <p>{display.marketResearch.trendSummary}</p>
            <p>
              <strong>Positionnement recommande:</strong>{" "}
              {display.marketResearch.recommendedPositioning}
            </p>
            <p>
              <strong>Insights concurrents:</strong> {competitorLine || "—"}
            </p>
            {audienceSignalsLine ? (
              <p>
                <strong>Signaux audience:</strong> {audienceSignalsLine}
              </p>
            ) : null}
            {opportunitiesLine ? (
              <p>
                <strong>Opportunites:</strong> {opportunitiesLine}
              </p>
            ) : null}
          </section>
        )
      )}

      {loading(Boolean(display.marketingAnalysis)) ? (
        <SectionLoader title="Analyse marketing (Gemini 3 Pro)" />
      ) : (
        display.marketingAnalysis && (
          <section className="section-card">
            <h2 className="section-card__title">Analyse marketing</h2>
            <p>{display.marketingAnalysis.positioning}</p>
            <p className="muted">{display.marketingAnalysis.audienceSummary}</p>
          </section>
        )
      )}

      {loading(Boolean(display.adAngles?.length && display.adCopy?.length)) ? (
        <SectionLoader title="Angles + Textes publicitaires (Gemini 3 Pro)" />
      ) : (
        display.adAngles &&
        display.adCopy &&
        display.adAngles.length > 0 &&
        display.adCopy.length > 0 && (
          <section className="results-section">
            <h2 className="results-section__title">Angles + Textes publicitaires</h2>
            <div className="grid">
              {display.adAngles
                .filter((angle) => display.adCopy!.some((item) => item.angleId === angle.id))
                .map((angle) => {
                  const copy = display.adCopy!.find((item) => item.angleId === angle.id)!;
                  return <AdCopyCard key={angle.id} angle={angle} copy={copy} />;
                })}
            </div>
          </section>
        )
      )}

      {loading(Boolean(display.generatedImages?.length)) ? (
        <SectionLoader title="Generation des images (Nano Banana 1)" />
      ) : (
        display.generatedImages &&
        display.generatedImages.length > 0 && (
          <>
            <section className="results-section">
              <h2 className="results-section__title">Propositions d&apos;images pour Ads</h2>
              <ResultGallery images={display.generatedImages.filter((img) => img.usage === "ad")} />
            </section>
            <section className="results-section">
              <h2 className="results-section__title">Apercu fil Instagram</h2>
              <p className="muted section-lead">
                Visuels generes dans un cadre type appli Instagram (demo hackathon — inspiration UX).
              </p>
              <InstagramPreviewGrid
                images={display.generatedImages.filter((img) => {
                  const u = img.usage as string;
                  return u === "instagram" || u === "instagram_facebook";
                })}
                companyName={display.brief.company.companyName}
                adCopy={display.adCopy}
              />
            </section>
            <section className="results-section">
              <h2 className="results-section__title">Images normales pour site (portfolio)</h2>
              <ResultGallery
                images={display.generatedImages.filter((img) => img.usage === "portfolio")}
              />
            </section>
          </>
        )
      )}

      {loading(Boolean(display.finalRecommendation)) ? (
        <SectionLoader title="Recommandation de test (Gemini 3 Pro)" />
      ) : (
        display.finalRecommendation && (
          <RecommendationPanel recommendation={display.finalRecommendation} />
        )
      )}

      <section className="section-card section-muted">
        <h2 className="section-card__title">Futur volet site web</h2>
        <p>
          Module en preparation : generation landing depuis le meme brief (workflow Botpress{" "}
          <code>generate_landing_page</code>).
        </p>
      </section>
    </main>
  );
}
