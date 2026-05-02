import type { WebsiteInput } from '../schemas/websiteInput.js'

export type EnhancedContent = {
  hero: { headline: string; subheadline: string; primaryCta: string; secondaryCta: string }
  valueProps: Array<{ title: string; description: string }>
  benefits: Array<{ title: string; description: string }>
  products: Array<{ title: string; description: string }>
  testimonials: Array<{ quote: string; name: string; title: string }>
  cta: { headline: string; subheadline: string; button: string }
}

function cap(s: string) {
  return s.length > 140 ? `${s.slice(0, 137)}…` : s
}

export function enhanceContent(input: WebsiteInput): EnhancedContent {
  const name = input.business.name
  const tagline = input.business.tagline
  const industry = input.business.industry ?? 'Software'
  const sections = (input.content?.sections ?? {}) as any

  const heroHeadline = cap((sections.hero?.headline as string) || `${tagline}`)
  const heroSub = cap(
    (sections.hero?.subheadline as string) ||
      `Tout ce dont vous avez besoin pour gagner du temps, réduire les frictions et convertir plus — pensé pour ${industry.toLowerCase()}.`
  )

  const primaryCta = (sections.hero?.primaryCta as string) || 'Demander une démo'
  const secondaryCta = (sections.hero?.secondaryCta as string) || 'Voir le produit'

  const valueProps =
    (sections.valueProps as Array<any>)?.slice(0, 3)?.map((p) => ({
      title: cap(String(p?.title || 'Clair, rapide, fiable')),
      description: cap(String(p?.description || "Un parcours conçu pour l'action: comprendre, se projeter, cliquer.")),
    })) ??
    [
      { title: 'Positionnement instantané', description: "Votre offre expliquée en 3 secondes, sans effort mental." },
      { title: 'Preuve & confiance', description: 'Une structure qui rassure: bénéfices, social proof, CTA clairs.' },
      { title: 'Conversion first', description: 'Micro-interactions, hiérarchie, et rythme visuel premium.' },
    ]

  const benefits =
    (sections.benefits as Array<any>)?.slice(0, 6)?.map((b) => ({
      title: cap(String(b?.title || 'Bénéfice')),
      description: cap(String(b?.description || 'Un impact concret sur vos KPIs.')),
    })) ??
    [
      { title: 'Onboarding ultra simple', description: 'Vos utilisateurs comprennent et agissent en quelques secondes.' },
      { title: 'Design premium', description: 'Gradient, glassmorphism, cards animées et typographie soignée.' },
      { title: 'Mobile-first', description: 'Responsive réel: navigation, grilles, espacements et lisibilité.' },
      { title: 'Performance perçue', description: 'Animations légères et progressives, sans lourdeur.' },
      { title: 'CTA multiples', description: 'Au moins 2 points d’action principaux, au bon moment.' },
      { title: 'Clarté marketing', description: 'Une proposition de valeur cohérente du hero au footer.' },
    ]

  const products =
    (sections.products as Array<any>)?.slice(0, 3)?.map((p) => ({
      title: cap(String(p?.title || 'Produit')),
      description: cap(String(p?.description || 'Une fonctionnalité qui résout un problème important.')),
    })) ??
    [
      { title: 'Automatisations', description: 'Des workflows qui éliminent les tâches répétitives sans perdre le contrôle.' },
      { title: 'Insights', description: 'Une visibilité claire sur ce qui marche, ce qui bloque, et où optimiser.' },
      { title: 'Intégrations', description: 'Connectez vos outils existants pour un flux de travail sans friction.' },
    ]

  const testimonials =
    (sections.testimonials as Array<any>)?.slice(0, 3)?.map((t) => ({
      quote: cap(String(t?.quote || "On a gagné en clarté et en conversion dès la première semaine.")),
      name: cap(String(t?.name || 'Client')),
      title: cap(String(t?.title || 'Fondateur·rice')),
    })) ??
    [
      {
        quote: `“${name} a transformé notre présentation produit: plus de confiance, plus d’actions.”`,
        name: 'Alex M.',
        title: 'Head of Growth',
      },
      {
        quote: '“La page est ultra premium et l’expérience mobile est enfin au niveau.”',
        name: 'Sam R.',
        title: 'Product Lead',
      },
      {
        quote: '“On a enfin un message clair. Les CTA convertissent naturellement.”',
        name: 'Nina L.',
        title: 'CEO',
      },
    ]

  const cta = {
    headline: (sections.cta?.headline as string) || 'Prêt à lancer une landing qui convertit ?',
    subheadline:
      (sections.cta?.subheadline as string) ||
      'Obtenez une page premium, responsive et animée, prête à être déployée.',
    button: (sections.cta?.button as string) || 'Commencer maintenant',
  }

  return {
    hero: { headline: heroHeadline, subheadline: heroSub, primaryCta, secondaryCta },
    valueProps,
    benefits,
    products,
    testimonials,
    cta,
  }
}

