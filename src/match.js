// Visual retrieval for a single token on light paper. A match is a suggestion
// for a person to check. The score is a visual similarity, not a probability.
const SIZE = 96
const ANGLES = 60
const RINGS = 12
const BINS = RINGS * ANGLES
// Conservative heuristics, not calibrated field accuracy. A matching back
// cannot rescue an unrelated front, even when their average looks close.
const MAX_LOSS = 0.2
const SINGLE_FACE_PENALTY = 0.06
const AMBIGUOUS_GAP = 5
const cache = new Map()
const CACHE_LIMIT = 192
const CACHE_CHARS = 12 * 1024 * 1024
let cachedChars = 0

export function clearMatchCache() {
  cache.clear()
  cachedChars = 0
}

// Use a separate white point at each corner. This also handles a light
// gradient cast across the paper by a phone or a nearby window.
function foreground({ data, width: n }) {
  const m = Math.floor(n / 5)
  const corners = [0, n - m, n * (n - m), (n + 1) * (n - m)].map((start) => {
    const colors = [[], [], []]
    for (let y = 0; y < m; y++) {
      for (let x = 0; x < m; x++) {
        const k = 4 * (start + y * n + x)
        for (let c = 0; c < 3; c++) colors[c].push(data[k + c])
      }
    }
    // Prefer the bright paper over small code remnants and grid lines.
    return colors.map((values) =>
      Math.max(50, values.sort((a, b) => a - b)[Math.floor(values.length * 0.65)]),
    )
  })
  const ink = new Uint8Array(n * n)
  const rgb = new Float32Array(3 * n * n)
  for (let y = 0; y < n; y++) {
    const v = y / (n - 1)
    for (let x = 0; x < n; x++) {
      const u = x / (n - 1)
      const i = y * n + x
      for (let c = 0; c < 3; c++) {
        const top = (1 - u) * corners[0][c] + u * corners[1][c]
        const bottom = (1 - u) * corners[2][c] + u * corners[3][c]
        const value = Math.min(1, data[4 * i + c] / ((1 - v) * top + v * bottom))
        rgb[3 * i + c] = value
        if (value < 0.8) ink[i] = 1
      }
    }
  }
  return { ink, rgb }
}

// A connected component isolates the piece from stray ink near the edges.
// Fill holes from the outside so white details remain part of the design.
function silhouette(ink, n) {
  const queue = new Int32Array(ink.length)
  const labels = new Int32Array(ink.length)
  function flood(start, label) {
    let length = 1
    queue[0] = start
    labels[start] = label
    for (let k = 0; k < length; k++) {
      const i = queue[k],
        x = i % n
      const left = x === 0 ? 0 : -1
      const right = x === n - 1 ? 0 : 1
      for (let r = i - n; r <= i + n; r += n) {
        if (r < 0 || r >= ink.length) continue
        for (let j = r + left; j <= r + right; j++) {
          if (ink[j] && !labels[j]) {
            labels[j] = label
            queue[length++] = j
          }
        }
      }
    }
    return length
  }
  let best = 0,
    area = 0
  for (let i = 0; i < ink.length; i++) {
    if (!ink[i] || labels[i]) continue
    const size = flood(i, i + 1)
    if (size <= area || size < ink.length * 0.009) continue
    let sx = 0,
      sy = 0
    for (let j = 0; j < size; j++) {
      sx += queue[j] % n
      sy += Math.floor(queue[j] / n)
    }
    if (Math.hypot(sx / size - n / 2, sy / size - n / 2) > n * 0.33) continue
    best = i + 1
    area = size
  }
  if (!best) return null
  for (let i = 0; i < ink.length; i++) ink[i] = Number(labels[i] !== best)
  labels.fill(0)
  for (let x = 0; x < n; x++) {
    for (const i of [x, n * (n - 1) + x, x * n, x * n + n - 1]) {
      if (ink[i] && !labels[i]) flood(i, 1)
    }
  }
  for (let i = 0; i < ink.length; i++) ink[i] = 1 - labels[i]
  return ink
}

