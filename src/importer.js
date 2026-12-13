import { locateGrid, extractGrid, validCorners, gridGuides } from './grid.js'
import { cells, newBatch, newPiece } from './model.js'
import { sampleMat } from './art.js'
import { $, esc, btn, ico, show, dialogHead, fileDialog, download } from './ui.js'

export async function decodePhoto(file) {
  if (file.size > 36 * 1024 * 1024 || !/^image\/(?:png|jpeg|webp|avif)$/i.test(file.type))
    throw Error('format')
  const url = URL.createObjectURL(file)
  const im = new Image()
  try {
    im.src = url
    await im.decode()
    if (!im.naturalWidth || Math.min(im.naturalWidth, im.naturalHeight) < 140) throw Error('size')
    const ratio = Math.min(1, 2700 / Math.max(im.naturalWidth, im.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(im.naturalWidth * ratio)
    c.height = Math.round(im.naturalHeight * ratio)
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(im, 0, 0, c.width, c.height)
    return c
  } finally {
    URL.revokeObjectURL(url)
  }
}

const imgTypes = 'image/jpeg,image/png,image/webp,image/avif'
function preview(c) {
  const out = document.createElement('canvas')
  out.width = 400
  out.height = Math.round((out.width * c.height) / c.width)
  out.getContext('2d').drawImage(c, 0, 0, out.width, out.height)
  return out.toDataURL('image/jpeg', 0.84)
}
function rotate(c) {
  const d = document.createElement('canvas')
  d.width = c.height
  d.height = c.width
  const ctx = d.getContext('2d')
  ctx.translate(d.width, 0)
  ctx.rotate(Math.PI / 2)
  ctx.drawImage(c, 0, 0)
  return d
}

export function makeImporter({ t, accept, firstReal, fresh }) {
  let draft = null,
    editing = null,
    serial = 0
  const label = (side) => (side === 'front' ? t('Fronts', 'Fronte') : t('Backs', 'Retro'))
  const head = (text, exit) => dialogHead(text, t('Close', 'Chiudi'), exit)
  const back = () => btn('photos', t('Back to photos', 'Torna alle foto'), 'left')
  const name = () => {
    if ($('#tray-name')) draft.name = $('#tray-name').value.trim()
  }
  function start() {
    draft = { name: '', front: null, back: null, selected: null, practice: false }
    pictures()
  }
  function stop() {
    serial++
    draft = null
    editing = null
  }
  function sideCard(side) {
    const data = draft[side]
    const sub =
      side === 'front'
        ? t('One piece per square', 'Un pezzo per casella')
        : t('Flip each piece in place', 'Gira ogni pezzo sul posto')
    const title = label(side) + (side === 'back' ? ' · ' + t('optional', 'facoltativo') : '')
    return (
      '<div class="drop" data-drop="' +
      side +
      '"><b>' +
      title +
      '</b>' +
      (data
        ? '<button type="button" class="photo-thumb" data-act="adjust-' +
          side +
          '"><img src="' +
          data.thumb +
          '" alt="' +
          title +
          '"><span>' +
          ico('crop') +
          t('Adjust corners', 'Regola angoli') +
          '</span></button><div class="row-sm">' +
          btn('pick-' + side, t('Replace', 'Sostituisci'), 'camera', 'text') +
          btn('remove-' + side, t('Remove', 'Rimuovi'), 'close', 'text') +
          '</div>'
        : '<button type="button" data-act="pick-' +
          side +
          '" class="drop-zone">' +
          ico('camera', 28) +
          '<strong>' +
          t('Add photo', 'Aggiungi foto') +
          '</strong><span>' +
          sub +
          '</span></button>') +
      '</div>'
    )
  }
  function pictures() {
    draft.practice = !!(draft.front?.practice || draft.back?.practice)
    editing = null
    show(
      head(fresh() ? t('New library', 'Nuovo archivio') : t('New tray', 'Nuovo vassoio')) +
        '<p class="lead">' +
        t(
          'Photograph the 4 × 4 mat from above. Keep A1 at the top left and all four black squares in view.',
          'Fotografa la griglia 4 × 4 dall’alto. Tieni A1 in alto a sinistra e inquadra i quattro quadratini neri.',
        ) +
        '</p>' +
        '<div class="row-sm intro-actions">' +
        btn('print', t('Download A4 mat', 'Scarica griglia A4'), 'print', 'soft') +
        (!draft.front && !draft.back
          ? btn('try-photos', t('Try sample photos', 'Prova foto di esempio'), 'dot', 'text')
          : '') +
        '</div>' +
        '<label class="field">' +
        t('Tray name', 'Nome del vassoio') +
        '<input autocomplete="off" id="tray-name" maxlength="80" placeholder="' +
        t('e.g. Sunday afternoon', 'es. Domenica pomeriggio') +
        '" value="' +
        esc(draft.name) +
        '"></label>' +
        '<div class="photo-grid">' +
        sideCard('front') +
        sideCard('back') +
        '</div>' +
        '<p class="hint">' +
        t(
          'Drop a JPG, PNG, WebP or AVIF into either area. Your photos stay on this device.',
          'Trascina un file JPG, PNG, WebP o AVIF. Le foto restano sul dispositivo.',
        ) +
        '</p>' +
        (draft.practice
          ? '<p class="hint">' +
            t(
              'Practice photos use a temporary example library.',
              'Le foto di prova usano un archivio di esempio temporaneo.',
            ) +
            '</p>'
          : fresh()
            ? '<p class="hint">' +
              t(
                'This tray will begin a new library. You can back up your current library before switching.',
                'Il vassoio inizierà un nuovo archivio. Potrai salvare l’archivio attuale prima di sostituirlo.',
              ) +
              '</p>'
            : firstReal()
              ? '<p class="hint">' +
                t(
                  'Your first tray starts a clean library. The example stays separate.',
                  'Il primo vassoio crea un archivio vuoto. L’esempio resta separato.',
                ) +
                '</p>'
              : '') +
        '<div class="modal-foot">' +
        btn('cancel-import', t('Cancel', 'Annulla'), '', 'plain') +
        btn(
          'review-crops',
          t('Review pieces', 'Controlla i pezzi'),
          'next',
          'primary',
          draft.front ? '' : 'disabled',
        ) +
        '</div>',
      'wide',
    )
    for (const drop of document.querySelectorAll('[data-drop]')) {
      drop.ondragover = (e) => {
        e.preventDefault()
        drop.classList.add('over')
      }
      drop.ondragleave = () => drop.classList.remove('over')
      drop.ondrop = (e) => {
        e.preventDefault()
        drop.classList.remove('over')
        if (e.dataTransfer.files[0]) load(drop.dataset.drop, e.dataTransfer.files[0])
      }
    }
  }
  async function load(side, file) {
    const n = ++serial
    name()
    try {
      const photo = await decodePhoto(file)
      if (n !== serial || !draft || !$('#tray-name')) return
      name()
      adjust(side, { photo, corners: locateGrid(photo) })
    } catch {
      if (n === serial)
        error(
          t(
            'Use a JPG, PNG, WebP or AVIF, at least 140 px wide and under 36 MB.',
            'Usa un file JPG, PNG, WebP o AVIF di almeno 140 px e sotto i 36 MB.',
          ),
        )
    }
  }
  function error(message) {
    let el = $('#dialog .error')
    if (!el) {
      el = document.createElement('p')
      el.setAttribute('role', 'alert')
      el.className = 'error'
      const f = $('#dialog .modal-foot')
      if (f) f.before(el)
      else $('#dialog').append(el)
    }
    el.textContent = message
    el.scrollIntoView({ block: 'nearest' })
  }
  function filled(data) {
    const crops = extractGrid(data.photo, data.corners)
    return { ...data, crops, thumb: preview(data.photo) }
  }
  function adjust(side, data) {
    editing = {
      side,
      practice: !!data.practice,
      photo: data.photo,
      corners: data.corners.map((p) => ({ ...p })),
    }
    const labels = [
      t('Top left', 'Alto a sinistra'),
      t('Top right', 'Alto a destra'),
      t('Bottom right', 'Basso a destra'),
      t('Bottom left', 'Basso a sinistra'),
    ]
    show(
      head(t('Align the mat', 'Allinea la griglia') + ' · ' + label(side), 'photos') +
        '<p class="lead">' +
        t(
          'Move the four handles to the centers of the black squares. Use the arrow keys for fine adjustments.',
          'Sposta i quattro punti al centro dei quadratini neri. Usa le frecce per regolazioni precise.',
        ) +
        '</p>' +
        '<div class="crop-wrap"><div id="crop-box"><svg id="crop-lines" aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 1000 1000"></svg>' +
        labels
          .map(
            (a, i) =>
              '<button class="grab" type="button" aria-label="' +
              a +
              '" data-corner="' +
              i +
              '">' +
              cells[[0, 3, 15, 12][i]] +
              '</button>',
          )
          .join('') +
        '</div></div><div class="row-sm adjust-actions">' +
        btn('rotate', t('Rotate', 'Ruota'), 'rotate', 'text') +
        btn('detect', t('Locate grid', 'Trova griglia'), 'crop', 'text') +
        btn('full', t('Full image', 'Foto intera'), 'expand', 'text') +
        '</div><div class="modal-foot">' +
        back() +
        btn('accept-side', t('Use photo', 'Usa foto'), 'check', 'primary') +
        '</div>',
      'wide calibrate',
    )
    const area = $('#crop-box')
    area.prepend(editing.photo)
    const draw = () => {
      const { photo, corners } = editing
      const w = photo.width,
        h = photo.height
      area.style.aspectRatio = w + ' / ' + h
      area.style.width = 'min(100%, ' + (w / h) * 49 + 'dvh)'
      const P = corners.map((p) => ({ x: (p.x / w) * 1000, y: (p.y / h) * 1000 }))
      const d = P.map((p) => [p.x, p.y].join(',')).join(' ')
      const ok = validCorners(corners, w, h)
      const grid = ok
        ? gridGuides(P)
            .map(([a, b]) => 'M' + a.join(' ') + 'L' + b.join(' '))
            .join('')
        : ''
      $('#crop-lines').innerHTML =
        '<path fill-rule="evenodd" fill="#16292a70" d="M0 0H1000V1000H0Z M' +
        d +
        'Z"/><polygon points="' +
        d +
        '" stroke="' +
        (ok ? '#ff7b32' : '#c32222') +
        '" stroke-width="2.4" vector-effect="non-scaling-stroke" fill="none"/><path d="' +
        grid +
        '" stroke="#ee5e29" stroke-dasharray="4 4" vector-effect="non-scaling-stroke" fill="none"/>'
      $('[data-act="accept-side"]').disabled = !ok
      for (const [i, p] of P.entries()) {
        const handle = $('[data-corner="' + i + '"]')
        handle.style.left = p.x / 10 + '%'
        handle.style.top = p.y / 10 + '%'
      }
    }
    for (const [i, node] of [...area.querySelectorAll('.grab')].entries()) {
      const move = (x, y) => {
        const { photo, corners } = editing
        corners[i] = {
          x: Math.max(0, Math.min(photo.width - 1, x)),
          y: Math.max(0, Math.min(photo.height - 1, y)),
        }
        draw()
      }
      node.onpointerdown = (e) => {
        e.preventDefault()
        node.setPointerCapture(e.pointerId)
      }
      node.onpointermove = (e) => {
        if (!node.hasPointerCapture(e.pointerId)) return
        const rect = area.getBoundingClientRect()
        move(
          ((e.clientX - rect.x) / rect.width) * editing.photo.width,
          ((e.clientY - rect.y) / rect.height) * editing.photo.height,
        )
      }
      node.onkeydown = (e) => {
        const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
        if (!dir) return
        e.preventDefault()
        const p = editing.corners[i],
          step = e.shiftKey ? 10 : 1
        move(p.x + step * dir[0], p.y + step * dir[1])
      }
    }
    draw()
    editing.redraw = draw
  }

  function review() {
    name()
    if (!draft.front) return
    if (!draft.name)
      draft.name = t('Tray ', 'Vassoio ') + new Date().toLocaleDateString(t('en-GB', 'it-IT'))
    if (!draft.selected)
      draft.selected = draft.front.crops.map((x, i) => !!(x.occupied || draft.back?.crops[i].occupied))
    show(
      head(t('Check the pairs', 'Controlla le coppie'), 'photos') +
        '<p class="lead">' +
        t(
          'Select every occupied square. Check that the two sides show the same piece. You can realign either photo before continuing.',
          'Seleziona le caselle occupate. Verifica che le due facce siano del medesimo pezzo. Puoi ancora riallineare le foto.',
        ) +
        '</p>' +
        '<div class="review-grid">' +
        cells
          .map((id, i) => {
            const front = draft.front.crops[i],
              back = draft.back?.crops[i]
            return (
              '<button type="button" class="crop-pair" data-toggle="' +
              i +
              '" aria-pressed="' +
              draft.selected[i] +
              '"><b>' +
              id +
              '</b>' +
              ico('check', 15) +
              '<span><img src="' +
              front.image +
              '" alt="' +
              label('front') +
              '">' +
              (back ? '<img src="' + back.image + '" alt="' + label('back') + '">' : '') +
              '</span></button>'
            )
          })
          .join('') +
        '</div><div class="modal-foot">' +
        back() +
        btn('add-batch', '', 'check', 'primary') +
        '</div>',
      'wide',
    )
    const update = () => {
      const count = draft.selected.filter(Boolean).length
      const ok = $('[data-act="add-batch"]')
      ok.disabled = !count
      ok.innerHTML = ico('check') + '<span>' + t('Start sorting', 'Inizia') + ' (' + count + ')</span>'
    }
    for (const node of document.querySelectorAll('[data-toggle]')) {
      node.onclick = () => {
        const i = +node.dataset.toggle
        draft.selected[i] = !draft.selected[i]
        node.setAttribute('aria-pressed', draft.selected[i])
        update()
      }
    }
    update()
  }
  function handle(action) {
    if (!draft) return false
    const [verb, side] = action.split('-')
    if (['front', 'back'].includes(side)) {
      name()
      if (verb === 'pick') fileDialog(imgTypes, (f) => load(side, f))
      else if (verb === 'adjust') adjust(side, draft[side])
      else if (verb === 'remove') {
        draft[side] = null
        draft.selected = null
        pictures()
      }
      return true
    }
    switch (action) {
      case 'photos':
        pictures()
        break
      case 'try-photos': {
        name()
        for (const [which, isBack] of [
          ['front', false],
          ['back', true],
        ]) {
          const photo = sampleMat(isBack)
          draft[which] = filled({ photo, corners: locateGrid(photo), practice: true })
        }
        draft.practice = true
        draft.name ||= t('Practice tray', 'Vassoio di prova')
        draft.selected = null
        pictures()
        break
      }
      case 'rotate': {
        const photo = rotate(editing.photo)
        adjust(editing.side, { photo, corners: locateGrid(photo), practice: editing.practice })
        break
      }
      case 'detect':
        editing.corners = locateGrid(editing.photo)
        editing.redraw()
        break
      case 'full': {
        const w = editing.photo.width - 1,
          h = editing.photo.height - 1
        editing.corners = [
          { x: 0, y: 0 },
          { x: w, y: 0 },
          { x: w, y: h },
          { x: 0, y: h },
        ]
        editing.redraw()
        break
      }
      case 'accept-side': {
        try {
          draft[editing.side] = filled({
            photo: editing.photo,
            corners: editing.corners,
            practice: editing.practice,
          })
          draft.selected = null
          pictures()
        } catch {
          error(
            t(
              'Check the corners. The grid needs four distinct sides.',
              'Controlla gli angoli. I lati devono essere distinti.',
            ),
          )
        }
        break
      }
      case 'review-crops':
        review()
        break
      case 'add-batch': {
        const pieces = cells.map((id, i) =>
          newPiece(id, draft.front.crops[i].image, draft.back?.crops[i]?.image ?? null, draft.selected[i]),
        )
        if (!pieces.some((p) => p.visible)) return true
        const batch = newBatch(draft.name, pieces)
        accept(batch, draft.practice)
        break
      }
      default:
        return false
    }
    return true
  }
  function cancel() {
    if (!draft) return false
    if (editing || $('.review-grid')) {
      pictures()
      return true
    }
    return false
  }
  return { start, stop, handle, cancel }
}
export function downloadSample(side) {
  sampleMat(side === 'back').toBlob((b) => download(b, 'PiecePair-' + side + '.jpg'), 'image/jpeg', 0.92)
}
