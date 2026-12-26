/**
 * 知己 ZHIJI 客户端真加密备份引擎（WebCrypto API）
 * - 密钥派生：PBKDF2-HMAC-SHA256 (150,000 iterations + 16 字节随机盐)
 * - 认证加密：AES-256-GCM (12 字节随机 IV，内置防篡改认证标签)
 * - 口令绝不上传服务器，适用于 Web / Tauri 桌面端 / Capacitor 手机端及 Node 22+
 */

export interface EncryptedBackupEnvelope {
  format: 'zhiji-encrypted-backup'
  version: 1
  kdf: 'PBKDF2-SHA256'
  iterations: number
  cipher: 'AES-256-GCM'
  saltB64: string
  ivB64: string
  ciphertextB64: string
  createdAt: string
}

const PBKDF2_ITERATIONS = 150_000

function getSubtle(): SubtleCrypto {
  const c = globalThis.crypto
  if (!c || !c.subtle) {
    throw new Error('当前运行环境不支持 WebCrypto 加密能力（请使用 HTTPS 或本地安全上下文）')
  }
  return c.subtle
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    binary += String.fromCharCode(...sub)
  }
  return btoa(binary)
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(binary.length))
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<CryptoKey> {
  const subtle = getSubtle()
  const enc = new TextEncoder()
  const baseKey = await subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

export async function encryptBackupPayload<T>(
  payload: T,
  passphrase: string
): Promise<EncryptedBackupEnvelope> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('加密口令长度至少为 4 位')
  }
  const subtle = getSubtle()
  const salt = new Uint8Array(new ArrayBuffer(16))
  const iv = new Uint8Array(new ArrayBuffer(12))
  globalThis.crypto.getRandomValues(salt)
  globalThis.crypto.getRandomValues(iv)

  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS)
  const plaintext = new TextEncoder().encode(JSON.stringify(payload))
  const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext)

  return {
    format: 'zhiji-encrypted-backup',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(cipherBuffer)),
    createdAt: new Date().toISOString()
  }
}

export async function decryptBackupPayload<T>(
  envelope: EncryptedBackupEnvelope,
  passphrase: string
): Promise<T> {
  if (envelope?.format !== 'zhiji-encrypted-backup' || envelope.version !== 1) {
    throw new Error('不支持的备份文件格式或版本')
  }
  const subtle = getSubtle()
  const salt = base64ToBytes(envelope.saltB64)
  const iv = base64ToBytes(envelope.ivB64)
  const ciphertext = base64ToBytes(envelope.ciphertextB64)

  const key = await deriveAesKey(passphrase, salt, envelope.iterations || PBKDF2_ITERATIONS)
  try {
    const plainBuffer = await subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext)
    const jsonText = new TextDecoder().decode(plainBuffer)
    return JSON.parse(jsonText) as T
  } catch {
    throw new Error('口令错误或备份文件已损坏，无法解密')
  }
}
