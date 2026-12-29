import { describe, expect, it } from 'vitest'
import { decryptSyncPayload, encryptSyncPayload, isEncryptedEnvelope } from './cryptoSync'

describe('WebCrypto AES-GCM sync envelope', () => {
  it('encrypts and decrypts structured payloads with the right passphrase and rejects wrong ones', async () => {
    const payload = { format: 'flowvocab-backup', version: 1, totalXp: 320 }
    const envelope = await encryptSyncPayload(payload, 'harbor-secret-2026')
    expect(isEncryptedEnvelope(envelope)).toBe(true)
    expect(JSON.stringify(envelope)).not.toContain('320')

    const restored = await decryptSyncPayload(envelope, 'harbor-secret-2026')
    expect(restored).toEqual(payload)
    await expect(decryptSyncPayload(envelope, 'wrong-passphrase')).rejects.toThrow(/解密失败/)
  })
})
