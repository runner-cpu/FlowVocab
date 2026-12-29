import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { loadAiConfig, saveAiConfig, type ByokAiConfig } from '../../engine/byokAi'

export default function ByokAiPanel() {
  const [config, setConfig] = useState<ByokAiConfig>(() => loadAiConfig())
  const [saved, setSaved] = useState(false)

  const update = (patch: Partial<ByokAiConfig>) => {
    const next = { ...config, ...patch }
    setConfig(next)
    saveAiConfig(next)
    setSaved(true)
  }

  return (
    <section className="settings-block" aria-labelledby="settings-ai-title">
      <div className="settings-block-head">
        <h3 id="settings-ai-title"><Sparkles size={16} aria-hidden="true" /> 可选 BYOK AI 助教</h3>
        <p>默认关闭、100% 离线可用。填入自己的 OpenAI / DeepSeek / 本地 Ollama 兼容接口后，可在错题卡一键生成记忆助记与语境例句。</p>
      </div>
      <label className="settings-check">
        <input type="checkbox" checked={config.enabled} onChange={(e) => update({ enabled: e.target.checked })} />
        启用 BYOK AI 助教（密钥仅保存在本机浏览器）
      </label>
      {config.enabled && (
        <div className="settings-fields">
          <label>
            <span>Chat Completions 接口地址</span>
            <input type="url" value={config.endpoint} onChange={(e) => update({ endpoint: e.target.value })} />
          </label>
          <label>
            <span>模型名称</span>
            <input type="text" value={config.model} onChange={(e) => update({ model: e.target.value })} />
          </label>
          <label>
            <span>API Key（本地 Ollama 可留空）</span>
            <input type="password" placeholder="sk-..." value={config.apiKey} onChange={(e) => update({ apiKey: e.target.value })} />
          </label>
        </div>
      )}
      {saved && <p className="settings-status" role="status">AI 助教配置已保存在本机。</p>}
    </section>
  )
}
