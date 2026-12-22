// Exercise only the extracted app and its accompanying documents.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, firefox } from 'playwright'

const kit = path.resolve(process.argv[2])
const app = pathToFileURL(path.join(kit, 'PiecePair.html')).href
const mat = path.join(kit, 'print-mat.pdf')
const pdf = await readFile(mat)
const pages = execFileSync('pdftotext', ['-layout', mat, '-'], { encoding: 'utf8' })
  .split('\f').filter((s) => s.trim())
assert.equal(pages.length, 2)
assert.match(pages[0], /Where does this piece go\?/)
assert.match(pages[1], /A che gioco appartiene\?/)
for (const text of pages) {
  assert.match(text, /\bB2\b/)
  assert.match(text, /30 mm/)
}

for (const engine of [chromium, firefox]) {
  const browser = await engine.launch()
  try {
    const page = await browser.newPage({ offline: true, acceptDownloads: true, locale: 'en-US' })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('request', (req) => {
      if (/^https?:/i.test(req.url())) errors.push(req.url())
    })
    page.on('websocket', (socket) => errors.push(socket.url()))
    const action = (key) => page.locator(`[data-act="${key}"]`)
    await page.goto(app)
    await action('confirm-match').waitFor()
    for (const lang of ['en', 'it']) {
      if (lang === 'it') await action('it').click()
      assert.equal(await page.locator('html').getAttribute('lang'), lang)
      assert.equal(await page.locator('#board .cell.current').getAttribute('data-id'), 'B2')
      assert.equal(await action('choose').count(), 1)
      if (lang === 'en') assert.match(await action('choose').innerText(), /Moon Market/)
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#head [data-act="print"]').click(),
      ])
      const bytes = await readFile(await download.path())
      assert.ok(bytes.equals(pdf), `${lang}: downloaded mat differs from extracted PDF`)
      console.log('PASS', engine.name(), lang, 'offline kit B2, bilingual PDF download')
    }
    await page.locator('#board [data-act="slot"][data-id="C1"]').click()
    await action('choose').nth(1).waitFor()
    assert.equal(await action('choose').count(), 2)
    assert.equal(await action('confirm-match').count(), 0)
    await action('en').click()
    await action('new').click()
    await page.locator('#tray-name').fill('Offline kit')
    for (const side of ['front', 'back']) {
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        action('pick-' + side).click(),
      ])
      await chooser.setFiles(path.join(kit, 'sample-' + side + '.jpg'))
      await action('accept-side').click()
      await action('adjust-' + side).waitFor()
    }
    await action('review-crops').click()
    await page.locator('.review-grid [data-toggle]').first().waitFor()
    assert.equal(await page.locator('.review-grid [data-toggle] img').count(), 32)
    assert.deepEqual(await page.locator('[data-toggle][aria-pressed=true] b').allTextContents(),
      ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'D2', 'D4'])
    assert.deepEqual(errors, [])
    console.log('PASS', engine.name(), 'kit C1 ambiguity and 12 pairs from extracted JPEGs')
  } finally {
    await browser.close()
  }
}
