// Coordinates are canvas edge coordinates, clockwise from the top left.
// The only known dimensions are the printed sheet. Photos may be skewed.
const SIZE = 300
const COVERAGE = 0.84
const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const clamp = (x, max) => Math.min(max, Math.max(0, x))
const rectangle = (x, y, w, h) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
]

export function validCorners(points, width, height) {
  if (
    !Array.isArray(points) ||
    points.length !== 4 ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < 8 ||
    height < 8
  )
    return false
  for (const p of points) {
    if (
      !p ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.y) ||
      p.x < 0 ||
      p.x > width ||
      p.y < 0 ||
      p.y > height
    )
      return false
  }
  const [a, b, c, d] = points
  if (b.x + c.x <= a.x + d.x || c.y + d.y <= a.y + b.y) return false
  const sides = points.map((p, i) => length(p, points[(i + 1) % 4]))
  if (Math.min(...sides) < Math.max(8, Math.max(...sides) / 12)) return false
  return points.every((p, i) => {
    const q = points[(i + 1) % 4],
      r = points[(i + 2) % 4]
    const cross = (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x)
    return cross > 0.08 * sides[i] * sides[(i + 1) % 4]
  })
}

function scratch(source, width, height) {
  const canvas = (source.ownerDocument || document).createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', { alpha: false, willReadFrequently: true })
}

function pixels(source, limit) {
  const scale = Math.min(1, limit / Math.max(source.width, source.height))
  const w = Math.max(1, Math.round(source.width * scale))
  const h = Math.max(1, Math.round(source.height * scale))
  const ctx = scale === 1 ? source.getContext('2d') : scratch(source, w, h)
  if (scale < 1) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, w, h)
  }
  return { w, h, data: ctx.getImageData(0, 0, w, h).data }
}

// Inverse warp from a unit square to the photographed plane. Bilinear
// corner interpolation would place inner grid lines incorrectly in perspective.
function homography([a, b, c, d]) {
  const x = b.x - c.x,
    y = b.y - c.y,
    u = d.x - c.x,
    v = d.y - c.y
  const sx = a.x - b.x + c.x - d.x,
    sy = a.y - b.y + c.y - d.y
  const det = x * v - y * u
  const g = (sx * v - sy * u) / det,
    h = (x * sy - y * sx) / det
  return [
    b.x * (1 + g) - a.x,
    d.x * (1 + h) - a.x,
    a.x,
    b.y * (1 + g) - a.y,
    d.y * (1 + h) - a.y,
    a.y,
    g,
    h,
  ]
}

// Use precisely the same projection in the crop preview as in the sampler.
export function gridGuides(corners) {
  const [a, b, c, d, e, f, g, h] = homography(corners)
  const project = (u, v) => {
    const z = 1 + g * u + h * v
    return [(a * u + b * v + c) / z, (d * u + e * v + f) / z]
  }
  return [0.25, 0.5, 0.75].flatMap((t) => [
    [project(t, 0), project(t, 1)],
    [project(0, t), project(1, t)],
  ])
}

