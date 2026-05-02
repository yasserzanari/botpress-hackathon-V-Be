import { useState } from "react";
import { FormSection } from "./FormSection";
import type { CampaignBrief } from "../types/campaign";

interface BriefFormProps {
  onSubmit: (brief: CampaignBrief) => Promise<void>;
  isLoading: boolean;
}

const initialBrief: CampaignBrief = {
  company: {
    companyName: "",
    website: "",
    industry: "",
    shortDescription: "",
    mainOffer: "",
    priceRange: "",
    targetGeo: "",
    language: "fr",
  },
  objective: { type: "generate_leads", customObjective: "" },
  audience: {
    idealCustomer: "",
    mainProblem: "",
    mainDesire: "",
    frequentObjections: "",
    awarenessLevel: "cold",
  },
  style: {
    desiredTones: ["professional"],
    marketingAggressiveness: "medium",
    visualStyle: "premium dark",
    brandColors: "",
    wordsToAvoid: "",
    mandatoryWords: "",
  },
  formats: ["4:5", "1:1"],
  assets: { productImages: [], oldAds: [], logo: "", freeNotes: "" },
};

const demoBrief: CampaignBrief = {
  company: {
    companyName: "Atelier Nova",
    website: "ateliernova.ca",
    industry: "Services marketing local",
    shortDescription: "Agence qui aide les PME locales a generer plus de demandes qualifiees.",
    mainOffer: "Pack publicitaire Meta Ads + creatives",
    priceRange: "1500-3000 CAD",
    targetGeo: "Montreal et environs",
    language: "fr",
  },
  objective: {
    type: "generate_leads",
    customObjective: "",
  },
  audience: {
    idealCustomer: "Proprietaires de PME locales en croissance",
    mainProblem: "Ils depensent en pub mais obtiennent peu de prospects qualifies.",
    mainDesire: "Avoir un flux stable de nouveaux clients chaque semaine.",
    frequentObjections: "Peur de perdre le budget, manque de temps, doute sur le ROI.",
    awarenessLevel: "warm",
  },
  style: {
    desiredTones: ["professionnel", "direct", "premium"],
    marketingAggressiveness: "medium",
    visualStyle: "startup moderne lumineux",
    brandColors: "bleu nuit, cyan, blanc",
    wordsToAvoid: "pas cher, miracle, garanti",
    mandatoryWords: "resultats mesurables, croissance locale",
  },
  formats: ["4:5", "9:16", "1:1", "16:9"],
  assets: {
    productImages: [],
    oldAds: [],
    logo: "",
    freeNotes: "Mettre l'accent sur clarte, lisibilite et CTA fort.",
  },
};

