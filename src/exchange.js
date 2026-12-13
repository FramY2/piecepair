// Files for sharing are made from an explicit allow-list. A project can contain
// reference images, private notes and confirmed answers that must stay local.
import { limits } from './model.js'

const cells = /^[A-D][1-4]$/
const format = 'piecepair-replies'
const version = 1
const fields = Object.keys(limits)
const messages = {
  en: {
    batch: 'These replies belong to another batch.',
    piece: 'A piece is unknown, hidden or listed twice.',
    invalid: 'Choose a valid PiecePair replies file with at least one game suggestion.',
    empty: 'Select at least one piece to share.',
    image: 'A piece photo could not be opened.',
    png: 'Could not create the image. Please try again.',
  },
  it: {
    batch: 'Queste risposte appartengono a un altro lotto.',
    piece: 'Una casella è sconosciuta, nascosta o ripetuta.',
    invalid: 'Scegli un file di risposte di PiecePair con almeno un gioco suggerito.',
    empty: 'Seleziona almeno un pezzo da condividere.',
    image: 'Non riesco ad aprire una delle foto.',
    png: 'Non riesco a creare l’immagine. Riprova.',
  },
}

function fail(code, lang) {
  const err = new Error(messages[lang === 'it' ? 'it' : 'en'][code])
  err.code = code
  throw err
}

function visiblePieces(batch, lang) {
  if (!Array.isArray(batch?.pieces)) fail('invalid', lang)
  const items = batch.pieces.filter((p) => p?.visible === true)
  if (!items.length) fail('empty', lang)
  if (
    items.some((p) => typeof p.id !== 'string' || !cells.test(p.id)) ||
    new Set(items.map((p) => p.id)).size !== items.length
  )
    fail('piece', lang)
  return items
}

function checkPhoto(src, lang) {
  if (src == null) return null
  if (typeof src !== 'string' || !/^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/i.test(src)) {
    fail('image', lang)
  }
  return src
}

function shareData(batch, lang) {
  return visiblePieces(batch, lang).map(({ id, front, back }) => ({
    id,
    front: checkPhoto(front, lang),
    back: checkPhoto(back, lang),
  }))
}

function validId(id) {
  return (
    typeof id === 'string' && id.length <= 200 && id.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(id)
  )
}

function objectWithOnly(value, allowed) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).every((key) => allowed.includes(key))
  )
}

/** Read proposals only. Callers must never change a confirmation on import. */
export function readReplies(text, batch, lang = 'en') {
  // 16 bounded text records plus JSON overhead, including escaped Unicode.
  if (typeof text !== 'string' || text.length > 128 * 1024) fail('invalid', lang)
  let data
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    fail('invalid', lang)
  }
  if (
    !objectWithOnly(data, ['format', 'version', 'batchId', 'replies']) ||
    data.format !== format ||
    data.version !== version ||
    !validId(data.batchId) ||
    !Array.isArray(data.replies) ||
    !data.replies.length ||
    data.replies.length > 16
  ) {
    fail('invalid', lang)
  }
  if (data.batchId !== batch?.id) fail('batch', lang)
  const allowed = new Set(visiblePieces(batch, lang).map((p) => p.id))
  return data.replies.map((row) => {
    if (!objectWithOnly(row, ['pieceId', ...fields])) fail('invalid', lang)
    if (!allowed.delete(row.pieceId)) fail('piece', lang)
    const proposal = { pieceId: row.pieceId }
    for (const field of fields) {
      const value = Object.hasOwn(row, field) ? row[field] : ''
      if (
        typeof value !== 'string' ||
        value.length > limits[field] ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) ||
        (field !== 'note' && /[\r\n\t]/.test(value))
      )
        fail('invalid', lang)
      proposal[field] = value.trim()
    }
    if (!proposal.game) fail('invalid', lang)
    return proposal
  })
}

// Quoting by itself does not prevent spreadsheet applications from treating
// game names or notes beginning with formula markers as executable cells.
function csvCell(value) {
  let s = String(value ?? '').replace(/\r\n?|\n/g, '\r\n')
  if (/^[\s\u200b]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(s)) s = "'" + s
  return '"' + s.replaceAll('"', '""') + '"'
}

