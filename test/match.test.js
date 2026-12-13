import test from 'node:test'
import assert from 'node:assert/strict'
import { clearMatchCache, suggest } from '../src/match.js'

// Generate geometry at the requested pose, to avoid assuming pixel-aligned
// rotations or training the tests on the app's built-in demonstration art.
const red = [192, 52, 35],
  gold = [213, 144, 24],
  green = [37, 119, 88]
function token(print, color, options = {}) {
  const {
    size = 96,
    angle = 0,
    scale = 1,
    dx = 0,
    dy = 0,
    shade = 0,
    noise = 0,
    code = false,
    depth = 0,
    cut = 'round',
  } = options
  const data = new Uint8ClampedArray(size * size * 4)
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5 - size / 2 - dx) / (size * 0.33 * scale)
      const py = (y + 0.5 - size / 2 - dy) / (size * 0.33 * scale)
      const u = c * px + s * py,
        v = c * py - s * px
      const r = Math.hypot(u, v)
      const theta = Math.atan2(v, u)
      const inside =
        cut === 'square'
          ? Math.max(Math.abs(u), Math.abs(v)) <= 1
          : cut === 'flower'
            ? r < 0.75 + 0.2 * Math.cos(5 * theta)
            : r <= 1
      const marked =
        print === 'outline'
          ? Math.abs(r - 0.47) < 0.03 || Math.abs(r - 0.22) < 0.04
          : print === 'ring'
            ? Math.abs(r - 0.47) < 0.11
            : print === 'triangle'
              ? v < 0.35 && v > 1.73 * Math.abs(u) - 0.66
              : print === 'plus'
                ? Math.min(Math.abs(u), Math.abs(v)) < 0.15 && r < 0.67
                : print === 'star'
                  ? r < 0.47 + 0.2 * Math.cos(5 * theta)
                  : print === 'bands'
                    ? Math.abs(Math.abs(u) - 0.28) < 0.12 && Math.abs(v) < 0.55
                    : print === 'half'
                      ? r < 0.5 && u > 0
                      : false
      const ink = code && x < 0.15 * size && y < 0.09 * size && x % 4
      const side = depth && Math.hypot(px, py - depth) <= 1
      const paper = side ? [125, 97, 72] : [248, 246, 239]
      const rgb = ink ? [20, 32, 24] : inside && color ? (marked ? [255, 255, 255] : color) : paper
      const factor = 1 - shade * (0.25 + (0.75 * y) / size)
      const i = 4 * (y * size + x)
      for (let k = 0; k < 3; k++) data[i + k] = rgb[k] * factor + noise * Math.sin(x * 13 + y * 17 + k)
      data[i + 3] = 255
    }
  }
  return { data, width: size, height: size }
}
const record = (game, front, back = null, copy = '1', shelf = '04') => ({
  game,
  front,
  back,
  copy,
  shelf,
  id: game + copy + shelf,
})

const changed = { angle: 2.3, scale: 0.76, dx: 11, dy: -8, shade: 0.22, noise: 5, code: true }
const ring = token('ring', gold)
const plus = token('plus', red)

test('pairs the correct faces despite independent rotations, translation, scale, light and face order', async () => {
  const match = Object.freeze(record('Workshop', ring, plus))
  const other = record('Harbor', token('ring', green), plus)
  const piece = Object.freeze({
    front: token('plus', red, changed),
    back: token('ring', gold, { ...changed, angle: -0.81, dy: 3 }),
  })
  const result = await suggest(piece, Object.freeze([other, match]))
  assert.equal(result.length, 1)
  assert.equal(result[0].record, match)
  assert.equal(result[0].ambiguous, false)
  assert.ok(Number.isInteger(result[0].score) && result[0].score >= 80 && result[0].score <= 100)
})

test('rejects a conflicting back even with identical stock fronts and token colors', async () => {
  const known = record('Quarry', ring, token('triangle', red))
  const piece = { front: ring, back: token('star', red, changed) }
  assert.deepEqual(await suggest(piece, [known]), [])
})

test('a visible cardboard edge does not move fine linework out of alignment', async () => {
  const known = record('Harbor', token('outline', green), ring)
  const piece = { front: token('outline', green, { depth: 0.08, angle: 3.26 }), back: ring }
  assert.equal((await suggest(piece, [known]))[0]?.record, known)
})

test('does not re-use one matching side twice to satisfy a two-sided query', async () => {
  assert.deepEqual(await suggest({ front: plus, back: plus }, [record('Workshop', plus, ring)]), [])
})

test('reports distinct destinations tied at the top and collapses redundant samples at one shelf', async () => {
  const first = record('Workshop', plus, ring, 'A', '03')
  const second = record('Workshop', plus, ring, 'B', '03')
  const elsewhere = record('Workshop', plus, ring, 'A', '07')
  const another = record('Industry', plus, ring, 'A', '03')
  const copy = { ...first, game: ' Workshop ', id: 'alternate sample' }
  const result = await suggest(first, [first, copy, second, elsewhere, another])
  assert.deepEqual(
    result.map((r) => r.record),
    [first, second, elsewhere, another],
  )
  assert.ok(result.every((r) => r.score === 100 && r.ambiguous))
})

test('matches a single usable face on either side while giving two-sided evidence priority', async () => {
  const partial = record('Harbor', null, ring)
  const full = record('Workshop', plus, ring)
  const [a, b] = await suggest({ front: ring, back: plus }, [partial, full])
  assert.equal(a.record, full)
  assert.equal(b.record, partial)
  assert.ok(a.score > b.score)
  const oneFace = await suggest({ back: token('ring', gold, changed) }, [full])
  assert.equal(oneFace[0].record, full)
})

test('round, square and lobed silhouettes, as well as print and color, affect similarity', async () => {
  const wrong = [
    record('Tile', token('plain', red, { cut: 'square' })),
    record('Flower', token('plain', red, { cut: 'flower' })),
    record('Color', token('plain', green)),
    record('Printing', token('bands', red)),
  ]
  assert.deepEqual(await suggest({ front: token('plain', red, changed) }, wrong), [])
  for (const cut of ['round', 'square', 'flower']) {
    const target = record('Target', token('star', green, { cut }))
    const [top] = await suggest({ front: token('star', green, { ...changed, cut }) }, [...wrong, target])
    assert.equal(top.record, target)
  }
})

test('ignores a bare paper cell, edge lettering, broken or non-local images and empty galleries', async () => {
  const known = record('Workshop', plus, ring)
  const blank = token('plain', null, changed)
  assert.deepEqual(await suggest({ front: blank }, [known, record('Unusable', blank)]), [])
  assert.deepEqual(await suggest({ front: plus }, []), [])
  assert.deepEqual(await suggest({ front: null, back: null }, [known]), [])
  assert.deepEqual(
    await suggest({ front: plus }, [
      record('Bad JPEG', 'data:image/jpeg;base64,broken'),
      record('Remote', 'https://invalid.example/photo.png'),
      record('None', null),
    ]),
    [],
  )
  clearMatchCache()
})

test('returns no more than four candidates in non-increasing similarity order', async () => {
  const many = Array.from({ length: 7 }, (_, i) =>
    record('Series', token('plus', red, { ...changed, angle: i + 0.5 }), ring, String(i)),
  )
  const exact = record('Another box', plus, ring)
  const result = await suggest({ front: plus, back: ring }, [...many, exact])
  assert.equal(result.length, 4)
  assert.equal(result[0].record, exact)
  assert.ok(result.every((item, i) => !i || result[i - 1].score >= item.score))
})
