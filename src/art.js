// Original two-sided sample tokens. All measurements use a 240-unit paper crop.
import { cells, newBatch, newPiece, newProject } from './model.js'

export const designs = {
  A1: ['pine', 'mountains', 'Evergreen Pass', '14'],
  A2: ['fox', 'leaf', 'Orchard Run', '02'],
  A3: ['shell', 'wave', 'Isle of Coral', '09'],
  B1: ['boat', 'wave', 'Isle of Coral', '09'],
  B2: ['moon', 'sun', 'Moon Market', '07'],
  B3: ['acorn', 'leaf', 'Orchard Run', '02'],
  B4: ['butterfly', 'rose', 'Meadow Post', '06'],
  C1: ['compass', 'mountains', 'High Tide', '11'],
  C2: ['fish', 'wave', 'Isle of Coral', '09'],
  C3: ['lantern', 'rose', 'Lantern Lane', '18'],
  D2: ['toadstool', 'leaf', 'Orchard Run', '02'],
  D4: ['bee', 'rose', 'Meadow Post', '06'],
}
const colors = {
  pine: ['#144b3c', '#bee0a8'],
  mountains: ['#225458', '#f7ca61'],
  fox: ['#d9592c', '#ffe8b3'],
  leaf: ['#597633', '#fff2c3'],
  shell: ['#e7776b', '#672438'],
  wave: ['#2d6c83', '#fff0bc'],
  boat: ['#205579', '#ffda7a'],
  moon: ['#183963', '#f4bd55'],
  sun: ['#f27842', '#803021'],
  acorn: ['#8e4432', '#ffd282'],
  butterfly: ['#52365e', '#f6a0ad'],
  rose: ['#cd5c47', '#fff2ad'],
  compass: ['#23635a', '#efbb5b'],
  fish: ['#58aaa1', '#072f49'],
  lantern: ['#913d40', '#ffce6a'],
  toadstool: ['#265951', '#f7d683'],
  bee: ['#f3bb3f', '#563325'],
}
const navy = '#163652',
  green = '#155749',
  red = '#d45133',
  butter = '#ffeebd',
  gold = '#ffc558',
  black = '#2b2023'
const shapes = { A1: 6, A2: 0, A3: 4, B1: 0, B2: 0, B3: 6, B4: 4, C1: 0, C2: 6, C3: 0, D2: 4, D4: 6 }
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

function pathFor(id) {
  const shape = shapes[id],
    p = new Path2D()
  if (!shape) p.arc(0, 0, 94, 0, Math.PI * 2)
  else if (shape === 4) p.roundRect(-81, -81, 162, 162, 24)
  else {
    const points = Array.from({ length: 6 }, (_, i) => [
      Math.cos((i * Math.PI) / 3) * 99,
      Math.sin((i * Math.PI) / 3) * 99,
    ])
    for (let i = 0; i < 6; i++) {
      const [x, y] = points[i],
        [a, b] = points[(i + 5) % 6],
        [c, d] = points[(i + 1) % 6]
      const x0 = x + (a - x) * 0.095,
        y0 = y + (b - y) * 0.095
      if (i) p.lineTo(x0, y0)
      else p.moveTo(x0, y0)
      p.quadraticCurveTo(x, y, x + (c - x) * 0.095, y + (d - y) * 0.095)
    }
  }
  p.closePath()
  return p
}

