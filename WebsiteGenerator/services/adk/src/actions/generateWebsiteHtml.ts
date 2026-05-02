import type { WebsiteInput } from '../schemas/websiteInput.js'
import type { EnhancedContent } from './enhanceContent.js'
import { DEFAULT_THEME_TOKENS, type ThemeTokens } from '../types/themeTokens.js'

function esc(s: string) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

export type GeneratedHtml = {
  html: string
  usedAssetPaths: { logo?: string; hero?: string; gallery: string[] }
}

export function generateWebsiteHtml(
  input: WebsiteInput,
  content: EnhancedContent,
  theme: ThemeTokens = DEFAULT_THEME_TOKENS,
): GeneratedHtml {
  const bg = theme.backgroundBase
  const primary = theme.primaryColor
  const accent = theme.accentColor
  const gA = theme.gradientA
  const gB = theme.gradientB

  const logoSrc = input.assets.logo?.path
  const heroSrc = input.assets.hero?.path
  const gallery = (input.assets.gallery ?? []).map((g) => g.path)

  const usedAssetPaths = { logo: logoSrc, hero: heroSrc, gallery }

  const brand = esc(input.business.name)
  const headline = esc(content.hero.headline)
  const subheadline = esc(content.hero.subheadline)

  const primaryCta = esc(content.hero.primaryCta)
  const secondaryCta = esc(content.hero.secondaryCta)

  const heroImg = heroSrc
    ? `<img data-asset="hero" src="${esc(heroSrc)}" alt="${esc(input.assets.hero?.alt || 'Hero image')}" class="w-full h-full object-cover rounded-3xl shadow-2xl ring-1 ring-white/10" />`
    : `<div data-asset="hero" class="w-full h-full rounded-3xl bg-gradient-to-br from-white/10 to-white/5 ring-1 ring-white/10 shadow-2xl flex items-center justify-center">
        <div class="text-sm text-white/60">Visuel hero non fourni</div>
      </div>`

  const logo = logoSrc
    ? `<img data-asset="logo" src="${esc(logoSrc)}" alt="${esc(input.assets.logo?.alt || brand)}" class="h-7 w-auto" />`
    : `<div data-asset="logo" class="h-7 px-3 rounded-lg bg-white/10 ring-1 ring-white/10 text-white/80 text-sm font-semibold flex items-center">${brand}</div>`

  const galleryHtml =
    gallery.length > 0
      ? gallery
          .slice(0, 8)
          .map(
            (p, idx) => `<div class="group relative overflow-hidden rounded-2xl ring-1 ring-white/10 bg-white/5">
  <img data-asset="gallery" src="${esc(p)}" alt="${esc(input.assets.gallery?.[idx]?.alt || `${brand} screenshot ${idx + 1}`)}"
    class="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
  <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-black/0 to-black/0 opacity-70"></div>
</div>`
          )
          .join('\n')
      : `<div class="rounded-2xl ring-1 ring-white/10 bg-white/5 p-8 text-white/70">Galerie non fournie</div>`

  const valuePropsHtml = content.valueProps
    .slice(0, 3)
    .map(
      (p) => `<div class="reveal rounded-2xl bg-white/5 ring-1 ring-white/10 p-6 backdrop-blur-xl">
  <div class="text-white font-semibold">${esc(p.title)}</div>
  <div class="mt-2 text-white/70 text-sm leading-relaxed">${esc(p.description)}</div>
</div>`
    )
    .join('\n')

  const benefitsHtml = content.benefits
    .slice(0, 6)
    .map(
      (b, i) => `<div class="reveal group rounded-2xl bg-white/5 ring-1 ring-white/10 p-6 backdrop-blur-xl transition duration-300 hover:-translate-y-0.5 hover:bg-white/8 hover:ring-white/20">
  <div class="flex items-start gap-4">
    <div class="mt-1 h-10 w-10 rounded-xl bg-gradient-to-br from-[${primary}]/25 to-[${accent}]/25 ring-1 ring-white/10 flex items-center justify-center">
      <div class="h-2.5 w-2.5 rounded-full bg-white/80"></div>
    </div>
    <div>
      <div class="text-white font-semibold">${esc(b.title)}</div>
      <div class="mt-2 text-white/70 text-sm leading-relaxed">${esc(b.description)}</div>
    </div>
  </div>
</div>`
    )
    .join('\n')

  const productsHtml = content.products
    .slice(0, 3)
    .map(
      (p) => `<div class="reveal rounded-2xl bg-white/5 ring-1 ring-white/10 p-6 backdrop-blur-xl">
  <div class="text-white font-semibold">${esc(p.title)}</div>
  <div class="mt-2 text-white/70 text-sm leading-relaxed">${esc(p.description)}</div>
  <div class="mt-4 inline-flex items-center gap-2 text-white/80 text-sm">
    <span class="h-1.5 w-1.5 rounded-full bg-white/70"></span>
    <span>Prêt pour la production</span>
  </div>
</div>`
    )
    .join('\n')

  const testimonialsHtml = content.testimonials
    .slice(0, 3)
    .map(
      (t) => `<figure class="reveal rounded-2xl bg-white/5 ring-1 ring-white/10 p-6 backdrop-blur-xl">
  <blockquote class="text-white/85 leading-relaxed">“${esc(t.quote)}”</blockquote>
  <figcaption class="mt-4 text-sm text-white/70">
    <span class="font-semibold text-white/85">${esc(t.name)}</span>
    <span class="mx-2 text-white/35">—</span>
    <span>${esc(t.title)}</span>
  </figcaption>
</figure>`
    )
    .join('\n')

  const ctaHeadline = esc(content.cta.headline)
  const ctaSub = esc(content.cta.subheadline)
  const ctaBtn = esc(content.cta.button)

  const html = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${brand} — ${esc(input.business.tagline)}</title>
    <meta name="description" content="${esc(input.business.tagline)}" />
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
      :root { color-scheme: dark; }
      .reveal { opacity: 0; transform: translateY(18px); transition: opacity .7s cubic-bezier(.2,.8,.2,1), transform .7s cubic-bezier(.2,.8,.2,1); }
      .reveal.is-visible { opacity: 1; transform: translateY(0); }
      .bg-noise { background-image: radial-gradient(circle at 1px 1px, rgba(255,255,255,.08) 1px, transparent 0); background-size: 20px 20px; }
      .gradient-animate { background-size: 200% 200%; animation: gradientMove 12s ease infinite; }
      @keyframes gradientMove { 0%{background-position:0% 50%} 50%{background-position:100% 50%} 100%{background-position:0% 50%} }
    </style>
  </head>
  <body class="min-h-screen bg-[${bg}] text-white">
    <div class="pointer-events-none fixed inset-0 -z-10">
      <div class="absolute inset-0 bg-noise opacity-[0.25]"></div>
      <div class="absolute -top-40 left-1/2 h-[520px] w-[920px] -translate-x-1/2 rounded-full blur-3xl opacity-60 gradient-animate bg-gradient-to-r from-[${gA}]/40 via-[${primary}]/30 to-[${gB}]/40"></div>
      <div class="absolute -bottom-48 right-0 h-[520px] w-[720px] rounded-full blur-3xl opacity-40 gradient-animate bg-gradient-to-r from-[${accent}]/25 via-[${primary}]/20 to-[${gB}]/25"></div>
    </div>

    <!-- Navbar -->
    <header data-section="navbar" class="sticky top-0 z-50">
      <div id="navShell" class="border-b border-white/10 bg-[${bg}]/50 backdrop-blur-xl">
        <div class="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <div class="flex items-center gap-3">
            ${logo}
            <div class="hidden sm:block">
              <div class="text-sm font-semibold leading-none">${brand}</div>
              <div class="text-xs text-white/60 leading-none mt-1">${esc(input.business.tagline)}</div>
            </div>
          </div>
          <nav class="hidden md:flex items-center gap-7 text-sm text-white/70">
            <a href="#benefits" class="hover:text-white transition">Bénéfices</a>
            <a href="#product" class="hover:text-white transition">Produit</a>
            <a href="#gallery" class="hover:text-white transition">Galerie</a>
            <a href="#testimonials" class="hover:text-white transition">Avis</a>
          </nav>
          <div class="flex items-center gap-3">
            <a data-cta="navbar-secondary" href="#gallery" class="hidden sm:inline-flex rounded-xl px-4 py-2 text-sm text-white/80 ring-1 ring-white/15 hover:ring-white/25 hover:text-white transition">Preview</a>
            <a data-cta="navbar-primary" href="#cta" class="inline-flex rounded-xl px-4 py-2 text-sm font-semibold bg-white text-[${bg}] hover:bg-white/90 transition shadow-[0_12px_30px_rgba(255,255,255,0.10)]"> ${primaryCta} </a>
          </div>
        </div>
      </div>
    </header>

    <!-- Hero -->
    <main data-section="hero" class="mx-auto max-w-7xl px-6 pt-16 pb-14">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div class="lg:col-span-6">
          <div class="inline-flex items-center gap-2 rounded-full bg-white/5 ring-1 ring-white/10 px-4 py-2 text-xs text-white/70">
            <span class="h-2 w-2 rounded-full bg-[${accent}]/80"></span>
            <span>Expérience premium · Conversion optimisée</span>
          </div>
          <h1 class="mt-6 text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05]">
            ${headline}
          </h1>
          <p class="mt-5 text-base sm:text-lg text-white/70 leading-relaxed max-w-2xl">
            ${subheadline}
          </p>
          <div class="mt-8 flex flex-col sm:flex-row gap-3">
            <a data-cta="hero-primary" href="#cta" class="inline-flex justify-center rounded-2xl px-6 py-3 font-semibold bg-gradient-to-r from-white to-white/90 text-[${bg}] hover:from-white hover:to-white/80 transition shadow-[0_14px_40px_rgba(255,255,255,0.12)]">
              ${primaryCta}
            </a>
            <a data-cta="hero-secondary" href="#product" class="inline-flex justify-center rounded-2xl px-6 py-3 font-semibold bg-white/5 ring-1 ring-white/15 hover:ring-white/25 hover:bg-white/8 transition">
              ${secondaryCta}
            </a>
          </div>
          <div class="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            ${valuePropsHtml}
          </div>
        </div>
        <div class="lg:col-span-6">
          <div class="relative rounded-3xl bg-white/5 ring-1 ring-white/10 p-3 backdrop-blur-xl">
            <div class="absolute -inset-px rounded-3xl bg-gradient-to-r from-[${primary}]/20 via-[${accent}]/15 to-[${gB}]/20 opacity-60"></div>
            <div class="relative aspect-[16/11] overflow-hidden rounded-3xl">
              ${heroImg}
            </div>
          </div>
          <div class="mt-6 grid grid-cols-3 gap-3 text-center text-xs text-white/60">
            <div class="rounded-2xl bg-white/5 ring-1 ring-white/10 py-3">Mobile-first</div>
            <div class="rounded-2xl bg-white/5 ring-1 ring-white/10 py-3">Animations</div>
            <div class="rounded-2xl bg-white/5 ring-1 ring-white/10 py-3">CTA clairs</div>
          </div>
        </div>
      </div>
    </main>

    <!-- Benefits -->
    <section data-section="benefits" id="benefits" class="mx-auto max-w-7xl px-6 py-16">
      <div class="flex items-end justify-between gap-6">
        <div>
          <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight">Des bénéfices visibles, immédiatement</h2>
          <p class="mt-2 text-white/70 max-w-2xl">Structure claire, design premium, micro-interactions légères — pensé pour convertir.</p>
        </div>
        <div class="hidden md:block text-sm text-white/60">Optimisé pour lisibilité & action</div>
      </div>
      <div class="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        ${benefitsHtml}
      </div>
    </section>

    <!-- Product/Services -->
    <section data-section="product" id="product" class="mx-auto max-w-7xl px-6 py-16">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div class="lg:col-span-5">
          <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight">Une offre qui se comprend vite</h2>
          <p class="mt-3 text-white/70 leading-relaxed">
            Présentez votre produit comme une startup top-tier: hiérarchie, preuve, et CTA au bon timing.
          </p>
          <div class="mt-6 rounded-2xl bg-white/5 ring-1 ring-white/10 p-6 backdrop-blur-xl">
            <div class="text-sm text-white/80 font-semibold">Pourquoi ça marche</div>
            <ul class="mt-3 space-y-2 text-sm text-white/70">
              <li class="flex gap-2"><span class="text-[${accent}]">•</span><span>Message clair au-dessus de la ligne de flottaison</span></li>
              <li class="flex gap-2"><span class="text-[${accent}]">•</span><span>Design cohérent (cards, blur, gradients)</span></li>
              <li class="flex gap-2"><span class="text-[${accent}]">•</span><span>Animations au scroll pour guider l’attention</span></li>
            </ul>
          </div>
        </div>
        <div class="lg:col-span-7">
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            ${productsHtml}
          </div>
        </div>
      </div>
    </section>

    <!-- Gallery -->
    <section data-section="gallery" id="gallery" class="mx-auto max-w-7xl px-6 py-16">
      <div class="flex items-end justify-between gap-6">
        <div>
          <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight">Galerie</h2>
          <p class="mt-2 text-white/70 max-w-2xl">Montrez le produit: la preuve visuelle accélère la décision.</p>
        </div>
        <a data-cta="gallery-cta" href="#cta" class="hidden sm:inline-flex rounded-xl px-4 py-2 text-sm font-semibold bg-white/5 ring-1 ring-white/15 hover:ring-white/25 hover:bg-white/8 transition">
          ${primaryCta}
        </a>
      </div>
      <div class="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        ${galleryHtml}
      </div>
    </section>

    <!-- Testimonials -->
    <section data-section="testimonials" id="testimonials" class="mx-auto max-w-7xl px-6 py-16">
      <div class="text-center">
        <h2 class="text-2xl sm:text-3xl font-semibold tracking-tight">Ils aiment l’expérience</h2>
        <p class="mt-2 text-white/70">Preuve sociale simple, crédible, et alignée sur votre ton.</p>
      </div>
      <div class="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
        ${testimonialsHtml}
      </div>
    </section>

    <!-- CTA -->
    <section data-section="cta" id="cta" class="mx-auto max-w-7xl px-6 py-16">
      <div class="relative overflow-hidden rounded-3xl bg-white/5 ring-1 ring-white/10 backdrop-blur-xl">
        <div class="absolute inset-0 bg-gradient-to-r from-[${gA}]/15 via-[${accent}]/10 to-[${gB}]/15"></div>
        <div class="relative p-10 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div class="lg:col-span-7">
            <h3 class="text-2xl sm:text-3xl font-semibold tracking-tight">${ctaHeadline}</h3>
            <p class="mt-3 text-white/70 leading-relaxed max-w-2xl">${ctaSub}</p>
          </div>
          <div class="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
            <a data-cta="cta-primary" href="#top" class="inline-flex justify-center rounded-2xl px-6 py-3 font-semibold bg-white text-[${bg}] hover:bg-white/90 transition shadow-[0_16px_40px_rgba(255,255,255,0.12)]">${ctaBtn}</a>
            <a data-cta="cta-secondary" href="#benefits" class="inline-flex justify-center rounded-2xl px-6 py-3 font-semibold bg-white/5 ring-1 ring-white/15 hover:ring-white/25 hover:bg-white/8 transition">${secondaryCta}</a>
          </div>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer data-section="footer" class="border-t border-white/10">
      <div class="mx-auto max-w-7xl px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div class="text-sm text-white/70">
          <div class="font-semibold text-white/85">${brand}</div>
          <div class="mt-1">${esc(input.business.tagline)}</div>
        </div>
        <div class="text-sm text-white/60">
          <span>© ${new Date().getFullYear()} ${brand}. Tous droits réservés.</span>
        </div>
      </div>
    </footer>

    <script>
      // Scroll reveal + staggering (IntersectionObserver)
      (() => {
        const els = Array.from(document.querySelectorAll('.reveal'));
        els.forEach((el, idx) => { el.style.transitionDelay = (idx % 8) * 70 + 'ms'; });
        const io = new IntersectionObserver((entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              e.target.classList.add('is-visible');
              io.unobserve(e.target);
            }
          }
        }, { threshold: 0.12 });
        els.forEach((el) => io.observe(el));
      })();

      // Sticky navbar shadow on scroll
      (() => {
        const nav = document.getElementById('navShell');
        const onScroll = () => {
          const y = window.scrollY || 0;
          if (y > 6) nav.classList.add('shadow-[0_20px_60px_rgba(0,0,0,0.35)]');
          else nav.classList.remove('shadow-[0_20px_60px_rgba(0,0,0,0.35)]');
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
      })();
    </script>
  </body>
</html>`

  return { html, usedAssetPaths }
}

