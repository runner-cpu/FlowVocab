import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { test } from 'node:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildServiceWorker } from './build-service-worker.mjs'

const source = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const generator = readFileSync(new URL('./build-service-worker.mjs', import.meta.url), 'utf8')

test('derives the install shell from the Vite entry graph and keeps route chunks runtime-only', async () => {
  const root = await mkdtemp(join(tmpdir(), 'flowvocab-sw-'))
  try {
    await mkdir(join(root, '.vite'), { recursive: true })
    await mkdir(join(root, 'assets'), { recursive: true })
    await mkdir(join(root, 'icons'), { recursive: true })
    const manifest = {
      'index.html': { file: 'assets/index.js', imports: ['_react.js'], css: ['assets/index.css'], assets: ['assets/font.woff2'], dynamicImports: ['src/pages/Dashboard.tsx'] },
      '_react.js': { file: 'assets/react.js', imports: ['_data.js'] },
      '_data.js': { file: 'assets/data.js' },
      'src/pages/Dashboard.tsx': { file: 'assets/Dashboard.js' }
    }
    await writeFile(join(root, '.vite', 'manifest.json'), JSON.stringify(manifest))
    for (const file of ['index.html', 'manifest.webmanifest', 'assets/index.js', 'assets/index.css', 'assets/react.js', 'assets/data.js', 'assets/font.woff2', 'assets/Dashboard.js', 'icons/flowvocab-icon.svg', 'icons/apple-touch-icon.png']) {
      await writeFile(join(root, file), file)
    }
    const result = await buildServiceWorker(root)
    assert.deepEqual(result.files, [
      'assets/data.js', 'assets/font.woff2', 'assets/index.css', 'assets/index.js', 'assets/react.js',
      'icons/apple-touch-icon.png', 'icons/flowvocab-icon.svg', 'index.html', 'manifest.webmanifest'
    ])
    assert.ok(!result.files.includes('assets/Dashboard.js'))
    assert.match(await readFile(join(root, 'sw.js'), 'utf8'), /flowvocab-shell-v3-/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
function worker(workerSource = source, overrides = {}) {
  const handlers = {}, removed = [], opened = [], activations = []
  const cache = { match: async () => new Response('cached'), put: async () => {}, addAll: async () => {} }
  const context = {
    URL, Response, Set,
    self: { location: new URL('https://example.com/FlowVocab/sw.js'), registration: { scope: 'https://example.com/FlowVocab/' }, clients: { claim: async () => {}, matchAll: async () => [] }, skipWaiting: async () => { activations.push('activated') }, addEventListener: (name, callback) => { handlers[name] = callback } },
    caches: { open: async name => { opened.push(name); return cache }, match: async () => undefined, keys: async () => ['flowvocab-shell-old:/FlowVocab/', 'flowvocab-shell-other:/other/', 'flowvocab-shell-v3-abcdef', 'flowvocab-runtime-flowvocab-shell-v3-abcdef'], delete: async name => { removed.push(name) } },
    fetch: async () => new Response('fresh'),
    ...overrides
  }
  vm.runInNewContext(workerSource, context)
  return { handlers, removed, opened, activations }
}

test('does not intercept other applications on the same GitHub Pages origin', () => {
  const { handlers } = worker()
  let intercepted = false
  handlers.fetch({ request: { method: 'GET', url: 'https://example.com/OtherApp/assets/app.js', mode: 'cors' }, respondWith: () => { intercepted = true } })
  assert.equal(intercepted, false)
})

test('keeps background word revalidation alive with waitUntil', async () => {
  const { handlers } = worker()
  const waits = []
  let response
  handlers.fetch({ request: { method: 'GET', url: 'https://example.com/FlowVocab/data/words/level-0.json', mode: 'cors' }, respondWith: promise => { response = promise }, waitUntil: promise => waits.push(promise) })
  await response
  assert.ok(waits.length > 0)
  await Promise.all(waits)
})

test('removes only obsolete caches belonging to the current application scope', async () => {
  const { handlers, removed } = worker()
  let done
  handlers.activate({ waitUntil: promise => { done = promise } })
  await done
  assert.deepEqual(removed, ['flowvocab-shell-old:/FlowVocab/', 'flowvocab-shell-v3-abcdef', 'flowvocab-runtime-flowvocab-shell-v3-abcdef'])
})

test('keeps the freshly generated versioned caches during activation', async () => {
  const generated = source
    .replace("const CACHE_VERSION = 'flowvocab-shell-template'", "const CACHE_VERSION = 'flowvocab-shell-v3-current'")
    .replace('const PRECACHE = []', "const PRECACHE = ['./index.html']")
  const { handlers, removed } = worker(generated)
  let done
  handlers.activate({ waitUntil: promise => { done = promise } })
  await done
  assert.ok(!removed.includes('flowvocab-shell-v3-current:/FlowVocab/'))
  assert.ok(!removed.includes('flowvocab-runtime-flowvocab-shell-v3-current:/FlowVocab/'))
})

test('waits for explicit activation even when the installing worker cannot see old clients', async () => {
  // A window controlled by the previous worker may be absent from clients.matchAll().
  const { handlers, activations } = worker()
  let pending
  const waitUntil = promise => { pending = promise }
  handlers.install({ waitUntil })
  await pending
  assert.deepEqual(activations, [])
  handlers.message({ data: { type: 'OTHER' }, waitUntil })
  assert.deepEqual(activations, [])
  handlers.message({ data: { type: 'SKIP_WAITING' }, waitUntil })
  await pending
  assert.deepEqual(activations, ['activated'])
})

test('serves navigations network-first so deployments are visible', () => {
  assert.match(source, /request\.mode === 'navigate'[\s\S]*networkFirst/)
  assert.doesNotMatch(source, /isStaticAsset = \(request, pathname\) => request\.mode === 'navigate'/)
})

test('reopens precached modules offline when module requests vary by Origin', async () => {
  const url = 'https://example.com/FlowVocab/assets/entry.js'
  const requests = []
  const { handlers } = worker(source, {
    caches: { open: async name => ({
      match: async (request, options) => {
        requests.push([name, request, options])
        // Precache used a plain URL. A module request can include a different Origin header.
        if (name.startsWith('flowvocab-shell-') && request.url === url && options?.ignoreVary) {
          return new Response('app shell')
        }
      }
    }) },
    fetch: async () => { throw new Error('offline') }
  })
  async function load(asset) {
    let pending
    handlers.fetch({ request: new Request(asset, { headers: { Origin: 'https://example.com' } }), respondWith: value => { pending = value } })
    return pending
  }
  assert.equal(await (await load(url)).text(), 'app shell')
  assert.equal((await load(url + '?other')).status, 504)
  const runtime = requests.find(([name]) => name.startsWith('flowvocab-runtime-'))
  assert.ok(runtime && !runtime[2]?.ignoreVary, 'runtime responses must respect Vary')
})