const directions = Array.from({ length: ANGLES * 2 }, (_, i) => {
  const angle = (Math.PI * (i + 0.5)) / ANGLES
  return [Math.cos(angle), Math.sin(angle)]
})

function describe(pixels) {
  const { width: n } = pixels
  const { ink, rgb } = foreground(pixels)
  const mask = silhouette(ink, n)
  if (!mask) return null

  // Centroid and second moment give a translation- and scale-independent
  // sampling origin. For a solid disc, this radius is its actual radius.
  let x = 0,
    y = 0,
    moment = 0,
    count = 0
  const color = [0, 0, 0]
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const u = i % n,
      v = Math.floor(i / n)
    x += u
    y += v
    moment += u * u + v * v
    for (let c = 0; c < 3; c++) color[c] += rgb[3 * i + c]
    count++
  }
  x /= count
  y /= count
  const radius = Math.sqrt(2 * (moment / count - x * x - y * y))
  for (let c = 0; c < 3; c++) color[c] /= count

  // Measure the outline separately from the printing. Sample each bin
  // four times to reduce the effect of small changes in camera angle.
  const shape = new Float32Array(BINS)
  const texture = new Float32Array(BINS * 3)
  // Blur in proportion to the piece. Fine strokes otherwise become very
  // sensitive to a one-pixel shift of the estimated center under shadows.
  const extent = Math.max(1, Math.round(radius * 0.05))
  function samplePrint(i, bin) {
    if (!mask[i]) return
    let r = 0,
      g = 0,
      b = 0,
      nSamples = 0
    const left = Math.max(-extent, -(i % n))
    const right = Math.min(extent, n - 1 - (i % n))
    for (let dy = -extent; dy <= extent; dy++) {
      for (let dx = left; dx <= right; dx++) {
        const j = i + dy * n + dx
        if (!mask[j]) continue
        r += rgb[3 * j]
        g += rgb[3 * j + 1]
        b += rgb[3 * j + 2]
        nSamples++
      }
    }
    texture[3 * bin] += (r / nSamples - color[0]) * 0.25
    texture[3 * bin + 1] += (g / nSamples - color[1]) * 0.25
    texture[3 * bin + 2] += (b / nSamples - color[2]) * 0.25
  }
  function sample(dx, dy, distance) {
    const u = Math.round(x + radius * dx * distance)
    const v = Math.round(y + radius * dy * distance)
    return u >= 0 && u < n && v >= 0 && v < n ? v * n + u : -1
  }
  for (let a = 0; a < directions.length; a++) {
    const [dx, dy] = directions[a]
    for (let r = 0; r < RINGS * 2; r++) {
      const bin = Math.floor(a / 2) * RINGS + Math.floor(r / 2)
      const fraction = (r + 0.5) / (RINGS * 2)
      if (mask[sample(dx, dy, 0.52 + fraction * 0.86)]) shape[bin] += 0.25
      samplePrint(sample(dx, dy, 0.85 * fraction), bin)
    }
  }
  // Two prints can have a large overlapping area and different outlines
  // (a star and a triangle, for instance). Also compare radial contrast.
  const edge = new Float32Array(BINS)
  let energy = 0,
    edgeEnergy = 0
  for (let i = 0; i < BINS; i++) {
    if (i % RINGS === 0 || i % RINGS === RINGS - 1) continue
    for (let c = 0; c < 3; c++) {
      const k = 3 * i + c
      edge[i] += (texture[k + 3] - texture[k - 3]) / 3
    }
    edgeEnergy += edge[i] ** 2
  }
  for (const value of texture) energy += value * value
  return { shape, color, texture, energy, edge, edgeEnergy }
}

async function decode(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, SIZE, SIZE)
  return describe(ctx.getImageData(0, 0, SIZE, SIZE))
}

