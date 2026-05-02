import { z } from 'zod'
import path from 'node:path'

const EnvSchema = z.object({
  /** Adresse d’écoute : défaut **`0.0.0.0`** (LAN + local). Chaîne vide → `0.0.0.0`. */
  HOST: z
    .string()
    .default('0.0.0.0')
    .transform((s) => (typeof s === 'string' && s.trim() !== '' ? s.trim() : '0.0.0.0')),
  PORT: z.coerce.number().default(8080),
  GENERATED_SITES_ROOT: z.string().default(path.resolve(process.cwd(), '../../generated-sites')),
  MAX_FIX_ITERATIONS: z.coerce.number().default(3),
  /** Si défini, POST generate délègue au bridge HTTP Botpress (`/internal/run-generate-website`). */
  BOTPRESS_BRIDGE_URL: z.string().optional(),
  BOTPRESS_BRIDGE_TIMEOUT_MS: z.coerce.number().default(120_000),
})

export type Env = z.infer<typeof EnvSchema>

export function getEnv(): Env {
  return EnvSchema.parse(process.env)
}

