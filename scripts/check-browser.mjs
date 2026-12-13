// Run npm run build first. Each engine gets a fresh profile and no network.
// Downloads remain in Playwright's temporary directory and are read in memory.
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { chromium, firefox } from 'playwright'

const app = new URL('../dist/PiecePair.html', import.meta.url)
const desktop = { width: 1366, height: 930 }
const phone = { width: 390, height: 844 }
const trayName = 'Tuesday / Café 04'
const original = { game: 'Moon & Meadows', copy: 'West', shelf: 'T-07', note: 'Private inventory remark' }
const proposed = { game: 'Leaf Market', copy: 'C', shelf: 'L-31', note: 'A leaf on the back' }
const occupied = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'D2', 'D4']

const action = (scope, key) => scope.locator(`[data-act="${key}"]`)
const cell = (page, id) => page.locator(`#board [data-act="slot"][data-id="${id}"]`)
const visible = (locator) => locator.waitFor({ state: 'visible' })
const saved = (page) => visible(page.locator('[data-save="yes"]'))
const selected = (page) => page.locator('#board .cell.current').getAttribute('data-id')
const backUp = (page) => download(page, action(page.locator('#foot'), 'save-project'), 'application/json')
const share = (page) => action(page.locator('.actions'), 'export').click()
const closeDialog = (page) => page.locator('#dialog .modal-head button').click()

async function fits(page, stage) {
  await page.evaluate(() => document.fonts.ready)
  const overflow = await page.evaluate(() =>
    ['html', 'dialog[open]'].flatMap((selector) => {
      const el = document.querySelector(selector)
      return el && el.scrollWidth > el.clientWidth + 2 ? [selector, el.scrollWidth, el.clientWidth] : []
    }),
  )
  assert.deepEqual(overflow, [], stage + ' has horizontal overflow at ' + page.viewportSize().width + 'px')
}

async function download(page, button, mimeType) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  const buffer = await readFile(await file.path())
  assert.ok(buffer.length, 'Empty download: ' + file.suggestedFilename())
  return { name: file.suggestedFilename(), mimeType, buffer }
}

async function pickFile(page, key, file) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), action(page, key).click()])
  await chooser.setFiles(file)
}

async function fillDetails(scope, fields) {
  for (const [name, text] of Object.entries(fields)) await scope.locator(`[name="${name}"]`).fill(text)
}

async function sample(page) {
  await page.goto(app.href)
  await visible(action(page, 'confirm-match'))
  assert.equal(await selected(page), 'B2')
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  assert.equal(await action(page, 'choose').count(), 1)
  assert.match(await action(page, 'choose').innerText(), /Moon Market/)
  await fits(page, 'Sample')
  const front = await cell(page, 'B2').locator('img').getAttribute('src')
  await action(page, 'back').click()
  assert.ok(
    front !== (await cell(page, 'B2').locator('img').getAttribute('src')),
    'Side switch did not change the photo',
  )
  await action(page, 'front').click()
  await action(page, 'confirm-match').click()
  assert.equal(await page.locator('#result .confirmation h3').textContent(), 'Moon Market')
  assert.equal(await cell(page, 'B2').locator('.ok-mark').count(), 1)
  await action(page, 'undo').click()
  await visible(action(page, 'confirm-match'))
  assert.equal(await cell(page, 'B2').locator('.ok-mark').count(), 0)
  await page.setViewportSize(phone)
  await action(page, 'it').click()
  assert.equal(await page.locator('html').getAttribute('lang'), 'it')
  await cell(page, 'C1').click()
  const choices = action(page, 'choose')
  await visible(choices.nth(1))
  assert.equal(await choices.count(), 2)
  assert.equal(await action(page, 'confirm-match').count(), 0)
  const options = await choices.allTextContents()
  assert.ok(options.every((s) => s.includes('High Tide')) && options[0] !== options[1])
  await fits(page, 'Ambiguous Italian sample')
  await choices.first().click()
  assert.equal(await page.locator('#box-form [name=game]').inputValue(), 'High Tide')
  await closeDialog(page)
  assert.equal(await cell(page, 'C1').locator('.ok-mark').count(), 0)
  await action(page, 'en').click()
  await page.setViewportSize(desktop)
}