export function BriefForm({ onSubmit, isLoading }: BriefFormProps) {
  const [brief, setBrief] = useState<CampaignBrief>(initialBrief);

  return (
    <form
      className="form-stack brief-form"
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit(brief);
      }}
    >
      <div className="card-actions toolbar-demo">
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setBrief(demoBrief)}
          disabled={isLoading}
        >
          Remplir demo (temporaire)
        </button>
        <button type="button" className="btn-ghost" onClick={() => setBrief(initialBrief)} disabled={isLoading}>
          Reinitialiser
        </button>
      </div>

      <FormSection title="Entreprise">
        <input
          placeholder="Nom de l'entreprise"
          value={brief.company.companyName}
          onChange={(e) =>
            setBrief({ ...brief, company: { ...brief.company, companyName: e.target.value } })
          }
          required
        />
        <input
          placeholder="Site web (optionnel)"
          value={brief.company.website}
          onChange={(e) => setBrief({ ...brief, company: { ...brief.company, website: e.target.value } })}
        />
        <input
          placeholder="Secteur"
          value={brief.company.industry}
          onChange={(e) => setBrief({ ...brief, company: { ...brief.company, industry: e.target.value } })}
          required
        />
        <textarea
          placeholder="Description courte"
          value={brief.company.shortDescription}
          onChange={(e) =>
            setBrief({ ...brief, company: { ...brief.company, shortDescription: e.target.value } })
          }
          required
        />
        <input
          placeholder="Offre principale"
          value={brief.company.mainOffer}
          onChange={(e) => setBrief({ ...brief, company: { ...brief.company, mainOffer: e.target.value } })}
          required
        />
        <input
          placeholder="Zone geographique"
          value={brief.company.targetGeo}
          onChange={(e) => setBrief({ ...brief, company: { ...brief.company, targetGeo: e.target.value } })}
          required
        />
      </FormSection>

      <FormSection title="Objectif + Audience">
        <select
          value={brief.objective.type}
          onChange={(e) => setBrief({ ...brief, objective: { ...brief.objective, type: e.target.value as CampaignBrief["objective"]["type"] } })}
        >
          <option value="generate_leads">Generer des leads</option>
          <option value="sell_direct">Vendre directement</option>
          <option value="brand_awareness">Notoriete</option>
          <option value="get_dms">Obtenir des DM</option>
          <option value="limited_offer">Promouvoir une offre limitee</option>
          <option value="launch_product">Lancer un nouveau produit</option>
          <option value="local_clients">Recruter des clients locaux</option>
          <option value="other">Autre</option>
        </select>
        <input
          placeholder="Client ideal"
          value={brief.audience.idealCustomer}
          onChange={(e) => setBrief({ ...brief, audience: { ...brief.audience, idealCustomer: e.target.value } })}
          required
        />
        <textarea
          placeholder="Probleme principal"
          value={brief.audience.mainProblem}
          onChange={(e) => setBrief({ ...brief, audience: { ...brief.audience, mainProblem: e.target.value } })}
          required
        />
        <textarea
          placeholder="Desir principal"
          value={brief.audience.mainDesire}
          onChange={(e) => setBrief({ ...brief, audience: { ...brief.audience, mainDesire: e.target.value } })}
          required
        />
        <textarea
          placeholder="Objections frequentes"
          value={brief.audience.frequentObjections}
          onChange={(e) =>
            setBrief({ ...brief, audience: { ...brief.audience, frequentObjections: e.target.value } })
          }
          required
        />
      </FormSection>

      <FormSection title="Style + Formats + Assets">
        <input
          placeholder="Tons (ex: premium, direct, emotionnel)"
          value={brief.style.desiredTones.join(", ")}
          onChange={(e) =>
            setBrief({
              ...brief,
              style: { ...brief.style, desiredTones: e.target.value.split(",").map((t) => t.trim()).filter(Boolean) },
            })
          }
        />
        <input
          placeholder="Style visuel"
          value={brief.style.visualStyle}
          onChange={(e) => setBrief({ ...brief, style: { ...brief.style, visualStyle: e.target.value } })}
          required
        />
        <input
          placeholder="Couleurs de marque"
          value={brief.style.brandColors}
          onChange={(e) => setBrief({ ...brief, style: { ...brief.style, brandColors: e.target.value } })}
          required
        />
        <input
          placeholder="Formats ex: 4:5, 9:16, 1:1"
          value={brief.formats.join(", ")}
          onChange={(e) =>
            setBrief({
              ...brief,
              formats: e.target.value
                .split(",")
                .map((f) => f.trim())
                .filter((f): f is CampaignBrief["formats"][number] => ["4:5", "9:16", "1:1", "16:9"].includes(f)),
            })
          }
        />
        <textarea
          placeholder="Notes libres et assets"
          value={brief.assets.freeNotes}
          onChange={(e) => setBrief({ ...brief, assets: { ...brief.assets, freeNotes: e.target.value } })}
        />
      </FormSection>

      <button type="submit" className="btn-primary btn-submit" disabled={isLoading}>
        {isLoading ? "Generation en cours…" : "Generer ma campagne"}
      </button>
    </form>
  );
}
