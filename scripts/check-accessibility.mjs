// The standard workflow tests keep the shipped content policy. Only this
// offline accessibility test uses a local copy of axe in the page context.
import { chromium } from 'playwright'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1200, height: 840 } })
  await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })
  const url = new URL('../dist/PiecePair.html', import.meta.url)
  await page.goto(url.href)
  const act = (x) => page.locator('[data-act="' + x + '"]:visible').first()
  const click = async (x) => act(x).click()
  await act('confirm-match').waitFor()
  const inspect = async (name) => {
    const data = await page.evaluate(async () => {
      const r = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      const failures = r.violations.map((v) => [
        v.id,
        v.nodes.length,
        ...v.nodes.slice(0, 2).map((d) => d.target + ': ' + d.failureSummary),
      ])
      for (const el of [document.documentElement, document.querySelector('dialog[open]')].filter(Boolean)) {
        if (el.scrollWidth > el.clientWidth + 2)
          failures.push([el.tagName, 'horizontal overflow', el.scrollWidth])
      }
      return failures
    })
    assert.deepEqual(data, [], name)
  }
  for (const [w, lang] of [
    [1200, 'en'],
    [360, 'it'],
  ]) {
    await page.setViewportSize({ width: w, height: 820 })
    await click(lang)
    await click('tray')
    await page.locator('[data-act=slot][data-id=B2]').click()
    await act('confirm-match').waitFor()
    await inspect(lang + ' tray')
    await page.locator('[data-act=slot][data-id=C1]').click()
    await page.locator('.match-row').first().waitFor()
    await inspect(lang + ' copies')
    await click('manual')
    await inspect(lang + ' details')
    await click('close')
    await click('export')
    await inspect(lang + ' sharing')
    await click('close')
    await click('new')
    await inspect(lang + ' intake')
    await click('try-photos')
    await click('adjust-front')
    await inspect(lang + ' alignment')
    await click('accept-side')
    await click('review-crops')
    await inspect(lang + ' pairs')
    await click('add-batch')
    await act('confirm-match').waitFor()
    await click('library')
    await inspect(lang + ' library')
    await click('project')
    await inspect(lang + ' files')
    await click('close')
    await page.locator('#foot [data-act=help]').click()
    await inspect(lang + ' guide')
    await click('close')
    console.log('PASS', w, lang, '10 views, automated WCAG 2.0 and 2.1 A/AA rules')
  }
} finally {
  await browser.close()
}
