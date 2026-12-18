import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { inspectWordShards } from './word-content.mjs'

const directory = resolve('public/data/words')
const readJSON = file => readFile(resolve(directory, file), 'utf8').then(JSON.parse)
const manifest = await readJSON('manifest.json')
const stats = inspectWordShards(manifest, await Promise.all(manifest.urls.map(readJSON)))
console.log(`Validated ${stats.total} ECDICT words; POS coverage ${stats.posPercent.toFixed(2)}%; ${manifest.counts.join('/')}`)
console.log(`Words with phonetics: ${stats.phonetics}; English examples: ${stats.examples}; Chinese examples: ${stats.translations}; phrases: ${stats.withPhrases}`)
