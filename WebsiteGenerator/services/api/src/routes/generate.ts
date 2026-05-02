import type { Request, Response } from 'express'
import { runGenerateWebsiteWorkflow } from '../botpress/workflowClient.js'
import type { Env } from '../env.js'

export function makeGenerateRoute(env: Env) {
  return async function generateRoute(req: Request, res: Response) {
    try {
      const result = await runGenerateWebsiteWorkflow(req.body, {
        generatedSitesRoot: env.GENERATED_SITES_ROOT,
        maxFixIterations: env.MAX_FIX_ITERATIONS,
        botpressBridgeUrl: env.BOTPRESS_BRIDGE_URL,
        botpressBridgeTimeoutMs: env.BOTPRESS_BRIDGE_TIMEOUT_MS,
      })

      res.json({
        success: true,
        projectId: result.projectId,
        previewUrl: `/preview/${result.projectId}`,
        downloadUrl: `/download/${result.projectId}`,
        files: result.files,
        qualityReport: result.qualityReport,
        ...(result.generationMeta ? { generationMeta: result.generationMeta } : {}),
      })
    } catch (e: any) {
      const msg = e?.message || 'Unknown error'
      if (String(msg).startsWith('BRIDGE_UNAVAILABLE')) {
        res.status(503).json({ success: false, error: msg })
        return
      }
      // Zod errors are safe to expose
      const isZod = msg.includes('Expected') || msg.includes('Invalid') || e?.name === 'ZodError'
      res.status(isZod ? 400 : 500).json({ success: false, error: msg })
    }
  }
}

