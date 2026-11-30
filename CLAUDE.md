# Gingerbread

Project Gingerbread. Follows the shared conventions in `../CLAUDE.md`. This folder is the root of `chalantpowered/Zero`.

## Layout

- `Platform/Zero/` all source, flat:
  - `Launcher.html` page and styles
  - `Frontend.js` cover, progress bar, error card, journal, page handoff
  - `Backend.js` manifest, signature check, resumable download, checksum, offline store
  - `Config.js` repo, mirrors, timeouts, progress phases, public key
  - `Publish.js` writes and signs `Latest.json`
  - `Bundle.js` inlines the scripts into one portable file
- `Platform/Releases/YY/MM/N/` shipped builds, `Zero.html` lives here
- `Platform/SDK/` tests
- `Platform/Dist/` bundled `Launcher.html`, ignored by git
- `Latest.json` signed manifest of the newest release
- `Docs/Overview.md` the full manual

## Releases

- Path is year, month, version: `Platform/Releases/26/11/1/Zero.html`.
- Version counts within the month and restarts at 1 when the month changes. Next in November is `26/11/2`; December starts at `26/12/1`.
- The year works the same way: January restarts at `27/01/1`.
- Year and month are two digits (`26`, `11`). Version is a plain number (`1`, `2`, `10`).
- A release folder is immutable once published. Fix forward with the next version.

## Shipping a release

1. Put the build in `Platform/Releases/YY/MM/N/Zero.html`.
2. `node Platform/Zero/Publish.js Sign` rewrites and signs `Latest.json`.
3. Commit and push. Launcher picks it up on its next start.

The signing key is `~/.zero/Signing.json` (override with `ZEROKEY`). It never goes in the repo. The matching public key is `PublicKey` in `Config.js`. Losing the key means issuing a new one and re-shipping Launcher.

## Commands

- Test: `node --test Platform/SDK/Backend.js`
- Bundle: `node Platform/Zero/Bundle.js` writes `Platform/Dist/Launcher.html`

## Launcher rules

- Every byte that runs is verified: signed manifest, then SHA-256 of the file. Mirrors are safe only because of this; never weaken it.
- The manifest is never older than the saved copy. No rollbacks.
- Progress is real. The bar moves only on actual phase or byte progress and never goes backwards.
- Nothing is saved to the offline store until it passes verification.

## Rules

- Vanilla JS only.
- Every file and folder name is one word, PascalCase.
- No comments. Variables are PascalWords.
- Source stays flat in `Platform/Zero/`, no feature subfolders.
