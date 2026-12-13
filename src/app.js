import {
  cells,
  addBatch,
  newProject,
  batchOf,
  recordsOf,
  mergeReplies,
  parseProject,
  details,
  serialize,
  MAX_FILE,
  portableName,
  visibleBatch,
} from './model.js'
import { sampleProject } from './art.js'
import { suggest, clearMatchCache } from './match.js'
import { makeReview, makeSheet, makeCsv, readReplies } from './exchange.js'
import { makeImporter, downloadSample } from './importer.js'
import { savedWorkspace, storeWorkspace } from './storage.js'
import {
  $,
  esc,
  btn,
  iconBtn,
  ico,
  brand,
  show,
  close,
  dialogHead,
  toast,
  download,
  downloadMat,
  fileDialog,
} from './ui.js'

let lang = 'en'
try {
  if (localStorage.getItem('piecepair-lang') === 'it') lang = 'it'
} catch {}
const t = (en, it) => (lang === 'en' ? en : it)
let project,
  workspace = null,
  view = 'tray',
  face = 'front',
  slot = 'B2',
  suggestions = [],
  revision = 0
let writing = 0,
  saved = 'none',
  unreadable = false,
  replacePending = null,
  fresh = false
const batch = () => batchOf(project)
const selected = () => batch().pieces.find((p) => p.id === slot)
const visible = () => batch().pieces.filter((p) => p.visible)
const open = () => visible().filter((p) => !p.confirmed)
const x = () => t('Close', 'Chiudi')
const cancel = () => btn('close', t('Cancel', 'Annulla'))
const title = (label) => dialogHead(label, x())
const langName = () => t('Language', 'Lingua')
const trayName = () => t('Tray', 'Vassoio')
const nextLabel = () => t('Next piece', 'Pezzo successivo')
const previousLabel = () => t('Previous piece', 'Pezzo precedente')
const sideName = (f) => (f === 'front' ? t('Front', 'Fronte') : t('Back', 'Retro'))
const status = (p) =>
  p.confirmed
    ? t('Returned', 'Riposto')
    : p.replies.length
      ? t('Suggestions', 'Suggerimenti')
      : t('Unsorted', 'Da sistemare')
const attr = (id) => 'data-id="' + esc(id) + '"'
const shortId = (id) => esc(id.slice(0, 6).toUpperCase())
const countText = (n) => n + ' ' + (n === 1 ? t('piece', 'pezzo') : t('pieces', 'pezzi'))
const img = (src, label = '') =>
  src
    ? `<img src="${src}" alt="${esc(label)}" draggable="false">`
    : `<span class="missing">${ico('camera', 22)}${t('No photo', 'Nessuna foto')}</span>`
const place = (r) =>
  [r.copy ? t('Copy ', 'Copia ') + r.copy : '', r.shelf ? t('Shelf ', 'Scaffale ') + r.shelf : '']
    .filter(Boolean)
    .join(' · ')