async function photoTray(page, viewport) {
  await page.setViewportSize(viewport)
  const pdf = await download(page, action(page.locator('#head'), 'print'), 'application/pdf')
  assert.equal(pdf.buffer.toString('ascii', 0, 5), '%PDF-')
  await action(page.locator('#foot'), 'help').click()
  const photos = {}
  for (const side of ['front', 'back']) {
    photos[side] = await download(page, action(page, 'jpeg-' + side), 'image/jpeg')
    assert.equal(photos[side].buffer.readUInt16BE(0), 0xffd8)
  }
  await closeDialog(page)
  await action(page, 'new').click()
  await page.locator('#tray-name').fill(trayName)
  assert.equal(await action(page, 'review-crops').isDisabled(), true)
  for (const side of ['front', 'back']) {
    await pickFile(page, 'pick-' + side, photos[side])
    await visible(action(page, 'accept-side'))
    assert.equal(await page.locator('#crop-box [data-corner]').count(), 4)
    const handle = page.locator('[data-corner="0"]')
    const before = await handle.getAttribute('style')
    await handle.press('ArrowRight')
    assert.notEqual(await handle.getAttribute('style'), before)
    await action(page, 'detect').click()
    await fits(page, 'Alignment')
    await action(page, 'accept-side').click()
    await visible(action(page, 'adjust-' + side))
  }
  await action(page, 'review-crops').click()
  const pairs = page.locator('.review-grid [data-toggle]')
  await visible(pairs.first())
  assert.equal(await pairs.count(), 16)
  assert.equal(await pairs.locator('img').count(), 32)
  assert.deepEqual(await page.locator('[data-toggle][aria-pressed=true] b').allTextContents(), occupied)
  await pairs.nth(3).click()
  assert.equal(await pairs.nth(3).getAttribute('aria-pressed'), 'true')
  await pairs.nth(3).click()
  await fits(page, 'Review')
  await action(page, 'add-batch').click()
  await saved(page)
  assert.equal(await page.locator('h1').textContent(), trayName)
  assert.equal(await action(page, 'slot').count(), occupied.length)
  assert.equal(await page.locator('.ok-mark').count(), 0)
  await cell(page, 'B2').click()
  assert.equal(await action(page, 'choose').count(), 0, 'Sample references leaked into a real tray')
  await action(page, 'manual').click()
  await fillDetails(page.locator('#box-form'), original)
  await page.locator('#box-form button[type=submit]').click()
  await saved(page)
  await action(page, 'library').click()
  const references = page.locator('.reference-list [data-piece]')
  assert.equal(await references.count(), 1)
  assert.equal(await references.getAttribute('data-piece'), 'B2')
  assert.equal(await references.locator('b').textContent(), original.game)
  await page.locator('.search input').fill('zz_no_such_shelf')
  assert.equal(await references.count(), 0)
  await page.locator('.search input').fill(original.shelf)
  await fits(page, 'Library')
  await references.click()
  assert.equal(await selected(page), 'B2')
  await saved(page)
  return photos
}

