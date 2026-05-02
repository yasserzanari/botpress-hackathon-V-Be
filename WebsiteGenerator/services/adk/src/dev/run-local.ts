import { generateWebsiteWorkflow } from '../workflows/generateWebsite.js'
import path from 'node:path'
import fs from 'node:fs/promises'

const root = path.resolve(process.cwd(), '../../generated-sites')

async function main() {
  await fs.mkdir(root, { recursive: true })
  const sample = {
    business: { name: 'WebsiteGenerator', tagline: 'Une landing page premium qui convertit', industry: 'SaaS', tone: 'premium' },
    content: { sections: {} },
    assets: {
      logo: { path: path.resolve(process.cwd(), '../../sample-assets/logo.svg'), alt: 'Logo' },
      hero: { path: path.resolve(process.cwd(), '../../sample-assets/hero.svg'), alt: 'Hero' },
      gallery: [
        { path: path.resolve(process.cwd(), '../../sample-assets/screen1.svg'), alt: 'Capture 1' },
        { path: path.resolve(process.cwd(), '../../sample-assets/screen2.svg'), alt: 'Capture 2' },
      ],
    },
  }
  const res = await generateWebsiteWorkflow(sample, { generatedSitesRoot: root })
  console.log(JSON.stringify(res, null, 2))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

