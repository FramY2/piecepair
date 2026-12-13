# PiecePair

**A lost-and-found board for tabletop games.** Take a photo of loose pieces, flip them in place and take another. A moon on one side and a sunset on the other stay together as **B2**.

PiecePair runs locally in one HTML file, even with no internet connection. Start with an empty library. Each time you check a piece and confirm its box, the photos become a reference for the next shift.

**[Download the offline app](https://github.com/FramY2/piecepair/releases/download/v0.1.0/PiecePair.html)** · [Get the complete kit](https://github.com/FramY2/piecepair/releases/download/v0.1.0/PiecePair-0.1.0-kit.zip) · [Watch the 26-second demo](https://github.com/FramY2/piecepair/releases/download/v0.1.0/PiecePair-X-EN.mp4)

[Printable mat, English and Italian](docs/print-mat.pdf) · [Practice pieces](docs/practice-tokens.pdf) · [Guida in italiano](docs/guida-it.md) · [Matching and limits](docs/matching.md)

![PiecePair showing both sides of piece B2 and a proposed return to Moon Market on shelf 07](docs/workspace.png)

## Try the example

Open **PiecePair.html** from the portable kit in a current desktop browser. If you have the source tree, [build the file](#build-and-check) first. Use **IT** at the top to switch languages.

- **B2** has a previous match. Compare both sides and choose **Confirm return**. You can undo it.
- **C1** appears in two copies of the same game. Both shelves are shown. Check the physical boxes before picking one.
- **A3** has no close reference. Enter the game yourself or ask another player.

The example uses original illustrations and fictional games. Practice data stays separate from your own trays. **New tray → Try sample photos** lets you try alignment and pairing in a temporary library. **How it works** also has the two sample JPEGs, which you can load manually like camera photos.

## Use it at the table

1. Print one page of the [A4 mat](docs/print-mat.pdf) at 100%. The ruler should be 30 mm. Keep A1 at the top left. Place up to 16 flat pieces, one per square, no wider than 34 mm. Center each piece and leave its code clear.
2. Take a straight overhead photo in even light. Include all four black squares. Flip the pieces **without moving them to different cells**. Photograph the backs with the mat still upright.
3. Choose **New tray**, give it a name and add the fronts. Check the four handles. Drag each one to the center of the corresponding black square, or use the arrow keys. Shift plus an arrow moves farther. Repeat for the backs if available.
4. Choose **Review pieces**. Select missed pieces and deselect empty cells. Verify the pairings before starting. If pieces moved, retake the photo or use a front-only tray.
5. Check each suggestion against the physical box. Add the title, shelf and copy when you know them. The title alone is required. An identical piece may fit several boxes. Leave uncertain pairs unsorted.
6. Use **Library** to search prior confirmations and revisit a tray. **Project → Save project** exports all trays. Save a copy before moving to another device or clearing the browser.

No tokens handy? Print the [practice sheet](docs/practice-tokens.pdf) on one side. Cut the twelve double-width strips and fold each with the designs facing out. The letters and numbers beside the strips match the sample layout.

## Ask another player

**Share & export** lets you choose unsorted pieces only. Nothing is sent automatically.

| File | What travels with it |
| --- | --- |
| Picture, PNG | Tray name, codes and selected pairs. Useful in a group chat. |
| Review form, HTML | Selected crops, tray name, ID and codes. A player opens it offline, enters suggestions and downloads a reply file. |
| Replies, JSON | Suggested details for a specific tray. Open the original tray and use **Import replies**. Confirmations remain yours to make. |
| Private inventory, CSV | All visible pieces in the tray, including confirmed details and private notes. |
| Private project, JSON | All trays, cropped images including hidden cells, suggestions and confirmations. |

Review the tray name and cropped images before sharing. A browser or mail service may restrict HTML attachments. In that case, share the picture and enter replies by hand.

## What stays on the device

The offline editor contains its own code, fonts, artwork and printable mat. No account, external API or network request is needed. It saves the active real workspace in IndexedDB when the browser permits it. The status at the bottom tells you whether a save succeeded. A private window, a moved HTML file, browser cleanup or a different browser may make this storage unavailable. The project backup is the portable copy. Full camera images are used for alignment in memory. Saved projects contain the cropped faces.

## Limits

PiecePair searches **your previous confirmations**. It does not identify a game from a global image database. Both faces help, but repeated symbols, identical copies, white pieces on light paper, glare, severe tilt and shadows can still mislead it. The 4 × 4 mat and stable positions do the pairing. Check those positions by hand. This version accepts JPEG, PNG, WebP and browser-supported AVIF. Convert HEIC first. The import limit is 36 MiB per photo and 64 MiB per project. Back up a large library before starting another.

The offline workflow has been tested with Chromium and Firefox, including a narrow mobile viewport. Camera and printer conditions were simulated. Field reports with real tabletop lighting are welcome.

## Build and check

Use Node.js 22.14 or newer and npm. The generated editor has no runtime dependencies.

```sh
npm ci
npm run build
npm test
npx playwright install chromium firefox
npm run e2e
npm run check:a11y
```

Open `dist/PiecePair.html` directly from disk. For an optional end-to-end rehearsal using the actual PDFs, put Poppler's `pdftoppm` on your PATH and run `npm run check:print`. [Development notes](CONTRIBUTING.md) cover the printable assets and test fixtures.

## License

MIT for the application, illustrations and printable materials. DM Sans and Fraunces are embedded under the SIL Open Font License. Font notices are included in the generated file. See [LICENSE](LICENSE) and [THIRD_PARTY.md](THIRD_PARTY.md).