// Separate black print from shaded paper by local contrast. Erode the mask
// just enough to separate corner squares from the thin ruling they touch.
function markerCandidates(gray, w, h, fallback) {
  const short = Math.min(w, h),
    pitch = w + 1
  const sum = new Uint32Array(pitch * (h + 1))
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x]
      sum[(y + 1) * pitch + x + 1] = row + sum[y * pitch + x + 1]
    }
  }
  const radius = Math.max(4, Math.round(short * 0.034))
  const dark = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const top = Math.max(0, y - radius),
      bottom = Math.min(h, y + radius + 1)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (gray[i] >= 175) continue
      const l = Math.max(0, x - radius),
        r = Math.min(w, x + radius + 1)
      const s =
        sum[bottom * pitch + r] - sum[top * pitch + r] - sum[bottom * pitch + l] + sum[top * pitch + l]
      dark[i] = s > (gray[i] + 45) * (bottom - top) * (r - l)
    }
  }
  const edge = Math.max(1, Math.round(short * 0.0021)),
    dy = edge * w
  const mask = new Uint8Array(w * h)
  for (let y = edge; y < h - edge; y++) {
    for (let i = y * w + edge; i < (y + 1) * w - edge; i++) {
      mask[i] =
        dark[i] &&
        dark[i - edge] &&
        dark[i + edge] &&
        dark[i - dy] &&
        dark[i + dy] &&
        dark[i - dy - edge] &&
        dark[i - dy + edge] &&
        dark[i + dy - edge] &&
        dark[i + dy + edge]
    }
  }
  const groups = [[], [], [], []],
    stack = [],
    steps = [-1, 1, -w, w]
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start]) continue
    let x0 = w,
      x1 = 0,
      y0 = h,
      y1 = 0,
      area = 0
    stack.push(start)
    mask[start] = 0
    while (stack.length) {
      const i = stack.pop(),
        x = i % w,
        y = Math.floor(i / w)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
      area++
      for (const step of steps) {
        if (mask[i + step]) {
          mask[i + step] = 0
          stack.push(i + step)
        }
      }
    }
    const dx = x1 - x0 + 1,
      height = y1 - y0 + 1
    const fill = area / (dx * height),
      size = Math.sqrt(area) + 2 * edge
    if (
      area < 4 ||
      fill < 0.41 ||
      size < short * 0.007 ||
      size > short * 0.05 ||
      dx > height * 2 ||
      height > dx * 2
    )
      continue
    const p = { x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, size }
    // The marker center is ink surrounded by paper. A dark table edge
    // can otherwise crowd real markers out of the shortlist on tilted mats.
    const center = gray[Math.floor(p.y) * w + Math.floor(p.x)]
    let bright = 0
    for (let j = 0; j < 16; j++) {
      const t = (j * Math.PI) / 8
      const x = Math.floor(p.x + Math.cos(t) * size * 1.05)
      const y = Math.floor(p.y + Math.sin(t) * size * 1.05)
      if (x >= 0 && x < w && y >= 0 && y < h && gray[y * w + x] > center + 40) bright++
    }
    if (bright < 8) continue
    const group = p.y < h / 2 ? (p.x < w / 2 ? 0 : 1) : p.x < w / 2 ? 3 : 2
    p.rank =
      length(p, fallback[group]) / short + (1 - fill) / 3 + Math.abs(Math.log(size / (short * 0.021))) / 5
    groups[group].push(p)
  }
  return groups.map((group) => group.sort((a, b) => a.rank - b.rank).slice(0, 7))
}

// Evaluate the actual grid between plausible corner marks so four logos or
// dark tokens are unlikely to be mistaken for registration marks.
function gridSupport(points, gray, w, h) {
  const [a, b, c, d, e, f, g, k] = homography(points)
  let hits = 0
  const radius = Math.max(1, Math.round(Math.min(w, h) * 0.003))
  for (let axis = 0; axis < 2; axis++) {
    for (let line = 0; line <= 4; line++) {
      for (let s = 0; s < 20; s++) {
        const t = (s + 0.5) / 20
        const u = axis ? t : line / 4,
          v = axis ? line / 4 : t
        const z = 1 + g * u + k * v
        const x = Math.floor((a * u + b * v + c) / z),
          y = Math.floor((d * u + e * v + f) / z)
        if (x < radius * 2 || y < radius * 2 || x >= w - radius * 2 || y >= h - radius * 2) continue
        const i = x + w * y,
          step = axis ? w : 1,
          offset = 2 * radius * step
        let min = gray[i]
        for (let j = 1; j <= radius; j++) min = Math.min(min, gray[i - j * step], gray[i + j * step])
        if (min + 16 < Math.min(gray[i - offset], gray[i + offset])) hits++
      }
    }
  }
  return hits / 200
}

function markedGrid(gray, w, h, fallback) {
  const [tl, tr, br, bl] = markerCandidates(gray, w, h, fallback)
  let best,
    bestScore = 0.23
  for (const a of tl)
    for (const b of tr)
      for (const c of br)
        for (const d of bl) {
          const points = [a, b, c, d]
          if (!validCorners(points, w, h)) continue
          const sides = points.map((p, i) => length(p, points[(i + 1) % 4]))
          const shortest = Math.min(...sides)
          if (shortest < Math.min(w, h) * 0.32 || shortest * 2 < Math.max(...sides)) continue
          let penalty = 0
          for (let i = 0; i < 4; i++) {
            const expected = (Math.sqrt(sides[i] * sides[(i + 3) % 4]) * 5) / 184
            penalty += Math.abs(Math.log(points[i].size / expected))
          }
          if (penalty > 2.4) continue
          const score = gridSupport(points, gray, w, h) - penalty * 0.08
          if (score > bestScore) {
            bestScore = score
            best = points
          }
        }
  return best
}

