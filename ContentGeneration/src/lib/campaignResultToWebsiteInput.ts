import type { CampaignResult } from "../types/campaign";

function cap(s: string, max: number): string {
  const t = String(s ?? "").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function isUsableAssetUrl(url: string): boolean {
  const u = url.trim();
  /** Seules les URLs réseau : fichiers locaux servis via `/api/campaign-assets/…` ou HTTP distant. */
  return u.startsWith("http://") || u.startsWith("https://");
}

/**
 * Transforme une campagne AdForge complète en payload `WebsiteInput` pour WebsiteGenerator.
 */
export function campaignResultToWebsiteInput(result: CampaignResult): Record<string, unknown> {
  const { brief, marketingAnalysis, adAngles, adCopy, generatedImages } = result;
  const company = brief.company;

  const firstAngle = adAngles[0];
  const headline = cap(marketingAnalysis.positioning, 160) || cap(company.shortDescription, 160);
  const subheadline = firstAngle
    ? cap(`${firstAngle.hook} ${firstAngle.promise}`, 220)
    : cap(marketingAnalysis.audienceSummary, 220);

  const valueProps = marketingAnalysis.strongestAngles.slice(0, 3).map((title, i) => {
    const desc = marketingAnalysis.benefits[i] ?? marketingAnalysis.pains[i] ?? title;
    return { title: cap(title, 80), description: cap(desc, 160) };
  });

  if (valueProps.length < 3) {
    while (valueProps.length < 3) {
      const i = valueProps.length;
      valueProps.push({
        title: cap(marketingAnalysis.benefits[i] ?? `Insight ${i + 1}`, 80),
        description: cap(marketingAnalysis.pains[i] ?? marketingAnalysis.audienceSummary, 160),
      });
    }
  }

  const benefits = marketingAnalysis.benefits.slice(0, 6).map((b, i) => ({
    title: cap(`Benefit ${i + 1}`, 60),
    description: cap(b, 160),
  }));

  const products = adAngles.slice(0, 3).map((a) => ({
    title: cap(a.angleName, 80),
    description: cap(`${a.insight} ${a.reasonToBelieve}`, 180),
  }));

  const testimonials = adCopy.slice(0, 3).map((c, i) => ({
    quote: cap(`${c.headline} — ${c.primaryText}`, 200),
    name: cap(["Alex M.", "Sam R.", "Nina L."][i] ?? "Customer", 40),
    title: cap(["Founder", "Marketing Lead", "Buyer"][i] ?? "Client", 40),
  }));

  const tone = brief.style.desiredTones[0] ?? "premium";

  const genUrls = generatedImages.map((g) => g.imageUrl).filter(isUsableAssetUrl);
  const briefUrls = (brief.assets.productImages ?? []).filter(isUsableAssetUrl);
  const orderedImages = [...genUrls, ...briefUrls.filter((u) => !genUrls.includes(u))];

  const logoUrl = brief.assets.logo?.trim();
  const logo =
    logoUrl && isUsableAssetUrl(logoUrl)
      ? { path: logoUrl, alt: cap(`${company.companyName} logo`, 120) }
      : undefined;

  const hero = orderedImages[0]
    ? { path: orderedImages[0], alt: cap(`${company.companyName} hero`, 120) }
    : undefined;

  const gallery = orderedImages.slice(1).map((path, i) => ({
    path,
    alt: cap(`${company.companyName} gallery ${i + 1}`, 120),
  }));

  const businessName =
    cap(String(company.companyName ?? "").trim(), 160) ||
    cap(marketingAnalysis.positioning, 80) ||
    "Brand";
  const tagline =
    cap(company.shortDescription, 200) ||
    cap(company.mainOffer, 200) ||
    cap(marketingAnalysis.positioning, 200) ||
    `${businessName} — value proposition`;

  return {
    business: {
      name: businessName,
      tagline,
      industry: cap(String(company.industry ?? "").trim(), 120) || "Business",
      tone: cap(String(tone ?? "").trim(), 80) || "premium",
    },
    content: {
      sections: {
        hero: {
          headline,
          subheadline,
          primaryCta: cap(firstAngle?.cta ?? "Get started", 80),
          secondaryCta: cap(adAngles[1]?.cta ?? "Learn more", 80),
        },
        valueProps,
        benefits,
        products,
        testimonials,
        cta: {
          headline: cap(result.finalRecommendation.firstTest || "Ready to move forward?", 160),
          subheadline: cap(result.finalRecommendation.why || marketingAnalysis.positioning, 200),
          button: cap(firstAngle?.cta ?? "Start now", 60),
        },
      },
    },
    assets: {
      ...(logo ? { logo } : {}),
      ...(hero ? { hero } : {}),
      gallery,
    },
  };
}
