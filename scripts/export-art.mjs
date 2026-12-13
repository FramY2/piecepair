import { chromium } from 'playwright'
import { build } from 'esbuild'
import { writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const dir = path.resolve('dist/art')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const { outputFiles } = await build({
    entryPoints: ['src/art.js'],
    bundle: true,
    format: 'iife',
    globalName: 'pieceArt',
    write: false,
  })
  await page.addScriptTag({ content: outputFiles[0].text })
  for (const id of await page.evaluate(() => Object.keys(pieceArt.designs)))
    for (const back of [false, true]) {
      const src = await page.evaluate(
        ([id, back]) => pieceArt.token(id, back, 0, 360, true).toDataURL('image/png'),
        [id, back],
      )
      await writeFile(
        path.join(dir, id + (back ? '-back' : '') + '.png'),
        Buffer.from(src.split(',')[1], 'base64'),
      )
    }
  for (const side of ['front', 'back']) {
    const src = await page.evaluate(
      (reverse) => pieceArt.sampleMat(reverse).toDataURL('image/jpeg', 0.92),
      side === 'back',
    )
    await writeFile(
      path.resolve('dist', 'sample-' + side + '.jpg'),
      Buffer.from(src.split(',')[1], 'base64'),
    )
  }
} finally {
  await browser.close()
}
