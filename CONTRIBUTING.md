# Working on PiecePair

The editor is a static application. There is no backend to configure.

1. Install Node.js 22.14 or newer and run `npm ci`.
2. Run `npx playwright install chromium firefox` once for the browser checks.
3. Run `npm run build` and open `dist/PiecePair.html` from disk.
4. Run `npm run check` for the build, unit tests and offline workflows. `npm run check:a11y` exercises both languages with axe-core. These checks complement manual keyboard and screen-reader testing.

The browser checks use temporary profiles and exported files in Playwright’s temporary directories. Test fixtures use original artwork, no accounts or customer photos. For a useful report, describe the browser, language, whether a second photo was present, the cell and the expected outcome. An example made with the supplied paper pieces is ideal. Never attach a library backup or an unreviewed private inventory to a public issue.

## Entry points

| Module | Responsibility |
| --- | --- |
| `src/app.js`, `ui.js`, `styles.css` | EN/IT workspace, review, library and dialogs |
| `src/importer.js`, `grid.js` | Image decoding, four-corner alignment, rectification and occupancy |
| `src/match.js` | Two-sided visual comparison and abstention |
| `src/model.js`, `storage.js` | Project schema, confirmed records, local persistence |
| `src/exchange.js` | Offline review, reply validation, PNG and CSV |
| `src/art.js` | Original sample pieces, generated mats and example workspace |

Preserve the distinction between suggestions and confirmations, keep hidden cells out of shared output, and check both languages. The release HTML should work directly from a local file with the network disconnected.

## Printable assets

The PDFs are already included. To reproduce them, run `npm run art` to generate the original illustrations and sample JPEGs in `dist`. Then run `python scripts/print-materials.py` with ReportLab, pypdf and pdfplumber installed. Run the editor build again to embed the updated mat. The editor does not require Python.

With Poppler’s `pdftoppm` available, run `npm run check:print` to exercise the final documents in both browsers. Review actual prints before changing the marker size or cell geometry.