async function exchange(page) {
  await share(page)
  assert.equal(await page.locator('#open-only').isChecked(), true)
  const png = await download(page, action(page, 'sheet'), 'image/png')
  assert.equal(png.buffer.toString('hex', 0, 8), '89504e470d0a1a0a')
  assert.equal(png.buffer.readUInt32BE(16), 1400)
  assert.ok(png.buffer.readUInt32BE(20) > 500)
  const csv = await download(page, action(page, 'csv'), 'text/csv')
  assert.ok(csv.buffer.toString().includes(original.note))
  const questions = await download(page, action(page, 'review-file'), 'text/html')
  assert.ok(!questions.buffer.toString().includes('data-id="B2"'))
  await page.locator('#open-only').uncheck()
  const all = await download(page, action(page, 'review-file'), 'text/html')
  await closeDialog(page)
  const html = all.buffer.toString()
  assert.ok(
    !html.includes(original.note) && !html.includes(original.shelf),
    'Private details in public form',
  )
  const review = await page.context().newPage()
  await review.setViewportSize(phone)
  await review.setContent(html)
  assert.equal(await review.locator('article').count(), occupied.length)
  assert.ok(
    await review.evaluate(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0)),
  )
  await review.locator('[data-lang=it]').click()
  assert.equal(await review.locator('html').getAttribute('lang'), 'it')
  await fits(review, 'Review file')
  const a2 = review.locator('article[data-id=A2]')
  await a2.locator('summary').click()
  await fillDetails(a2, proposed)
  await review.locator('article[data-id=B2] [name=game]').fill('Conflicting guess')
  const replies = await download(review, review.locator('#save'), 'application/json')
  await review.close()
  const payload = JSON.parse(replies.buffer)
  assert.equal(payload.replies.length, 2)
  const foreign = {
    ...replies,
    buffer: Buffer.from(JSON.stringify({ ...payload, batchId: 'unrelated-tray' })),
  }
  await share(page)
  await pickFile(page, 'responses', foreign)
  await visible(page.locator('#dialog .error'))
  assert.equal(await page.locator('.reply-mark').count(), 0)
  await pickFile(page, 'responses', replies)
  await visible(action(page, 'reply'))
  assert.equal(await selected(page), 'A2')
  assert.equal(await page.locator('.ok-mark').count(), 1)
  assert.equal(await cell(page, 'A2').locator('.reply-mark').count(), 1)
  await action(page, 'reply').click()
  const form = page.locator('#box-form')
  for (const [field, value] of Object.entries(proposed)) {
    assert.equal(await form.locator(`[name="${field}"]`).inputValue(), value)
  }
  await closeDialog(page)
  assert.equal(await page.locator('.ok-mark').count(), 1)
  await cell(page, 'B2').click()
  assert.equal(await page.locator('.confirmation h3').textContent(), original.game)
  await share(page)
  await pickFile(page, 'responses', replies)
  await page.locator('#dialog').waitFor({ state: 'hidden' })
  await cell(page, 'A2').click()
  await action(page, 'reply').click()
  await form.locator('button[type=submit]').click()
  await saved(page)
  assert.equal(await page.locator('.ok-mark').count(), 2)
  return payload.batchId
}

async function recovery(page, id) {
  const backup = await backUp(page)
  const data = JSON.parse(backup.buffer)
  assert.equal(data.demo, false)
  assert.equal(data.batches.length, 1)
  assert.equal(data.active, id)
  const piece = (code) => data.batches[0].pieces.find((p) => p.id === code)
  assert.deepEqual(piece('B2').confirmed, original)
  assert.deepEqual(piece('A2').confirmed, proposed)
  assert.equal(piece('B2').replies.length, 1)
  assert.equal(piece('A2').replies.length, 1)
  await action(page, 'it').click()
  await page.reload()
  await saved(page)
  assert.equal(await page.locator('html').getAttribute('lang'), 'it')
  assert.equal(await page.locator('h1').textContent(), trayName)
  assert.equal(await page.locator('.ok-mark').count(), 2)
  await action(page, 'en').click()
  await cell(page, 'B2').click()
  await action(page, 'undo').click()
  await saved(page)
  assert.equal(await page.locator('.ok-mark').count(), 1)
  await action(page, 'project').click()
  await pickFile(page, 'open-project', backup)
  await action(page, 'replace-project').click()
  await saved(page)
  assert.equal(await page.locator('.ok-mark').count(), 2)
  const after = await backUp(page)
  assert.deepEqual(JSON.parse(after.buffer), data, 'Backup changed during restoration')
}

// A sample-sized photo can recur in a later shift. Recognition should propose
// the original box and shelf but never copy the previous staff member's note.
async function recurrence(page, previousId, photos) {
  // The guided sample has its own temporary catalog, even after real work.
  await action(page, 'new').click()
  await action(page, 'try-photos').click()
  await action(page, 'review-crops').click()
  await action(page, 'add-batch').click()
  await visible(page.locator('[data-save="demo"]'))
  await action(page, 'project').click()
  await action(page, 'restore-work').click()
  assert.equal(await page.locator('h1').textContent(), trayName)
  await action(page, 'new').click()
  await page.locator('#tray-name').fill('Another shift')
  for (const side of ['front', 'back']) {
    await pickFile(page, 'pick-' + side, photos[side])
    await action(page, 'accept-side').click()
  }
  await action(page, 'review-crops').click()
  await action(page, 'add-batch').click()
  await saved(page)
  assert.equal(await page.locator('h1').textContent(), 'Another shift')
  await cell(page, 'B2').click()
  await visible(action(page, 'confirm-match'))
  assert.equal(await page.locator('.ok-mark').count(), 0)
  assert.equal(await action(page, 'choose').locator('b').textContent(), original.game)
  await action(page, 'choose').click()
  const form = page.locator('#box-form')
  for (const [field, value] of Object.entries({ ...original, note: '' })) {
    assert.equal(await form.locator('[name=' + field + ']').inputValue(), value)
  }
  await form.locator('button[type=submit]').click()
  await saved(page)
  await action(page, 'library').click()
  assert.equal(await page.locator('.tray-list [data-act="open-batch"]').count(), 2)
  assert.equal(await page.locator('.reference-list [data-piece]').count(), 3)
  await page.locator('.tray-list [data-id="' + previousId + '"]').click()
  await saved(page)
  assert.equal(await page.locator('h1').textContent(), trayName)
  assert.equal(await page.locator('.ok-mark').count(), 2)
}

