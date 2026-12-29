/**
 * 零信任端到端加密（WebCrypto PBKDF2-SHA256 + AES-256-GCM）。
 * 用户设置口令后，同步数据在离开浏览器前完成本地加密，远端仅存密文信封。
 */

export interface EncryptedEnvelope {
  format: 'flowvocab-encrypted-sync'
  version: 1
  alg: 'AES-GCM'
  kdf: 'PBKDF2-SHA256'
  iterations: number
  salt: string
  iv: string
  ciphertext: string
}

const ITERATIONS = 100_000

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function deriveKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const encoder = new TextEncoder()
  const baseKey = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return record.format === 'flowvocab-encrypted-sync'
    && record.version === 1
    && record.alg === 'AES-GCM'
    && typeof record.salt === 'string'
    && typeof record.iv === 'string'
    && typeof record.ciphertext === 'string'
}

export async function encryptSyncPayload(payload: unknown, passphrase: string): Promise<EncryptedEnvelope> {
  if (!passphrase.trim()) throw new Error('Passphrase is required')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt, ITERATIONS)
  const encoded = new TextEncoder().encode(JSON.stringify(payload))
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoded)
  return {
    format: 'flowvocab-encrypted-sync',
    version: 1,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted))
  }
}

export async function decryptSyncPayload(envelope: EncryptedEnvelope, passphrase: string): Promise<unknown> {
  if (!passphrase.trim()) throw new Error('需要输入加密口令才能解密云端数据')
  const salt = base64ToBytes(envelope.salt)
  const iv = base64ToBytes(envelope.iv)
  const ciphertext = base64ToBytes(envelope.ciphertext)
  const iterations = typeof envelope.iterations === 'number' && envelope.iterations >= 10_000 ? envelope.iterations : ITERATIONS
  const key = await deriveKey(passphrase, salt, iterations)
  try {
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, ciphertext as BufferSource)
    return JSON.parse(new TextDecoder().decode(decrypted))
  } catch {
    throw new Error('解密失败，请确认加密口令是否正确')
  }
}
