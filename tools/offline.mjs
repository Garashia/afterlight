import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
const root = 'dist'
function embed(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) embed(p)
    else if (/\.(gltf|glb|bin|jpg|hdr)$/.test(p)) {
      assets[relative(root, p).replaceAll('\\', '/')] = readFileSync(p).toString('base64')
    }
  }
}
const assets = {}
embed('dist/assets')
const read = (p) => readFileSync(join(root, p), 'utf8')
const html = read('index.html')
const jsPath = html.match(/src="(\.\/assets\/index-[^"]+\.js)"/)?.[1]
const cssPath = html.match(/href="(\.\/assets\/index-[^"]+\.css)"/)?.[1]
if (!jsPath || !cssPath) throw Error('Expected one JS and one CSS entry. Run npm run build first.')
const script = read(jsPath).replace(/<\/script/gi, '<\\/script')
const notices = ['assets/hero/SOURCE.txt', 'assets/studio/CREDITS.txt', 'NOTICES.txt']
  .map(read)
  .join('\n')
const document = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + read(cssPath) + '</style>')
  .replace(
    '</body>',
    () =>
      '<script>window.__assets=' +
      JSON.stringify(assets) +
      '</script>\n<script type="module">' +
      script +
      '</script>\n<!--\n' +
      notices.replaceAll('--', '—') +
      '\n-->\n</body>',
  )
writeFileSync('Afterlight.html', document)
console.log(Object.keys(assets).length, 'resources embedded in Afterlight.html')