async function newLibrary(page, photos) {
  const prior = await backUp(page)
  const openNew = async () => {
    await action(page, 'project').click()
    await action(page, 'new-library').click()
    await page.locator('#tray-name').fill('Single-sided tray')
    await pickFile(page, 'pick-front', photos.front)
    await action(page, 'accept-side').click()
    await action(page, 'review-crops').click()
    await action(page, 'add-batch').click()
    await visible(action(page, 'replace-project'))
  }
  await openNew()
  const safetyCopy = await download(page, action(page, 'backup-current'), 'application/json')
  assert.deepEqual(JSON.parse(safetyCopy.buffer), JSON.parse(prior.buffer))
  await closeDialog(page)
  assert.equal(await page.locator('h1').textContent(), trayName)
  await openNew()
  await action(page, 'replace-project').click()
  await saved(page)
  await cell(page, 'B2').click()
  await visible(action(page, 'manual'))
  assert.equal(await action(page, 'confirm-match').count(), 0)
  assert.equal(await page.locator('.pair .missing').count(), 1)
  await action(page, 'manage').click()
  await page.locator('[data-toggle="5"]').click()
  await action(page, 'save-cells').click()
  assert.equal(await cell(page, 'B2').count(), 0)
  await page.locator('[data-act=rename]').click()
  await page.locator('#rename [name=name]').fill('Sunday afternoon')
  await page.locator('#rename [type=submit]').click()
  await saved(page)
  await page.reload()
  await saved(page)
  assert.equal(await page.locator('h1').textContent(), 'Sunday afternoon')
  assert.equal(await cell(page, 'B2').count(), 0)
  const empty = JSON.parse((await backUp(page)).buffer)
  assert.equal(empty.batches.length, 1)
  assert.equal(empty.batches[0].pieces.filter((p) => p.visible).length, 11)
  assert(empty.batches[0].pieces.every((p) => !p.back && !p.confirmed))
  await action(page, 'project').click()
  await pickFile(page, 'open-project', prior)
  await action(page, 'replace-project').click()
  await saved(page)
  assert.deepEqual(JSON.parse((await backUp(page)).buffer), JSON.parse(prior.buffer))
}

await access(app)
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch({ headless: true })
  const context = await browser.newContext({ viewport: desktop, acceptDownloads: true, offline: true })
  context.setDefaultTimeout(12_000)
  const errors = [],
    external = []
  context.on('request', (req) => {
    if (/^https?:/i.test(req.url())) external.push(req.url())
  })
  context.on('page', (p) => {
    p.on('pageerror', (err) => errors.push(err.message))
    p.on('websocket', (socket) => external.push(socket.url()))
  })
  const page = await context.newPage()
  try {
    await sample(page)
    const photos = await photoTray(page, engine === chromium ? desktop : phone)
    const id = await exchange(page)
    await recovery(page, id)
    await recurrence(page, id, photos)
    await newLibrary(page, photos)
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.log(
      `PASS ${engine.name()} ${browser.version()} · sample, alignment, library, offline handoff, recovery and matching a later tray`,
    )
  } catch (error) {
    console.error(engine.name(), {
      errors,
      external,
      dialog: await page
        .locator('#dialog')
        .innerText()
        .catch(() => null),
    })
    throw error
  } finally {
    await context.close()
    await browser.close()
  }
}
