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

## Build and verify the portable kit

Use a clean checkout with Python 3.9+ (standard library), Node and both Playwright browsers as above. Install Poppler's `pdftotext` and `pdftoppm` on PATH (`poppler-utils` on Ubuntu). From the repository root after `npm ci`, run

```sh
npm run build
npm run art
python3 scripts/check-kit.py
```

The last command creates and tests `dist/PiecePair-0.1.0-kit.zip`. Its version comes from `package.json` and must match the README download link. The eight files sit at the archive root.

| Input directory | Files |
| --- | --- |
| `dist/` | `PiecePair.html`, `sample-front.jpg`, `sample-back.jpg` |
| `docs/` | `START-HERE.txt`, `print-mat.pdf`, `practice-tokens.pdf` |
| Repository root | `LICENSE`, `THIRD_PARTY.md` |

The art step supplies the two JPEGs. Use the checked-in PDFs for packaging. There is no need to regenerate them. Fixed entry order, timestamps, permissions and uncompressed storage give identical ZIP bytes for identical inputs. The command refuses to overwrite a ZIP. Run `python3 scripts/check-kit.py --verify` to recheck the existing archive against those inputs. Only use an archive that passes all checks.

The test checks the entry list, extracts into a new temporary directory, compares each file with its input and compares the ZIP with a second assembly. Chromium and Firefox open the extracted HTML from disk with networking disabled. Both language settings must download a byte-identical copy of the extracted bilingual mat. The test checks page order, the B2 and C1 examples and both extracted JPEGs. The print rehearsal checks the extracted PDFs against the matching code and imports the simulated front and back photographs into the extracted HTML. Both browsers must recover the same twelve pairs in English and Italian. CI runs these steps locally without publishing the archive.
