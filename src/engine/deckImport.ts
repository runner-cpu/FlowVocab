import type { MistakeRecord, Word } from '../types'

export interface ParsedWordEntry {
  word: string
  meaning: string
  phonetic?: string
  example?: string
  pos?: string
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'they', 'will', 'would',
  'there', 'their', 'what', 'about', 'which', 'when', 'make', 'like', 'time', 'just',
  'know', 'take', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'other',
  'than', 'then', 'look', 'only', 'come', 'over', 'think', 'also', 'back', 'after',
  'work', 'first', 'well', 'even', 'want', 'because', 'these', 'give', 'most', 'very',
  'been', 'were', 'being', 'does', 'doing', 'done', 'should', 'must', 'might', 'here',
  'where', 'while', 'before', 'between', 'under', 'again', 'still', 'every', 'never',
  'always', 'much', 'many', 'more', 'less', 'such', 'both', 'each', 'those', 'through'
])

function splitCsvRow(line: string, sep: string): string[] {
  if (sep !== ',') return line.split(sep).map((cell) => cell.trim())
  const cells: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i += 1 }
      else inQuotes = !inQuotes
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

/** 解析 CSV / TSV / TXT 词表文本，兼容表头跳过与去重。 */
export function parseWordListText(raw: string): ParsedWordEntry[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n').map((line) => line.trim()).filter(Boolean)
  const seen = new Set<string>()
  const entries: ParsedWordEntry[] = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (line.startsWith('#')) continue
    const sep = line.includes('\t') ? '\t' : line.includes('|') ? '|' : line.includes(',') ? ',' : ''
    const parts = sep ? splitCsvRow(line, sep) : [line]
    const word = (parts[0] ?? '').replace(/^["']+|["']+$/g, '').trim()
    if (!/^[a-zA-Z][a-zA-Z' -]{0,48}$/.test(word)) continue
    const key = word.toLowerCase()
    if (i === 0 && (key === 'word' || key === 'term' || key === 'front' || key === 'english')) continue
    if (seen.has(key)) continue
    seen.add(key)
    const meaning = (parts[1] ?? '').trim()
    const phonetic = (parts[2] ?? '').trim() || undefined
    const example = (parts[3] ?? '').trim() || undefined
    entries.push({ word, meaning, phonetic, example })
  }
  return entries
}

/** 从任意英文文章或 SRT/VTT 字幕中提取候选生词（去时间戳、HTML 标签与高频停用词）。 */
export function extractArticleWords(rawText: string, excludeLower: ReadonlySet<string> = new Set(), maxCount = 60): string[] {
  const cleaned = rawText
    .replace(/^WEBVTT.*$/gm, ' ')
    .replace(/\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
  const matches = cleaned.match(/[A-Za-z]{4,24}/g) ?? []
  const freq = new Map<string, number>()
  for (const token of matches) {
    const lower = token.toLowerCase()
    if (STOPWORDS.has(lower) || excludeLower.has(lower)) continue
    freq.set(lower, (freq.get(lower) ?? 0) + 1)
  }
  return [...freq.entries()]
    .sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]))
    .slice(0, maxCount)
    .map(([word]) => word)
}

function tsvCell(value: string | undefined): string {
  return (value ?? '').replace(/[\t\r\n]+/g, ' ').trim()
}

/** 导出 Anki 可直接导入的制表符分隔文本（Front / Back / Phonetic / Example / Tags）。 */
export function exportWordsToAnkiTsv(words: Word[], deckTag = 'FlowVocab'): string {
  const header = '#separator:tab\n#html:false\n#columns:Front\tBack\tPhonetic\tExample\tTags'
  const rows = words.map((word) => [
    tsvCell(word.word),
    tsvCell(word.meaning),
    tsvCell(word.phonetic),
    tsvCell(word.example),
    tsvCell(deckTag)
  ].join('\t'))
  return [header, ...rows].join('\n')
}

/** 导出错题本为 Anki 制表符卡片。 */
export function exportMistakesToAnkiTsv(mistakes: MistakeRecord[]): string {
  const header = '#separator:tab\n#html:false\n#columns:Front\tBack\tExplain\tTags'
  const rows = mistakes.map((item) => [
    tsvCell(item.prompt),
    tsvCell(item.correctAnswer || item.chosen || ''),
    tsvCell(item.explain || ''),
    tsvCell(`FlowVocab::${item.module}::${item.tag}`)
  ].join('\t'))
  return [header, ...rows].join('\n')
}
