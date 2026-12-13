const paths = {
  add: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M6 18L18 6',
  next: 'M5 12h14m-6-6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  check: 'm4 12 5 5L20 6',
  dot: 'M12 11v5m0-9v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  print: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17.5 11.5h.2',
  file: 'M6 2h8l5 5v15H5V2zm8 0v6h5M9 13h6M9 17h4',
  folder: 'M3 5h7l2 2h9v12H3z',
  tray: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  library: 'M4 4v16M8 4v16M12 4v16M16 5l4 14M3 20h18',
  save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  share: 'M12 15V3m-5 5 5-5 5 5M8 11H4v10h16V11h-4',
  pen: 'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
  camera: 'M3 6h5l1-2h6l1 2h5v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  eye: 'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  flip: 'M3 8h17l-4-4M21 16H4l4 4',
  expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  rotate: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
  crop: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M9 9h6v6H9z',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM16 16l5 5',
  gear: 'M4 7h7m4 0h5M4 17h2m4 0h10M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM10 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  undo: 'M3 10h11a6 6 0 0 1 0 12h-2M9 4l-6 6 6 6',
  box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M8 5l9 4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.2',
  pin: 'M19 10q0 5-7 12Q5 15 5 10a7 7 0 1 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  chat: 'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h6',
  link: 'm9 8 2-2a5 5 0 1 1 7 7l-2 2M8 9l-2 2a5 5 0 0 0 7 7l2-2M9 15l6-6',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  more: 'M5 12h.2m6.8 0h.2m6.8 0h.2',
  rows: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16',
  local: 'M3 4h18v13H3zM8 21h8M12 17v4M9 10l2 2 4-4',
}
export const ico = (name, size = 18) =>
  '<svg aria-hidden="true" focusable="false" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (name === 'more' ? 4 : 1.85) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[name] +
  '"/></svg>'
export const brand =
  '<svg viewBox="0 0 52 43" width="44" height="38" aria-hidden="true"><g transform="rotate(-16 17 18)"><rect x="3" y="3" width="30" height="30" fill="#11594e" rx="8"/><path d="M17 8l2.5 7L26 18l-6.5 2-2.5 7-2.5-7L8 18l6.5-3z" fill="#fcf9ef"/></g><circle cx="34" cy="25" r="15.4" fill="#f3b33d" stroke="#fcfaf4" stroke-width="2.5"/><path d="M35 17a8 8 0 1 0 7 11 7 7 0 0 1-7-11Z" fill="#173931"/></svg><span>PiecePair</span>'
export const esc = (text) =>
  String(text ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const $ = (s) => document.querySelector(s)
export function btn(action, text, icon, cl = 'plain', extra = '') {
  return (
    '<button type="button" class="btn ' +
    cl +
    '" data-act="' +
    action +
    '" ' +
    extra +
    '>' +
    (icon ? ico(icon) : '') +
    (text ? '<span>' + esc(text) + '</span>' : '') +
    '</button>'
  )
}
export function iconBtn(action, label, icon, cl = '') {
  return btn(action, '', icon, 'icon ' + cl, 'title="' + esc(label) + '" aria-label="' + esc(label) + '"')
}
export function download(blob, name) {
  const u = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = u
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(u), 60000)
}
export function downloadMat() {
  download(
    new Blob([Uint8Array.from(atob(__MAT__), (c) => c.charCodeAt(0))], { type: 'application/pdf' }),
    'PiecePair-A4-EN-IT.pdf',
  )
}
export function fileDialog(accept, onFile) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.addEventListener(
    'change',
    () => {
      if (input.files?.[0]) onFile(input.files[0])
    },
    { once: true },
  )
  input.click()
}
export function show(html, cl = '') {
  const d = $('#dialog')
  d.className = cl
  d.innerHTML = html
  if (!d.open) d.showModal()
  d.scrollTop = 0
}
export function close() {
  $('#dialog').close()
  $('#dialog').replaceChildren()
}
export const dialogHead = (title, exitLabel, action = 'close') =>
  '<div class="modal-head"><h2 id="modal-heading">' +
  esc(title) +
  '</h2>' +
  iconBtn(action, exitLabel, 'close') +
  '</div>'
export function toast(text, ms = 3800) {
  const el = $('#toast')
  clearTimeout(toast.timer)
  el.textContent = text
  el.classList.add('on')
  toast.timer = setTimeout(() => el.classList.remove('on'), ms)
}
