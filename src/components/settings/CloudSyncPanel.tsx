import { useState } from 'react'
import { Cloud, KeyRound, Bookmark, Check } from 'lucide-react'
import {
  loadSyncConfig,
  saveSyncConfig,
  syncWithGist,
  syncWithWebDav,
  type CloudSyncConfig,
  type SyncProvider
} from '../../store/syncEngine'
import { APP_URL } from '../../data/appInfo'

export default function CloudSyncPanel() {
  const [config, setConfig] = useState<CloudSyncConfig>(() => loadSyncConfig())
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState(false)
  const [copied, setCopied] = useState(false)

  const update = (patch: Partial<CloudSyncConfig>) => {
    const next = { ...config, ...patch }
    setConfig(next)
    saveSyncConfig(next)
  }

  const runSync = async () => {
    setBusy(true)
    setError(false)
    setStatus('')
    try {
      saveSyncConfig(config)
      const result = config.provider === 'gist'
        ? await syncWithGist(config)
        : await syncWithWebDav(config)
      if (result.gistId && result.gistId !== config.gistId) {
        update({ gistId: result.gistId })
      }
      setStatus(
        result.direction === 'merged'
          ? `双向合并同步完成：共保留 ${result.mergedWords} 条词条记录。`
          : `首次上传成功：已保存 ${result.mergedWords} 条词条记录。`
      )
    } catch (err) {
      setError(true)
      setStatus(err instanceof Error ? err.message : '同步失败，请检查网络、CORS 或凭据配置')
    } finally {
      setBusy(false)
    }
  }

  const bookmarkletHref = `javascript:(()=>{const w=(window.getSelection?.().toString()||'').trim().split(/\s+/)[0]||'';if(!/^[a-zA-Z][a-zA-Z'-]{0,48}$/.test(w)){alert('请先选中一个英文单词');return;}window.open('${APP_URL}#/module/vocab?collect='+encodeURIComponent(w),'_blank');})()`

  const copyBookmarklet = async () => {
    try {
      await navigator.clipboard?.writeText(bookmarkletHref)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setStatus('当前环境不支持剪贴板复制，可直接拖动下方链接到书签栏。')
    }
  }

  return (
    <section className="settings-block" aria-labelledby="settings-sync-title">
      <div className="settings-block-head">
        <h3 id="settings-sync-title"><Cloud size={16} aria-hidden="true" /> 跨端同步（WebDAV / GitHub Gist）</h3>
        <p>零账号、数据归你自己所有；填写加密口令即可在离开浏览器前完成 AES-256-GCM 本地加密。</p>
      </div>
      <div className="settings-tabs" role="group" aria-label="同步方式">
        {(['webdav', 'gist'] as SyncProvider[]).map((provider) => (
          <button
            key={provider}
            type="button"
            className={config.provider === provider ? 'btn btn-primary' : 'btn btn-ghost'}
            aria-pressed={config.provider === provider}
            onClick={() => update({ provider })}
          >
            {provider === 'webdav' ? 'WebDAV（坚果云 / Nextcloud）' : 'GitHub Gist'}
          </button>
        ))}
      </div>
      {config.provider === 'webdav' ? (
        <div className="settings-fields">
          <label>
            <span>WebDAV 文件地址</span>
            <input type="url" placeholder="https://dav.jianguoyun.com/dav/FlowVocab/sync.json" value={config.webdavUrl} onChange={(e) => update({ webdavUrl: e.target.value })} />
          </label>
          <label>
            <span>用户名</span>
            <input type="text" autoComplete="username" value={config.webdavUsername} onChange={(e) => update({ webdavUsername: e.target.value })} />
          </label>
          <label>
            <span>应用密码</span>
            <input type="password" autoComplete="current-password" value={config.webdavPassword} onChange={(e) => update({ webdavPassword: e.target.value })} />
          </label>
        </div>
      ) : (
        <div className="settings-fields">
          <label>
            <span>GitHub Token（仅需 gist 权限）</span>
            <input type="password" placeholder="ghp_..." value={config.gistToken} onChange={(e) => update({ gistToken: e.target.value })} />
          </label>
          <label>
            <span>Gist ID（首次同步留空自动创建私有 Gist）</span>
            <input type="text" placeholder="留空自动创建" value={config.gistId} onChange={(e) => update({ gistId: e.target.value })} />
          </label>
        </div>
      )}
      <div className="settings-fields">
        <label>
          <span><KeyRound size={13} aria-hidden="true" /> 端到端加密口令（可选，强烈建议填写）</span>
          <input type="password" placeholder="留空则以明文 JSON 同步" value={config.passphrase} onChange={(e) => update({ passphrase: e.target.value })} />
        </label>
      </div>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void runSync()}>
        {busy ? '正在合并同步…' : '立即双向同步'}
      </button>
      {status && <p className={error ? 'settings-message' : 'settings-status'} role={error ? 'alert' : 'status'}>{status}</p>}
      <div className="settings-bookmarklet">
        <strong><Bookmark size={14} aria-hidden="true" /> 网页划词收集小工具（Bookmarklet）</strong>
        <p className="muted">读英文文档或看文章时选中任意单词，点此书签即可一键收入微光港复习队列。</p>
        <div className="settings-bookmarklet-actions">
          <a className="btn btn-ghost" href={bookmarkletHref} onClick={(e) => e.preventDefault()}>+ 收藏到微光港（拖到书签栏）</a>
          <button type="button" className="btn btn-ghost" onClick={() => void copyBookmarklet()}>
            {copied ? <><Check size={14} aria-hidden="true" /> 已复制代码</> : '复制书签代码'}
          </button>
        </div>
      </div>
    </section>
  )
}
