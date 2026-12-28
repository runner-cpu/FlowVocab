import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inspectWordShards } from './word-content.mjs'

function fixture() {
  const shards = Array.from({ length: 5 }, (_, level) => [{
    id: `id-${level}`, word: `word-${level}`, source: 'ecdict', tags: ['cet4'], level,
    meaning: '释义', pos: 'noun', phonetic: '', example: level ? 'Example' : ' ', exampleCn: ''
  }])
  const manifest = { total: 5, counts: [1, 1, 1, 1, 1] }
  return { shards, manifest }
}

test('reports optional lexical content coverage without treating whitespace as data', () => {
  const { shards, manifest } = fixture()
  shards[2][0].phrases = [{ phrase: 'try it', translation: '试试' }]
  assert.deepEqual(inspectWordShards(manifest, shards), {
    total: 5, posPercent: 100, phonetics: 0, examples: 4, translations: 0, withPhrases: 1
  })
})

test('rejects mixed-script phonetics and unsafe example text', () => {
  const { shards, manifest } = fixture()
  shards[0][0].phonetic = 'ә-test'
  assert.throws(() => inspectWordShards(manifest, shards), /unsafe example or mixed-script/)
  shards[0][0].phonetic = ''
  shards[0][0].example = 'This sentence contains sexual content.'
  assert.throws(() => inspectWordShards(manifest, shards), /unsafe example or mixed-script/)
})

test('detects per-level count errors and misplaced records even when the overall count matches', () => {
  const { shards, manifest } = fixture()
  assert.throws(() => inspectWordShards({ ...manifest, counts: [2, 0, 1, 1, 1] }, shards), /shard 0/)
  shards[1][0].level = 2
  assert.throws(() => inspectWordShards(manifest, shards), /shard 1/)
})

test('rejects duplicate normalized spellings, blank definitions and missing word IDs', () => {
  const { shards, manifest } = fixture()
  const record = shards[1][0]
  record.word = ' WORD-0 '
  assert.throws(() => inspectWordShards(manifest, shards), /unique/)
  record.word = 'word-1'
  record.meaning = '  '
  assert.throws(() => inspectWordShards(manifest, shards), /incomplete/)
  record.meaning = '释义'
  delete record.id
  assert.throws(() => inspectWordShards(manifest, shards), /incomplete/)
})
