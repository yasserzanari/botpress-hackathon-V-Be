import type { CampaignSchemaInput } from "./campaignSchema";

/** Payload POST depuis le wizard V!BE (`frontend/`). */
export type VibeFormPayload = {
  businessName?: string;
  businessType?: string;
  location?: string;
  targetCustomer?: string;
  styleVibe?: string;
  description?: string;
  logo?: string;
  channels?: string[];
};

function padMin(s: string, min: number, filler: string): string {
  let t = String(s ?? "").trim();
  while (t.length < min) {
    t = `${t} ${filler}`.trim();
  }
  return t;
}

function inferLanguage(location: string): "fr" | "en" | "bilingual" {
  const a = location.toLowerCase();
  if (
    a.includes("qc") ||
    a.includes("québec") ||
    a.includes("quebec") ||
    a.includes("montréal") ||
    a.includes("montreal") ||
    a.includes("france") ||
    a.includes("paris") ||
    a.includes("belgium") ||
    a.includes("belgique")
  )
    return "fr";
  if (
    a.includes("usa") ||
    a.includes("united states") ||
    a.includes("u.k.") ||
    a.includes(" uk") ||
    a.includes("london") ||
    a.includes("new york")
  )
    return "en";
  return "bilingual";
}

function isHttpUrl(s: string): boolean {
  return /^https?:\/\//i.test(s.trim());
}

/**
 * Convertit les champs du formulaire V!BE en entrée validable par `campaignSchema`.
 */
export function vibePayloadToCampaignInput(
  payload: VibeFormPayload,
  opts?: { productImageUrls?: string[] },
): CampaignSchemaInput {
  const businessName = padMin(payload.businessName ?? "", 2, "Brand");
  const industry = padMin(payload.businessType ?? "", 2, "Business");
  const targetGeo = padMin(payload.location ?? "", 2, "Local area");
  const lang = inferLanguage(targetGeo);

  const descRaw = String(payload.description ?? "").trim();
  const shortDescription =
    descRaw.length >= 10
      ? descRaw
      : lang === "en"
        ? `${businessName} offers valuable ${industry} services for customers in ${targetGeo}. Quality and clarity drive every interaction.`
        : `${businessName} propose des services ${industry} utiles pour la clientèle à ${targetGeo}. Qualité et clarté au rendez-vous.`;

  const idealCustomer = padMin(
    payload.targetCustomer ?? "",
    3,
    lang === "en" ? "Local customers seeking reliability." : "Clientèle locale en quête de fiabilité.",
  );

  const vibe = String(payload.styleVibe ?? "").trim();
  const tones =
    vibe.length > 0
      ? vibe
          .split(/[,;/|]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 5)
      : lang === "en"
        ? ["professional", "trustworthy"]
        : ["professionnel", "rassurant"];

  const logoRaw = String(payload.logo ?? "").trim();
  const logo = logoRaw && isHttpUrl(logoRaw) ? logoRaw : undefined;

  const productImages = (opts?.productImageUrls ?? []).filter((u) => typeof u === "string" && u.length > 0);

  const mainOffer =
    descRaw.length >= 3
      ? padMin(descRaw.slice(0, 120), 3, lang === "en" ? "Core services" : "Offre principale")
      : lang === "en"
        ? `Trusted ${industry} offerings tailored to your needs.`
        : `Offres ${industry} fiables adaptées à vos besoins.`;

  const problem =
    lang === "en"
      ? "Choosing the right partner without wasting time or budget."
      : "Choisir le bon partenaire sans perdre temps ni budget.";
  const desire =
    lang === "en"
      ? "Clear outcomes, confident decisions, and a partner who delivers."
      : "Des résultats clairs, des décisions sereines et un partenaire qui livre.";
  const objections =
    lang === "en"
      ? "Price, timing, and uncertainty about fit."
      : "Prix, délais et incertitude sur l’adéquation.";

  return {
    company: {
      companyName: businessName,
      industry,
      shortDescription: padMin(shortDescription, 10, "Description."),
      mainOffer,
      targetGeo,
      language: lang,
    },
    objective: {
      type: "brand_awareness",
    },
    audience: {
      idealCustomer,
      mainProblem: problem,
      mainDesire: desire,
      frequentObjections: objections,
      awarenessLevel: "warm",
    },
    style: {
      desiredTones: tones.length ? tones : ["professionnel"],
      marketingAggressiveness: "medium",
      visualStyle: padMin(vibe || (lang === "en" ? "Clean modern visuals with strong hierarchy." : "Visuels modernes épurés avec hiérarchie claire."), 3, "Modern"),
      brandColors: lang === "en" ? "#111827, #2563eb, #f9fafb" : "#111827, #2563eb, #f9fafb",
      wordsToAvoid: "",
      mandatoryWords: businessName,
    },
    formats: ["16:9", "4:5"],
    assets: {
      productImages,
      oldAds: [],
      ...(logo ? { logo } : {}),
      freeNotes: payload.channels?.length
        ? `Priority channels from V!BE intake: ${payload.channels.join(", ")}.`
        : undefined,
    },
  };
}
