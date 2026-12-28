import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const templatePath = resolve(root, 'public/sw.js')

function toUrl(path) {
  return './' + path.split(sep).join('/')
}

function isSafeAssetPath(path) {
  const normalized = String(path || '').replaceAll('\\', '/')
  return normalized && !normalized.startsWith('../') && !normalized.includes('/../') && !normalized.startsWith('/')
}

function addManifestEntry(manifest, key, files) {
  if (!key || !manifest[key]) return
  const entry = manifest[key]
  if (entry.file && isSafeAssetPath(entry.file)) files.add(entry.file)
  for (const asset of [...(entry.css || []), ...(entry.assets || [])]) {
    if (isSafeAssetPath(asset)) files.add(asset)
  }
  for (const imported of entry.imports || []) addManifestEntry(manifest, imported, files)
}

async function initialPrecacheAssets(distDirectory) {
  const manifestPath = join(distDirectory, '.vite', 'manifest.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  const files = new Set(['index.html', 'manifest.webmanifest'])
  // Only the entry module graph belongs to the install-time shell. Route chunks,
  // chart code and illustrations are cached when the learner actually visits them.
  addManifestEntry(manifest, 'index.html', files)
  for (const icon of ['icons/flowvocab-icon.svg', 'icons/apple-touch-icon.png']) files.add(icon)
  return [...files].filter(isSafeAssetPath).sort()
}

export async function buildServiceWorker(distDirectory = resolve(root, 'dist')) {
  const files = await initialPrecacheAssets(distDirectory)
  const digest = createHash('sha256')
  for (const path of files) {
    digest.update(path.replaceAll(sep, '/'))
    digest.update('\0')
    digest.update(await readFile(join(distDirectory, path)))
    digest.update('\0')
  }
  const version = `v3-${digest.digest('hex').slice(0, 12)}`
  const template = await readFile(templatePath, 'utf8')
  const withVersion = template.replace("const CACHE_VERSION = 'flowvocab-shell-template'", `const CACHE_VERSION = 'flowvocab-shell-${version}'`)
  const generated = withVersion.replace('const PRECACHE = []', `const PRECACHE = ${JSON.stringify(files.map(toUrl), null, 2)}`)
  if (generated === template || generated.includes('flowvocab-shell-template') || generated.includes('const PRECACHE = []')) {
    throw new Error('service worker template markers were not replaced')
  }
  await writeFile(join(distDirectory, 'sw.js'), generated.endsWith('\n') ? generated : `${generated}\n`, 'utf8')
  return { version, files }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const directory = resolve(process.argv[2] || resolve(root, 'dist'))
  const result = await buildServiceWorker(directory)
  console.log(`generated ${join(directory, 'sw.js')} with ${result.files.length} precached assets (${result.version})`)
}