export function makeCsv(batch, lang = 'en') {
  const rows = [
    ['Batch ID', 'Batch name', 'Piece ID', 'Status', 'Game', 'Copy', 'Shelf', 'Note'],
    ...visiblePieces(batch, lang).map(({ id, confirmed }) => [
      batch.id,
      batch.name,
      id,
      confirmed ? 'confirmed' : 'unconfirmed',
      ...fields.map((key) => confirmed?.[key] ?? ''),
    ]),
  ]
  return new Blob(['\uFEFF', rows.map((row) => row.map(csvCell).join(',')).join('\r\n'), '\r\n'], {
    type: 'text/csv;charset=utf-8',
  })
}

const navy = '#142f3e'
const teal = '#125e55'
const orange = '#e75b34'
const ivory = '#f8f6ee'

function fitLabel(context, value, maxWidth) {
  const s = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (context.measureText(s).width <= maxWidth) return s
  const chars = Array.from(s)
  let lo = 0,
    hi = chars.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (context.measureText(chars.slice(0, mid).join('') + '…').width <= maxWidth) lo = mid
    else hi = mid - 1
  }
  return chars.slice(0, lo).join('').trimEnd() + '…'
}

function drawFace(ctx, image, x, y, size, lang) {
  ctx.fillStyle = '#f4f4f0'
  ctx.fillRect(x, y, size, size)
  if (image) {
    const factor = size / Math.max(image.naturalWidth, image.naturalHeight)
    const w = image.naturalWidth * factor,
      h = image.naturalHeight * factor
    ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h)
    return
  }
  ctx.fillStyle = '#4f6269'
  ctx.font = '500 20px "Segoe UI", sans-serif'
  ctx.fillText(lang === 'it' ? 'Nessuna foto' : 'No photo', x + size / 2, y + size / 2 + 7)
}

async function photo(src, lang) {
  if (!src) return null
  const image = new Image()
  image.src = src
  try {
    await image.decode()
  } catch {
    fail('image', lang)
  }
  return image
}

/** One still, suitable for a chat. Never write game names or notes on it. */
export async function makeSheet(batch, lang = 'en') {
  const it = lang === 'it'
  const pieces = shareData(batch, lang)
  const n = pieces.length
  const columns = n === 1 ? 1 : n <= 8 ? 2 : 3
  const rows = Math.ceil(n / columns)
  const width = 1400,
    margin = 52,
    gap = 18,
    top = 220
  const cardWidth = (width - 2 * margin - (columns - 1) * gap) / columns
  const face = columns === 1 ? 485 : columns === 2 ? 267 : n > 12 ? 162 : 174
  const cardHeight = face + 111
  const height = top + rows * (cardHeight + gap) + 35
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) fail('png', lang)
  function box(x, y, w, h, radius, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }
  ctx.fillStyle = ivory
  ctx.fillRect(0, 0, width, height)
  box(margin, 43, 26, 30, 7, teal)
  box(margin + 16, 36, 26, 30, 7, orange)
  ctx.fillStyle = navy
  ctx.font = 'bold 34px "Segoe UI", sans-serif'
  ctx.fillText('PiecePair', margin + 56, 68)
  ctx.fillStyle = teal
  ctx.textAlign = 'right'
  ctx.font = 'bold 25px "Segoe UI", sans-serif'
  const unit = it ? (n === 1 ? 'pezzo' : 'pezzi') : n === 1 ? 'piece' : 'pieces'
  ctx.fillText(n + ' ' + unit, width - margin, 66)
  ctx.textAlign = 'left'
  ctx.fillStyle = navy
  ctx.font = 'bold 52px "Segoe UI", sans-serif'
  const title = batch.name?.trim() || (it ? 'Pezzi ritrovati' : 'Found pieces')
  ctx.fillText(fitLabel(ctx, title, width - 2 * margin), margin, 134)
  ctx.font = '400 28px "Segoe UI", sans-serif'
  ctx.fillText(
    it
      ? 'Rispondi con la sigla e il titolo del gioco. Ogni coppia mostra un solo pezzo.'
      : 'Reply with a code and a game title. Each pair shows one piece.',
    margin,
    184,
  )
  ctx.textAlign = 'center'
  ctx.imageSmoothingQuality = 'high'
  for (const [index, piece] of pieces.entries()) {
    const row = Math.floor(index / columns)
    const count = Math.min(columns, n - row * columns)
    const x = margin + ((index % columns) + (columns - count) / 2) * (cardWidth + gap)
    const y = top + row * (cardHeight + gap)
    box(x, y, cardWidth, cardHeight, 22, '#d7dfdc')
    box(x + 2, y + 2, cardWidth - 4, cardHeight - 4, 20, '#ffffff')
    box(x + cardWidth / 2 - 43, y + 12, 86, 46, 11, navy)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 31px "Segoe UI", sans-serif'
    ctx.fillText(piece.id, x + cardWidth / 2, y + 45)
    const [front, back] = await Promise.all([photo(piece.front, lang), photo(piece.back, lang)])
    const left = Math.round(x + cardWidth / 2 - face - 10)
    const right = left + face + 20
    drawFace(ctx, front, left, y + 68, face, lang)
    drawFace(ctx, back, right, y + 68, face, lang)
    ctx.fillStyle = teal
    ctx.font = '600 21px "Segoe UI", sans-serif'
    ctx.fillText(it ? 'Fronte' : 'Front', left + face / 2, y + cardHeight - 15)
    ctx.fillText(it ? 'Retro' : 'Back', right + face / 2, y + cardHeight - 15)
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) fail('png', lang)
  return blob
}

