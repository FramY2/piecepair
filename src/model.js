export const cells = Array.from({ length: 16 }, (_, n) => 'ABCD'[n >> 2] + (1 + (n % 4)))
export const MAX_FILE = 64 * 1024 * 1024
export const limits = { game: 120, copy: 60, shelf: 80, note: 400 }
export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('')
}
export function newPiece(id, front = null, back = null, visible = !!(front || back)) {
  return { id, front, back, visible, confirmed: null, replies: [] }
}
export function newBatch(name, pieces = cells.map((id) => newPiece(id))) {
  return { id: uuid(), name: name.trim().slice(0, 80), pieces }
}
export function newProject(batch, demo = false) {
  return { format: 'piecepair', version: 1, demo, active: batch.id, batches: [batch] }
}
export function batchOf(project) {
  return project.batches.find((x) => x.id === project.active)
}
export function recordsOf(project, omit) {
  const out = []
  for (const batch of project.batches)
    for (const p of batch.pieces) {
      if (p.confirmed && p.visible && p !== omit)
        out.push({
          ...p.confirmed,
          id: batch.id + '-' + p.id,
          slot: p.id,
          batch: batch.id,
          batchName: batch.name,
          front: p.front,
          back: p.back,
        })
    }
  return out
}
export function mergeReplies(batch, list) {
  let total = 0
  for (const { pieceId, game, copy, shelf, note } of list) {
    const p = batch.pieces.find((item) => item.id === pieceId && item.visible)
    const proposal = { game, copy, shelf, note }
    if (
      !p ||
      p.replies.length >= 40 ||
      p.replies.some((r) => Object.keys(limits).every((k) => r[k] === proposal[k]))
    )
      continue
    p.replies.push(proposal)
    total++
  }
  return total
}
export function portableName(label) {
  return (
    label
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'tray'
  )
}
function need(condition) {
  if (!condition) throw new Error('Invalid PiecePair project')
}
function field(s, max, required = false) {
  need(typeof s === 'string' && s.length <= max && (!required || s.trim().length))
  return s.trim()
}
export function details(obj) {
  return Object.fromEntries(
    Object.entries(limits).map(([k, n]) => [k, field(obj[k] ?? '', n, k === 'game')]),
  )
}
function image(src) {
  if (src === null) return null
  need(
    typeof src === 'string' &&
      src.length < 450000 &&
      /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(src),
  )
  // Check the container signature and intrinsic size before any browser decode.
  const data = atob(src.slice(src.indexOf(',') + 1))
  const n = (i) => data.charCodeAt(i)
  const word = (i) => (n(i) << 8) | n(i + 1)
  let w = 0,
    h = 0
  if (src.startsWith('data:image/png;')) {
    need(data.slice(0, 8) === '\x89PNG\r\n\x1a\n' && data.slice(12, 16) === 'IHDR')
    w = word(16) * 65536 + word(18)
    h = word(20) * 65536 + word(22)
  } else {
    need(word(0) === 0xffd8)
    for (let i = 2; i + 8 < data.length && n(i) === 0xff; ) {
      const code = n(i + 1),
        len = word(i + 2)
      if (code === 0xc0 || code === 0xc1 || code === 0xc2) {
        h = word(i + 5)
        w = word(i + 7)
        break
      }
      if (len < 2 || code === 0xda) break
      i += len + 2
    }
  }
  need(w >= 16 && h >= 16 && w <= 1024 && h <= 1024)
  return src
}
export function parseProject(text) {
  need(typeof text === 'string' && text.length <= MAX_FILE)
  const o = JSON.parse(text),
    seen = new Set()
  need(
    o?.format === 'piecepair' &&
      o.version === 1 &&
      Array.isArray(o.batches) &&
      o.batches.length > 0 &&
      o.batches.length <= 500,
  )
  const batches = o.batches.map((b) => {
    const id = field(b.id, 64, true)
    need(/^[A-Za-z0-9_-]+$/.test(id) && !seen.has(id))
    seen.add(id)
    need(Array.isArray(b.pieces) && b.pieces.length === cells.length)
    const pieces = b.pieces.map((p, i) => {
      need(
        p.id === cells[i] &&
          typeof p.visible === 'boolean' &&
          Array.isArray(p.replies) &&
          p.replies.length <= 40,
      )
      const obj = newPiece(p.id, image(p.front), image(p.back), p.visible)
      need(!obj.visible || obj.front || obj.back)
      obj.confirmed = p.confirmed === null ? null : details(p.confirmed)
      need(!obj.confirmed || obj.visible)
      obj.replies = p.replies.map(details)
      return obj
    })
    need(pieces.some((p) => p.visible))
    return { id, name: field(b.name, 80, true), pieces }
  })
  need(seen.has(o.active))
  return { format: 'piecepair', version: 1, demo: o.demo === true, active: o.active, batches }
}
export function visibleBatch(batch, openOnly) {
  return {
    ...batch,
    pieces: batch.pieces.map((p) => ({ ...p, visible: p.visible && (!openOnly || !p.confirmed) })),
  }
}
export function addBatch(old, batch) {
  if (old.demo) return newProject(batch)
  return { ...old, batches: [batch, ...old.batches], active: batch.id }
}
export function serialize(project) {
  const text = JSON.stringify(project)
  if (project.batches.length > 500 || text.length > MAX_FILE || new Blob([text]).size > MAX_FILE)
    throw new Error('size')
  return text
}