// Older unmarked sheets still have five regularly spaced rulings per axis.
function parallelLines(gray, w, h, vertical) {
  const n = vertical ? w : h,
    m = vertical ? h : w,
    step = vertical ? 1 : w
  const offset = Math.max(2, Math.round(Math.min(w, h) * 0.006))
  const peaks = []
  let previous = -2
  for (let j = offset; j < n - offset; j++) {
    let count = 0
    for (let k = 0; k < m; k++) {
      const i = j * step + k * (vertical ? w : 1)
      if (gray[i] + 20 < Math.min(gray[i - offset * step], gray[i + offset * step])) count++
    }
    if (count < Math.min(w, h) * 0.26) continue
    if (j > previous + 1) peaks.push({ start: j, end: j, count })
    else {
      const p = peaks[peaks.length - 1]
      p.end = j
      p.count = Math.max(p.count, count)
    }
    previous = j
  }
  const lines = peaks
    .sort((a, b) => b.count - a.count)
    .slice(0, 20)
    .map((p) => (p.start + p.end + 1) / 2)
    .sort((a, b) => a - b)
  let best
  for (const min of lines)
    for (const max of lines) {
      const span = max - min
      if (span < Math.min(w, h) * 0.35 || span <= (best?.span || 0)) continue
      if ([1, 2, 3].every((i) => lines.some((x) => Math.abs(x - (min + (i * span) / 4)) < span * 0.012))) {
        best = { min, span }
      }
    }
  return best
}

export function locateGrid(canvas) {
  const { w, h, data } = pixels(canvas, 1120)
  const short = Math.min(w, h)
  const fallback =
    w / h > 0.56 && w / h < 0.83
      ? rectangle((w * 13) / 210, (h * 53) / 297, (w * 184) / 210, (h * 184) / 297)
      : rectangle((w - short) / 2, (h - short) / 2, short, short)
  const gray = new Uint8Array(w * h)
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8
  }
  let points = markedGrid(gray, w, h, fallback)
  if (!points) {
    const x = parallelLines(gray, w, h, true),
      y = parallelLines(gray, w, h, false)
    points =
      x && y && Math.abs(x.span - y.span) < 0.12 * short
        ? rectangle(x.min, y.min, x.span, y.span)
        : fallback
  }
  return points.map((p) => ({ x: (p.x * canvas.width) / w, y: (p.y * canvas.height) / h }))
}

// Bilinear resampling at pixel centers. Larger photos get a 2x2 subpixel
// average to keep fine printed details from aliasing on the way down.
function crop(source, target, transform, row, col, samples) {
  const { w, h, data } = source
  const [a, b, c, d, e, f, g, k] = transform
  const increment = COVERAGE / (4 * SIZE * samples),
    weight = 1 / (samples * samples)
  const left = (col + (1 - COVERAGE) / 2) / 4 + increment / 2
  const top = (row + (1 - COVERAGE) / 2) / 4 + increment / 2
  let dst = 0
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      let red = 0,
        green = 0,
        blue = 0
      for (let sy = 0; sy < samples; sy++)
        for (let sx = 0; sx < samples; sx++) {
          const u = left + (i * samples + sx) * increment,
            v = top + (j * samples + sy) * increment
          const z = 1 + g * u + k * v
          const x = clamp((a * u + b * v + c) / z - 0.5, w - 1.001)
          const y = clamp((d * u + e * v + f) / z - 0.5, h - 1.001)
          const ix = Math.floor(x),
            iy = Math.floor(y),
            dx = x - ix,
            dy = y - iy
          const p = 4 * (iy * w + ix),
            q = p + w * 4
          const tl = (1 - dx) * (1 - dy),
            tr = dx * (1 - dy),
            bl = (1 - dx) * dy,
            br = dx * dy
          red += tl * data[p] + tr * data[p + 4] + bl * data[q] + br * data[q + 4]
          green += tl * data[p + 1] + tr * data[p + 5] + bl * data[q + 1] + br * data[q + 5]
          blue += tl * data[p + 2] + tr * data[p + 6] + bl * data[q + 2] + br * data[q + 6]
        }
      target[dst++] = red * weight
      target[dst++] = green * weight
      target[dst++] = blue * weight
      target[dst++] = 255
    }
}