const strings = {
  en: {
    title: 'Help identify these pieces',
    intro: 'Each code is one piece. Name the games you recognize and leave the rest blank.',
    how: 'Download your replies and send the file back to the person who shared this page.',
    front: 'Front',
    back: 'Back',
    missing: 'No photo',
    game: 'Game title',
    copy: 'Copy',
    shelf: 'Shelf',
    note: 'Note',
    more: 'Copy, shelf and note',
    button: 'Download replies',
    offline: 'Nothing is sent automatically. Save your replies before closing this page.',
    needTitle: 'Add a game title for',
    count: 'Games suggested',
    empty: 'Enter at least one game title.',
    saved: 'Download requested. Send the JSON file back to the organizer.',
    badText: 'Remove unusual control characters from the fields for',
    again: 'Download again',
  },
  it: {
    title: 'A quali giochi appartengono?',
    intro:
      'Ogni sigla indica un solo pezzo. Scrivi i titoli dei giochi che riconosci e lascia in bianco gli altri.',
    how: 'Scarica le risposte e invia il file a chi ti ha passato questa pagina.',
    front: 'Fronte',
    back: 'Retro',
    missing: 'Nessuna foto',
    game: 'Titolo del gioco',
    copy: 'Copia',
    shelf: 'Scaffale',
    note: 'Nota',
    more: 'Copia, scaffale e nota',
    button: 'Scarica le risposte',
    offline: 'L’invio è manuale. Salva le risposte prima di chiudere la pagina.',
    needTitle: 'Inserisci il titolo del gioco per',
    count: 'Giochi suggeriti',
    empty: 'Scrivi almeno un titolo.',
    saved: 'Download richiesto. Invia il file JSON a chi ti ha chiesto aiuto.',
    badText: 'Rimuovi i caratteri di controllo dai campi di',
    again: 'Scarica di nuovo',
  },
}

