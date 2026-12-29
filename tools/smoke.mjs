// Optional browser integration test for the static build. Run after npm run build.
// Set CHROME_PATH to a WebGL2-capable local Chrome/Chromium executable.
import { chromium } from 'playwright-core'
import { resolve, sep } from 'node:path'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--disable-dev-shm-usage',
  ],
})
const page = await browser.newPage({
  viewport: process.env.TRACE_TEST === '1' ? { width: 320, height: 210 } : { width: 480, height: 300 },
})
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const root = resolve('dist')
const origin = 'http://localhost/afterlight/'
await page.route('**/*', async (route) => {
  const url = route.request().url()
  if (!url.startsWith(origin)) return route.abort()
  const path = resolve(root, url.slice(origin.length) || 'index.html')
  if (!path.startsWith(root + sep)) return route.abort()
  try {
    await route.fulfill({ path })
  } catch {
    errors.push('Missing ' + url)
    await route.abort()
  }
})
try {
  page.setDefaultTimeout(120000)
  await page.goto(origin)
  await page.waitForFunction(() => document.body.dataset.ready)
  const test = await page.evaluate(async () => {
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const canvas = document.querySelector('#scene')
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    ctx.canvas.width = canvas.width
    ctx.canvas.height = canvas.height
    const grab = async () => {
      await frame()
      ctx.drawImage(canvas, 0, 0)
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data
    }
    const diff = (a, b) => {
      let n = 0
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 3)
          n++
      return n
    }
    const click = (selector) => document.querySelector(selector).click()
    const measure = async (view, toggle) => {
      document.querySelectorAll('#angles button')[view].click()
      const before = await grab()
      click('#' + toggle)
      const delta = diff(before, await grab())
      click('#' + toggle)
      return delta
    }
    const coating = await measure(1, 'coated')
    const pom = await measure(3, 'pom')
    const fog = await measure(0, 'fog')
    const buttons = document.querySelectorAll('#debug button')
    buttons[3].click()
    const mask = await grab()
    buttons[4].click()
    const air = await grab()
    buttons[0].click()
    await frame()
    return { coating, pom, fog, debug: diff(mask, air) }
  })
  console.log('Changed pixels', test)
  for (const delta of Object.values(test)) assert(delta > 30)
  await page.locator('#split').click()
  await page.locator('#boundary').fill('39')
  await page.locator('#split').click()
  assert(await page.locator('#compare').isHidden())
  const result = page.waitForEvent('download')
  await page.locator('#save').click()
  const download = await result
  assert.equal(await download.failure(), null)
  console.log('PNG', download.suggestedFilename())
  if (process.env.TRACE_TEST === '1') {
    await page.locator('#trace').click()
    await page.waitForFunction(
      () => document.querySelector('#progress').textContent.includes('spp'),
      null,
      { timeout: 180000 },
    )
    const size = await page.evaluate(() => {
      const png = document.querySelector('#scene').toDataURL()
      document.querySelector('#live').click()
      return png.length
    })
    assert(size > 1000)
    console.log('First traced frame read back')
  }
  assert.deepEqual(errors, [])
  console.log('Browser test passed')
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