function signature(src) {
  // ImageData is useful for in-memory photos as well as deterministic tests.
  if (
    src?.data instanceof Uint8ClampedArray &&
    src.width === src.height &&
    Number.isInteger(src.width) &&
    src.width >= 32 &&
    src.width <= 512 &&
    src.data.length === 4 * src.width * src.height
  )
    return describe(src)
  if (typeof src !== 'string' || !/^data:image\/(?:png|jpe?g|webp);base64,/i.test(src)) return null
  let pending = cache.get(src)
  if (pending) cache.delete(src)
  else {
    pending = decode(src).catch(() => null)
    cachedChars += src.length
  }
  cache.set(src, pending)
  while (cache.size > CACHE_LIMIT || cachedChars > CACHE_CHARS) {
    const oldest = cache.keys().next().value
    cachedChars -= oldest.length
    cache.delete(oldest)
  }
  return pending
}

// In polar coordinates any rotation is a cyclic shift. We compare only
// corresponding rotations of silhouette and texture, never two separate
// best angles. The small floor suppresses noise on unprinted pieces.
function faceLoss(a, b) {
  if (a === b) return 0
  const color = Math.hypot(...a.color.map((v, i) => v - b.color[i])) / Math.sqrt(3)
  if (color > MAX_LOSS) return Infinity
  const denom = a.energy + b.energy + BINS * 3 * 0.004
  const edgeDenom = a.edgeEnergy + b.edgeEnergy + BINS * 0.005
  let best = Infinity
  for (let shift = 0; shift < BINS; shift += RINGS) {
    let silhouetteError = 0
    for (let i = 0, j = shift; i < BINS; i++, j++) {
      if (j === BINS) j = 0
      silhouetteError += Math.abs(a.shape[i] - b.shape[j])
    }
    let base = color + (silhouetteError * 2) / BINS
    if (base >= best || base > MAX_LOSS) continue
    let edgeError = 0
    for (let i = 0, j = shift; i < BINS; i++, j++) {
      if (j === BINS) j = 0
      edgeError += (a.edge[i] - b.edge[j]) ** 2
    }
    base += (0.2 * edgeError) / edgeDenom
    if (base >= best || base > MAX_LOSS) continue
    let difference = 0
    for (let i = 0, j = 3 * shift; i < a.texture.length; i++, j++) {
      if (j === b.texture.length) j = 0
      const d = a.texture[i] - b.texture[j]
      difference += d * d
    }
    best = Math.min(best, base + (0.47 * difference) / denom)
  }
  return best
}

async function faces(piece) {
  const pair = await Promise.all([signature(piece.front), signature(piece.back)])
  return pair.filter(Boolean)
}

function compare(query, reference) {
  if (query.length === 2 && reference.length === 2) {
    const paired = (a, b) => {
      if (Math.max(a, b) > MAX_LOSS) return Infinity
      return (a + b) / 2
    }
    return Math.min(
      paired(faceLoss(query[0], reference[0]), faceLoss(query[1], reference[1])),
      paired(faceLoss(query[0], reference[1]), faceLoss(query[1], reference[0])),
    )
  }
  // One usable face is weaker evidence, even if it is an exact match.
  let best = Infinity
  for (const a of query) for (const b of reference) best = Math.min(best, faceLoss(a, b))
  return best + SINGLE_FACE_PENALTY
}

/** Return at most four distinct destinations. Never mutate or confirm a record. */
export async function suggest(piece, catalog) {
  if (!catalog.length) return []
  const query = await faces(piece)
  if (!query.length) return []
  const destinations = new Map()
  for (const record of catalog) {
    const loss = compare(query, await faces(record))
    if (loss > MAX_LOSS) continue
    const key = JSON.stringify(
      [record.game, record.shelf, record.copy].map((v) =>
        String(v ?? '')
          .trim()
          .toLowerCase(),
      ),
    )
    const score = Math.round(100 * (1 - loss))
    if (!destinations.has(key) || destinations.get(key).score < score) {
      destinations.set(key, { record, score, ambiguous: false })
    }
  }
  const best = [...destinations.values()].sort((a, b) => b.score - a.score).slice(0, 4)
  if (best.length > 1 && best[0].score - best[1].score <= AMBIGUOUS_GAP) {
    for (const item of best) item.ambiguous = best[0].score - item.score <= AMBIGUOUS_GAP
  }
  return best
}
