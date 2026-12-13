# From a photograph to a shelf

## Pairing is positional

The four black squares mark the corners of a 184 mm square on A4 paper. The editor looks for compact dark marks and checks whether the expected grid lines support that geometry. It can fall back to regular lines or an estimate based on page proportions. The handles are always editable. Keep the mat upright and review the alignment separately for each side.

A projective transform maps each 4 × 4 cell into image space. The editor samples the central 84% into a 300 × 300 JPEG, estimates the paper color from the corners and suppresses small traces of the printed label. A cell initially counts as occupied if either picture contains enough foreground. You decide which cells to keep. A1 on the front and A1 on the back are one physical object. The importer cannot tell when someone swaps pieces between cells.

## The library grows from returns

A confirmed return links photographs to a game title, with optional shelf, copy and note. A suggestion or an imported reply does not create a reference. Undoing a return removes that reference. A private note never follows a visual suggestion into another tray.

Each usable face is normalized to a small raster. Local estimates of the paper color, the foreground silhouette, average color and a polar sample of the printing help compare pieces of different sizes and orientations. Rotation corresponds to shifting the angle bins. Outline and printing are tested at the same rotation. The comparison considers both possible ways of pairing the two faces, so a flipped piece can still match.

The heuristics in [match.js](../src/match.js) penalize single-face matches and reject large discrepancies on either side. Suggestions for the same title, shelf and copy are grouped. Up to four destinations are shown. A close score is not a probability or proof of ownership. Several plausible destinations require a choice. Every return requires a person to confirm.

## What can go wrong

- A cropped corner, lens distortion, glare or a steep camera angle can shift a whole row. Realign the corners or retake the photo.
- A glossy, pale or translucent piece can blend into the paper. Toggle missed squares before saving.
- A very small symbol, two matching copies or a component absent from the library can produce a convincing but incorrect suggestion.
- A perfectly generic cube may be impossible to identify. Keep it unsorted until you can check the boxes.
- Stable positions matter more than lighting. If you cannot preserve the positions, use one face instead of an unreliable pair.

## Rehearsal

The test suite includes rotated and offset graphics, single-sided pieces, competing copies, exchanged front and back faces, empty cells, and a later tray using previous confirmations. The optional [print test](../scripts/check-print.mjs) renders both PDF pages, places both sides of the twelve paper pieces on the printed mat in memory, applies tilt, uneven light and JPEG compression, and passes the results through the same grid and matching modules. It checks for twelve occupied cells, one known pair, an ambiguous pair and a piece without a reference.

These are controlled examples. We have no measured accuracy for a real café. Start with a batch whose correct destinations are known to a second person. Measure total sorting time including photo setup, incorrect returns and unresolved pieces. Compare against an annotated photo before investing in a large reference library.
