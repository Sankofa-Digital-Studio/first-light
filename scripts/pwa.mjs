import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const phase1Lab = readFileSync('phase1/index.html')
const publicLab = readFileSync('public/owner-lab.html')
assert.ok(
  phase1Lab.equals(publicLab),
  'Owner Lab mismatch: phase1/index.html and public/owner-lab.html must be byte-for-byte identical.',
)

const root = 'dist/client/'
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => entry.parentPath.replaceAll('\\', '/').slice(root.length) + '/' + entry.name)
  .map(path => '/' + path.replace(/^\//, ''))
  .sort()

const worker = readFileSync('scripts/offline.js', 'utf8')
const hash = createHash('sha256').update(worker)
for (const file of files) {
  hash.update(file).update(readFileSync(root + file))
}
const key = 'first-light-' + hash.digest('hex').slice(0, 16)
writeFileSync(root + 'sw.js', `const key=${JSON.stringify(key)}, files=${JSON.stringify(files)};\n${worker}`)
console.log(`Built ${root}sw.js (${files.length} precached files, key=${key}, Owner Lab parity verified).`)