function paint(ctx, icon) {
  const [ground, accent] = colors[icon]
  const draw = (d, f, s, w = 2) => {
    const p = typeof d === 'string' ? new Path2D(d) : d
    if (f) {
      ctx.fillStyle = f
      ctx.fill(p)
    }
    if (s) {
      ctx.strokeStyle = s
      ctx.lineWidth = w
      ctx.stroke(p)
    }
  }
  const dot = (x, y, r, f, s, w) => {
    const a = new Path2D()
    a.arc(x, y, r, 0, Math.PI * 2)
    draw(a, f, s, w)
  }
  const line = (d, s, w = 2) => draw(d, null, s, w)
  const turn = (r, fn) => {
    ctx.save()
    ctx.rotate(r)
    fn()
    ctx.restore()
  }
  const spark = (x, y, r, c = butter) =>
    draw(
      'M' +
        x +
        ' ' +
        (y - r) +
        'l' +
        r * 0.28 +
        ' ' +
        r * 0.72 +
        ' ' +
        r * 0.72 +
        ' ' +
        r * 0.28 +
        ' ' +
        -r * 0.72 +
        ' ' +
        r * 0.28 +
        ' ' +
        -r * 0.28 +
        ' ' +
        r * 0.72 +
        ' ' +
        -r * 0.28 +
        ' ' +
        -r * 0.72 +
        ' ' +
        -r * 0.72 +
        ' ' +
        -r * 0.28 +
        ' ' +
        r * 0.72 +
        ' ' +
        -r * 0.28 +
        'Z',
      c,
    )
  const rays = (n, r, m, c, w = 2) => {
    for (let i = 0; i < n; i++) turn((i * 2 * Math.PI) / n, () => line('M0 ' + r + 'V' + m, c, w))
  }
  const ripple = (y, c) => line('M-54 ' + y + 'q9 -8 18 0t18 0 18 0 18 0 18 0 18 0', c, 4)
  switch (icon) {
    case 'moon':
      for (const [x, y, r] of [
        [-45, -37, 2],
        [4, -34, 3],
        [48, 7, 2],
        [-61, 5, 1.8],
        [-1, 53, 2],
        [36, -45, 1.6],
        [3, -58, 1.9],
        [-38, 39, 2],
        [55, -19, 1.6],
      ])
        dot(x, y, r, butter)
      spark(29, -23, 14, gold)
      spark(-48, 18, 6)
      spark(34, 33, 5)
      spark(-20, -52, 5)
      draw('M4 -45 A45 45 0 1 0 43 14 A37 37 0 0 1 4 -45Z', gold, butter, 2)
      line('M-29 -27Q-49 14 -16 30', '#d98c3f', 3)
      break
    case 'sun':
      ctx.save()
      ctx.translate(0, -6)
      rays(22, 35, 55, butter, 3.8)
      dot(0, 0, 27, '#ffe294', accent, 2)
      ctx.restore()
      draw('M-68 12H68L58 34Q0 102 -58 34Z', ground)
      draw('M-63 13Q-35 2 -12 12T26 11 63 13Q50 65 0 67 -49 64 -63 13Z', green)
      for (let i = 0; i < 3; i++) {
        ctx.save()
        ctx.translate(0, i * 12 + 20)
        ctx.scale(1 - i * 0.15, 1)
        ripple(0, i === 1 ? '#8fceaa' : '#ffe6a5')
        ctx.restore()
      }
      break
    case 'pine':
      dot(24, -28, 20, gold)
      draw('M-68 40L-27 4 14 29 45 9 70 40Q0 66 -68 40Z', '#80b897')
      draw(
        'M-5 -58L-33 -12 -20 -15 -45 15 -26 11 -52 39H-11V53H1V39H42L16 11 35 15 9 -15 23 -12Z',
        '#f3e8b3',
        ground,
        3,
      )
      line('M-5 -26V39M-26 21L-5 32 14 19M-16 0L-5 8 6 -1', green, 3)
      spark(-43, -31, 6)
      break
    case 'fox':
      draw('M-53 -52L-10 -32Q0 -36 10 -32L53 -52 45 -4 57 16 0 55 -57 16 -45 -4Z', '#fa9b4e', black, 4)
      draw('M-46 -41L-24 -28 -42 -16ZM46 -41L24 -28 42 -16Z', black)
      draw('M-51 17Q-13 12 0 45 13 12 51 17L0 53Z', butter)
      draw('M-13 30Q0 24 13 30L0 43Z', black)
      line('M-32 1Q-23 11 -14 3M32 1Q23 11 14 3', black, 4)
      spark(0, -15, 6)
      break
    case 'shell':
      draw(
        'M-13 38Q-76 0 -49 -23Q-50 -43 -25 -40Q-11 -64 0 -49Q12 -64 25 -40Q50 -43 49 -23Q76 0 13 38L17 50H-17Z',
        butter,
        accent,
        4,
      )
      for (let x = -42; x < 50; x += 21)
        line('M' + x + ' ' + (-44 + Math.abs(x) * 0.55) + 'L' + x * 0.18 + ' 33', '#be5441', 3)
      line('M-14 37H14', accent, 4)
      break
    case 'boat':
      line('M-4 -57V15', gold, 4)
      draw('M0 -50L42 9H0Z', butter)
      draw('M-12 -35L-46 9H-12Z', '#f0b858')
      draw('M1 -55L24 -47 1 -40Z', '#ee6838')
      draw('M-56 16H57L37 34H-36Z', '#dd693b', butter, 2)
      ripple(43, '#8fd2c2')
      spark(43, -27, 7)
      spark(-38, -40, 5)
      break
    case 'wave':
      draw(
        'M-58 24Q-27 -44 9 -45Q47 -45 52 -4Q21 -26 11 -6Q0 11 46 37Q-24 63 -58 24Z',
        '#9ed8c6',
        butter,
        3,
      )
      line('M-40 24Q-3 -28 15 -32M-21 31Q-7 12 -5 1', ground, 4)
      spark(-37, -31, 9)
      dot(43, -39, 8, gold)
      break
    case 'acorn':
      turn(0.36, () => {
        draw('M-32 -6C-39 37 -9 36 0 56Q40 36 34 -6Z', '#f0b562', black, 4)
        line('M0 -28Q-4 -54 16 -58', butter, 6)
        draw('M-43 -4Q-43 -38 0 -39Q43 -38 43 -4Q0 5 -43 -4Z', '#643927', butter, 3)
        for (let x = -24; x <= 25; x += 16) line('M' + x + ' -18l6 7 6 -7', gold, 2.4)
        line('M-18 8Q-15 25 -7 28', butter, 4)
      })
      break
    case 'leaf':
      draw('M-34 41Q-61 -14 46 -53Q58 45 -34 41Z', butter)
      line('M-45 54L30 -33M-21 24L-21 -10M-22 26L14 17M2 0L26 -5M0 0V-23', ground, 4)
      spark(-38, -32, 7)
      spark(44, 34, 5)
      break
    case 'butterfly':
      for (const x of [-1, 1]) {
        ctx.save()
        ctx.scale(x, 1)
        draw('M1 4C-34 84 -70 30 -39 7Q-62 -15 -54 -48Q-12 -49 1 4Z', '#e99097', butter, 2.2)
        draw('M-9 -4L-44 -35 -33 -7Z', '#f4c35d')
        dot(-31, 20, 9, ground)
        dot(-31, 20, 4, butter)
        line('M0 -7L-11 -30', butter, 2)
        dot(-11, -30, 3, butter)
        ctx.restore()
      }
      line('M0 -12V25', gold, 7)
      break
    case 'compass':
      dot(0, 0, 47, null, butter, 2)
      rays(32, 50, 56, gold, 2)
      for (let i = 0; i < 4; i++)
        turn((i * Math.PI) / 2, () => {
          draw('M0 -63L12 -10 0 0 -12 -10Z', butter)
          draw('M0 -63L12 -10 0 0Z', gold)
        })
      dot(0, 0, 12, red, navy, 3)
      dot(0, 0, 5, butter)
      break
    case 'mountains':
      dot(26, -29, 21, gold)
      draw('M-65 33L-14 -45 14 -5 30 -25 68 33Z', '#98c7a6', butter, 3)
      draw('M-14 -45L-41 -4 -21 -13 -14 0 0 -18 13 -7Z', butter)
      line('M-35 46H33', gold, 3)
      break
    case 'fish':
      draw('M-57 0Q-16 -53 32 -9L55 -31V31L32 10Q-16 52 -57 0Z', butter, accent, 4)
      line('M-20 -21Q-9 0 -20 21M-3 -20Q9 0 -3 20M14 -14Q25 0 14 14', red, 5)
      dot(-35, -3, 4, navy)
      dot(-46, -33, 6, null, butter, 3)
      dot(-32, -46, 3, butter)
      break
    case 'lantern':
      line('M-12 -40C-30 -66 30 -66 12 -40', gold, 4)
      draw('M-29 -22L-19 31 19 31 29 -22Z', gold, butter, 3)
      draw('M-38 -23L-13 -42H13L38 -23ZM-25 34H25L32 45H-32Z', navy, butter, 3)
      spark(0, 3, 14, ground)
      spark(-46, -5, 6)
      spark(46, 8, 7)
      break
    case 'toadstool':
      draw('M-13 -9Q-9 17 -24 43Q0 57 24 43Q9 17 13 -9Z', butter)
      draw('M-56 5Q-54 -26 -23 -45Q0 -58 23 -45Q54 -26 56 5Q-9 17 -56 5Z', '#e45835', butter, 3)
      for (const [x, y, r] of [
        [-29, -11, 6],
        [1, -28, 9],
        [26, -11, 5],
      ])
        dot(x, y, r, butter)
      spark(-45, 29, 6)
      spark(45, 28, 5)
      break
    case 'bee':
      for (const m of [-1, 1]) {
        ctx.save()
        ctx.scale(m, 1)
        draw('M-12 8C-74 31 -62 -40 -43 -33Q-18 -26 -12 8Z', butter, accent, 3)
        line('M-6 -27L-18 -47', black, 3)
        ctx.restore()
      }
      draw('M0 -32C-30 -32 -24 25 0 48C24 25 30 -32 0 -32Z', gold, black, 4)
      dot(0, -20, 17, black)
      line('M-17 1H17M-13 19H13', black, 9)
      break
    case 'rose':
      for (let i = 0; i < 7; i++) turn((i * Math.PI * 2) / 7, () => dot(0, -29, 21, butter, ground, 3))
      dot(0, 0, 17, gold, ground, 3)
      dot(0, 0, 8, green)
      break
  }
}