const reviewStyle = `
* { box-sizing: border-box }
:root { color-scheme: light; font-family: "Segoe UI", system-ui, sans-serif; color: #142f3e; background: #f8f6ee; scroll-padding-bottom: 12rem }
body { margin: 0; min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column }
form { flex: 1; display: flex; flex-direction: column }
main { flex: 1 }
main,header,.bar { width: min(1120px, 92%); margin-inline: auto }
header,nav,.bar,.faces,.cols,.brand { display: flex; align-items: center }
header,.bar { justify-content: space-between; gap: .75rem; flex-wrap: wrap }
header { padding: 1.2rem 0; border-bottom: 1px solid #bdc9c8 }
.brand { font-size: 1.32rem; font-weight: 750; letter-spacing: -.05em; gap: .6rem }
.brand::before { content: ''; margin-right: .55rem; width: 1.1rem; height: 1.25rem; border-radius: .26rem; background: #125e55; box-shadow: .55rem -.23rem #e75b34 }
nav { gap: .3rem }
a { color: #125e55 }
button,input,textarea { font: inherit; color: inherit; border-radius: .55rem; border: 1px solid #819694; padding: .65rem .85rem }
button { cursor: pointer; font-weight: 650; color: #fff; background: #125e55; border-color: transparent; min-height: 44px }
button:hover { background: #0a463f }
nav button[aria-pressed=false] { color: #142f3e; background: transparent; border-color: #9aa8a6 }
button:focus-visible,summary:focus-visible,input:focus-visible,textarea:focus-visible,a:focus-visible { outline: 3px solid #ad431e; outline-offset: 3px }
h1 { margin: 1.8rem 0 .45rem; line-height: 1.04; font-size: clamp(2rem,4vw,3.8rem); max-width: 22ch; letter-spacing: -.045em; overflow-wrap: anywhere }
p { line-height: 1.5; margin: .25rem 0; text-wrap: pretty }
#batch { font-weight: 700; color: #125e55; margin: .8rem 0 1.1rem; overflow-wrap: anywhere }
.grid { display: grid; align-items: start; grid-template-columns: repeat(auto-fit,minmax(min(315px,100%),1fr)); gap: 1.1rem; margin: 1.6rem 0 2.2rem }
.grid:has(article:only-child) { max-width: 540px }
article { background: white; border: 1px solid #d4dcd7; padding: 1.15rem; border-radius: 1rem; min-width: 0 }
h2 { text-align: center; margin: 0 0 .9rem; font-size: 1.2rem }
h2 span { display: inline-block; color: white; background: #142f3e; border-radius: .45rem; padding: .28rem 1rem }
.faces,.cols { gap: .75rem; align-items: stretch }
.faces { margin-bottom: .35rem }
figure,.cols label { min-width: 0; flex: 1; margin: 0 }
figure { text-align: center }
img,.missing { width: 100%; aspect-ratio: 1; display: grid; place-items: center; object-fit: contain; background: #f2f3ef; border-radius: .75rem }
figcaption,summary,.missing { font-size: .9rem; color: #125e55 }
figcaption { margin-top: .35rem; font-weight: 600 }
summary { cursor: pointer; padding: .45rem 0; margin-top: .45rem; font-weight: 600 }
label { display: block; font-size: .95rem; font-weight: 600; padding-top: .65rem }
input,textarea { width: 100%; display: block; font-size: 1rem; margin-top: .35rem; background: white; font-weight: 400 }
textarea { min-height: 4.5rem; resize: vertical }
footer { position: sticky; bottom: 0; background: #fff; border-top: 1px solid #c8d0ca; padding: 1rem 0 calc(1rem + env(safe-area-inset-bottom)) }
.bar p { font-size: .9rem; color: #415961 }
#msg { font-weight: 700 }
#msg.error { color: #973a23 }
#again { margin-top: .5rem; display: inline-block }
[hidden] { display: none !important }
@media (max-width:680px) { footer { padding-top: .6rem } .bar { gap: .4rem } #save { width: 100% } .bar p { font-size: .85rem } }
@media (max-height:550px) { footer { position: static } }
`

