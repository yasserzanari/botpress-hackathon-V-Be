#!/usr/bin/env node
/**
 * E2E : AdForge ↔ WebsiteGenerator (API HTTP).
 *
 * Modes :
 *   --smoke (défaut) : health → /api/vibe/map → campagne synthétique → site web → GET preview (~ secondes).
 *   --full             : inclut POST /api/campaigns/generate (Gemini réel peut prendre plusieurs minutes).
 *
 * Variables : ADFORGE_URL, WEBSITE_GENERATOR_URL, E2E_GENERATE_TIMEOUT_MS (full, défaut 600000).
 */

import crypto from "node:crypto";

const args = new Set(process.argv.slice(2));
const MODE_SMOKE = !args.has("--full");
const MODE_FULL = args.has("--full");

const ADFORGE = process.env.ADFORGE_URL ?? "http://127.0.0.1:8787";
const WG = (process.env.WEBSITE_GENERATOR_URL ?? process.env.WG_URL ?? "http://127.0.0.1:8080").replace(
  /\/$/,
  "",
);
const FULL_GENERATE_MS = Number(process.env.E2E_GENERATE_TIMEOUT_MS ?? 600_000);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServices(maxMs = 120000) {
  const start = Date.now();
  process.stderr.write("Waiting for services");
  while (Date.now() - start < maxMs) {
    try {
      const [hAdf, hWg] = await Promise.all([
        fetch(`${ADFORGE}/api/health`, { signal: AbortSignal.timeout(4000) }),
        fetch(`${WG}/`, { signal: AbortSignal.timeout(4000), method: "GET" }),
      ]);
      if (hAdf.ok && hWg.ok) {
        process.stderr.write("\n");
        return true;
      }
    } catch {
      /* retry */
    }
    process.stderr.write(".");
    await sleep(2500);
  }
  process.stderr.write("\n");
  return false;
}

/** @param {Record<string, unknown>} campaignBrief résultat de campaignSchema (champ campaign de /api/vibe/map) */
function buildSyntheticCampaignResult(campaignBrief) {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    brief: campaignBrief,
    marketResearch: {
      trendSummary: "E2E — tendances locales boulangerie / snacking.",
      competitorInsights: ["Offres génériques sur le quartier.", "Peu de preuves sociales visibles."],
      audienceSignals: ["Recherche de proximité et qualité.", "Sensibilité au prix modérée si le produit est fort."],
      opportunities: ["Mettre en avant la fraîcheur quotidienne.", "Raconter une histoire quartier simple."],
      recommendedPositioning: "Boulangerie de quartier premium-accessible.",
    },
    marketingAnalysis: {
      positioning: `${campaignBrief.company.companyName} — pains artisanaux et viennoiseries pour ${campaignBrief.company.targetGeo}.`,
      audienceSummary: campaignBrief.audience.idealCustomer,
      pains: [campaignBrief.audience.mainProblem, "Manque de temps le matin"],
      benefits: ["Fraîcheur quotidienne", "Circuit court", "Accueil quartier"],
      objections: [campaignBrief.audience.frequentObjections],
      strongestAngles: ["Fraîcheur quotidienne", "Quartier & authenticité", "Offre simple à comprendre"],
    },
    adAngles: [
      {
        id: "e2e-angle-1",
        angleName: "La boulangérie du coin",
        insight: "Les clients veulent une preuve immédiate de fraîcheur.",
        hook: "Sortez du four ce matin.",
        promise: "Viennoiseries et pains prêts pour votre pause.",
        reasonToBelieve: "Fabrication locale et rotation quotidienne.",
        cta: "Passer commande",
      },
    ],
    adCopy: [
      {
        angleId: "e2e-angle-1",
        primaryText: "Votre pause goût artisanal à deux pas.",
        headline: `${campaignBrief.company.companyName} — frais chaque jour`,
        description: "Sélection pains et viennoiseries pour la pause déjeuner.",
        cta: "Découvrir la carte",
        caption: "#boulangerie #local",
        punchyVersion: "Frais ce matin.",
        professionalVersion: "Une sélection artisanale renouvelée chaque jour.",
        imageText: "Pain & café",
      },
    ],
    imagePrompts: [],
    generatedImages: [
      {
        angleId: "e2e-angle-1",
        format: "16:9",
        prompt: "E2E placeholder",
        imageUrl: "https://picsum.photos/seed/e2ewg/1200/675",
        usage: "portfolio",
        conceptTitle: "Hero landing",
        conceptDescription: "Visuel hero minimal pour E2E.",
      },
    ],
    finalRecommendation: {
      firstTest: "Tester un hero ultra simple + preuve quartier.",
      why: "Réduit la friction cognitive et valorise la proximité.",
      audiencesToTest: ["Clients à 500 m du lieu"],
      budgetRecommendation: "Budget léarning Meta court.",
      keyMetrics: ["CTR", "Temps sur landing", "Prises de contact"],
      nextIterationTips: ["Ajouter avis Google courts en dessous du hero."],
    },
    totalSummary: "Campagne synthétique E2E — smoke test pipeline website.",
  };
}

