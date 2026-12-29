import { readPreference, savePreference } from '../store/preferences'

export interface ByokAiConfig {
  enabled: boolean
  endpoint: string
  apiKey: string
  model: string
}

const STORAGE_KEY = 'flowvocab-byok-ai'

export const DEFAULT_AI_CONFIG: ByokAiConfig = {
  enabled: false,
  endpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o-mini'
}

export function loadAiConfig(): ByokAiConfig {
  const raw = readPreference(STORAGE_KEY)
  if (!raw) return { ...DEFAULT_AI_CONFIG }
  try {
    const parsed = JSON.parse(raw) as Partial<ByokAiConfig>
    return {
      enabled: parsed.enabled === true,
      endpoint: typeof parsed.endpoint === 'string' && parsed.endpoint.trim() ? parsed.endpoint.trim() : DEFAULT_AI_CONFIG.endpoint,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model.trim() : DEFAULT_AI_CONFIG.model
    }
  } catch {
    return { ...DEFAULT_AI_CONFIG }
  }
}

export function saveAiConfig(config: ByokAiConfig): void {
  savePreference(STORAGE_KEY, JSON.stringify({
    enabled: Boolean(config.enabled),
    endpoint: config.endpoint.trim() || DEFAULT_AI_CONFIG.endpoint,
    apiKey: config.apiKey.trim(),
    model: config.model.trim() || DEFAULT_AI_CONFIG.model
  }))
}

export function isAiConfigured(config: ByokAiConfig = loadAiConfig()): boolean {
  if (!config.enabled || !config.endpoint) return false
  const isLocal = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test(config.endpoint)
  return isLocal || config.apiKey.length > 0
}

export async function askByokCoach(
  systemPrompt: string,
  userPrompt: string,
  config: ByokAiConfig = loadAiConfig(),
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  if (!isAiConfigured(config)) throw new Error('请先在设置中启用并配置 BYOK AI 接口')
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`
  const response = await fetchImpl(config.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      max_tokens: 320,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ]
    })
  })
  if (!response.ok) throw new Error(`AI 接口返回错误（HTTP ${response.status}）`)
  const json = await response.json() as { choices?: Array<{ message?: { content?: string } }> }
  const content = json.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('AI 未返回有效内容')
  return content
}
