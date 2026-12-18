import { useEffect, useRef, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { ensureWordBank, readWordBankStorageStatus, type WordBankStorageStatus } from '../../store/wordBank'

// 关闭设置不会取消已经开始的下载。重新打开时观察同一次任务，避免重复请求或显示过期数据。
let activeDownload: Promise<WordBankStorageStatus> | null = null
function downloadMissingLevels() {
  activeDownload ??= ensureWordBank().then(readWordBankStorageStatus).finally(() => { activeDownload = null })
  return activeDownload
}

export default function OfflineWordBank() {
  const region = useRef<HTMLElement>(null)
  const [inventory, setInventory] = useState<WordBankStorageStatus | null>(null)
  const [task, setTask] = useState(() => activeDownload)
  const [attempt, setAttempt] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(() => task !== null)
  const complete = inventory?.completeLevels === 5

  useEffect(() => {
    let active = true
    const request = task ?? readWordBankStorageStatus()
    void request.then(latest => {
      if (!active) return
      setBusy(false)
      setInventory(latest)
      if (task) {
        const missing = 5 - latest.completeLevels
        setMessage(missing === 0 ? '五档词库均已完整保存在本机。'
          : `已保留本次成功保存的词条，还有 ${missing} 档未完整保存。请检查网络和存储空间后重试。`)
      }
    }).catch(() => {
      if (!active) return
      setBusy(false)
      setError(true)
      setInventory(null)
      setMessage('无法读取本机词库状态，请检查浏览器存储设置后重试。')
    })
    return () => { active = false }
  }, [task, attempt])

  function retryOrDownload() {
    // 禁用下载按钮前把焦点留在弹窗内，确保下载中和完成后都可以按 Esc 关闭。
    region.current?.focus({ preventScroll: true })
    setError(false)
    setMessage('')
    if (!inventory) {
      setTask(null)
      setAttempt(value => value + 1)
    } else {
      setBusy(true)
      setTask(downloadMissingLevels())
    }
  }

  return <section ref={region} tabIndex={-1} className="settings-bank" aria-labelledby="settings-bank-title" aria-busy={busy}>
    <div className="settings-bank-heading">
      <div><h3 id="settings-bank-title">离线词库</h3><p>本机保存情况</p></div>
      <strong>{inventory ? `${inventory.completeLevels} / 5 档` : error ? '读取失败' : busy ? '下载中' : '读取中'}</strong>
    </div>
    <p className="settings-bank-summary">{inventory
      ? `${inventory.totalWords.toLocaleString()} 个有效词条已保存在本机。`
      : error ? '暂时无法确认本机词条数量。' : busy ? '正在补齐缺少的词条。' : '正在读取本机词条…'}</p>
    {inventory && <ul className="settings-bank-levels" aria-label="各档词库保存状态">
      {inventory.levels.map(item => <li key={item.level} className={item.complete ? 'complete' : ''}>
        <span>第 {item.level + 1} 档</span>
        <span>{item.complete
          ? `已完整保存 · ${item.words.toLocaleString()} 词`
          : item.expected !== null
            ? `部分保存 · ${item.words.toLocaleString()} / ${item.expected.toLocaleString()} 词`
            : item.words > 0 ? `${item.words.toLocaleString()} 词可用 · 尚未确认完整` : '尚未下载'}</span>
      </li>)}
    </ul>}
    <div className="settings-bank-scope">
      <p><strong>页面外壳</strong>单独缓存完成后，可离线打开应用。</p>
      <p><strong>词汇内容</strong>保存在本机，只有上方显示的完整档位可供整档离线练习。查看状态不会自动下载词库。</p>
    </div>
    <button className="settings-bank-action" type="button" disabled={busy || (!inventory && !error) || complete} onClick={retryOrDownload}>
      {busy || error ? <RefreshCw size={16} aria-hidden className={busy ? 'settings-bank-spinner' : undefined} /> : <Download size={16} aria-hidden />}
      {busy ? '正在补齐词库…' : complete ? '完整词库已保存' : inventory ? '补齐全部词库' : error ? '重新读取本机词库' : '正在读取词库…'}
    </button>
    {busy && <p className="settings-bank-progress" role="status">正在下载并保存缺少的档位。可以关闭设置，请保持页面打开。</p>}
    {message && <p className={`settings-bank-message${error ? ' error' : ''}`} role={error ? 'alert' : 'status'}>{message}</p>}
  </section>
}