// The printed code lives in the upper-left margin. Replace its ink only
// when the edge of that patch looks like paper, never over a large piece.
function cleanLabel(data) {
  const right = 50,
    bottom = 31
  for (let x = 0; x <= right; x++) {
    if (data[4 * (bottom * SIZE + x) + 1] < 145) return
  }
  for (let y = 0; y <= bottom; y++) {
    if (data[4 * (y * SIZE + right) + 1] < 145) return
  }
  for (let y = 0; y < bottom; y++)
    for (let x = 0; x < right; x++) {
      const i = 4 * (y * SIZE + x),
        edge = 4 * (bottom * SIZE + x)
      if (data[i + 1] + 16 < data[edge + 1]) {
        data[i] = data[edge]
        data[i + 1] = data[edge + 1]
        data[i + 2] = data[edge + 2]
      }
    }
}

// Estimate the paper's color and lighting gradient from its four corners.
// Sparse marks near the edge should not make a whole cell appear occupied.
function occupied(data) {
  const corners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ].map(([right, bottom]) => {
    const channels = [[], [], []]
    for (let a = 4; a < 64; a += 3)
      for (let b = 4; b < 64; b += 3) {
        if (a > 14 && b > 14) continue
        const x = right ? SIZE - a - 1 : a,
          y = bottom ? SIZE - b - 1 : b
        if (x <= 52 && y <= 34) continue
        const i = (y * SIZE + x) * 4
        for (let ch = 0; ch < 3; ch++) channels[ch].push(data[i + ch])
      }
    return channels.map((values) => values.sort((a, b) => a - b)[values.length >> 1])
  })
  let marked = 0,
    central = 0
  for (let y = 30; y < SIZE - 30; y += 6)
    for (let x = 30; x < SIZE - 30; x += 6) {
      const u = (x - 20) / (SIZE - 40),
        v = (y - 20) / (SIZE - 40)
      let contrast = 0
      for (let ch = 0; ch < 3; ch++) {
        const top = corners[0][ch] * (1 - u) + corners[1][ch] * u
        const bottom = corners[2][ch] * (1 - u) + corners[3][ch] * u
        const i = (y * SIZE + x) * 4 + ch
        const color = (data[i - 8] + data[i + 8] + data[i - SIZE * 8] + data[i + SIZE * 8]) / 4
        contrast = Math.max(contrast, Math.abs(color - (top * (1 - v) + bottom * v)))
      }
      if (contrast > 20) {
        marked++
        if (Math.abs(x - SIZE / 2) < 90 && Math.abs(y - SIZE / 2) < 90) central++
      }
    }
  return marked >= 16 && central >= 5
}

export function extractGrid(canvas, corners) {
  if (!validCorners(corners, canvas.width, canvas.height)) {
    throw new RangeError(
      'The four grid corners must form a clockwise, convex quadrilateral inside the photo.',
    )
  }
  const source = pixels(canvas, 2680)
  const points = corners.map((p) => ({
    x: (p.x * source.w) / canvas.width,
    y: (p.y * source.h) / canvas.height,
  }))
  const transform = homography(points)
  const ctx = scratch(canvas, SIZE, SIZE),
    image = ctx.createImageData(SIZE, SIZE)
  const longest = Math.max(...points.map((p, i) => length(p, points[(i + 1) % 4])))
  const samples = (longest * COVERAGE) / 4 > SIZE * 1.15 ? 2 : 1
  return Array.from({ length: 16 }, (_, index) => {
    const row = index >> 2,
      col = index % 4
    crop(source, image.data, transform, row, col, samples)
    cleanLabel(image.data)
    ctx.putImageData(image, 0, 0)
    return {
      id: 'ABCD'[row] + (col + 1),
      image: ctx.canvas.toDataURL('image/jpeg', 0.9),
      occupied: occupied(image.data),
    }
  })
}
