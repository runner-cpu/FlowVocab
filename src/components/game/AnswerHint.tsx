import { useState } from 'react'
import type { VocabQuestion } from '../../types'

function maskWordInExample(example: string, target: string): string {
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`\\b${escaped}[a-z]*\\b`, 'gi')
  return example.replace(pattern, '____')
}

function spellingSkeleton(word: string): string {
  const letters = word.replace(/[^a-z]/gi, '')
  if (letters.length <= 2) return `${letters.length} 个字母`
  return `首尾提示：${letters[0]}${' _'.repeat(Math.max(1, letters.length - 2))} ${letters[letters.length - 1]}（${letters.length} 字母）`
}

export default function AnswerHint({ question, disabled, onUse }: { question: VocabQuestion; disabled: boolean; onUse?: () => void }) {
  const [used, setUsed] = useState(false)
  if (disabled && !used) return null
  const phrase = question.word.phrases?.[0]
  const maskedExample = question.word.example ? maskWordInExample(question.word.example, question.word.word) : ''
  // 听音与拼写题的提示绝不泄露目标完整拼写。
  let clue = ''
  if (question.mode === 'meaning') {
    clue = phrase ? phrase.phrase : maskedExample ? `语境：${maskedExample}` : '词性：' + (question.word.pos || '单词')
  } else if (question.mode === 'spelling') {
    const skeleton = spellingSkeleton(question.word.word)
    clue = maskedExample ? `${skeleton} · 例句：${maskedExample}` : phrase?.translation ? `${skeleton} · 搭配：${phrase.translation}` : skeleton
  } else {
    clue = phrase?.translation || (maskedExample ? `语境：${maskedExample}` : '词性：' + (question.word.pos || '单词') + ' · ' + question.word.word.replace(/[^a-z]/gi, '').length + ' 个字母')
  }
  return <div className="answer-hint">
    <button
      className="btn btn-ghost"
      disabled={used || disabled}
      onClick={() => { setUsed(true); onUse?.() }}
    >{used ? '提示已使用 · 本题经验减半' : '使用提示 · 经验减半'}</button>
    {used && <p role="status"><span>{clue}</span>{question.mode === 'meaning' && phrase ? ' · ' + phrase.translation : ''}</p>}
  </div>
}
