import test from 'node:test'
import assert from 'node:assert/strict'
import { validCorners, locateGrid, extractGrid, gridGuides } from '../src/grid.js'

test('preview guides follow perspective instead of dividing trapezoid edges evenly', () => {
  const guides = gridGuides([
    { x: 0, y: 0 },
    { x: 120, y: 0 },
    { x: 90, y: 90 },
    { x: 30, y: 90 },
  ])
  assert.equal(guides.length, 6)
  assert.deepEqual(guides[2], [
    [60, 0],
    [60, 90],
  ])
  assert.deepEqual(guides[3], [
    [20, 60],
    [100, 60],
  ])
})

const square = [
  { x: 0, y: 0 },
  { x: 400, y: 0 },
  { x: 400, y: 400 },
  { x: 0, y: 400 },
]

// Keep testing independent of a native canvas dependency. Observe the actual
// RGBA buffer passed to the encoder. Browser integration covers JPEG encoding.
function canvasStub(width, height, data) {
  const snapshots = []
  const ownerDocument = {
    createElement() {
      let output
      return {
        getContext() {
          return {
            canvas: this,
            createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
            putImageData(image) {
              output = image.data
            },
          }
        },
        toDataURL(type, quality) {
          assert.equal(type, 'image/jpeg')
          assert.ok(quality >= 0.8)
          assert.equal(this.width, 300)
          assert.equal(this.height, 300)
          const at = (x, y) => Array.from(output.slice(4 * (y * 300 + x), 4 * (y * 300 + x) + 3))
          snapshots.push({ center: at(150, 150), code: at(16, 11) })
          return 'data:image/jpeg;base64,' + snapshots.length
        },
      }
    },
  }
  return { width, height, snapshots, ownerDocument, getContext: () => ({ getImageData: () => ({ data }) }) }
}

// An independently specified camera projection from the grid's 184 mm square
// to an image. The test painter solves two equations for each pixel center.
function photograph({
  w = 860,
  h = 1040,
  camera = [685, -60, 105, 38, 668, 145, 0.12, -0.07],
  pieces = [],
  markers = true,
  print = true,
  noise = 5,
} = {}) {
  const [a, b, c, d, e, f, g, k] = camera
  const data = new Uint8ClampedArray(4 * w * h)
  const corners = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ].map(([u, v]) => ({
    x: (a * u + b * v + c) / (1 + g * u + k * v),
    y: (d * u + e * v + f) / (1 + g * u + k * v),
  }))
  const tokens = new Set(pieces)
  let seed = 43
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = i + 0.5,
        y = j + 0.5
      const det = (a - x * g) * (e - y * k) - (b - x * k) * (d - y * g)
      const u = ((x - c) * (e - y * k) - (y - f) * (b - x * k)) / det
      const v = ((y - f) * (a - x * g) - (x - c) * (d - y * g)) / det
      const col = Math.floor(u * 4),
        row = Math.floor(v * 4)
      const cx = u * 4 - col,
        cy = v * 4 - row,
        index = col + row * 4
      const onMat = u >= 0 && u <= 1 && v >= 0 && v <= 1
      const onSheet = u > -13 / 184 && u < 197 / 184 && v > -53 / 184 && v < 244 / 184
      const ruled =
        (u >= 0 && u <= 1 && Math.abs(4 * v - Math.round(4 * v)) <= 0.005 && v > -0.003 && v < 1.003) ||
        (v >= 0 && v <= 1 && Math.abs(4 * u - Math.round(4 * u)) <= 0.005 && u > -0.003 && u < 1.003)
      const registration =
        Math.min(Math.abs(u), Math.abs(1 - u)) <= 2.5 / 184 &&
        Math.min(Math.abs(v), Math.abs(1 - v)) <= 2.5 / 184
      const code = onMat && cx > 0.07 && cx < 0.18 && cy > 0.055 && cy < 0.14
      const piece = onMat && tokens.has(index) && Math.hypot(cx - 0.5, cy - 0.5) <= 0.2
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const diff = (seed / 0x100000000 - 0.5) * 2 * noise
      let paper = onSheet ? 218 + (x / w - y / h) * 35 : 78
      if (print && (ruled || code || (markers && registration))) paper = 24
      const p = 4 * (j * w + i)
      data[p] = (piece ? 30 + index * 10 : paper) + diff
      data[p + 1] = (piece ? 35 : paper) + diff
      data[p + 2] = (piece ? 151 : paper) + diff
      data[p + 3] = 255
    }
  return { photo: canvasStub(w, h, data), corners }
}

