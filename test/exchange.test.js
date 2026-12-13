import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeSheet, makeReview, readReplies, makeCsv } from '../src/exchange.js'

const url = (value) => 'data:image/png;base64,' + Buffer.from(value).toString('base64')
const front = url('visible front'),
  back = url('visible back'),
  hidden = url('hidden card')
function sample() {
  return {
    id: 'night-14-unique-id',
    name: 'Board night & friends',
    catalog: [{ game: 'CATALOG-SECRET' }],
    pieces: [
      {
        id: 'B2',
        visible: true,
        front,
        back,
        privateNote: 'DO-NOT-SHARE',
        confirmed: {
          game: 'PRIVATE-GAME',
          copy: 'PRIVATE-COPY',
          shelf: 'PRIVATE-SHELF',
          note: 'PRIVATE-NOTE',
        },
        proposals: [{ note: 'PRIVATE-REPLY' }],
      },
      { id: 'A4', visible: false, front: hidden, back: hidden, confirmed: { game: 'HIDDEN-GAME' } },
      { id: 'C1', visible: true, front: null, back, confirmed: null },
    ],
  }
}
const row = { pieceId: 'B2', game: 'Ruby Market', copy: 'West', shelf: '08', note: 'Doppia faccia' }
const response = (replies = [row], fields = {}) =>
  JSON.stringify({
    format: 'piecepair-replies',
    version: 1,
    batchId: sample().id,
    replies,
    ...fields,
  })
const code = (expected) => (error) => error instanceof Error && error.code === expected

