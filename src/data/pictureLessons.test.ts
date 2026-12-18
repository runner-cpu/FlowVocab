import { readFileSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { WORD_PICTURES } from './wordPictures'
import { PICTURE_LESSONS } from './pictureLessons'

it('pairs each picture with a real word, a local WebP and exactly one lesson', () => {
  const names = Object.keys(WORD_PICTURES).sort()
  expect(names).toHaveLength(72)
  expect(Object.keys(PICTURE_LESSONS).sort()).toEqual(names)
  const { urls }: { urls: string[] } = JSON.parse(readFileSync('public/data/words/manifest.json', 'utf8'))
  const inventory = new Set(urls.flatMap(file => {
    const rows: { word: string }[] = JSON.parse(readFileSync(`public/data/words/${file}`, 'utf8'))
    return rows.map(row => row.word.trim().toLowerCase())
  }))
  for (const name of names) {
    expect(inventory.has(name), name).toBe(true)
    expect(statSync(`public/assets/${WORD_PICTURES[name]}-448.webp`).size, name).toBeGreaterThan(0)
  }
})

it('gives every picture a distinct meaning, bilingual example and bilingual phrase', () => {
  const used = new Set<string>()
  for (const [name, [meaning, example, exampleCn, phrase, translation]] of Object.entries(PICTURE_LESSONS)) {
    const containsWord = new RegExp(`\\b${name}\\b`, 'i')
    expect(example, name).toMatch(containsWord)
    expect(phrase, name).toMatch(containsWord)
    for (const text of [meaning, exampleCn, translation]) expect(text, name).toMatch(/\p{Script=Han}/u)
    expect(used.has(meaning.trim()), name).toBe(false)
    used.add(meaning.trim())
  }
})
