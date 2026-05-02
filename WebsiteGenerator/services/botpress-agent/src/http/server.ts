import { standaloneBotpressCredentialsOk } from '../loadBotpressEnv.js'
import '../../agent.config.js'
import express from 'express'
import path from 'node:path'

import { runWebsiteAgent } from '../runWebsiteAgent.js'

const port = Number(process.env.BOTPRESS_BRIDGE_PORT || 8799)
/** `0.0.0.0` = toutes les interfaces ; `127.0.0.1` = localhost uniquement. */
const host = process.env.BOTPRESS_BRIDGE_HOST || '0.0.0.0'
const generatedSitesRoot =
  process.env.GENERATED_SITES_ROOT ||
  path.resolve(process.cwd(), '../../generated-sites')

const maxFixIterations = Number(process.env.MAX_FIX_ITERATIONS || 3)

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '8mb' }))

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'botpress-agent-bridge' })
})

app.post('/internal/run-generate-website', async (req, res) => {
  try {
    const input = req.body?.input
    const result = await runWebsiteAgent(input, {
      generatedSitesRoot,
      maxFixIterations,
    })
    res.json(result)
  } catch (e: any) {
    const msg = e?.message || String(e)
    res.status(500).json({ success: false, error: msg })
  }
})

const server = app.listen(port, host, () => {
  // eslint-disable-next-line no-console
  console.log(`Botpress agent bridge http://${host}:${port}`)
  if (!standaloneBotpressCredentialsOk()) {
    // eslint-disable-next-line no-console
    console.warn(
      '[bridge] Botpress SDK hors contexte Cloud : définissez BP_TOKEN (ou ADK_TOKEN) et ADK_BOT_ID dans `.env` ' +
        '(voir services/botpress-agent/.env.example). Cognitive et adk.execute nécessitent ces variables.',
    )
  } else {
    const skip =
      process.env.WEBSITE_GEN_AGENT_SKIP_LLM === '1' ||
      process.env.WEBSITE_GEN_AGENT_SKIP_LLM === 'true'
    // eslint-disable-next-line no-console
    console.log(
      `[bridge] Botpress SDK : jeton + bot configurés.${skip ? ' WEBSITE_GEN_AGENT_SKIP_LLM actif → pas d’adk.execute.' : ' Orchestration adk.execute activée.'}`,
    )
  }
})

server.on('error', (err: NodeJS.ErrnoException) => {
  // eslint-disable-next-line no-console
  console.error('[bridge] écoute impossible:', err.code ?? err.message, err)
  process.exit(1)
})
