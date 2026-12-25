export interface EncryptedVaultEnvelope {
  format: 'first-light-vault'
  version: 1
  createdAt: string
  kdf: {
    name: 'PBKDF2'
    hash: 'SHA-256'
    iterations: number
  }
  salt: string
  wrapIv: string
  wrappedKey: string
  dataIv: string
  ciphertext: string
}

export interface VaultLockRecord {
  version: 1
  iterations: number
  salt: string
  hash: string
}

export const DEFAULT_KDF_ITERATIONS = 600_000
export const MIN_PASSPHRASE_LENGTH = 6

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function getSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle
  if (!subtle) {
    throw new Error('Web Crypto is unavailable in this browser context.')
  }
  return subtle
}

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(length)
  const view = new Uint8Array(buf)
  globalThis.crypto.getRandomValues(view)
  return view
}

function bytesToBase64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (let i = 0; i < view.length; i += 1) {
    binary += String.fromCharCode(view[i])
  }
  return btoa(binary)
}

function base64ToBytes(encoded: string): Uint8Array<ArrayBuffer> {
  const binary = atob(encoded)
  const buf = new ArrayBuffer(binary.length)
  const view = new Uint8Array(buf)
  for (let i = 0; i < binary.length; i += 1) {
    view[i] = binary.charCodeAt(i)
  }
  return view
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i]
  }
  return diff === 0
}

async function deriveWrappingKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const subtle = getSubtle()
  const baseKey = await subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ])
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  )
}

async function deriveVerifierBytes(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const subtle = getSubtle()
  const baseKey = await subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    256,
  )
  return new Uint8Array(bits)
}

function assertValidEnvelope(input: unknown): asserts input is EncryptedVaultEnvelope {
  if (!input || typeof input !== 'object') {
    throw new Error('This file is not a valid First Light encrypted kit.')
  }
  const candidate = input as Partial<EncryptedVaultEnvelope>
  if (candidate.format !== 'first-light-vault' || candidate.version !== 1) {
    throw new Error('Unsupported First Light backup format or version.')
  }
  if (
    !candidate.kdf ||
    candidate.kdf.name !== 'PBKDF2' ||
    candidate.kdf.hash !== 'SHA-256' ||
    typeof candidate.kdf.iterations !== 'number' ||
    !Number.isFinite(candidate.kdf.iterations) ||
    candidate.kdf.iterations < 1_000
  ) {
    throw new Error('Backup key-derivation settings are invalid.')
  }
  for (const field of ['salt', 'wrapIv', 'wrappedKey', 'dataIv', 'ciphertext'] as const) {
    if (typeof candidate[field] !== 'string' || !candidate[field].length) {
      throw new Error(`Backup is missing required field: ${field}.`)
    }
  }
}

export async function encryptVaultBackup(
  payload: unknown,
  passphrase: string,
  iterations = DEFAULT_KDF_ITERATIONS,
): Promise<EncryptedVaultEnvelope> {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`)
  }
  const subtle = getSubtle()
  const salt = randomBytes(16)
  const wrapIv = randomBytes(12)
  const dataIv = randomBytes(12)
  const wrappingKey = await deriveWrappingKey(passphrase, salt, iterations)
  const dataKey = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ])
  const encodedPayload = encoder.encode(JSON.stringify(payload))
  const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv: dataIv }, dataKey, encodedPayload)
  const wrappedKey = await subtle.wrapKey('raw', dataKey, wrappingKey, {
    name: 'AES-GCM',
    iv: wrapIv,
  })

  return {
    format: 'first-light-vault',
    version: 1,
    createdAt: new Date().toISOString(),
    kdf: {
      name: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
    },
    salt: bytesToBase64(salt),
    wrapIv: bytesToBase64(wrapIv),
    wrappedKey: bytesToBase64(wrappedKey),
    dataIv: bytesToBase64(dataIv),
    ciphertext: bytesToBase64(ciphertext),
  }
}

export async function decryptVaultBackup<T = unknown>(
  envelope: unknown,
  passphrase: string,
): Promise<T> {
  assertValidEnvelope(envelope)
  if (!passphrase) {
    throw new Error('Enter your backup passphrase to decrypt.')
  }
  const subtle = getSubtle()
  let salt: Uint8Array<ArrayBuffer>
  let wrapIv: Uint8Array<ArrayBuffer>
  let wrappedKey: Uint8Array<ArrayBuffer>
  let dataIv: Uint8Array<ArrayBuffer>
  let ciphertext: Uint8Array<ArrayBuffer>

  try {
    salt = base64ToBytes(envelope.salt)
    wrapIv = base64ToBytes(envelope.wrapIv)
    wrappedKey = base64ToBytes(envelope.wrappedKey)
    dataIv = base64ToBytes(envelope.dataIv)
    ciphertext = base64ToBytes(envelope.ciphertext)
  } catch {
    throw new Error('Backup encoding is corrupted.')
  }

  try {
    const wrappingKey = await deriveWrappingKey(passphrase, salt, envelope.kdf.iterations)
    const dataKey = await subtle.unwrapKey(
      'raw',
      wrappedKey,
      wrappingKey,
      { name: 'AES-GCM', iv: wrapIv },
      'AES-GCM',
      false,
      ['decrypt'],
    )
    const plaintext = await subtle.decrypt({ name: 'AES-GCM', iv: dataIv }, dataKey, ciphertext)
    return JSON.parse(decoder.decode(plaintext)) as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'OperationError') {
      throw new Error('Wrong passphrase or altered backup data.')
    }
    throw new Error('Could not decrypt backup. Check the file and passphrase.')
  }
}

export async function createPassphraseVerifier(
  passphrase: string,
  iterations = DEFAULT_KDF_ITERATIONS,
): Promise<VaultLockRecord> {
  if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`)
  }
  const salt = randomBytes(16)
  const hash = await deriveVerifierBytes(passphrase, salt, iterations)
  return {
    version: 1,
    iterations,
    salt: bytesToBase64(salt),
    hash: bytesToBase64(hash),
  }
}

export async function verifyPassphrase(
  passphrase: string,
  record: VaultLockRecord,
): Promise<boolean> {
  if (!passphrase || !record?.salt || !record?.hash) return false
  try {
    const salt = base64ToBytes(record.salt)
    const expected = base64ToBytes(record.hash)
    const actual = await deriveVerifierBytes(passphrase, salt, record.iterations)
    return constantTimeEqual(actual, expected)
  } catch {
    return false
  }
}
