import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const STORAGE_KEY = "vibe-brand-plan";
const defaultChannels = ["LinkedIn", "Instagram", "X", "Website"];
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let currentStep = 1;
let selectedImageFiles = [];
let latestPayload = null;
let latestPlan = null;

setupGlobalAnimations();
setupReactiveControls();
setupSectionRevealAnimations();
highlightCurrentNav();

const pageType = document.body.dataset.page;
if (pageType === "questions") initQuestionsPage();
if (pageType === "results") initResultsPage();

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

  brandForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    latestPayload = collectFormData(brandForm);
    latestPlan = await generateBrandPlan(latestPayload);

    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        payload: serializePayloadForStorage(latestPayload),
        plan: latestPlan
      })
    );
    window.location.href = "./results.html";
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

  const stored = sessionStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    latestPayload = parsed.payload;
    latestPlan = parsed.plan;
    renderStrategy(latestPlan, statusMessage, strategyCard);
  } else {
    statusMessage.textContent = "No plan found yet. Start from Questions to generate one.";
  }

  approvePlanBtn.addEventListener("click", async () => {
    if (!latestPayload || !latestPlan) return;
    statusMessage.textContent = "Plan approved. Building publishing blueprint...";
    channelsSection.classList.remove("hidden");
    gsap.fromTo(
      channelsSection,
      { autoAlpha: 0, y: 20, scale: 0.985 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.55, ease: "back.out(1.1)" }
    );
    const channelOutput = await fetchChannelDeliverables(latestPayload, latestPlan);
    renderChannels(channelOutput, channelStack, channelStackTemplate);
  });

  regenerateBtn.addEventListener("click", async () => {
    if (!latestPayload) return;
    statusMessage.textContent = "Regenerating plan...";
    strategyCard.innerHTML = "<p>Refreshing recommendations...</p>";
    channelsSection.classList.add("hidden");
    latestPlan = await generateBrandPlan(latestPayload);
    renderStrategy(latestPlan, statusMessage, strategyCard);
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        payload: serializePayloadForStorage(latestPayload),
        plan: latestPlan
      })
    );
  });
}

function renderStep(stepEls, progressFill, progressText, prevBtn, nextBtn) {
  stepEls.forEach((el) => {
    const stepNumber = Number(el.dataset.step);
    el.classList.toggle("active", stepNumber === currentStep);
  });

  const progressPercent = (currentStep / stepEls.length) * 100;
  gsap.to(progressFill, { width: `${progressPercent}%`, duration: 0.42, ease: "power2.out" });
  progressText.textContent = `Step ${currentStep} of ${stepEls.length}`;
  prevBtn.classList.toggle("hidden", currentStep === 1);
  nextBtn.classList.toggle("hidden", currentStep === stepEls.length);
  document.getElementById("generateBtn").classList.toggle("hidden", currentStep !== stepEls.length);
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
  statusMessage.textContent = "Your custom plan is ready to review.";
  strategyCard.innerHTML = `
    <h3>${plan.businessLabel}</h3>
    <p>${plan.positioning}</p>
    <h4>30-Day Marketing Focus</h4>
    <ul>${plan.marketingBullets.map((item) => `<li>${item}</li>`).join("")}</ul>
    <h4>Brand Asset Direction</h4>
    <ul>${plan.assetBullets.map((item) => `<li>${item}</li>`).join("")}</ul>
  `;
  gsap.fromTo(strategyCard.children, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.06 });
}

function renderChannels(channelOutput, channelStack, channelStackTemplate) {
  channelStack.innerHTML = "";
  channelOutput.forEach((channelPlan) => {
    const item = channelStackTemplate.content.cloneNode(true);
    item.querySelector(".channel-name").textContent = channelPlan.channel;
    item.querySelector(".channel-format").textContent = channelPlan.format;
    item.querySelector(".schedule-list").innerHTML = channelPlan.schedule.map((entry) => `<li>${entry}</li>`).join("");
    channelStack.appendChild(item);
  });
  gsap.fromTo(".channel-stack-item", { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.06 });
}

async function generateBrandPlan(payload) {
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
  gsap.fromTo(".top-nav", { autoAlpha: 0, y: -8 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: "power2.out" });
  gsap.fromTo(".hero-section h1", { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" });
  gsap.fromTo(".hero-copy", { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.28, delay: 0.06, ease: "power2.out" });
  gsap.fromTo(".flow-step", { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.24, stagger: 0.04, delay: 0.1, ease: "power2.out" });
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
  [".wizard-section", ".result-section", ".channels-section", ".flow-strip"].forEach((selector) => {
    if (!document.querySelector(selector)) return;
    ScrollTrigger.create({
      trigger: selector,
      start: "top 86%",
      onEnter: () =>
        gsap.fromTo(
          selector,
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
  gsap.fromTo(element, { scale: 1 }, { scale: 1.08, duration: 0.14, yoyo: true, repeat: 1 });
}

function setupImageUpload(imageDropZone, imageUploadInput, imageList) {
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

