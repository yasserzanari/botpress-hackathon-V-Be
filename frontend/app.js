import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const STORAGE_KEY = "vibe-brand-plan";

/** @param {string} u */
function trimTrailingSlash(u) {
  return String(u || "").replace(/\/$/, "");
}

/**
 * API ContentGeneration : `VITE_ADFORGE_API_URL` si défini, sinon même hôte que la page + port (LAN / mobile).
 * Évite `127.0.0.1` dans le bundle quand on ouvre `http://192.168.x.x:5174`.
 */
function urlLooksLoopback(url) {
  return (
    url.includes("127.0.0.1") ||
    url.includes("localhost") ||
    url.includes("[::1]") ||
    url.includes("::1")
  );
}

function getAdforgeApiUrl() {
  const { protocol, hostname } = window.location;
  const port = import.meta.env.VITE_ADFORGE_API_PORT ?? "8787";
  const autoBase = trimTrailingSlash(`${protocol}//${hostname}:${port}`);
  const env = import.meta.env.VITE_ADFORGE_API_URL;
  if (env == null || String(env).trim() === "") return autoBase;
  const trimmed = trimTrailingSlash(env);
  if (
    urlLooksLoopback(trimmed) &&
    hostname &&
    hostname !== "localhost" &&
    hostname !== "127.0.0.1"
  ) {
    return autoBase;
  }
  return trimmed;
}

/** Base publique WebsiteGenerator pour iframe / liens (même logique que l’API). */
function getWebsiteGeneratorPublicBase() {
  const { protocol, hostname } = window.location;
  const port = import.meta.env.VITE_WEBSITE_GENERATOR_PORT ?? "8080";
  const autoBase = trimTrailingSlash(`${protocol}//${hostname}:${port}`);
  const env = import.meta.env.VITE_WEBSITE_GENERATOR_URL;
  if (env == null || String(env).trim() === "") return autoBase;
  const trimmed = trimTrailingSlash(env);
  if (
    urlLooksLoopback(trimmed) &&
    hostname &&
    hostname !== "localhost" &&
    hostname !== "127.0.0.1"
  ) {
    return autoBase;
  }
  return trimmed;
}

/**
 * Le backend renvoie souvent `http://127.0.0.1:8080/...` ; depuis un autre poste ça échoue.
 * Réécrit vers l’hôte actuel (ex. 192.168.6.248).
 * @param {string} url
 */
function rewriteLocalPreviewUrl(url) {
  if (!url || typeof url !== "string") return url;
  try {
    const u = new URL(url, window.location.href);
    if (u.hostname === "127.0.0.1" || u.hostname === "localhost") {
      u.hostname = window.location.hostname;
      const wgPort = String(import.meta.env.VITE_WEBSITE_GENERATOR_PORT ?? "8080");
      if (wgPort) u.port = wgPort;
    }
    return u.toString();
  } catch {
    return url;
  }
}

const defaultChannels = ["LinkedIn", "Instagram", "X", "Website"];
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let currentStep = 1;
let selectedImageFiles = [];
let latestPayload = null;
let latestPlan = null;
/** @type {string | null} */
let latestCampaignId = null;
/** Snapshot complet renvoyé par ContentGeneration (`POST /api/campaigns/generate`). */
let latestCampaignResult = null;

/** Set `VITE_ALLOW_MOCK_FALLBACK=true` for offline demo; otherwise errors show if ContentGeneration is down. */
const ALLOW_MOCK_FALLBACK = import.meta.env.VITE_ALLOW_MOCK_FALLBACK === "true";

setupGlobalAnimations();
setupReactiveControls();
setupSectionRevealAnimations();
highlightCurrentNav();

const pageType = document.body.dataset.page;
if (pageType === "questions") initQuestionsPage();
if (pageType === "results") initResultsPage();

function capStr(s, n) {
  if (!s) return "";
  return s.length > n ? `${s.slice(0, n)}…` : s;
}

function setGlobalLoading(on) {
  const el = document.getElementById("globalLoadingBar");
  if (!el) return;
  el.classList.toggle("hidden", !on);
  el.setAttribute("aria-busy", on ? "true" : "false");
  el.setAttribute("aria-hidden", on ? "false" : "true");
}

function campaignToPlanView(saved) {
  const c = saved.brief.company;
  const bullets =
    saved.finalRecommendation?.keyMetrics?.length > 0
      ? saved.finalRecommendation.keyMetrics.slice(0, 4)
      : saved.marketingAnalysis.strongestAngles.slice(0, 4);
  return {
    businessLabel: `${c.companyName} (${c.industry})`,
    positioning: saved.marketingAnalysis.positioning,
    marketingBullets: bullets,
    assetBullets: [
      `${saved.generatedImages?.length ?? 0} visuals generated for ads and social.`,
      capStr(saved.totalSummary || "Campaign aligned to your V!BE brief.", 200)
    ]
  };
}

async function uploadProductImagesIfAny() {
  if (!selectedImageFiles.length) return [];
  const fd = new FormData();
  selectedImageFiles.forEach((file) => fd.append("images", file));
  const res = await fetch(`${getAdforgeApiUrl()}/api/vibe/uploads`, { method: "POST", body: fd });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || "Image upload failed");
  }
  const data = await res.json();
  return data.urls || [];
}

