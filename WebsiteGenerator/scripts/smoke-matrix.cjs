/**
 * Enchaîne verify Botpress, build complet, puis smoke **sans** puis **avec** bridge
 * (compatible Windows / Unix, sans dépendre de variables d’environnement résiduelles).
 */
const { spawnSync } = require('node:child_process')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function run(title, args, env = process.env) {
  // eslint-disable-next-line no-console
  console.log(`\n── ${title} ──`)
  const r = spawnSync(npmCmd, args, {
    cwd: root,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (r.status !== 0) {
    process.exit(r.status ?? 1)
  }
}

run('verify:botpress', ['run', 'verify:botpress'])
run('build (workspaces)', ['run', 'build'])

const envLegacy = { ...process.env }
delete envLegacy.SMOKE_USE_BRIDGE

run('smoke — workflow legacy (sans bridge)', ['run', '-w', '@website-generator/api', 'test:smoke'], envLegacy)

const envBridge = { ...process.env, SMOKE_USE_BRIDGE: '1' }
run('smoke — bridge Botpress', ['run', '-w', '@website-generator/api', 'test:smoke'], envBridge)

// eslint-disable-next-line no-console
console.log('\nSMOKE MATRIX OK (legacy + bridge)')