export function token(id, back = false, angle = 0, size = 336, transparent = false) {
  const icon = designs[id][back ? 1 : 0],
    [ground, accent] = colors[icon]
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d', { willReadFrequently: true })
  const u = size / 240
  if (!transparent) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, size, size)
  }
  ctx.save()
  ctx.scale(u, u)
  ctx.translate(120, 118)
  const shape = pathFor(id)
  const degrees = (angle * Math.PI) / 180
  if (!transparent) {
    ctx.save()
    ctx.shadowColor = '#44301da1'
    ctx.shadowBlur = u * 7
    ctx.shadowOffsetY = u * 6
    ctx.shadowOffsetX = u * 2
    ctx.rotate(degrees)
    ctx.fillStyle = '#744832'
    ctx.fill(shape)
    ctx.restore()
    for (let i = 5; i > 0; i--) {
      ctx.save()
      ctx.translate(0, i)
      ctx.rotate(degrees)
      ctx.fillStyle = ['', '#9f7657', '#b28e6f', '#aa8366', '#987552', '#816348'][i]
      ctx.fill(shape)
      ctx.restore()
    }
  }
  ctx.rotate(degrees)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.fillStyle = ground
  ctx.fill(shape)
  ctx.strokeStyle = '#5e4937'
  ctx.lineWidth = 1.4
  ctx.stroke(shape)
  ctx.clip(shape)
  for (const [s, w, col] of [
    [0.98, 2, '#fff6d994'],
    [0.915, 2.4, accent],
    [0.863, 1.05, accent],
  ]) {
    ctx.save()
    ctx.scale(s, s)
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.stroke(shape)
    ctx.restore()
  }
  if (!shapes[id])
    for (let i = 0; i < 48; i++) {
      ctx.rotate(Math.PI / 24)
      ctx.fillStyle = accent
      ctx.fillRect(-0.85, -84.2, 1.7, 1.7)
    }
  paint(ctx, icon)
  const g = ctx.createLinearGradient(-84, -100, 72, 100)
  g.addColorStop(0, '#ffffe92f')
  g.addColorStop(0.4, '#ffffef05')
  g.addColorStop(1, '#48290833')
  ctx.fillStyle = g
  ctx.fill(shape)
  ctx.restore()
  const pixels = ctx.getImageData(0, 0, size, size),
    a = pixels.data
  const rand = random(1343 + id.charCodeAt(1) + icon.charCodeAt(0))
  for (let i = 0; i < a.length; i += 4) {
    const value = (rand() - 0.5) * (a[i] > 240 && a[i + 1] > 240 ? 2 : 22)
    a[i] += value
    a[i + 1] += value
    a[i + 2] += value
  }
  ctx.putImageData(pixels, 0, 0)
  return c
}