async function mapVibeToCampaign(payload, imageUrls) {
  const res = await fetch(`${getAdforgeApiUrl()}/api/vibe/map`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      businessName: payload.businessName,
      businessType: payload.businessType,
      location: payload.location,
      targetCustomer: payload.targetCustomer,
      styleVibe: payload.styleVibe,
      description: payload.description,
      logo: payload.logo,
      channels: payload.channels,
      productImageUrls: imageUrls
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "map failed");
  }
  const data = await res.json();
  return data.campaign;
}

async function postCampaignGenerate(campaign) {
  const res = await fetch(`${getAdforgeApiUrl()}/api/campaigns/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(campaign)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "campaign generate failed");
  }
  return res.json();
}

async function runAdForgePipeline(payload) {
  const urls = await uploadProductImagesIfAny();
  const campaign = await mapVibeToCampaign(payload, urls);
  const saved = await postCampaignGenerate(campaign);
  latestCampaignId = saved.id || null;
  latestCampaignResult = saved;
  return campaignToPlanView(saved);
}

/** sessionStorage ~5 Mo : les images en data URL / prompts géants explosent le quota. */
const STORAGE_SAFE_CHARS = 4_000_000;

/** @param {unknown} result */
function slimCampaignResultForStorage(result) {
  if (!result || typeof result !== "object") return null;
  try {
    const r = JSON.parse(JSON.stringify(result));
    const truncate = (s, max) =>
      typeof s === "string" && s.length > max ? `${s.slice(0, max)}…` : s;
    if (r.brief?.assets && typeof r.brief.assets === "object") {
      const a = r.brief.assets;
      if (typeof a.logo === "string" && a.logo.startsWith("data:")) a.logo = "";
      if (Array.isArray(a.productImages)) {
        a.productImages = a.productImages.map((u) =>
          typeof u === "string" && u.startsWith("data:") ? "" : u
        );
      }
    }
    if (Array.isArray(r.generatedImages)) {
      r.generatedImages = r.generatedImages.map((img) => ({
        ...img,
        imageUrl:
          typeof img.imageUrl === "string" && img.imageUrl.startsWith("data:")
            ? ""
            : img.imageUrl,
        prompt: truncate(img.prompt, 1500),
      }));
    }
    if (Array.isArray(r.imagePrompts)) {
      r.imagePrompts = r.imagePrompts.map((p) => ({
        ...p,
        prompt: truncate(p.prompt, 1500),
      }));
    }
    if (typeof r.totalSummary === "string") {
      r.totalSummary = truncate(r.totalSummary, 10000);
    }
    return r;
  } catch {
    return null;
  }
}

/** @param {Record<string, unknown>} blob */
function tryWriteSession(blob) {
  let json;
  try {
    json = JSON.stringify(blob);
  } catch {
    return false;
  }
  if (json.length > STORAGE_SAFE_CHARS) return false;
  try {
    sessionStorage.setItem(STORAGE_KEY, json);
    return true;
  } catch {
    return false;
  }
}

function persistSessionPlan() {
  const slim =
    latestCampaignResult != null ? slimCampaignResultForStorage(latestCampaignResult) : null;
  const blob = {
    payload: serializePayloadForStorage(latestPayload),
    plan: latestPlan,
    campaignId: latestCampaignId,
    campaignResult: slim,
    source: latestCampaignResult ? "adforge" : "mock",
  };
  if (tryWriteSession(blob)) return;
  if (tryWriteSession({ ...blob, campaignResult: null })) return;
  tryWriteSession({
    payload: blob.payload,
    plan: blob.plan,
    campaignId: blob.campaignId,
    campaignResult: null,
    source: blob.source,
  });
}

function escapeHtml(text) {
  if (text == null || text === "") return "";
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function hydrateCampaignFromApi() {
  if (!latestCampaignId) return;
  try {
    const res = await fetch(`${getAdforgeApiUrl()}/api/campaigns/${latestCampaignId}`);
    if (res.ok) {
      latestCampaignResult = await res.json();
      persistSessionPlan();
    }
  } catch {
    /* garder le snapshot sessionStorage */
  }
}

/** @param {Response} res @param {Record<string, unknown>} data */
function formatWebsiteGenerateError(res, data) {
  const hint = typeof data.hint === "string" ? data.hint : "";
  const detail =
    typeof data.details === "string"
      ? data.details
      : typeof data.details?.error === "string"
        ? data.details.error
        : typeof data.details?.message === "string"
          ? data.details.message
          : "";
  const main =
    typeof data.error === "string"
      ? data.error
      : data.success === false && typeof data.message === "string"
        ? data.message
        : "";
  const tail = detail ? `${detail}`.slice(0, 400) : "";
  const parts = [main || `Erreur HTTP ${res.status}`, hint, tail].filter(Boolean);
  return parts.join(" — ");
}

/** @param {HTMLElement | null} outputsEl @param {HTMLElement | null} bannerEl */
function renderCampaignDetail(outputsEl, bannerEl) {
  if (bannerEl) {
    bannerEl.classList.add("hidden");
    bannerEl.classList.remove("mock");
    if (!latestCampaignResult && latestPlan) {
      bannerEl.textContent = ALLOW_MOCK_FALLBACK
        ? "Demo plan — start ContentGeneration on port 8787 for full AI outputs and website generation."
        : "Campaign detail unavailable — regenerate from Questions with the ContentGeneration API running.";
      bannerEl.classList.toggle("mock", ALLOW_MOCK_FALLBACK);
      bannerEl.classList.remove("hidden");
    }
  }

  if (!outputsEl) return;
  if (!latestCampaignResult) {
    outputsEl.classList.add("hidden");
    outputsEl.innerHTML = "";
    return;
  }

  outputsEl.classList.remove("hidden");
  outputsEl.innerHTML = buildCampaignOutputsHtml(latestCampaignResult);
  const cards = outputsEl.querySelectorAll(".cg-output-card");
  if (!prefersReducedMotion && cards.length) {
    gsap.fromTo(cards, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.28, stagger: 0.05 });
  }
}

/** @param {Record<string, unknown>} c */
function buildCampaignOutputsHtml(c) {
  const brief = c.brief;
  const company = brief?.company || {};
  const objective = brief?.objective || {};
  const audience = brief?.audience || {};
  const style = brief?.style || {};
  const assets = brief?.assets || {};
  const ma = c.marketingAnalysis || {};
  const mr = c.marketResearch || {};
  const fr = c.finalRecommendation || {};

  const angles = Array.isArray(c.adAngles) ? c.adAngles : [];
  const copies = Array.isArray(c.adCopy) ? c.adCopy : [];
  const prompts = Array.isArray(c.imagePrompts) ? c.imagePrompts : [];
  const images = Array.isArray(c.generatedImages) ? c.generatedImages : [];

  const objectiveLabel =
    objective.type === "other" && objective.customObjective
      ? objective.customObjective
      : String(objective.type || "").replace(/_/g, " ") || "—";

  let briefHtml = `
    <article class="cg-output-card">
      <h3>Brief</h3>
      <p class="cg-output-meta">Campaign <code>${escapeHtml(c.id)}</code> · ${escapeHtml(c.createdAt)}</p>
      <h4>Company</h4>
      <ul class="cg-tag-list">
        <li>${escapeHtml(company.companyName)}</li>
        <li>${escapeHtml(company.industry)}</li>
        <li>${escapeHtml(company.targetGeo)}</li>
        <li>${escapeHtml(company.language)}</li>
      </ul>
      <p class="cg-copy-block">${escapeHtml(company.shortDescription)}</p>
      <p class="cg-copy-block"><strong>Offer:</strong> ${escapeHtml(company.mainOffer)}</p>
      <h4>Objective</h4>
      <p class="cg-copy-block">${escapeHtml(objectiveLabel)}</p>
      <h4>Audience</h4>
      <p class="cg-copy-block">${escapeHtml(audience.idealCustomer)}</p>
      <p class="cg-copy-block"><strong>Pain:</strong> ${escapeHtml(audience.mainProblem)}</p>
      <p class="cg-copy-block"><strong>Desire:</strong> ${escapeHtml(audience.mainDesire)}</p>
      <h4>Tone & style</h4>
      <p class="cg-copy-block">${escapeHtml(style.visualStyle)}</p>
      ${style.desiredTones?.length ? `<ul>${style.desiredTones.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>` : ""}
      ${assets.productImages?.length ? `<h4>Reference images</h4><ul>${assets.productImages.map((u) => `<li>${escapeHtml(u)}</li>`).join("")}</ul>` : ""}
    </article>
  `;

  let analysisHtml = `
    <article class="cg-output-card">
      <h3>Marketing analysis</h3>
      <p class="cg-copy-block">${escapeHtml(ma.positioning)}</p>
      <p class="cg-copy-block">${escapeHtml(ma.audienceSummary)}</p>
      <h4>Pains</h4>${ma.pains?.length ? `<ul>${ma.pains.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "<p class=\"cg-copy-block\">—</p>"}
      <h4>Benefits</h4>${ma.benefits?.length ? `<ul>${ma.benefits.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "<p class=\"cg-copy-block\">—</p>"}
      <h4>Strongest angles</h4>${ma.strongestAngles?.length ? `<ul>${ma.strongestAngles.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "<p class=\"cg-copy-block\">—</p>"}
    </article>
  `;

  let researchHtml = `
    <article class="cg-output-card">
      <h3>Market research</h3>
      <p class="cg-copy-block">${escapeHtml(mr.trendSummary)}</p>
      <h4>Competitors</h4>${mr.competitorInsights?.length ? `<ul>${mr.competitorInsights.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "<p class=\"cg-copy-block\">—</p>"}
      <h4>Audience signals</h4>${mr.audienceSignals?.length ? `<ul>${mr.audienceSignals.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "<p class=\"cg-copy-block\">—</p>"}
      <h4>Opportunities</h4>${mr.opportunities?.length ? `<ul>${mr.opportunities.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "<p class=\"cg-copy-block\">—</p>"}
      <p class="cg-copy-block"><strong>Recommended positioning:</strong> ${escapeHtml(mr.recommendedPositioning)}</p>
    </article>
  `;

  const anglesHtml =
    angles.length > 0
      ? `<article class="cg-output-card"><h3>Ad angles (${angles.length})</h3>${angles
          .map(
            (a) => `
      <div class="cg-angle-card">
        <h5>${escapeHtml(a.angleName)}</h5>
        <p class="cg-copy-block">${escapeHtml(a.insight)}</p>
        <p class="cg-copy-block"><strong>Hook:</strong> ${escapeHtml(a.hook)}</p>
        <p class="cg-copy-block"><strong>Promise:</strong> ${escapeHtml(a.promise)}</p>
        <p class="cg-copy-block"><strong>CTA :</strong> ${escapeHtml(a.cta)}</p>
      </div>`
          )
          .join("")}</article>`
      : "";

  const copyHtml =
    copies.length > 0
      ? `<article class="cg-output-card"><h3>Ad copy (${copies.length})</h3>${copies
          .map(
            (cp) => `
      <div class="cg-angle-card">
        <h5>${escapeHtml(cp.headline)}</h5>
        <p class="cg-copy-block">${escapeHtml(cp.primaryText)}</p>
        <p class="cg-copy-block"><strong>Caption:</strong> ${escapeHtml(cp.caption)}</p>
      </div>`
          )
          .join("")}</article>`
      : "";

  const promptsHtml =
    prompts.length > 0
      ? `<article class="cg-output-card"><h3>Image prompts (${prompts.length})</h3><ul>${prompts
          .map((p) => `<li>${escapeHtml(p.conceptTitle)} — ${escapeHtml(p.prompt)}</li>`)
          .join("")}</ul></article>`
      : "";

  const imgsHtml =
    images.length > 0
      ? `<article class="cg-output-card"><h3>Generated visuals (${images.length})</h3><div class="cg-images-grid">${images
          .map(
            (img) => `
      <figure>
        <img src="${escapeHtml(img.imageUrl)}" alt="${escapeHtml(img.conceptTitle || "")}" loading="lazy" />
        <figcaption>${escapeHtml(img.conceptTitle)} · ${escapeHtml(img.format)}</figcaption>
      </figure>`
          )
          .join("")}</div></article>`
      : "";

  let recoHtml = `
    <article class="cg-output-card">
      <h3>Final recommendation</h3>
      <p class="cg-copy-block">${escapeHtml(fr.firstTest)}</p>
      <p class="cg-copy-block">${escapeHtml(fr.why)}</p>
      <h4>Metrics</h4>${fr.keyMetrics?.length ? `<ul>${fr.keyMetrics.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : ""}
      <h4>Next iterations</h4>${fr.nextIterationTips?.length ? `<ul>${fr.nextIterationTips.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : ""}
    </article>
  `;

  const summaryHtml = c.totalSummary
    ? `<article class="cg-output-card"><h3>Summary</h3><p class="cg-copy-block">${escapeHtml(c.totalSummary)}</p></article>`
    : "";

  return briefHtml + analysisHtml + researchHtml + anglesHtml + copyHtml + promptsHtml + imgsHtml + recoHtml + summaryHtml;
}

/**
 * Demande uniquement la création HTML côté WebsiteGenerator à partir de la campagne déjà sauvegardée.
 * Ne relance pas ContentGeneration (pas de nouveau Gemini / Nano Banana).
 *
 * Ordre : `campaignId` seul (léger) → fallback corps JSON **uniquement** si la campagne n’existe plus sur le serveur (404),
 * pour éviter un double appel WG après une erreur 502 ou un payload géant inutile.
 */
async function postWebsiteGenerateFromCampaign() {
  const url = `${getAdforgeApiUrl()}/api/website/generate-from-campaign`;
  const headers = { "Content-Type": "application/json" };
  const id = latestCampaignId || latestCampaignResult?.id;

  if (id) {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ campaignId: id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { res, data };

    const msg = typeof data.error === "string" ? data.error.toLowerCase() : "";
    const campaignMissing =
      res.status === 404 ||
      msg.includes("not found") ||
      msg.includes("campaign not found");

    if (campaignMissing && latestCampaignResult) {
      const res2 = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ campaign: latestCampaignResult }),
      });
      const data2 = await res2.json().catch(() => ({}));
      return { res: res2, data: data2 };
    }

    return { res, data };
  }

  if (latestCampaignResult) {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ campaign: latestCampaignResult }),
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  return { res: new Response(null, { status: 400 }), data: {} };
}

/** Preview WG avec `?campaignId=` pour lien stable depuis V!BE (le générateur ignore les query params). */
function previewUrlWithCampaignId(absoluteUrl, campaignId) {
  if (!absoluteUrl || !campaignId) return absoluteUrl;
  try {
    const u = new URL(absoluteUrl, window.location.href);
    u.searchParams.set("campaignId", campaignId);
    return u.toString();
  } catch {
    return absoluteUrl;
  }
}

function initQuestionsPage() {
  const brandForm = document.getElementById("brandForm");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");
  const imageDropZone = document.getElementById("imageDropZone");
  const imageUploadInput = document.getElementById("imageUploadInput");
  const imageList = document.getElementById("imageList");
  const stepEls = Array.from(document.querySelectorAll(".question-step"));
  const generateBtn = document.getElementById("generateBtn");

  if (
    !brandForm ||
    !prevBtn ||
    !nextBtn ||
    !progressFill ||
    !progressText ||
    !imageDropZone ||
    !imageUploadInput ||
    !generateBtn
  ) {
    console.warn("[V!BE] Questions: éléments DOM manquants — assistant désactivé.");
    return;
  }

  setupImageUpload(imageDropZone, imageUploadInput, imageList);
  renderImageList(imageList);
  renderStep(stepEls, progressFill, progressText, prevBtn, nextBtn);

  prevBtn.addEventListener("click", () => {
    if (currentStep > 1) {
      currentStep -= 1;
      renderStep(stepEls, progressFill, progressText, prevBtn, nextBtn);
      pulseElement(prevBtn);
    }
  });

  nextBtn.addEventListener("click", () => {
    if (currentStep < stepEls.length) {
      currentStep += 1;
      renderStep(stepEls, progressFill, progressText, prevBtn, nextBtn);
      pulseElement(nextBtn);
    }
  });

  const generateError = document.getElementById("generateError");

  brandForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    latestPayload = collectFormData(brandForm);
    generateBtn.disabled = true;
    generateBtn.textContent = "Generating…";
    setGlobalLoading(true);
    if (generateError) {
      generateError.classList.add("hidden");
      generateError.textContent = "";
    }
    try {
      try {
        latestPlan = await runAdForgePipeline(latestPayload);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (!ALLOW_MOCK_FALLBACK) {
          if (generateError) {
            generateError.textContent =
              msg ||
              "ContentGeneration injoignable — vérifie que l’API tourne et que l’URL suit la page (LAN : ouvre le site via http://TON_IP:5174 sans VITE_ADFORGE_API_URL vers 127.0.0.1).";
            generateError.classList.remove("hidden");
          }
          return;
        }
        console.warn("[V!BE] AdForge unavailable, using local mock:", e);
        latestCampaignId = null;
        latestCampaignResult = null;
        latestPlan = await generateBrandPlanMock(latestPayload);
      }
      persistSessionPlan();
      window.location.href = "./results.html";
    } finally {
      setGlobalLoading(false);
      generateBtn.disabled = false;
      generateBtn.textContent = "Generate Brand Plan";
    }
  });
}

function initResultsPage() {
  const statusMessage = document.getElementById("statusMessage");
  const strategyCard = document.getElementById("strategyCard");
  const channelsSection = document.getElementById("channelsSection");
  const channelStack = document.getElementById("channelStack");
  const approvePlanBtn = document.getElementById("approvePlanBtn");
  const regenerateBtn = document.getElementById("regenerateBtn");
  const channelStackTemplate = document.getElementById("channelStackTemplate");

  if (!statusMessage || !strategyCard || !channelsSection || !channelStack || !approvePlanBtn || !regenerateBtn || !channelStackTemplate) {
    console.warn("[V!BE] Results: éléments DOM manquants — page partielle.");
    return;
  }

  const generateWebsiteBtn = document.getElementById("generateWebsiteBtn");
  const websiteGenStatus = document.getElementById("websiteGenStatus");
  const websitePreviewFrame = document.getElementById("websitePreviewFrame");
  const websiteOpenTab = document.getElementById("websiteOpenTab");
  const campaignOutputs = document.getElementById("campaignOutputs");
  const campaignSourceBanner = document.getElementById("campaignSourceBanner");

  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    latestPayload = parsed.payload;
    latestPlan = parsed.plan;
    latestCampaignId = parsed.campaignId ?? null;
    latestCampaignResult = parsed.campaignResult ?? null;
    if (latestPlan) {
      renderStrategy(latestPlan, statusMessage, strategyCard);
    } else {
      statusMessage.textContent = "Stored session is incomplete — start again from Questions.";
    }
    renderCampaignDetail(campaignOutputs, campaignSourceBanner);
  } else {
    statusMessage.textContent = "No plan found yet. Start from Questions to generate one.";
  }

  updateWebsiteControls(generateWebsiteBtn, websiteGenStatus, websitePreviewFrame, websiteOpenTab);

  void (async () => {
    await hydrateCampaignFromApi();
    renderCampaignDetail(campaignOutputs, campaignSourceBanner);
    updateWebsiteControls(generateWebsiteBtn, websiteGenStatus, websitePreviewFrame, websiteOpenTab);
  })();

  approvePlanBtn.addEventListener("click", async () => {
    if (!latestPayload || !latestPlan) return;
    statusMessage.textContent = "Plan approved. Building publishing blueprint...";
    channelsSection.classList.remove("hidden");
    if (!prefersReducedMotion) {
      gsap.fromTo(
        channelsSection,
        { autoAlpha: 0, y: 20, scale: 0.985 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, ease: "back.out(1.1)" }
      );
    }
    const channelOutput = await fetchChannelDeliverables(latestPayload, latestPlan);
    renderChannels(channelOutput, channelStack, channelStackTemplate);
  });

  regenerateBtn.addEventListener("click", async () => {
    if (!latestPayload) return;
    statusMessage.textContent = "Regenerating plan...";
    strategyCard.innerHTML = "<p>Refreshing recommendations...</p>";
    channelsSection.classList.add("hidden");
    regenerateBtn.disabled = true;
    setGlobalLoading(true);
    try {
      try {
        latestPlan = await runAdForgePipeline(latestPayload);
      } catch (e) {
        if (!ALLOW_MOCK_FALLBACK) {
          statusMessage.textContent = "Regeneration failed — check ContentGeneration.";
          strategyCard.innerHTML = `<p>${escapeHtml(e instanceof Error ? e.message : String(e))}</p>`;
          return;
        }
        console.warn("[V!BE] AdForge unavailable, mock regenerate:", e);
        latestCampaignId = null;
        latestCampaignResult = null;
        latestPlan = await generateBrandPlanMock(latestPayload);
      }
      renderStrategy(latestPlan, statusMessage, strategyCard);
      renderCampaignDetail(campaignOutputs, campaignSourceBanner);
      persistSessionPlan();
      websitePreviewFrame?.classList.add("hidden");
      websitePreviewFrame?.removeAttribute("src");
      if (websiteOpenTab) websiteOpenTab.classList.add("hidden");
      updateWebsiteControls(generateWebsiteBtn, websiteGenStatus, websitePreviewFrame, websiteOpenTab);
    } finally {
      setGlobalLoading(false);
      regenerateBtn.disabled = false;
    }
  });

  generateWebsiteBtn?.addEventListener("click", async () => {
    if (!latestCampaignId && !latestCampaignResult) {
      websiteGenStatus.textContent =
        "Run through Questions with ContentGeneration (save a campaign) or enable VITE_ALLOW_MOCK_FALLBACK for demo-only.";
      return;
    }
    websiteGenStatus.textContent =
      "Création de la landing à partir de la campagne déjà générée (sans nouvelle passe pubs / images IA)…";
    generateWebsiteBtn.disabled = true;
    setGlobalLoading(true);
    websitePreviewFrame?.classList.add("hidden");
    try {
      const { res, data } = await postWebsiteGenerateFromCampaign();
      if (!res.ok || data.success === false) {
        websiteGenStatus.textContent = formatWebsiteGenerateError(res, data);
        return;
      }
      const rawPreviewCandidate = String(data.previewAbsoluteUrl || data.previewUrl || "").trim();
      const rawPreview =
        rawPreviewCandidate || (data.projectId ? `/preview/${data.projectId}` : "");
      if (!rawPreview) {
        websiteGenStatus.textContent = "Réponse invalide : pas d’URL de prévisualisation.";
        return;
      }
      const wgBase = getWebsiteGeneratorPublicBase();
      let absolutePreview =
        rawPreview && String(rawPreview).startsWith("http")
          ? String(rawPreview)
          : rawPreview
            ? `${wgBase}${String(rawPreview).startsWith("/") ? "" : "/"}${rawPreview}`
            : "";
      absolutePreview = rewriteLocalPreviewUrl(absolutePreview);
      const campaignIdForPreview = data.campaignId || latestCampaignResult?.id || latestCampaignId || "";
      const url = previewUrlWithCampaignId(absolutePreview, campaignIdForPreview);

      websiteGenStatus.textContent = campaignIdForPreview
        ? `Aperçu prêt — campagne ${campaignIdForPreview}. Voir ci-dessous ou ouvrir dans un nouvel onglet.`
        : "Aperçu prêt — voir ci-dessous ou ouvrir dans un nouvel onglet.";

      if (websitePreviewFrame && url) {
        websitePreviewFrame.src = url;
        websitePreviewFrame.classList.remove("hidden");
      }
      if (websiteOpenTab && url) {
        websiteOpenTab.href = url;
        websiteOpenTab.textContent = "Ouvrir l’aperçu dans un nouvel onglet";
        websiteOpenTab.classList.remove("hidden");
      }
    } catch (e) {
      websiteGenStatus.textContent = String(e.message || e);
    } finally {
      setGlobalLoading(false);
      generateWebsiteBtn.disabled = false;
    }
  });
}

function updateWebsiteControls(generateWebsiteBtn, websiteGenStatus, websitePreviewFrame, websiteOpenTab) {
  if (!generateWebsiteBtn || !websiteGenStatus) return;
  const canGenerate = Boolean(latestCampaignId || latestCampaignResult);
  if (!canGenerate) {
    generateWebsiteBtn.disabled = true;
    websiteGenStatus.textContent =
      "Complete a ContentGeneration run (real API) or enable VITE_ALLOW_MOCK_FALLBACK for demo-only plans.";
  } else {
    generateWebsiteBtn.disabled = false;
    websiteGenStatus.textContent =
      "Construire une landing à partir des livrables déjà affichés (réutilise la campagne enregistrée — aucune régénération Gemini / Nano Banana).";
  }
  websitePreviewFrame?.classList.add("hidden");
  websiteOpenTab?.classList.add("hidden");
}

function renderStep(stepEls, progressFill, progressText, prevBtn, nextBtn) {
  stepEls.forEach((el) => {
    const stepNumber = Number(el.dataset.step);
    el.classList.toggle("active", stepNumber === currentStep);
  });

  const progressPercent = stepEls.length ? (currentStep / stepEls.length) * 100 : 0;
  if (progressFill && !prefersReducedMotion) {
    gsap.to(progressFill, { width: `${progressPercent}%`, duration: 0.42, ease: "power2.out" });
  } else if (progressFill) {
    progressFill.style.width = `${progressPercent}%`;
  }
  if (progressText) {
    progressText.textContent = `Step ${currentStep} of ${stepEls.length}`;
  }
  prevBtn?.classList.toggle("hidden", currentStep === 1);
  nextBtn?.classList.toggle("hidden", currentStep === stepEls.length);
  document.getElementById("generateBtn")?.classList.toggle("hidden", currentStep !== stepEls.length);
}

function collectFormData(brandForm) {
  const formData = new FormData(brandForm);
  const channels = formData.getAll("channels");
  return {
    businessName: cleanValue(formData.get("businessName")),
    businessType: cleanValue(formData.get("businessType")),
    location: cleanValue(formData.get("location")),
    targetCustomer: cleanValue(formData.get("targetCustomer")),
    styleVibe: cleanValue(formData.get("styleVibe")),
    description: cleanValue(formData.get("description")),
    logo: cleanValue(formData.get("logo")),
    images: selectedImageFiles.map((file) => ({ name: file.name, type: file.type, size: file.size })),
    channels: channels.length ? channels : defaultChannels
  };
}

function serializePayloadForStorage(payload) {
  return { ...payload, images: payload.images || [] };
}

function cleanValue(value) {
  return typeof value === "string" ? value.trim() : "";
}

function fallback(value, fallbackText) {
  return value || fallbackText;
}

function renderStrategy(plan, statusMessage, strategyCard) {
  if (!statusMessage || !strategyCard) return;
  statusMessage.textContent = "Your custom plan is ready to review.";
  strategyCard.innerHTML = `
    <h3>${plan.businessLabel}</h3>
    <p>${plan.positioning}</p>
    <h4>30-Day Marketing Focus</h4>
    <ul>${plan.marketingBullets.map((item) => `<li>${item}</li>`).join("")}</ul>
    <h4>Brand Asset Direction</h4>
    <ul>${plan.assetBullets.map((item) => `<li>${item}</li>`).join("")}</ul>
  `;
  const blocks = strategyCard.children;
  if (!prefersReducedMotion && blocks?.length) {
    gsap.fromTo(blocks, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.06 });
  }
}

function renderChannels(channelOutput, channelStack, channelStackTemplate) {
  if (!channelStack || !channelStackTemplate) return;
  channelStack.innerHTML = "";
  channelOutput.forEach((channelPlan) => {
    const item = channelStackTemplate.content.cloneNode(true);
    const nameEl = item.querySelector(".channel-name");
    const formatEl = item.querySelector(".channel-format");
    const listEl = item.querySelector(".schedule-list");
    if (!nameEl || !formatEl || !listEl) return;
    nameEl.textContent = channelPlan.channel;
    formatEl.textContent = channelPlan.format;
    listEl.innerHTML = channelPlan.schedule.map((entry) => `<li>${entry}</li>`).join("");
    channelStack.appendChild(item);
  });
  const stackItems = channelStack.querySelectorAll(".channel-stack-item");
  if (!prefersReducedMotion && stackItems.length) {
    gsap.fromTo(stackItems, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.06 });
  }
}

async function generateBrandPlanMock(payload) {
  await wait(900);
  const businessName = fallback(payload.businessName, "Your New Brand");
  const businessType = fallback(payload.businessType, "modern local business");
  const customer = fallback(payload.targetCustomer, "high-intent niche customers");
  const vibe = fallback(payload.styleVibe, "warm retro-modern and trustworthy");
  const location = fallback(payload.location, "your primary service area");
  return {
    businessLabel: `${businessName} (${businessType})`,
    positioning: `${businessName} should position itself as the go-to ${businessType} for ${customer} in ${location}, using a ${vibe} personality that stays consistent across visuals, copy, and posting rhythm.`,
    marketingBullets: [
      "Week 1: launch an intro story sequence and collect early audience signals.",
      "Week 2: publish authority posts and one customer-transformation narrative.",
      "Week 3: promote a specific offer with clear CTA and landing page conversion path.",
      "Week 4: repurpose best-performing content into ads and evergreen website sections."
    ],
    assetBullets: [
      `Logo direction: simplified emblem plus wordmark aligned to the "${vibe}" tone.`,
      "Image outputs: generate square, portrait, and landscape variants for social + website use.",
      "Landing page: hero value prop, trust proof block, offer section, and conversion CTA."
    ]
  };
}

async function fetchChannelDeliverables(payload, plan) {
  await wait(800);
  return payload.channels.map((channel) => ({
    channel,
    format: getFormatLine(channel),
    schedule: getScheduleForChannel(channel, plan.businessLabel)
  }));
}

function getFormatLine(channel) {
  const formatMap = {
    LinkedIn: "Format: thought leadership carousel + founder voice posts",
    Instagram: "Format: reels, carousels, and branded stories",
    X: "Format: short text threads + real-time takes",
    Facebook: "Format: community posts + offer spotlights",
    TikTok: "Format: short educational and behind-the-scenes videos",
    Website: "Format: conversion-first landing page with unified brand visuals"
  };
  return formatMap[channel] || "Format: channel-specific assets generated by AI";
}

function getScheduleForChannel(channel, businessLabel) {
  const scheduleMap = {
    LinkedIn: [`Mon 9:00 AM - Publish insight post tied to ${businessLabel}.`, "Wed 1:00 PM - Share a mini case-style story with CTA.", "Fri 10:00 AM - Post carousel with practical framework."],
    Instagram: ["Tue 11:30 AM - Reel introducing brand promise.", "Thu 6:00 PM - Carousel: before/after value sequence.", "Sun 5:00 PM - Story poll to gather audience feedback."],
    X: ["Mon 8:30 AM - Short thread on key customer pain point.", "Wed 12:00 PM - Opinion post with a bold one-line hook.", "Sat 10:00 AM - Community reply sprint + summary post."],
    Facebook: ["Tue 9:00 AM - Community post with educational tip.", "Thu 4:30 PM - Offer reminder with social proof.", "Sat 2:00 PM - FAQ style post + comment prompts."],
    TikTok: ["Mon 7:00 PM - Behind-the-scenes setup clip.", "Wed 7:00 PM - Educational quick tip with overlay text.", "Fri 8:00 PM - Product/service transformation story."],
    Website: ["Week 1 - Publish hero and core offer sections.", "Week 2 - Add testimonials and visual trust indicators.", "Week 3 - Launch lead capture CTA and analytics tracking."]
  };
  return scheduleMap[channel] || ["Schedule to be generated after backend integration."];
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setupGlobalAnimations() {
  if (prefersReducedMotion) return;
  const nav = document.querySelector(".top-nav");
  if (nav) {
    gsap.fromTo(nav, { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: "power2.out" });
  }
  const heroTitle = document.querySelector(".hero-section h1");
  if (heroTitle) {
    gsap.fromTo(heroTitle, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" });
  }
  const heroCopy = document.querySelector(".hero-copy");
  if (heroCopy) {
    gsap.fromTo(heroCopy, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.28, delay: 0.06, ease: "power2.out" });
  }
  const flowSteps = document.querySelectorAll(".flow-step");
  if (flowSteps.length) {
    gsap.fromTo(flowSteps, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.04, delay: 0.1, ease: "power2.out" });
  }
}

function setupReactiveControls() {
  document.querySelectorAll(".primary-btn, .soft-btn, .check-item, .upload-zone").forEach((element) => {
    element.addEventListener("mouseenter", () =>
      gsap.to(element, {
        scale: 1.015,
        duration: 0.18,
        ease: "power2.out",
        y: -1
      })
    );
    element.addEventListener("mouseleave", () =>
      gsap.to(element, {
        scale: 1,
        x: 0,
        y: 0,
        duration: 0.25,
        ease: "power2.out"
      })
    );
    element.addEventListener("click", () => {
      if (prefersReducedMotion) return;
      gsap.fromTo(
        element,
        { scale: 1, rotate: 0 },
        { scale: 1.03, rotate: 0, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out" }
      );
    });
  });
}

function setupSectionRevealAnimations() {
  if (prefersReducedMotion) return;
  [".wizard-section", ".result-section", ".channels-section", ".website-preview-section", ".flow-strip"].forEach((selector) => {
    const el = document.querySelector(selector);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: "top 86%",
      once: true,
      onEnter: () =>
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 10 },
          { autoAlpha: 1, y: 0, duration: 0.28, ease: "power2.out" }
        )
    });
  });
}

function highlightCurrentNav() {
  const pageMap = {
    home: "./index.html",
    "how-it-works": "./how-it-works.html",
    questions: "./questions.html",
    results: "./results.html"
  };
  const currentHref = pageMap[document.body.dataset.page];
  document.querySelectorAll(".nav-pill").forEach((link) => {
    if (link.getAttribute("href") === currentHref) link.classList.add("active-nav");
  });
}

function pulseElement(element) {
  if (!element || prefersReducedMotion) return;
  gsap.fromTo(element, { scale: 1 }, { scale: 1.08, duration: 0.14, yoyo: true, repeat: 1 });
}

function setupImageUpload(imageDropZone, imageUploadInput, imageList) {
  if (!imageDropZone || !imageUploadInput) return;
  imageDropZone.addEventListener("click", () => imageUploadInput.click());
  imageDropZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      imageUploadInput.click();
    }
  });
  imageUploadInput.addEventListener("change", () => {
    appendFiles(imageUploadInput.files, imageList);
    imageUploadInput.value = "";
  });
  ["dragenter", "dragover"].forEach((eventName) => {
    imageDropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      imageDropZone.classList.add("dragging");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    imageDropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      imageDropZone.classList.remove("dragging");
    });
  });
  imageDropZone.addEventListener("drop", (event) => appendFiles(event.dataTransfer.files, imageList));
}

function appendFiles(fileList, imageList) {
  const incoming = Array.from(fileList || []).filter((file) => file.type.startsWith("image/"));
  const seen = new Set(selectedImageFiles.map((file) => `${file.name}-${file.size}-${file.lastModified}`));
  incoming.forEach((file) => {
    const key = `${file.name}-${file.size}-${file.lastModified}`;
    if (!seen.has(key)) selectedImageFiles.push(file);
  });
  renderImageList(imageList);
}

function renderImageList(imageList) {
  if (!imageList) return;
  imageList.innerHTML = "";
  if (!selectedImageFiles.length) {
    imageList.innerHTML = "<li>No images uploaded yet.</li>";
    return;
  }
  selectedImageFiles.forEach((file) => {
    const item = document.createElement("li");
    const fileSizeMb = (file.size / (1024 * 1024)).toFixed(2);
    item.textContent = `${file.name} (${fileSizeMb} MB)`;
    imageList.appendChild(item);
  });
}
