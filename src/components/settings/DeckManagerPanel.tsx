import { useEffect, useState } from 'react'
import { BookMarked, Download, FileText, Plus, Trash2 } from 'lucide-react'
import { useDecks } from '../../store/deckStore'
import { useProgress } from '../../store/progressStore'
import { exportMistakesToAnkiTsv, exportWordsToAnkiTsv } from '../../engine/deckImport'

export default function DeckManagerPanel() {
  const activeDeckId = useDecks((s) => s.activeDeckId)
  const customDecks = useDecks((s) => s.customDecks)
  const initDecks = useDecks((s) => s.initDecks)
  const selectDeck = useDecks((s) => s.selectDeck)
  const listDecks = useDecks((s) => s.listDecks)
  const createCustomDeck = useDecks((s) => s.createCustomDeck)
  const createDeckFromArticle = useDecks((s) => s.createDeckFromArticle)
  const deleteCustomDeck = useDecks((s) => s.deleteCustomDeck)
  const getDeckWords = useDecks((s) => s.getDeckWords)
  const mistakes = useProgress((s) => s.progress?.mistakes ?? [])

  const [mode, setMode] = useState<'none' | 'list' | 'article'>('none')
  const [deckName, setDeckName] = useState('')
  const [rawText, setRawText] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => { void initDecks() }, [initDecks])
  const decks = listDecks()

  const submitImport = async () => {
    setBusy(true)
    setError(false)
    setStatus('')
    try {
      const created = mode === 'article'
        ? await createDeckFromArticle(deckName, rawText)
        : await createCustomDeck(deckName, rawText)
      setStatus(`已创建并切换到词书「${created.name}」（共 ${created.words.length} 词）`)
      setDeckName('')
      setRawText('')
      setMode('none')
    } catch (err) {
      setError(true)
      setStatus(err instanceof Error ? err.message : '导入失败，请检查输入格式')
    } finally {
      setBusy(false)
    }
  }

  const triggerDownload = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/tab-separated-values;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }

  const exportActiveToAnki = async () => {
    const words = await getDeckWords(activeDeckId, null)
    if (!words?.length) {
      setError(true)
      setStatus('请先选择一个专题/自定义词书，或先补齐离线词库后再导出。')
      return
    }
    const date = new Date().toISOString().slice(0, 10)
    triggerDownload(exportWordsToAnkiTsv(words, `FlowVocab::${activeDeckId}`), `flowvocab-anki-${activeDeckId}-${date}.tsv`)
    setError(false)
    setStatus(`已导出 ${words.length} 张 Anki 卡片（TSV，可直接在 Anki 中导入）。`)
  }

  const exportMistakesToAnki = () => {
    if (!mistakes.length) {
      setError(true)
      setStatus('当前错题本为空，暂无可导出的错题卡片。')
      return
    }
    const date = new Date().toISOString().slice(0, 10)
    triggerDownload(exportMistakesToAnkiTsv(mistakes), `flowvocab-mistakes-anki-${date}.tsv`)
    setError(false)
    setStatus(`已导出 ${mistakes.length} 条错题为 Anki 卡片。`)
  }

  return (
    <section className="settings-block" aria-labelledby="settings-decks-title">
      <div className="settings-block-head">
        <h3 id="settings-decks-title"><BookMarked size={16} aria-hidden="true" /> 多词书与自定义导入</h3>
        <p>内置学段词库、程序员技术英语、四六级专题，也支持导入 CSV/TXT 词表或粘贴英文文章提取生词。</p>
      </div>
      <ul className="deck-list" aria-label="可用词书列表">
        {decks.map((deck) => {
          const active = deck.id === activeDeckId
          const isCustom = customDecks.some((c) => c.id === deck.id)
          return (
            <li key={deck.id} className={active ? 'deck-item active' : 'deck-item'}>
              <button
                type="button"
                className="deck-select"
                aria-pressed={active}
                onClick={() => selectDeck(deck.id)}
              >
                <strong>{deck.name}</strong>
                <small>{deck.description}</small>
                <span className="deck-badge">{deck.countLabel}{active ? ' · 当前使用' : ''}</span>
              </button>
              {isCustom && (
                <button
                  type="button"
                  className="btn btn-ghost deck-delete"
                  aria-label={`删除自定义词书 ${deck.name}`}
                  onClick={() => void deleteCustomDeck(deck.id)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <div className="settings-tabs">
        <button type="button" className="btn btn-ghost" onClick={() => setMode(mode === 'list' ? 'none' : 'list')}>
          <Plus size={14} aria-hidden="true" /> 导入 CSV/TXT 词表
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setMode(mode === 'article' ? 'none' : 'article')}>
          <FileText size={14} aria-hidden="true" /> 从英文文章/字幕提取生词
        </button>
      </div>
      {mode !== 'none' && (
        <div className="settings-fields">
          <label>
            <span>词书名称</span>
            <input type="text" placeholder={mode === 'article' ? '例如：TED 演讲生词' : '例如：雅思阅读高频'} value={deckName} onChange={(e) => setDeckName(e.target.value)} />
          </label>
          <label>
            <span>{mode === 'article' ? '粘贴英文文章或 SRT/VTT 字幕' : '粘贴词表（每行“单词,释义”或制表符分隔，释义可留空自动匹配本地词库）'}</span>
            <textarea rows={4} placeholder={mode === 'article' ? 'Paste English paragraph or subtitles here...' : 'algorithm,算法\nidempotent,幂等的'} value={rawText} onChange={(e) => setRawText(e.target.value)} />
          </label>
          <button type="button" className="btn btn-primary" disabled={busy || !rawText.trim()} onClick={() => void submitImport()}>
            {busy ? '正在解析生成…' : '创建并启用词书'}
          </button>
        </div>
      )}
      <div className="settings-tabs">
        <button type="button" className="btn btn-ghost" onClick={() => void exportActiveToAnki()}>
          <Download size={14} aria-hidden="true" /> 导出当前词书为 Anki
        </button>
        <button type="button" className="btn btn-ghost" onClick={exportMistakesToAnki}>
          <Download size={14} aria-hidden="true" /> 导出错题本为 Anki
        </button>
      </div>
      {status && <p className={error ? 'settings-message' : 'settings-status'} role={error ? 'alert' : 'status'}>{status}</p>}
    </section>
  )
}