test('HTML shares two faces per visible identifier without private or hidden data', async () => {
  const b = sample()
  const file = makeReview(b, 'it')
  assert.match(file.type, /^text\/html/)
  const html = await file.text()
  assert.match(html, /<html lang="it">/)
  assert.match(html, /Board night &amp; friends/)
  assert.ok(html.includes('data-batch="' + b.id + '"'))
  assert.ok(html.includes('data-lang="en"') && html.includes('data-lang="it"'))
  assert.deepEqual(
    [...html.matchAll(/<article data-id="(.*?)"/g)].map((m) => m[1]),
    ['B2', 'C1'],
  )
  assert.deepEqual(
    [...html.matchAll(/<img alt="" src="(.*?)"/g)].map((m) => m[1]),
    [front, back, back],
  )
  for (const secret of [hidden, 'HIDDEN-GAME', 'PRIVATE-', 'CATALOG-SECRET', 'DO-NOT-SHARE']) {
    assert.ok(!html.includes(secret))
  }
  assert.match(html, /default-src 'none'/)
  assert.doesNotMatch(html, /\bhttps?:\/\//)
  assert.match(html, /Nessuna foto/)
})

test('batch labels stay text and only local JPEG or PNG data is embedded', async () => {
  const b = sample()
  b.name = '<img src="x"><script>WRONG()</script>'
  b.id = 'id" onfocus="WRONG()'
  const page = await makeReview(b).text()
  assert.match(page, /&lt;img src=&quot;x&quot;&gt;/)
  assert.match(page, /id&quot; onfocus=&quot;WRONG/)
  assert.equal(page.split('<script>').length, 2)
  assert.ok(!page.includes('<script>WRONG()'))
  for (const image of [
    'https://invalid.test/image.jpg',
    'data:image/svg+xml;base64,YQ==',
    'data:image/png;base64,a=">',
    {},
    '',
  ]) {
    b.pieces[0].front = image
    assert.throws(() => makeReview(b), code('image'))
    await assert.rejects(makeSheet(b), code('image'))
  }
  b.pieces[0].front = 'data:image/jpeg;base64,YWJj'
  assert.ok((await makeReview(b).text()).includes(b.pieces[0].front))
})

test('reply parsing yields proposals without changing confirmed data', () => {
  const b = sample(),
    before = structuredClone(b)
  const parsed = readReplies('\uFEFF' + response([row, { pieceId: 'C1', game: '  Città  ' }]), b)
  assert.deepEqual(parsed, [row, { pieceId: 'C1', game: 'Città', copy: '', shelf: '', note: '' }])
  assert.deepEqual(b, before)
})

test('rejects mismatched batches, duplicate replies, unavailable cells and malformed payloads', () => {
  const b = sample()
  assert.throws(
    () => readReplies(response([row], { batchId: 'other' }), b, 'it'),
    (err) => err.code === 'batch' && /altro lotto/.test(err.message),
  )
  for (const pieceId of ['A4', 'D4', 'A0', 'E3', 'b2', 'B2 ', ['B2'], 2, null]) {
    assert.throws(() => readReplies(response([{ ...row, pieceId }]), b), code('piece'))
  }
  assert.throws(() => readReplies(response([row, row]), b), code('piece'))
  for (const bad of [
    response([]),
    response([null]),
    'false',
    'null',
    '[]',
    '{}',
    0,
    'not JSON',
    ' '.repeat(130 * 1024),
    response([row], { format: 'piecepair-project' }),
    response([row], { version: 2 }),
    response([row], { extra: 'unexpected' }),
    response([row], { batchId: null }),
    response(new Array(17).fill(row)),
    response([{ ...row, game: ' ' }]),
    response([{ ...row, game: 'Guess\nnumber two' }]),
    response([{ ...row, note: 'Bad\u0000text' }]),
    response([{ ...row, copy: false }]),
    response([{ ...row, confirmed: true }]),
    response([{ ...row, shelf: null }]),
  ]) {
    assert.throws(() => readReplies(bad, b), code('invalid'))
  }
})

test('text lengths are consistent with the review form and permit multiline notes', () => {
  const b = sample()
  for (const [field, n] of Object.entries({ game: 120, copy: 60, shelf: 80, note: 400 })) {
    const max = { ...row, [field]: 'a'.repeat(n) }
    assert.deepEqual(readReplies(response([max]), b), [max])
    assert.throws(() => readReplies(response([{ ...max, [field]: max[field] + 'a' }]), b), code('invalid'))
  }
  const lines = { ...row, note: 'Prima riga\nSeconda riga' }
  assert.deepEqual(readReplies(response([lines]), b), [lines])
})

test('CSV uses fixed English headers, UTF-8 BOM, escaped cells and confirmed answers only', async () => {
  const b = sample()
  b.name = ' +SUM(1,2)'
  b.pieces[0].confirmed = { game: 'Lotus, "A"', shelf: '=1+2', copy: '@2', note: 'Città\nNord' }
  const csv = makeCsv(b, 'it')
  assert.match(csv.type, /^text\/csv/)
  assert.deepEqual([...new Uint8Array(await csv.arrayBuffer()).slice(0, 3)], [239, 187, 191])
  const contents = await csv.text()
  assert.ok(
    contents.startsWith('"Batch ID","Batch name","Piece ID","Status","Game","Copy","Shelf","Note"\r\n'),
  )
  assert.ok(
    contents.includes(`"' +SUM(1,2)","B2","confirmed","Lotus, ""A""","'@2","'=1+2","Città\r\nNord"`),
  )
  assert.ok(contents.endsWith('"C1","unconfirmed","","","",""\r\n'))
  for (const word of ['A4', 'HIDDEN-GAME', 'PRIVATE-REPLY', 'DO-NOT-SHARE', 'data:image']) {
    assert.ok(!contents.includes(word))
  }
})

test('all outputs refuse empty or duplicate visible cells before trying to render', async () => {
  const b = sample()
  b.pieces = []
  assert.throws(() => makeReview(b), code('empty'))
  assert.throws(() => makeCsv(b), code('empty'))
  await assert.rejects(makeSheet(b), code('empty'))
  b.pieces = [sample().pieces[0], sample().pieces[0]]
  assert.throws(() => makeReview(b), code('piece'))
  assert.throws(() => makeCsv(b), code('piece'))
  await assert.rejects(makeSheet(b), code('piece'))
})
