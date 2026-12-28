const hasText = value => typeof value === 'string' && value.trim().length > 0
const blockedExamplePattern = /\b(?:fuck(?:ed|ing|s)?|shit(?:ty|s)?|bitch(?:es)?|cunt|whore|slut|porn(?:ography)?|rape(?:d|s|ist)?|suicid(?:e|al)|molest(?:ed|s|ation)?|sexual(?:ly)?|nude|naked|genocide|terrorist|terrorism)\b/i
const properNamePattern = /\b(?:bush|swift|telegram|taylor|google|microsoft|facebook|twitter)\b/i
const hasSafePhonetic = value => !hasText(value) || !/[\u0400-\u04ff]/.test(value)
const hasSafeExample = value => !hasText(value) || (!blockedExamplePattern.test(value) && !properNamePattern.test(value))

/** Validate each file against the same level boundaries used by the offline word bank. */
export function inspectWordShards(manifest, shards) {
  if (shards.length !== 5 || manifest.counts?.length !== shards.length) throw new Error('expected five vocabulary shards')
  for (const [level, shard] of shards.entries()) {
    if (!Array.isArray(shard) || shard.length !== manifest.counts[level] || shard.some(word => word?.level !== level)) {
      throw new Error(`word shard ${level} has the wrong count or level`)
    }
  }
  const words = shards.flat()
  if (!words.length || words.length !== manifest.total) throw new Error('manifest counts do not match shards')
  if (words.some(word => word.source !== 'ecdict' || !hasText(word.id) || !hasText(word.word) || !hasText(word.meaning) || !Array.isArray(word.tags))) {
    throw new Error('word shard has unlicensed or incomplete data')
  }
  if (words.some(word => !hasSafePhonetic(word.phonetic) || !hasSafeExample(word.example))) {
    throw new Error('word shard contains an unsafe example or mixed-script phonetic')
  }
  const spellings = new Set(words.map(word => word.word.trim().toLowerCase().replace(/\s+/g, ' ')))
  const ids = new Set(words.map(word => word.id))
  if (spellings.size !== words.length || ids.size !== words.length) throw new Error('word IDs or normalized spellings are not unique')
  const count = predicate => words.filter(predicate).length
  const posPercent = count(word => hasText(word.pos) && word.pos !== 'other') / words.length * 100
  if (posPercent < 99) throw new Error(`POS coverage ${posPercent.toFixed(2)}% is below 99%`)
  return {
    total: words.length,
    posPercent,
    phonetics: count(word => hasText(word.phonetic)),
    examples: count(word => hasText(word.example)),
    translations: count(word => hasText(word.exampleCn)),
    withPhrases: count(word => Array.isArray(word.phrases) && word.phrases.some(entry => hasText(entry?.phrase)))
  }
}
