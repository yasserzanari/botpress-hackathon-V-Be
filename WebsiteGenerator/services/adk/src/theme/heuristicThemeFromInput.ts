import type { WebsiteInput } from '../schemas/websiteInput.js'
import type { ThemeTokens } from '../types/themeTokens.js'

/** Palettes distinctes pour varier les sites sans Cognitive (legacy / fallback). */
const PRESETS: ThemeTokens[] = [
  {
    backgroundBase: '#070A12',
    primaryColor: '#e879f9',
    accentColor: '#22d3ee',
    gradientA: '#a855f7',
    gradientB: '#6366f1',
  },
  {
    backgroundBase: '#0c1222',
    primaryColor: '#38bdf8',
    accentColor: '#34d399',
    gradientA: '#0ea5e9',
    gradientB: '#10b981',
  },
  {
    backgroundBase: '#140808',
    primaryColor: '#fb7185',
    accentColor: '#fbbf24',
    gradientA: '#f43f5e',
    gradientB: '#ea580c',
  },
  {
    backgroundBase: '#051a14',
    primaryColor: '#4ade80',
    accentColor: '#bef264',
    gradientA: '#22c55e',
    gradientB: '#14b8a6',
  },
  {
    backgroundBase: '#110822',
    primaryColor: '#c084fc',
    accentColor: '#f472b6',
    gradientA: '#9333ea',
    gradientB: '#db2777',
  },
  {
    backgroundBase: '#0f172a',
    primaryColor: '#93c5fd',
    accentColor: '#fcd34d',
    gradientA: '#3b82f6',
    gradientB: '#f59e0b',
  },
  {
    backgroundBase: '#1a1004',
    primaryColor: '#fdba74',
    accentColor: '#fca5a5',
    gradientA: '#ea580c',
    gradientB: '#dc2626',
  },
  {
    backgroundBase: '#020617',
    primaryColor: '#a5b4fc',
    accentColor: '#67e8f9',
    gradientA: '#6366f1',
    gradientB: '#06b6d4',
  },
]

function hashInput(input: WebsiteInput): number {
  const s = `${input.business.name}|${input.business.industry}|${input.business.tagline}`
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function heuristicThemeFromInput(input: WebsiteInput): ThemeTokens {
  const idx = hashInput(input) % PRESETS.length
  return PRESETS[idx]!
}