const angles = {
  A1: -9,
  A2: 8,
  A3: -7,
  B1: 6,
  B2: -9,
  B3: 14,
  B4: -8,
  C1: 5,
  C2: -12,
  C3: 8,
  D2: 7,
  D4: -13,
}
export function sampleMat(reverse = false, scale = 6) {
  const c = document.createElement('canvas')
  c.width = 210 * scale
  c.height = 297 * scale
  const ctx = c.getContext('2d')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#fffef9'
  ctx.fillRect(0, 0, 210, 297)
  ctx.fillStyle = '#142f3e'
  ctx.font = 'bold 10px Georgia'
  ctx.fillText('PiecePair', 13, 22)
  ctx.font = 'bold 4px Arial'
  ctx.fillText('FRIDAY GAME NIGHT', 13, 35)
  ctx.textAlign = 'right'
  ctx.fillText(reverse ? 'BACKS' : 'FRONTS', 197, 35)
  ctx.textAlign = 'left'
  ctx.lineWidth = 0.25
  ctx.strokeStyle = '#425650'
  for (let i = 0; i <= 4; i++) {
    ctx.beginPath()
    ctx.moveTo(13 + 46 * i, 53)
    ctx.lineTo(13 + 46 * i, 237)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(13, 53 + 46 * i)
    ctx.lineTo(197, 53 + 46 * i)
    ctx.stroke()
  }
  for (const x of [13, 197]) for (const y of [53, 237]) ctx.fillRect(x - 2.5, y - 2.5, 5, 5)
  for (const [i, id] of cells.entries()) {
    const x = 13 + 46 * (i % 4),
      y = 53 + 46 * Math.floor(i / 4)
    ctx.font = 'bold 3.4px monospace'
    ctx.fillText(id, x + 3.5, y + 5.25)
    if (designs[id]) {
      const img = token(id, reverse, angles[id] + (reverse ? 14 : 0), Math.round(39 * scale), true)
      ctx.save()
      ctx.shadowColor = '#45260e73'
      ctx.shadowBlur = scale * 0.9
      ctx.shadowOffsetY = scale * 0.7
      ctx.drawImage(img, x + 3.5, y + 3.5, 39, 39)
      ctx.restore()
    }
  }
  ctx.font = 'bold 4.2px Arial'
  ctx.fillText('Flip each piece in place. Keep the sheet upright.', 13, 254)
  ctx.font = '3.7px Arial'
  ctx.fillText('Sample artwork  /  PiecePair', 13, 270)
  return c
}

function example(id, record, angle) {
  const piece = newPiece(
    id,
    token(id, false, angle).toDataURL('image/jpeg', 0.91),
    token(id, true, angle + 13).toDataURL('image/jpeg', 0.91),
  )
  if (record) piece.confirmed = { game: designs[id][2], shelf: designs[id][3], copy: '', note: '' }
  return piece
}
export function sampleProject() {
  const tray = newBatch(
    'Friday game night',
    cells.map((id) =>
      designs[id] ? example(id, ['A1', 'B4', 'C2', 'D2'].includes(id), angles[id]) : newPiece(id),
    ),
  )
  const earlier = newBatch(
    'Last weekend',
    cells.map((id) =>
      ['B2', 'A2', 'C1', 'B1'].includes(id) ? example(id, true, angles[id] + 22) : newPiece(id),
    ),
  )
  earlier.pieces[8].confirmed.copy = 'A'
  earlier.pieces[9] = {
    ...example('C1', true, 9),
    id: 'C2',
    confirmed: { game: 'High Tide', shelf: '12', copy: 'B', note: '' },
  }
  tray.id = 'sample-friday-01'
  earlier.id = 'sample-last-weekend-01'
  const p = newProject(tray, true)
  p.batches.push(earlier)
  return p
}
