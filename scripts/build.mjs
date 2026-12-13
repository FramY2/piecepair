import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (path) => readFile(path, 'utf8')
const embed = async (path) => (await readFile(path)).toString('base64')
const fonts = ['dm-sans', 'fraunces']
const css = await read('src/styles.css')
const markup = await read('src/index.html')
const definitions = await Promise.all(
  fonts.map(async (name) => {
    const b64 = await embed(
      'node_modules/@fontsource-variable/' + name + '/files/' + name + '-latin-wght-normal.woff2',
    )
    return (
      '@font-face{font-family:"' +
      name +
      '"; font-weight:100 900; font-display:swap; src:url(data:font/woff2;base64,' +
      b64 +
      ') format("woff2")}'
    )
  }),
)
const licenses = (
  await Promise.all(fonts.map((name) => read('node_modules/@fontsource-variable/' + name + '/LICENSE')))
).join('\n\n')
const { outputFiles } = await build({
  entryPoints: ['src/app.js'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  write: false,
  minify: true,
  legalComments: 'inline',
  charset: 'utf8',
  define: { __MAT__: JSON.stringify(await embed('docs/print-mat.pdf')) },
})
const bundle = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const html = markup
  .replace('/*STYLE*/', () => definitions.join('\n') + css)
  .replace('</body>', () => '<script type="text/plain" id="font-licenses">' + licenses + '</script></body>')
  .replace('/*BUNDLE*/', () => bundle)
await mkdir('dist', { recursive: true })
await writeFile('dist/PiecePair.html', html)
console.log('PiecePair.html · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