const toggle = (act, label, value) => btn(act, label, '', 'tab', 'aria-pressed="' + value + '"')
const importer = makeImporter({
  t,
  accept: onBatch,
  firstReal: () => project.demo && !workspace,
  fresh: () => fresh,
})
function stop() {
  importer.stop()
  replacePending = null
  fresh = false
  close()
}
function bad(message) {
  if (!$('#dialog').open) {
    toast(message, 6200)
    return
  }
  let el = $('#dialog .error')
  if (!el) {
    el = document.createElement('p')
    el.setAttribute('role', 'alert')
    el.className = 'error'
    $('#dialog').append(el)
  }
  el.textContent = message
  el.scrollIntoView({ block: 'nearest' })
}
function onBatch(b, practice) {
  if (practice) {
    const sample = sampleProject()
    sample.batches[0] = b
    sample.active = b.id
    use(sample, b.pieces.find((p) => p.visible && p.id === 'B2')?.id)
    return
  }
  const base = project.demo && workspace ? workspace : project
  const p = fresh ? newProject(b) : addBatch(base, b)
  try {
    serialize(p)
  } catch {
    bad(
      t(
        'Library full. Save a backup and start a new library.',
        'Archivio pieno. Salva una copia e inizia un nuovo archivio.',
      ),
    )
    return
  }
  if (unreadable || (fresh && workspace)) {
    replacePending = p
    replaceDialog()
    return
  }
  use(p)
  persist()
}
function use(p, preferred) {
  project = p
  if (!project.demo) workspace = project
  slot = preferred || open()[0]?.id || visible()[0].id
  view = 'tray'
  face = 'front'
  clearMatchCache()
  stop()
  render()
  window.scrollTo(0, 0)
}
function footer() {
  const local = project.demo
    ? t(
        'Example tray · changes last until you leave the example',
        'Vassoio di esempio · modifiche temporanee',
      )
    : saved === 'writing'
      ? t('Saving on this device…', 'Salvataggio sul dispositivo…')
      : saved === 'yes'
        ? t('Saved in this browser', 'Salvato in questo browser')
        : t(
            'Session only. Download a project file to keep your work.',
            'Solo in questa sessione. Scarica il progetto per conservare il lavoro.',
          )
  $('#foot').innerHTML =
    `<div class="wrap foot-inner"><span data-save="${project.demo ? 'demo' : saved}" class="save-state ${!project.demo && saved === 'none' ? 'attention' : ''}">${ico(project.demo ? 'dot' : 'local', 16)} ${esc(local)}</span>
    <div>${btn('save-project', t('Save project', 'Salva progetto'), 'save', 'text')}${btn('help', t('How it works', 'Come funziona'), 'help', 'text')}</div></div>`
}
async function persist() {
  if (project.demo) return
  workspace = project
  const version = ++writing
  saved = 'writing'
  footer()
  try {
    await storeWorkspace(serialize(project))
    if (version === writing) {
      saved = 'yes'
      unreadable = false
    }
  } catch {
    if (version === writing) {
      saved = 'none'
      toast(
        t(
          'Auto-save unavailable. Use Save project.',
          'Salvataggio automatico non disponibile. Usa Salva progetto.',
        ),
        7000,
      )
    }
  }
  footer()
}
function render() {
  // Translate only the built-in names. Preserve any custom name the user typed.
  if (project.demo)
    for (const b of project.batches) {
      const pair = {
        'sample-friday-01': ['Friday game night', 'Venerdì in ludoteca'],
        'sample-last-weekend-01': ['Last weekend', 'Lo scorso weekend'],
      }[b.id]
      if (Array.isArray(pair) && pair.includes(b.name)) b.name = t(pair[0], pair[1])
    }
  document.documentElement.lang = lang
  document.title = 'PiecePair · ' + t('Board game lost & found', 'Oggetti smarriti in ludoteca')
  $('#head').innerHTML = `<div class="wrap topbar">
    <button class="brand" data-act="tray" aria-label="PiecePair">${brand}</button>
    <nav aria-label="${t('Workspace', 'Spazio di lavoro')}">
    ${btn('tray', trayName(), 'tray', 'nav-btn', 'aria-pressed="' + (view === 'tray') + '"')}
    ${btn('library', t('Library', 'Archivio'), 'library', 'nav-btn', 'aria-pressed="' + (view === 'library') + '"')}
    </nav>
    <div class="tools">
      ${btn('print', t('Print mat', 'Griglia A4'), 'print', 'plain tool', 'title="' + t('Download the printable PDF', 'Scarica il PDF da stampare') + '"')}
      <button class="btn plain tool" data-act="project">${ico('folder')}<span>${t('Project', 'Progetto')}</span>${ico('down', 14)}</button>
      <div class="switch lang" role="group" aria-label="${langName()}">${toggle('en', 'EN', lang === 'en')}${toggle('it', 'IT', lang === 'it')}</div>
    </div></div>`
  if (view === 'tray') renderTray()
  else library()
  footer()
}
function renderTray() {
  const b = batch()
  $('#main').innerHTML = `<div class="wrap">
    <div class="page-head"><div class="intro">
      <div class="eyebrow">${project.demo ? '<span class="sample-dot"></span>' + t('Sample tray', 'Vassoio di esempio') : t('Tray', 'Vassoio') + ' ' + shortId(b.id)} <span class="bar">/</span> ${countText(visible().length)}</div>
      <div class="name-line"><h1>${esc(b.name)}</h1>${iconBtn('rename', t('Rename tray', 'Rinomina vassoio'), 'pen')}</div>
    </div>
    <div class="actions">${btn('new', t('New tray', 'Nuovo vassoio'), 'add', 'outline') + btn('export', t('Share & export', 'Condividi ed esporta'), 'share', 'primary')}</div></div>
    <div class="desk">
      <section id="board" class="panel" aria-label="${trayName()}"></section>
      <section id="inspector" class="panel" aria-label="${t('Piece details', 'Dettagli del pezzo')}"></section>
    </div></div>`
  board()
  inspect()
}
function board() {
  const all = visible().length,
    returned = all - open().length
  const pixel = (p) => {
    const altFace = face === 'front' ? p.back : p.front
    if (!p.visible) return `<div class="cell empty" aria-hidden="true"><span>${p.id}</span></div>`
    return `<button type="button" class="cell ${slot === p.id ? 'current' : ''}" data-act="slot" ${attr(p.id)} aria-pressed="${slot === p.id}" aria-label="${p.id} · ${status(p)}">
      ${img(p[face] || altFace)}<span class="code">${p.id}</span>
      ${!p[face] ? '<span class="only">' + sideName(face === 'front' ? 'back' : 'front') + '</span>' : ''}
      ${p.confirmed ? '<span class="ok-mark">' + ico('check', 14) + '</span>' : p.replies.length ? '<span class="reply-mark">' + ico('chat', 14) + '</span>' : ''}</button>`
  }
  $('#board').innerHTML =
    `<div class="board-head"><div class="board-count"><b>${returned} / ${all}</b> ${t('returned', 'riposti')}<div class="track"><i style="width:${(100 * returned) / all}%"></i></div></div>
    <div class="switch" role="group" aria-label="${t('Show side', 'Faccia visibile')}">${toggle('front', sideName('front'), face === 'front') + toggle('back', sideName('back'), face === 'back')}</div></div>
    <div class="grid">${batch().pieces.map(pixel).join('')}</div>
    <div class="board-foot">${btn('manage', t('Edit squares', 'Modifica caselle'), 'gear', 'text')}
    <span>${open().length ? open().length + ' ' + t('left to sort', 'da sistemare') : t('All returned', 'Tutti riposti')}</span></div>`
}
function pairHtml(p, zoom = false) {
  return `<div class="pair ${zoom ? 'zoomed' : ''}">${['front', 'back']
    .map(
      (f) => `<figure>
    <div class="face">${img(p[f], p.id + ' ' + sideName(f))}</div><figcaption>${sideName(f)}</figcaption></figure>`,
    )
    .join('')}
    <span class="join">${ico('link', 18)}</span></div>`
}
function inspect() {
  const p = selected(),
    seq = ++revision
  suggestions = []
  $('#inspector').innerHTML =
    `<div class="inspect-top"><div class="piece-title"><h2>${t('Piece', 'Pezzo')} ${p.id}</h2><span class="pill ${p.confirmed ? 'green' : ''}">${status(p)}</span></div>
    <div class="step">${iconBtn('previous', previousLabel(), 'left') + iconBtn('next', nextLabel(), 'right')}</div></div>
    <button type="button" class="zoom" data-act="zoom" aria-label="${t('Enlarge both sides', 'Ingrandisci le due facce')}">${pairHtml(p)}<span class="expand">${ico('expand', 16)}</span></button>
    <div id="result" aria-live="polite"></div>`
  const el = $('#result')
  if (p.confirmed) {
    const r = p.confirmed
    el.innerHTML = `<div class="confirmation">
      <div class="round-ok">${ico('check', 22)}</div><div class="where"><small>${t('Returned to', 'Riposto in')}</small>
      <h3>${esc(r.game)}</h3><span>${esc(place(r))}</span></div></div>
      ${r.note ? '<p class="note">' + esc(r.note) + '</p>' : ''}
      <div class="row-sm management">${btn('manual', t('Edit details', 'Modifica dati'), 'pen', 'text') + btn('undo', t('Undo return', 'Annulla conferma'), 'undo', 'text')}</div>
      ${p.replies.length ? '<details class="late"><summary>' + t('Suggestions received', 'Proposte ricevute') + ' (' + p.replies.length + ')</summary>' + p.replies.map((r, i) => choice(r, 'reply', i)).join('') + '</details>' : ''}
      ${open().length ? btn('next-open', t('Next unsorted piece', 'Prossimo da sistemare'), 'next', 'primary full') : '<p class="finished">' + ico('check') + t('This tray is sorted.', 'Hai sistemato tutto il vassoio.') + '</p>'}`
    return
  }
  const catalog = recordsOf(project, p)
  const finish = (matches) => {
    if (seq !== revision || view !== 'tray' || selected() !== p) return
    suggestions = matches
    const hasReplies = p.replies.length > 0
    const people = hasReplies
      ? `<div class="match-label">${ico('chat', 16)} ${t('Community suggestions', 'Suggerimenti ricevuti')}</div>` +
        p.replies.map((r, i) => choice(r, 'reply', i)).join('')
      : ''
    const ambiguous = matches[0]?.ambiguous || matches.length > 1
    const evidence = matches.length
      ? `<div class="match-label">${ico('library', 16)} ${ambiguous ? t('Possible boxes', 'Scatole possibili') : t('Library match', 'Somiglianza in archivio')}</div>
      ${ambiguous ? '<p class="hint">' + t('More than one box fits. Check the copies before you choose.', 'Più scatole compatibili. Controlla le copie prima di scegliere.') + '</p>' : ''}
      ${matches.map(({ record }, i) => choice(record, ambiguous || hasReplies ? 'choose' : 'single', i)).join('')}`
      : !hasReplies
        ? `<div class="unknown">${ico('search', 25)}<div><b>${catalog.length ? t('No close match', 'Nessuna somiglianza') : t('Your first reference', 'Il primo campione')}</b>
      <p>${catalog.length ? t('Enter the box if you know it, or ask other players.', 'Inserisci la scatola se la conosci o chiedi agli altri giocatori.') : t('Confirm a box to begin matching future finds.', 'Conferma una scatola per ritrovarla in futuro.')}</p></div></div>`
        : ''
    const one = matches.length === 1 && !hasReplies && !ambiguous
    el.innerHTML =
      people +
      evidence +
      `<div class="result-actions">
    ${one ? btn('confirm-match', t('Confirm return', 'Conferma e riponi'), 'check', 'primary full') : ''}
    ${btn('manual', p.replies.length || matches.length ? t('Enter a different box', 'Inserisci un’altra scatola') : t('Enter box details', 'Inserisci la scatola'), 'pen', one ? 'text full' : 'outline full')}
    ${!matches.length && !hasReplies ? btn('export', t('Ask other players', 'Chiedi agli altri'), 'chat', 'text full') : ''}</div>`
  }
  if (!catalog.length) return finish([])
  el.innerHTML = '<p class="hint">' + t('Comparing both sides…', 'Confronto delle due facce…') + '</p>'
  suggest(p, catalog)
    .then(finish)
    .catch(() => finish([]))
}
function choice(r, type, i) {
  const single = type === 'single'
  const images =
    type === 'reply'
      ? '<div class="msg-icon">' + ico('chat') + '</div>'
      : '<div class="mini-pair">' + (r.front ? img(r.front) : '') + (r.back ? img(r.back) : '') + '</div>'
  return `<button type="button" class="match-row" data-act="${type === 'reply' ? 'reply' : 'choose'}" data-index="${i}">
    ${images}<span class="where"><b>${esc(r.game)}</b><span>${esc(place(r))}</span>
    ${type !== 'reply' && (!r.front || !r.back || !selected().front || !selected().back) ? '<small>' + t('One-sided comparison', 'Confronto su una sola faccia') + '</small>' : ''}
    ${type === 'reply' && r.note ? '<span class="reply-note">' + esc(r.note) + '</span>' : ''}</span>
    ${single ? ico('pen', 17) : ico('right', 19)}</button>`
}
function move(delta, onlyOpen = false) {
  const pool = visible(),
    i = pool.indexOf(selected())
  for (let n = 1; n <= pool.length; n++) {
    const p = pool[(i + n * delta + pool.length) % pool.length]
    if (!onlyOpen || !p.confirmed) {
      slot = p.id
      break
    }
  }
  board()
  inspect()
}
function pick(id) {
  const p = visible().find((q) => q.id === id)
  if (!p) return
  slot = p.id
  board()
  inspect()
  if (window.matchMedia('(max-width:780px)').matches) $('#inspector').scrollIntoView({ block: 'start' })
  else $('.cell.current')?.focus({ preventScroll: true })
}
function confirmPiece(record) {
  const p = selected()
  p.confirmed = details(record)
  stop()
  board()
  inspect()
  persist()
  $('#result .btn')?.focus({ preventScroll: true })
}
function editBox(record, proposal = false) {
  const data = record || {}
  const fields = [
    ['game', t('Game title', 'Titolo del gioco'), 120, t('e.g. Moon Market', 'es. Mercato lunare')],
    ['shelf', t('Shelf', 'Scaffale'), 80, '07'],
    ['copy', t('Copy', 'Copia'), 60, 'A'],
  ]
  show(
    title(t('Return piece ', 'Riponi il pezzo ') + slot) +
      (proposal
        ? '<p class="lead">' +
          t(
            'Check the box before confirming this suggestion.',
            'Controlla la scatola prima di confermare la proposta.',
          ) +
          '</p>'
        : '') +
      `<form id="box-form" autocomplete="off"><div class="form-grid">
    ${fields.map(([name, label, max, placeholder]) => `<label class="field">${label}${name === 'game' ? ' *' : ''}<input name="${name}" maxlength="${max}" placeholder="${placeholder}" value="${esc(data[name])}" ${name === 'game' ? 'required autofocus' : ''}></label>`).join('')}</div>
    <label class="field">${t('Private note', 'Nota privata')}<textarea name="note" rows="2" maxlength="400">${esc(data.note)}</textarea></label>
    <small class="hint">${t('Only the title is required. This pair becomes a reference for future trays.', 'Basta il titolo. La coppia diventerà un riferimento per i prossimi vassoi.')}</small>
    <div class="modal-foot">${cancel()}<button type="submit" class="btn primary">${ico('check')}${t('Confirm return', 'Conferma e riponi')}</button></div></form>`,
  )
  $('#box-form').onsubmit = (e) => {
    e.preventDefault()
    const result = Object.fromEntries(new FormData(e.target))
    if (!result.game.trim()) {
      bad(t('Enter a game title.', 'Inserisci il titolo del gioco.'))
      return
    }
    confirmPiece(result)
  }
}
function rename() {
  show(
    title(t('Rename tray', 'Rinomina vassoio')) +
      `<form id="rename"><label class="field">${t('Tray name', 'Nome del vassoio')}
    <input autofocus name="name" maxlength="80" required value="${esc(batch().name)}"></label><div class="modal-foot">${cancel()}
    <button class="btn primary" type="submit">${t('Save', 'Salva')}</button></div></form>`,
  )
  $('#rename').onsubmit = (e) => {
    e.preventDefault()
    const name = e.target.elements.namedItem('name').value.trim()
    if (!name) return
    batch().name = name
    stop()
    render()
    persist()
  }
}
function manage() {
  const b = batch()
  show(
    title(t('Edit occupied squares', 'Modifica caselle occupate')) +
      '<p class="lead">' +
      t(
        'Select a square to show or hide it. Confirmed pieces stay visible until you undo the return.',
        'Tocca una casella per mostrarla o nasconderla. Prima di nascondere un pezzo riposto, annulla la conferma.',
      ) +
      '</p>' +
      '<div class="review-grid">' +
      b.pieces
        .map(
          (
            p,
            i,
          ) => `<button type="button" class="crop-pair" data-toggle="${i}" aria-pressed="${p.visible}" ${p.confirmed || (!p.front && !p.back) ? 'disabled' : ''}><b>${p.id}</b>${ico('check', 15)}
    <span>${p.front ? img(p.front) : ''}${p.back ? img(p.back) : ''}</span></button>`,
        )
        .join('') +
      '</div><div class="modal-foot">' +
      cancel() +
      btn('save-cells', t('Save squares', 'Salva caselle'), 'check', 'primary') +
      '</div>',
    'wide',
  )
  for (const node of document.querySelectorAll('[data-toggle]'))
    node.onclick = () =>
      node.setAttribute('aria-pressed', String(node.getAttribute('aria-pressed') !== 'true'))
}
function saveCells() {
  const states = [...document.querySelectorAll('[data-toggle]')].map(
    (n) => n.getAttribute('aria-pressed') === 'true',
  )
  if (!states.some(Boolean))
    return bad(t('Leave at least one piece visible.', 'Mantieni visibile almeno un pezzo.'))
  batch().pieces.forEach((p, i) => {
    p.visible = states[i]
  })
  if (!selected().visible) slot = visible()[0].id
  stop()
  render()
  persist()
}
function library() {
  revision++
  const records = recordsOf(project)
  $('#main').innerHTML = `<div class="wrap"><div class="page-head"><div class="intro">
    <div class="eyebrow">${project.demo ? t('Sample library', 'Archivio di esempio') : t('Local collection', 'Raccolta locale')}</div>
    <h1>${t('Library', 'Archivio')}</h1></div>
    <div class="actions">${btn('save-project', t('Save project', 'Salva progetto'), 'save', 'outline') + btn('new', t('New tray', 'Nuovo vassoio'), 'add', 'primary')}</div>
    </div><div class="library-page"><section><div class="section-title"><h2>${t('Trays', 'Vassoi')}</h2><span>${project.batches.length}</span></div>
      <div class="tray-list">${project.batches
        .map((b) => {
          const pieces = b.pieces.filter((p) => p.visible),
            done = pieces.filter((p) => p.confirmed).length
          return `<button class="saved-tray ${b === batch() ? 'active' : ''}" data-act="open-batch" ${attr(b.id)}>
          ${img(pieces[0].front || pieces[0].back)}<span><b>${esc(b.name)}</b><small>${done} / ${pieces.length} ${t('returned', 'riposti')} · ${shortId(b.id)}</small></span>${ico('right')}</button>`
        })
        .join('')}</div></section>
      <section><div class="section-title"><h2>${t('Confirmed pieces', 'Pezzi confermati')}</h2><span>${records.length}</span></div>
      <label class="search">${ico('search')}<input type="search" aria-label="${t('Search library', 'Cerca in archivio')}" placeholder="${t('Game, shelf or tray', 'Gioco, scaffale o vassoio')}"></label>
      <div class="reference-list"></div></section></div></div>`
  const filter = () => {
    const q = $('.search input').value.toLowerCase().trim()
    const list = records.filter((r) =>
      [r.game, r.copy, r.shelf, r.batchName, r.slot].join(' ').toLowerCase().includes(q),
    )
    $('.reference-list').innerHTML =
      list
        .map(
          (
            r,
          ) => `<button type="button" class="saved-tray" data-act="open-batch" ${attr(r.batch)} data-piece="${r.slot}">
      <span class="mini-pair">${img(r.front || r.back)}${r.front && r.back ? img(r.back) : ''}</span><span class="where"><b>${esc(r.game)}</b><small>${esc(place(r))}</small><small>${esc(r.batchName)} · ${r.slot}</small></span>${ico('right')}</button>`,
        )
        .join('') ||
      '<p class="lead">' +
        (records.length
          ? t('No matches.', 'Nessun risultato.')
          : t(
              'Confirm a return to start your reference library.',
              'Conferma una scatola per iniziare l’archivio.',
            )) +
        '</p>'
  }
  $('.search input').oninput = filter
  filter()
}
function row(action, name, desc, icon, extra = '') {
  return `<button type="button" class="menu-row" data-act="${action}" ${extra}>${ico(icon, 22)}
    <span><b>${esc(name)}</b><small>${esc(desc)}</small></span>${ico('right', 17)}</button>`
}
function projectDialog() {
  show(
    title(t('Project files', 'File di progetto')) +
      '<p class="lead">' +
      t(
        'Project files contain all trays and crops, including hidden squares and private notes. Keep a backup before moving or clearing your browser.',
        'Il progetto contiene vassoi, ritagli, caselle nascoste e note private. Salva una copia prima di cambiare o ripulire il browser.',
      ) +
      '</p>' +
      row(
        'save-project',
        t('Save project', 'Salva progetto'),
        t('Download a private JSON backup', 'Scarica un backup JSON privato'),
        'save',
      ) +
      row(
        'open-project',
        t('Open project', 'Apri progetto'),
        t('Load a PiecePair backup', 'Carica un backup di PiecePair'),
        'folder',
      ) +
      row(
        'new-library',
        t('Start a new library', 'Crea un nuovo archivio'),
        t(
          'Begin with an empty collection and a new tray',
          'Inizia con una raccolta vuota e un nuovo vassoio',
        ),
        'add',
      ) +
      (project.demo && workspace
        ? row(
            'restore-work',
            t('Back to my trays', 'Torna ai miei vassoi'),
            t('Close the practice example', 'Chiudi l’esempio'),
            'tray',
          )
        : '') +
      (!project.demo
        ? row(
            'demo',
            t('Explore the sample', 'Esplora l’esempio'),
            t('Use a separate practice library', 'Usa un archivio dimostrativo separato'),
            'tray',
          )
        : '') +
      row(
        'help',
        t('How it works', 'Come funziona'),
        t('Print the mat or download example photos', 'Scarica la griglia o le foto di esempio'),
        'help',
      ),
  )
}
function replaceDialog() {
  const existing = workspace || (!project.demo ? project : null)
  show(
    title(t('Replace this workspace?', 'Sostituire questo archivio?')) +
      '<p class="lead">' +
      (unreadable
        ? t(
            'The saved project could not be read. Continuing will replace it.',
            'Non riesco a leggere il progetto salvato. Continuando sarà sostituito.',
          )
        : t(
            'Opening a different project replaces the active library on this device. Download a backup first if you need it.',
            'Aprire un progetto diverso sostituisce l’archivio attivo sul dispositivo. Salva una copia se ti serve.',
          )) +
      '</p>' +
      (existing || unreadable
        ? btn('backup-current', t('Back up current data', 'Scarica i dati attuali'), 'save', 'outline')
        : '') +
      '<div class="modal-foot">' +
      cancel() +
      btn('replace-project', t('Replace', 'Sostituisci'), 'folder', 'primary') +
      '</div>',
  )
}
async function loadProject(file) {
  try {
    if (file.size > MAX_FILE) throw Error('size')
    const p = parseProject((await file.text()).replace(/^\uFEFF/, ''))
    // An interrupted download can leave an intact header and damaged pixels.
    // Decode before replacing any local workspace and bound memory use.
    for (const b of p.batches)
      for (const piece of b.pieces) {
        for (const src of [piece.front, piece.back])
          if (src) {
            const im = new Image()
            im.src = src
            await im.decode()
            im.removeAttribute('src')
          }
      }
    if (!p.demo && (workspace || unreadable)) {
      replacePending = p
      replaceDialog()
      return
    }
    use(p)
    if (!p.demo) persist()
  } catch {
    bad(
      t(
        'Choose a valid PiecePair project file up to 64 MB.',
        'Scegli un progetto PiecePair valido, massimo 64 MB.',
      ),
    )
  }
}
function saveProject(p = project) {
  try {
    download(
      new Blob([serialize(p)], { type: 'application/json' }),
      'PiecePair-' + portableName(batchOf(p).name) + '.piecepair.json',
    )
  } catch {
    bad(t('Project too large to save.', 'Progetto troppo grande per il salvataggio.'))
  }
}
function shareDialog() {
  const n = open().length
  show(
    title(t('Share & export', 'Condividi ed esporta')) +
      '<p class="lead">' +
      t(
        'The picture and reply form include the tray name, piece codes and visible crops. Your library, box details and notes stay private.',
        'Il foglio e il modulo includono nome del vassoio, sigle e ritagli visibili. Archivio, dettagli delle scatole e note restano privati.',
      ) +
      '</p>' +
      `<label class="filter"><input type="checkbox" id="open-only" ${n ? 'checked' : 'disabled'}>${t('Only unsorted pieces', 'Solo pezzi da sistemare')} (${n})</label>` +
      row(
        'review-file',
        t('Ask other players', 'Chiedi agli altri'),
        t(
          'Offline HTML form. Players send back a reply file.',
          'Modulo HTML offline. Gli altri restituiscono un file di risposte.',
        ),
        'chat',
      ) +
      row(
        'sheet',
        t('Download picture', 'Scarica immagine'),
        t('Numbered front and back pairs in a PNG', 'Coppie numerate fronte e retro in PNG'),
        'rows',
      ) +
      row(
        'responses',
        t('Import replies', 'Importa risposte'),
        t('Review suggestions before confirming a box', 'Controlla le proposte prima di confermare'),
        'folder',
      ) +
      row(
        'csv',
        t('Private inventory', 'Inventario privato'),
        t(
          'CSV of all visible pieces, including private notes',
          'CSV di tutti i pezzi visibili con note private',
        ),
        'lock',
      ),
  )
}
async function exportFile(kind) {
  const b = batch(),
    share = visibleBatch(b, $('#open-only').checked)
  const base = 'PiecePair-' + portableName(b.name) + '-' + shortId(b.id)
  try {
    if (kind === 'csv') download(makeCsv(b, lang), base + '-inventory.csv')
    if (kind === 'review-file') download(makeReview(share, lang), base + '-review.html')
    if (kind === 'sheet') download(await makeSheet(share, lang), base + '-pairs.png')
  } catch (e) {
    bad(e.message)
  }
}
async function importReplies(file) {
  try {
    if (file.size > 128 * 1024) throw Error(t('Reply file too large.', 'File di risposte troppo grande.'))
    const replies = readReplies(await file.text(), batch(), lang)
    const n = mergeReplies(batch(), replies)
    if (n) {
      slot =
        replies.find((r) => !batch().pieces.find((p) => p.id === r.pieceId).confirmed)?.pieceId ||
        replies[0].pieceId
    }
    stop()
    render()
    if (n) persist()
    toast(
      n
        ? n +
            t(
              ' new suggestions. Check them before confirming.',
              ' nuove proposte. Controllale prima di confermare.',
            )
        : t('No new suggestions to add.', 'Non ci sono nuove proposte.'),
    )
  } catch (e) {
    bad(e.message)
  }
}
function help() {
  show(
    title(t('How PiecePair works', 'Come funziona PiecePair')) +
      `<ol class="guide">
    <li><b>${t('Print the A4 mat at 100%.', 'Stampa la griglia A4 al 100%.')}</b>
    <p>${t('Put one piece in the center of each square, up to 34 mm wide. Keep A1 at the top left.', 'Metti un pezzo al centro di ogni casella, fino a 34 mm di larghezza. Tieni A1 in alto a sinistra.')}</p></li>
    <li><b>${t('Take two photos.', 'Scatta due foto.')}</b>
    <p>${t('Photograph the whole mat, flip each piece inside its square and take a second photo. Start a new tray and check the four corner marks.', 'Fotografa tutta la griglia, gira ogni pezzo nella propria casella e fotografa il retro. Crea un vassoio e controlla i quattro angoli.')}</p></li>
    <li><b>${t('Check the box.', 'Verifica la scatola.')}</b>
    <p>${t('Your library learns from confirmed returns only. Look up a similar pair or enter the box yourself. Similar pieces may belong to different copies.', 'L’archivio usa solo le conferme. Confronta le coppie o indica tu la scatola. Pezzi simili possono appartenere a copie diverse.')}</p></li>
    <li><b>${t('Ask someone who knows the game.', 'Chiedi a chi conosce il gioco.')}</b>
    <p>${t('Share the picture or offline form. Import the JSON answers into the original tray. Save a private project file before closing.', 'Condividi l’immagine o il modulo offline. Importa le risposte JSON nel vassoio originale. Salva il file di progetto privato prima di chiudere.')}</p></li>
    </ol><div class="row-sm">${btn('print', t('A4 mat', 'Griglia A4'), 'print', 'primary') + btn('jpeg-front', t('Sample front', 'Esempio fronte'), 'save', 'text') + btn('jpeg-back', t('Sample back', 'Esempio retro'), 'save', 'text')}</div>`,
    'wide',
  )
}
const actions = {
  en: () => language('en'),
  it: () => language('it'),
  tray: () => {
    view = 'tray'
    render()
  },
  library: () => {
    view = 'library'
    render()
  },
  'open-batch': (el) => {
    project.active = el.dataset.id
    use(project, el.dataset.piece)
    persist()
  },
  slot: (el) => pick(el.dataset.id),
  front: () => {
    face = 'front'
    board()
  },
  back: () => {
    face = 'back'
    board()
  },
  next: () => move(1),
  previous: () => move(-1),
  'next-open': () => move(1, true),
  manual: () => editBox(selected().confirmed),
  reply: (el) => editBox(selected().replies[+el.dataset.index], true),
  choose: (el) => {
    const { game, shelf, copy } = suggestions[+el.dataset.index].record
    editBox({ game, shelf, copy }, true)
  },
  'confirm-match': () => {
    if (suggestions.length !== 1 || suggestions[0].ambiguous || selected().confirmed) return
    const { game, shelf, copy } = suggestions[0].record
    confirmPiece({ game, shelf, copy, note: '' })
  },
  undo: () => {
    selected().confirmed = null
    board()
    inspect()
    persist()
  },
  rename,
  manage,
  'save-cells': saveCells,
  help,
  'jpeg-front': () => downloadSample('front'),
  'jpeg-back': () => downloadSample('back'),
  zoom: () => show(title(t('Piece ', 'Pezzo ') + slot) + pairHtml(selected(), true), 'wide'),
  new: () => {
    fresh = false
    importer.start()
  },
  'new-library': () => {
    fresh = true
    importer.start()
  },
  'cancel-import': stop,
  close: stop,
  print: downloadMat,
  project: projectDialog,
  export: shareDialog,
  'open-project': () => fileDialog('.json,application/json', loadProject),
  'save-project': () => saveProject(),
  'backup-current': async () => {
    if (unreadable) {
      const raw = await savedWorkspace()
      if (raw) download(new Blob([raw], { type: 'application/json' }), 'PiecePair-recovery.json')
    } else if (workspace) saveProject(workspace)
  },
  'replace-project': () => {
    if (replacePending) {
      use(replacePending)
      persist()
    }
  },
  'restore-work': () => {
    if (workspace) use(workspace)
  },
  demo: () => use(sampleProject(), 'B2'),
  'review-file': () => exportFile('review-file'),
  sheet: () => exportFile('sheet'),
  csv: () => exportFile('csv'),
  responses: () => fileDialog('.json,application/json', importReplies),
}
function language(code) {
  lang = code
  try {
    localStorage.setItem('piecepair-lang', lang)
  } catch {}
  render()
}
document.addEventListener('click', (e) => {
  const node = e.target.closest('[data-act]')
  if (!node || node.disabled || !project) return
  const a = node.dataset.act
  if (importer.handle(a)) return
  actions[a]?.(node)
})
$('#dialog').addEventListener('cancel', (e) => {
  e.preventDefault()
  if (!importer.cancel()) stop()
})
document.addEventListener('keydown', (e) => {
  if (!project || $('#dialog').open || view !== 'tray' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)
    return
  if (e.target.matches('input,textarea,select')) return
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  if (!e.target.closest('.grid')) return
  e.preventDefault()
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 4, ArrowUp: -4 }[e.key]
  const index = cells.indexOf(slot)
  for (let n = 1; n < 16; n++) {
    const index2 = (index + step * n + 64) % 16
    if (batch().pieces[index2].visible) {
      pick(cells[index2])
      break
    }
  }
})
window.addEventListener('beforeunload', (event) => {
  if (project && !project.demo && saved !== 'yes') {
    event.preventDefault()
    event.returnValue = true
  }
})
async function init() {
  let stored
  try {
    stored = await savedWorkspace()
  } catch {}
  if (stored) {
    try {
      workspace = parseProject(stored)
      saved = 'yes'
    } catch {
      unreadable = true
    }
  }
  if (workspace) use(workspace)
  else use(sampleProject(), 'B2')
  if (unreadable)
    toast(
      t(
        'Could not open the saved workspace. You can still back it up before replacing it.',
        'Archivio salvato non leggibile. Puoi scaricarlo prima di sostituirlo.',
      ),
      10000,
    )
}
init()