function assertClose(actual, expected, tolerance) {
  assert.equal(actual.length, 4)
  actual.forEach(({ x, y }, i) => {
    assert.ok(
      Math.hypot(x - expected[i].x, y - expected[i].y) <= tolerance,
      'Unexpected corner ' + JSON.stringify({ actual, expected, i }),
    )
  })
}

test('rejects invalid handles before any resampling', () => {
  assert.ok(validCorners(square, 400, 400))
  for (const bad of [
    null,
    [],
    Array(4),
    square.slice(1),
    square.toReversed(),
    [square[0], square[2], square[1], square[3]],
    [square[0], square[0], square[2], square[3]],
    [{ x: NaN, y: 0 }, ...square.slice(1)],
    [{ x: -1, y: 0 }, ...square.slice(1)],
    [square[0], { x: 399, y: 399 }, square[2], square[3]],
    square.map(({ x, y }) => ({ x, y: y / 30 })),
    [square[0], square[1], { x: 160, y: 160 }, square[3]],
  ]) {
    assert.equal(validCorners(bad, 400, 400), false)
    assert.throws(() => extractGrid({ width: 400, height: 400 }, bad), RangeError)
  }
  assert.equal(validCorners(square, 399, 400), false)
})

test('fallback handles a blank portrait sheet, square frame and cropped landscape', () => {
  for (const [w, h, expected] of [
    [
      420,
      594,
      [
        [26, 106],
        [394, 106],
        [394, 474],
        [26, 474],
      ],
    ],
    [
      400,
      400,
      [
        [0, 0],
        [400, 0],
        [400, 400],
        [0, 400],
      ],
    ],
    [
      800,
      600,
      [
        [100, 0],
        [700, 0],
        [700, 600],
        [100, 600],
      ],
    ],
  ]) {
    const photo = canvasStub(w, h, new Uint8ClampedArray(w * h * 4).fill(255))
    const found = locateGrid(photo)
    assertClose(
      found,
      expected.map(([x, y]) => ({ x, y })),
      0.001,
    )
    assert.ok(validCorners(found, w, h))
  }
})

test('finds an offset legacy grid without markers and ignores repeated corner labels', () => {
  const { photo, corners } = photograph({ camera: [560, 0, 151, 0, 560, 136, 0, 0], markers: false })
  const found = locateGrid(photo)
  assertClose(found, corners, 1.5)
  const results = extractGrid(photo, found)
  assert.equal(results.length, 16)
  assert.ok(results.every((piece) => !piece.occupied))
  assert.ok(photo.snapshots.every((item) => item.code[1] > 145))
})

test('registration, projective sampling and occupancy work on a noisy tilted photograph', () => {
  const pieces = [0, 2, 5, 6, 8, 11, 15]
  const { photo, corners } = photograph({ pieces, noise: 12 })
  const found = locateGrid(photo)
  assertClose(found, corners, 1.7)
  const cells = extractGrid(photo, found)
  assert.deepEqual(
    cells.map((cell) => cell.id),
    'A1 A2 A3 A4 B1 B2 B3 B4 C1 C2 C3 C4 D1 D2 D3 D4'.split(' '),
  )
  assert.deepEqual(
    cells.filter((cell) => cell.occupied).map((cell) => cell.id),
    ['A1', 'A3', 'B2', 'B3', 'C1', 'C4', 'D4'],
  )
  for (const [index, cell] of cells.entries()) {
    assert.equal(cell.image, 'data:image/jpeg;base64,' + (index + 1))
    const { center } = photo.snapshots[index]
    if (pieces.includes(index)) {
      assert.ok(Math.abs(center[0] - (30 + index * 10)) <= 13)
      assert.ok(Math.abs(center[2] - 151) <= 13)
    } else assert.ok(center[1] > 155)
  }
})

test('manual calibration works even when no grid is printed and every cell is filled', () => {
  const { photo, corners } = photograph({
    camera: [590, 135, 80, -118, 610, 278, -0.03, 0.08],
    print: false,
    pieces: Array.from({ length: 16 }, (_, i) => i),
  })
  assert.ok(validCorners(corners, photo.width, photo.height))
  assert.ok(extractGrid(photo, corners).every((p) => p.occupied))
})

test('a dark table bordering a small angled sheet does not outrank the corner markers', () => {
  const { photo, corners } = photograph({
    w: 655,
    h: 780,
    camera: [338, 154, 112, -49, 355, 321, 0.141, 0.148],
    pieces: [0, 2, 3, 7, 9, 10, 12, 15],
    noise: 8,
  })
  assertClose(locateGrid(photo), corners, 2)
})
