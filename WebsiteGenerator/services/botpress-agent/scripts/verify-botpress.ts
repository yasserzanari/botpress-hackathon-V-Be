/**
 * Vérifie sans charger `@botpress/runtime` sous Node nu (imports ESM cassés avec `@botpress/zai`)
 * que le projet référence bien **`@botpress/sdk`** pour les schémas et affiche les versions installées.
 *
 * Pour une vérif runtime complète : `npm run build` puis `node dist/bundle/server.cjs` (bundle CJS).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const pkgRoot = path.resolve(__dirname, '..')

function readInstalledVersion(pkgDirName: string): string {
  const candidates = [
    path.join(pkgRoot, 'node_modules', pkgDirName, 'package.json'),
    path.join(pkgRoot, '..', '..', 'node_modules', pkgDirName, 'package.json'),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8')).version as string
    }
  }
  throw new Error(`Impossible de localiser ${pkgDirName}/package.json (hoisting workspaces)`)
}

function assertFileImportsSdk(relFile: string) {
  const abs = path.join(pkgRoot, relFile)
  const src = fs.readFileSync(abs, 'utf8')
  const ok =
    src.includes("from '@botpress/sdk'") ||
    src.includes('from "@botpress/sdk"')
  if (!ok) {
    throw new Error(`${relFile} doit contenir un import depuis '@botpress/sdk' (schémas z officiels)`)
  }
}

assertFileImportsSdk('src/runWebsiteAgent.ts')
assertFileImportsSdk('src/tools/createWebsiteTools.ts')

const sdkVer = readInstalledVersion('@botpress/sdk')
const rtVer = readInstalledVersion('@botpress/runtime')

// eslint-disable-next-line no-console
console.log('[verify-botpress] OK')
// eslint-disable-next-line no-console
console.log(`  @botpress/sdk@${sdkVer} — schémas z importés dans les Tools / Exit`)
// eslint-disable-next-line no-console
console.log(`  @botpress/runtime@${rtVer} — adk.execute, Autonomous.* (bundle bridge : dist/bundle/server.cjs)`)
