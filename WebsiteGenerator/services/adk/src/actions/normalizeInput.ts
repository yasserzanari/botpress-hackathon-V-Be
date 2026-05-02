import type { WebsiteInput } from '../schemas/websiteInput.js'

export function normalizeInput(input: WebsiteInput): WebsiteInput {
  const business = {
    ...input.business,
    name: input.business.name.trim(),
    tagline: input.business.tagline.trim(),
    industry: (input.business.industry ?? 'Software').trim() || 'Software',
    tone: (input.business.tone ?? 'premium').trim() || 'premium',
  }

  const gallery = (input.assets.gallery ?? []).filter((g) => g?.path).slice(0, 12)

  return {
    business,
    content: input.content ?? { sections: {} },
    assets: {
      logo: input.assets.logo?.path ? input.assets.logo : undefined,
      hero: input.assets.hero?.path ? input.assets.hero : undefined,
      gallery,
    },
  }
}