async function runSmoke() {
  const vibeBody = {
    businessName: "E2E Bakery Co",
    businessType: "Bakery",
    location: "Montreal, QC, Canada",
    targetCustomer: "Local food lovers and commuters",
    styleVibe: "warm, artisan, premium",
    description:
      "Fresh sourdough, viennoiseries, and seasonal pastries baked daily for Montreal neighbourhoods since 2024.",
    logo: "",
    channels: ["Website"],
    productImageUrls: [],
  };

  const mapRes = await fetch(`${ADFORGE}/api/vibe/map`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(vibeBody),
  });
  if (!mapRes.ok) {
    console.error("POST /api/vibe/map failed", mapRes.status, await mapRes.text());
    process.exit(1);
  }
  const mapped = await mapRes.json();
  console.log("OK vibe/map →", mapped.campaign?.company?.companyName);

  const synthetic = buildSyntheticCampaignResult(mapped.campaign);

  const siteRes = await fetch(`${ADFORGE}/api/website/generate-from-campaign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ campaign: synthetic }),
  });
  if (!siteRes.ok) {
    console.error("POST /api/website/generate-from-campaign failed", siteRes.status, await siteRes.text());
    process.exit(1);
  }
  const site = await siteRes.json();
  const previewUrl = site.previewAbsoluteUrl || `${WG}${site.previewUrl}`;
  console.log("OK website → projectId", site.projectId);

  const prev = await fetch(previewUrl, { signal: AbortSignal.timeout(60000) });
  if (!prev.ok) {
    console.error("GET preview failed", prev.status);
    process.exit(1);
  }
  const html = await prev.text();
  const lower = html.toLowerCase();
  if (!lower.includes("<html")) {
    console.error("Preview body is not HTML");
    process.exit(1);
  }
  if (!lower.includes("tailwind") && !lower.includes("data-section")) {
    console.error("Preview HTML missing expected markers");
    process.exit(1);
  }
  console.log(`E2E smoke OK — preview ${html.length} bytes`);
}

async function runFull() {
  const vibeBody = {
    businessName: "E2E Bakery Co",
    businessType: "Bakery",
    location: "Montreal, QC, Canada",
    targetCustomer: "Local food lovers and commuters",
    styleVibe: "warm, artisan, premium",
    description:
      "Fresh sourdough, viennoiseries, and seasonal pastries baked daily for Montreal neighbourhoods since 2024.",
    logo: "",
    channels: ["Website"],
    productImageUrls: [],
  };

  const mapRes = await fetch(`${ADFORGE}/api/vibe/map`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(vibeBody),
  });
  if (!mapRes.ok) {
    console.error("POST /api/vibe/map failed", mapRes.status, await mapRes.text());
    process.exit(1);
  }
  const mapped = await mapRes.json();
  console.log("OK vibe/map →", mapped.campaign?.company?.companyName);
  console.log("Calling /api/campaigns/generate (can take minutes if Gemini + images are enabled)…");

  const genRes = await fetch(`${ADFORGE}/api/campaigns/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(mapped.campaign),
    signal: AbortSignal.timeout(FULL_GENERATE_MS),
  });
  if (!genRes.ok) {
    console.error("POST /api/campaigns/generate failed", genRes.status, await genRes.text());
    process.exit(1);
  }
  const saved = await genRes.json();
  if (!saved.id) {
    console.error("Campaign save missing id", saved);
    process.exit(1);
  }
  console.log("OK campaigns/generate → id", saved.id);

  const siteRes = await fetch(`${ADFORGE}/api/website/generate-from-campaign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ campaignId: saved.id }),
    signal: AbortSignal.timeout(120000),
  });
  if (!siteRes.ok) {
    console.error("POST /api/website/generate-from-campaign failed", siteRes.status, await siteRes.text());
    process.exit(1);
  }
  const site = await siteRes.json();
  const previewUrl = site.previewAbsoluteUrl || `${WG}${site.previewUrl}`;
  console.log("OK website → projectId", site.projectId);

  const prev = await fetch(previewUrl, { signal: AbortSignal.timeout(60000) });
  if (!prev.ok) {
    console.error("GET preview failed", prev.status);
    process.exit(1);
  }
  const html = await prev.text();
  const lower = html.toLowerCase();
  if (!lower.includes("<html")) {
    console.error("Preview body is not HTML");
    process.exit(1);
  }
  if (!lower.includes("tailwind") && !lower.includes("data-section")) {
    console.error("Preview HTML missing expected markers");
    process.exit(1);
  }
  console.log(`E2E full OK — preview ${html.length} bytes`);
}

async function main() {
  console.log(`E2E mode=${MODE_FULL ? "full" : "smoke"}  AdForge=${ADFORGE}  WG=${WG}`);

  const up = await waitForServices();
  if (!up) {
    console.error("Services unreachable after timeout.");
    console.error("Start stack from repo root: npm run dev:all");
    process.exit(1);
  }

  if (MODE_FULL) {
    await runFull();
  } else {
    await runSmoke();
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
