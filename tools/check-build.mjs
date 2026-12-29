import { strict as assert } from 'node:assert'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
const root = 'dist'
const html = readFileSync(join(root, 'index.html'), 'utf8')
const model = JSON.parse(readFileSync(join(root, 'assets/hero/Camera_01_2k.gltf'), 'utf8'))
const files = [
  ...Array.from(html.matchAll(/(?:href|src)="([^"]+)"/g), (m) => m[1]).filter(
    (path) => !path.startsWith('https://'),
  ),
  ...[...model.buffers, ...model.images].map((item) => 'assets/hero/' + item.uri),
  'assets/filter.glb',
  ...['cover', 'toon', 'lowpoly', 'hybrid'].map((n) => 'assets/' + n + '.jpg'),
  'assets/hero/SOURCE.txt',
  'assets/studio/CREDITS.txt',
  'NOTICES.txt',
  ...['diff.jpg', 'arm.jpg', 'disp.jpg', 'nor_gl.jpg', 'studio.hdr'].map((n) => 'assets/studio/' + n),
  ...[0, 1, 2, 3].map((i) => 'assets/thumb' + i + '.jpg'),
]
for (const file of files) {
  assert(!file.startsWith('/'), 'Non-relative asset ' + file)
  assert(statSync(join(root, file)).size > 0, file)
}
const filter = readFileSync(join(root, 'assets/filter.glb'))
assert.equal(filter.readUInt32LE(0), 0x46546c67)
assert.equal(filter.readUInt32LE(8), filter.byteLength)
console.log('OK:', files.length, 'local dependencies checked; GLB header and relative paths valid')
