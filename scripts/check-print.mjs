// Offline print rehearsal. Optional: pdftoppm from Poppler on PATH.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium, firefox } from 'playwright'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const folder = await mkdtemp(path.join(os.tmpdir(), 'piecepair-print-'))
try {
  const scale = 7
  for (const [doc, stem] of [
    ['print-mat', 'mat'],
    ['practice-tokens', 'cutouts'],
  ]) {
    execFileSync('pdftoppm', [
      '-scale-to-x',
      String(210 * scale),
      '-scale-to-y',
      String(297 * scale),
      '-png',
      'docs/' + doc + '.pdf',
      path.join(folder, stem),
    ])
  }
  const image = async (name) =>
    'data:image/png;base64,' + (await readFile(path.join(folder, name + '.png'))).toString('base64')
  const bundle = await build({
    stdin: {
      contents:
        "export * from './src/grid.js';export * from './src/match.js';export * from './src/model.js';export * from './src/art.js'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    globalName: 'piecePrint',
    write: false,
  })
  for (const engine of [chromium, firefox]) {
    const browser = await engine.launch({ headless: true })
    try {
      const page = await browser.newPage({ offline: true })
      await page.addScriptTag({ content: bundle.outputFiles[0].text })
      for (const version of [1, 2]) {
        const results = await page.evaluate(
          async ({ paper, strips, scale }) => {
            const { cells, extractGrid, locateGrid, sampleProject, recordsOf, suggest, designs } =
              piecePrint
            const load = async (src) => {
              const im = new Image()
              im.src = src
              await im.decode()
              return im
            }
            const [mat, art] = await Promise.all([load(paper), load(strips)])
            const ids = Object.keys(designs)
            const draw = async (reverse, blank, tilt) => {
              const canvas = document.createElement('canvas')
              canvas.width = mat.width
              canvas.height = mat.height
              const ctx = canvas.getContext('2d')
              ctx.fillStyle = '#ded9cc'
              ctx.fillRect(0, 0, canvas.width, canvas.height)
              ctx.scale(scale, scale)
              ctx.translate(105, 148.5)
              ctx.rotate((tilt * Math.PI) / 180)
              ctx.scale(0.85, 0.85)
              ctx.translate(-105, -148.5)
              ctx.drawImage(mat, 0, 0, 210, 297)
              if (!blank)
                for (const [i, id] of ids.entries()) {
                  const n = cells.indexOf(id)
                  const x = i < 6 ? 24 : 122
                  const y = 52 + (i % 6) * 36
                  ctx.save()
                  ctx.translate(36 + (n % 4) * 46, 76 + Math.floor(n / 4) * 46)
                  ctx.rotate(((i % 3) - 1) * (reverse ? 0.045 : -0.035))
                  ctx.drawImage(
                    art,
                    (x + (reverse ? 32 : 0) + 0.35) * scale,
                    (y + 0.35) * scale,
                    31.3 * scale,
                    31.3 * scale,
                    -15.65,
                    -15.65,
                    31.3,
                    31.3,
                  )
                  ctx.restore()
                }
              const glow = ctx.createLinearGradient(0, 0, 210, 297)
              glow.addColorStop(0, 'rgba(81,50,5,.075)')
              glow.addColorStop(1, 'rgba(47,30,9,.015)')
              ctx.fillStyle = glow
              ctx.fillRect(0, 0, 210, 297)
              ctx.resetTransform()
              ctx.drawImage(await load(canvas.toDataURL('image/jpeg', 0.88)), 0, 0)
              return extractGrid(canvas, locateGrid(canvas))
            }
            const getIds = (items) => items.filter((p) => p.occupied).map((p) => p.id)
            const a = await draw(false, false, -3),
              b = await draw(true, false, 4)
            const catalog = recordsOf(sampleProject())
            const choices = {}
            for (const [i, piece] of a.entries())
              if (piece.occupied) {
                const found = await suggest({ front: piece.image, back: b[i].image }, catalog)
                choices[piece.id] = found.map((s) => [s.record.game, s.record.shelf, s.ambiguous])
              }
            return {
              expected: ids,
              empty: getIds(await draw(false, true, 1)),
              a: getIds(a),
              b: getIds(b),
              choices,
            }
          },
          { paper: await image('mat-' + version), strips: await image('cutouts-1'), scale },
        )
        assert.deepEqual(results.empty, [])
        assert.deepEqual(results.a, results.expected)
        assert.deepEqual(results.b, results.expected)
        assert.deepEqual(results.choices.B2, [['Moon Market', '07', false]])
        assert.deepEqual(results.choices.C1.map((x) => x[1]).sort(), ['11', '12'])
        assert(results.choices.C1.every((x) => x[2]))
        assert.deepEqual(results.choices.A3, [])
        console.log(
          'PASS',
          engine.name(),
          version === 1 ? 'EN' : 'IT',
          '12 pairs from PDF cutouts, 4 empty cells, B2 single match, C1 ambiguous, A3 unknown',
        )
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  // Only test-created renderings in the private directory just allocated above.
  await rm(folder, { recursive: true, force: true })
}
