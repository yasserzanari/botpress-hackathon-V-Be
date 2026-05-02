import * as cheerio from 'cheerio'

import type { ThemeTokens } from '../types/themeTokens.js'

/**
 * Injecte des variables CSS et force le fond body pour harmoniser une page HTML
 * (ex. sortie Cognitive) avec les tokens marque.
 */
export function applyThemeTokensToHtml(html: string, tokens: ThemeTokens): string {
  const $ = cheerio.load(html)
  const styleContent = `
:root {
  --wg-bg: ${tokens.backgroundBase};
  --wg-primary: ${tokens.primaryColor};
  --wg-accent: ${tokens.accentColor};
  --wg-g-a: ${tokens.gradientA};
  --wg-g-b: ${tokens.gradientB};
}
body { background-color: var(--wg-bg) !important; }
`.trim()

  const block = `<style id="wg-brand-theme">\n${styleContent}\n</style>`
  if ($('head').length) {
    $('head').prepend(block)
  } else {
    $('html').prepend(`<head>${block}</head>`)
  }

  const existing = $('body').attr('style') ?? ''
  const merged = [existing, `background-color:${tokens.backgroundBase}`].filter(Boolean).join(';')
  $('body').attr('style', merged)

  return $.html()
}
