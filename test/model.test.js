import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  newPiece,
  cells,
  addBatch,
  newBatch,
  newProject,
  batchOf,
  recordsOf,
  mergeReplies,
  parseProject,
  serialize,
  details,
  visibleBatch,
  portableName,
} from '../src/model.js'

// The parser checks headers before using any browser image decoders.
const png =
  'data:image/png;base64,' +
  Buffer.from('89504e470d0a1a0a0000000d494844520000012c0000012c0802000000', 'hex').toString('base64')
const box = details({ game: ' Moon & Tide ', shelf: ' B-1 ', copy: ' 02 ', note: ' Private ' })
const sample = () =>
  newBatch(
    'Friday',
    cells.map((id) => newPiece(id, png, null, ['B2', 'C1'].includes(id))),
  )
test('a real tray starts clean after the example and can retain later trays', () => {
  const ex = sample(),
    one = sample(),
    two = sample()
  ex.pieces[5].confirmed = box
  const p = addBatch(newProject(ex, true), one)
  assert.equal(p.demo, false)
  assert.deepEqual(recordsOf(p), [])
  one.pieces[5].confirmed = box
  const next = addBatch(p, two)
  assert.equal(batchOf(next), two)
  assert.equal(next.batches.length, 2)
  assert.equal(recordsOf(next)[0].game, 'Moon & Tide')
  assert.equal(recordsOf(next, one.pieces[5]).length, 0)
})
test('replies are deduplicated and never replace a confirmation', () => {
  const batch = sample(),
    b2 = batch.pieces[5]
  b2.confirmed = box
  const proposal = { ...box, game: 'An alternative', pieceId: 'B2' }
  assert.equal(mergeReplies(batch, [proposal, proposal]), 1)
  assert.equal(mergeReplies(batch, [proposal]), 0)
  assert.equal(mergeReplies(batch, [{ ...proposal, pieceId: 'D1' }]), 0)
  assert.equal(b2.confirmed, box)
  assert.equal(b2.replies.length, 1)
  assert.equal(b2.replies[0].game, proposal.game)
})
test('open-only selection leaves the source intact', () => {
  const batch = sample()
  batch.pieces[5].confirmed = box
  const selected = visibleBatch(batch, true)
  assert.deepEqual(
    selected.pieces.filter((p) => p.visible).map((p) => p.id),
    ['C1'],
  )
  assert(batch.pieces[5].visible)
  assert.equal(visibleBatch(batch, false).pieces.filter((p) => p.visible).length, 2)
})
test('project backups preserve unicode, hidden crops and front-only entries', () => {
  const batch = sample()
  batch.name = 'Caffè • 週末'
  batch.pieces[5].confirmed = box
  mergeReplies(batch, [{ ...box, pieceId: 'C1' }])
  const p = newProject(batch)
  assert.deepEqual(parseProject(serialize(p)), p)
  assert.equal(box.shelf, 'B-1')
  assert.equal(portableName('Caffè / Tuesday'), 'Caffe-Tuesday')
  assert.equal(portableName('週末'), 'tray')
})
test('incomplete or inconsistent projects are not restored over the workspace', () => {
  for (const change of [
    (p) => {
      p.active = 'missing'
    },
    (p) => {
      p.batches.push(p.batches[0])
    },
    (p) => {
      p.batches[0].pieces.pop()
    },
    (p) => {
      p.batches[0].pieces[0].id = 'B2'
    },
    (p) => {
      p.batches[0].pieces[5].front = null
    },
    (p) => {
      p.batches[0].pieces[0].confirmed = box
    },
    (p) => {
      p.batches[0].pieces[5].replies = [{ game: '  ' }]
    },
    (p) => {
      p.batches[0].pieces[5].front = 'unreadable image'
    },
    (p) => {
      p.batches[0].pieces[5].front = 'data:image/png;base64,eGFiYw=='
    },
    (p) => {
      p.batches[0].name = 'x'.repeat(81)
    },
    (p) => {
      p.version = 0
    },
  ]) {
    const p = newProject(sample())
    change(p)
    assert.throws(() => parseProject(serialize(p)))
  }
})