// The review page has no external assets, storage, network calls or automatic
// submission. User-provided strings are never interpolated into this script.
const reviewLogic = String.raw`
const words = ${JSON.stringify(strings)};
const byId = id => document.getElementById(id);
const cards = [...document.querySelectorAll('article')];
const form = byId('answers');
const msg = byId('msg');
const link = byId('again');
let lang = document.documentElement.lang;
let fileURL = null;
const field = (card, key) => card.querySelector('[name="' + key + '"]');
function feedback(text, error = false) {
  msg.textContent = text;
  msg.classList.toggle('error', error);
}
function displayCount() {
  const count = cards.filter(el => field(el, 'game').value.trim()).length;
  feedback(words[lang].count + ' · ' + count + ' / ' + cards.length);
}
function language(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.title = 'PiecePair · ' + words[lang].title;
  document.querySelectorAll('[data-word]').forEach(node => {
    node.textContent = words[lang][node.dataset.word];
  });
  cards.forEach(card => {
    card.querySelectorAll('input,textarea').forEach(input => {
      input.setAttribute('aria-label', words[lang][input.name] + ' · ' + card.dataset.id);
    });
    card.querySelectorAll('img').forEach(image => {
      image.alt = card.dataset.id + ' · ' + image.nextElementSibling.textContent;
    });
  });
  document.querySelectorAll('[data-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  });
  if (fileURL) feedback(words[lang].saved);
  else displayCount();
}
function forgetFile() {
  if (fileURL) URL.revokeObjectURL(fileURL);
  fileURL = null;
  link.hidden = true;
  link.removeAttribute('href');
}
document.querySelectorAll('[data-lang]').forEach(button => {
  button.addEventListener('click', () => language(button.dataset.lang));
});
form.addEventListener('input', () => { forgetFile(); displayCount(); });
form.addEventListener('submit', event => {
  event.preventDefault();
  forgetFile();
  const replies = [];
  for (const card of cards) {
    const row = {pieceId: card.dataset.id};
    for (const key of ['game', 'copy', 'shelf', 'note']) {
      const input = field(card, key);
      const value = input.value.trim();
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
          || (key !== 'note' && /[\r\n\t]/.test(value)) || value.length > input.maxLength) {
        if (key !== 'game') card.querySelector('details').open = true;
        feedback(words[lang].badText + ' ' + row.pieceId + '.', true);
        input.focus();
        return;
      }
      row[key] = value;
    }
    if (!row.game && !row.copy && !row.shelf && !row.note) continue;
    if (!row.game) {
      feedback(words[lang].needTitle + ' ' + row.pieceId + '.', true);
      field(card, 'game').focus();
      return;
    }
    replies.push(row);
  }
  if (!replies.length) {
    feedback(words[lang].empty, true);
    field(cards[0], 'game').focus();
    return;
  }
  const batchId = form.dataset.batch;
  const data = { format: '${format}', version: ${version}, batchId, replies };
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  fileURL = URL.createObjectURL(blob);
  link.href = fileURL;
  link.download = 'piecepair-' + batchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) + '-replies.json';
  link.hidden = false;
  link.click();
  feedback(words[lang].saved);
});
language(lang);
`

const html = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  )

/** Offline, editable response page. Only the organizer can approve a return. */
export function makeReview(batch, lang = 'en') {
  lang = lang === 'it' ? 'it' : 'en'
  if (!validId(batch?.id)) fail('invalid', lang)
  const items = shareData(batch, lang)
  const say = (key) => `<span data-word="${key}">${html(strings[lang][key])}</span>`
  const face = (url, side) =>
    `<figure>${
      url ? `<img alt="" src="${url}">` : `<div class="missing">${say('missing')}</div>`
    }<figcaption>${say(side)}</figcaption></figure>`
  const input = (key) => `<label>${say(key)}<input name="${key}" maxlength="${limits[key]}"></label>`
  const cards = items
    .map(
      (p) => `
  <article data-id="${p.id}" aria-labelledby="heading-${p.id}">
    <h2 id="heading-${p.id}"><span>${p.id}</span></h2>
    <div class="faces">${face(p.front, 'front')}${face(p.back, 'back')}</div>
    ${input('game')}
    <details><summary>${say('more')}</summary>
      <div class="cols">${input('copy')}${input('shelf')}</div>
      <label>${say('note')}<textarea name="note" rows="2" maxlength="${limits.note}"></textarea></label>
    </details>
  </article>`,
    )
    .join('')
  const page = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>PiecePair · ${html(strings[lang].title)}</title>
<style>${reviewStyle}</style>
</head>
<body>
<header>
  <div class="brand">PiecePair</div>
  <nav aria-label="Language / Lingua">
    <button type="button" lang="en" aria-label="English" data-lang="en" aria-pressed="${lang === 'en'}">EN</button>
    <button type="button" lang="it" aria-label="Italiano" data-lang="it" aria-pressed="${lang === 'it'}">IT</button>
  </nav>
</header>
<form id="answers" data-batch="${html(batch.id)}" autocomplete="off">
  <main>
    <h1>${say('title')}</h1>
    <p id="batch">${html(batch.name)}</p>
    <p>${say('intro')}</p>
    <p>${say('how')}</p>
    <noscript>Enable JavaScript to save replies. / Attiva JavaScript per salvare le risposte.</noscript>
    <div class="grid">${cards}</div>
  </main>
  <footer>
    <div class="bar">
      <div><p role="status" id="msg"></p><p>${say('offline')}</p>
        <a id="again" hidden>${say('again')}</a></div>
      <button id="save" type="submit">${say('button')}</button>
    </div>
  </footer>
</form>
<script>${reviewLogic}<\/script>
</body></html>`
  return new Blob([page], { type: 'text/html;charset=utf-8' })
}
