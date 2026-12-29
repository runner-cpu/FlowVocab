import { afterEach, describe, expect, it, vi } from 'vitest'
import { askByokCoach, DEFAULT_AI_CONFIG, isAiConfigured, loadAiConfig, saveAiConfig } from './byokAi'

afterEach(() => { window.localStorage.clear(); vi.restoreAllMocks() })

describe('optional BYOK AI coach', () => {
  it('stays disabled by default and allows local Ollama endpoints without API key', () => {
    expect(isAiConfigured(loadAiConfig())).toBe(false)
    expect(isAiConfigured({ ...DEFAULT_AI_CONFIG, enabled: true, endpoint: 'http://127.0.0.1:11434/v1/chat/completions', apiKey: '' })).toBe(true)
    expect(isAiConfigured({ ...DEFAULT_AI_CONFIG, enabled: true, apiKey: '' })).toBe(false)
  })

  it('persists config and sends OpenAI-compatible chat completion requests', async () => {
    const config = { enabled: true, endpoint: 'https://api.example.com/v1/chat/completions', apiKey: 'sk-test', model: 'gpt-4o-mini' }
    saveAiConfig(config)
    expect(loadAiConfig()).toEqual(config)

    const fakeFetch = vi.fn(async () => new Response(JSON.stringify({
      choices: [{ message: { content: '助记：affect 动词影响，effect 名词效果。' } }]
    }), { status: 200 }))
    const reply = await askByokCoach('sys', 'user', config, fakeFetch as unknown as typeof fetch)
    expect(reply).toContain('affect')
    expect(fakeFetch).toHaveBeenCalledOnce()
  })
})
