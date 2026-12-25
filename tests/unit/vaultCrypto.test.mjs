import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_KDF_ITERATIONS,
  createPassphraseVerifier,
  decryptVaultBackup,
  encryptVaultBackup,
  verifyPassphrase,
} from '../../src/lib/vaultCrypto.ts'

test('encryptVaultBackup and decryptVaultBackup round-trip cleanly with default 600k iterations', async () => {
  const payload = { version: 1, imported: [{ id: 'm1', body: 'Synthetic dawn note' }] }
  const envelope = await encryptVaultBackup(payload, 'sunrise-pass-2026')
  assert.equal(envelope.format, 'first-light-vault')
  assert.equal(envelope.version, 1)
  assert.equal(envelope.kdf.iterations, DEFAULT_KDF_ITERATIONS)
  const restored = await decryptVaultBackup(envelope, 'sunrise-pass-2026')
  assert.deepEqual(restored, payload)
})

test('decryptVaultBackup rejects wrong passphrase, tampered ciphertext, and invalid envelope', async () => {
  const envelope = await encryptVaultBackup({ sample: true }, 'correct-horse', 10_000)

  await assert.rejects(
    () => decryptVaultBackup(envelope, 'wrong-passphrase'),
    /Wrong passphrase or altered backup data/,
  )

  const tampered = { ...envelope, ciphertext: envelope.ciphertext.slice(0, -2) + (envelope.ciphertext.endsWith('AA') ? 'BB' : 'AA') }
  await assert.rejects(
    () => decryptVaultBackup(tampered, 'correct-horse'),
    /Wrong passphrase or altered backup data/,
  )

  await assert.rejects(
    () => decryptVaultBackup({ format: 'other' }, 'correct-horse'),
    /Unsupported First Light backup format/,
  )
})

test('passphrase verifier validates matching and non-matching secrets', async () => {
  const record = await createPassphraseVerifier('quiet-dawn-lock', 10_000)
  assert.equal(await verifyPassphrase('quiet-dawn-lock', record), true)
  assert.equal(await verifyPassphrase('different-pass', record), false)
  assert.equal(await verifyPassphrase('', record), false)
})

test('encryptVaultBackup enforces minimum passphrase length', async () => {
  await assert.rejects(
    () => encryptVaultBackup({ ok: true }, '12345', 10_000),
    /at least 6 characters/,
  )
})
