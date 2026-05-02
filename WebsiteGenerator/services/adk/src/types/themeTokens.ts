import { z } from 'zod'

/** Hex `#RRGGBB` pour prompts vision et parsing JSON. */
export const HexColorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'couleur hex #RRGGBB attendue')

export const ThemeTokensSchema = z.object({
  backgroundBase: HexColorSchema,
  primaryColor: HexColorSchema,
  accentColor: HexColorSchema,
  gradientA: HexColorSchema,
  gradientB: HexColorSchema,
})

export type ThemeTokens = z.infer<typeof ThemeTokensSchema>

export const DEFAULT_THEME_TOKENS: ThemeTokens = {
  backgroundBase: '#070A12',
  primaryColor: '#d946ef',
  accentColor: '#22d3ee',
  gradientA: '#c026d3',
  gradientB: '#6366f1',
}

/** Complète les champs manquants avec les défauts premium historiques. */
export function normalizeThemeTokens(partial?: Partial<ThemeTokens>): ThemeTokens {
  const base = { ...DEFAULT_THEME_TOKENS, ...partial }
  return ThemeTokensSchema.parse(base)
}
