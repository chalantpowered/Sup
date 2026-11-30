# Gingerbread

Gingerbread ships Zero. Launcher is a single HTML file that fetches the latest Zero from `chalantpowered/Zero`, verifies it, and opens it.

## How Launcher starts

1. Read the saved copy from IndexedDB.
2. Fetch `Latest.json` (Raw GitHub first, then two jsDelivr mirrors, three rounds with backoff).
3. Verify the manifest's ECDSA P-256 signature against the public key in `Config.js`, and validate every field.
4. Ignore the manifest if it is older than the saved copy.
5. If the saved copy already matches the manifest hash, re-verify it and open it. Otherwise download the release.
6. The download streams into a preallocated buffer sized from the signed manifest. A dropped connection resumes on the next mirror from the same byte with a Range request. A stalled stream is cut after 15 seconds. Anything longer than the manifest says is refused.
7. Check SHA-256. If a resumed download fails the check it restarts once without ranges. A mismatch is never opened and never saved.
8. Save to IndexedDB, then replace the page with the release.
9. With no network, the saved copy opens if it still verifies.

## Progress bar

The bar shows real progress across the whole start: check 0 to 4%, download 4 to 92% by bytes received, verify 92 to 96%, save 96 to 99%, then 100% as the page opens. It never moves backwards.

## Files

- `Platform/Zero/Launcher.html`, `Frontend.js`, `Backend.js`, `Config.js`, `Publish.js`, `Bundle.js`
- `Platform/Releases/26/11/1/Zero.html`
- `Platform/SDK/Backend.js` tests
- `Latest.json` signed manifest

## Publishing

`node Platform/Zero/Publish.js Keygen` makes the signing key once. `node Platform/Zero/Publish.js Sign` signs the newest release into `Latest.json`.

## Not done yet

- Final logo and meta text on the cover.
- Real fullscreen. The browser only allows it after a click or key press.
- `chalantpowered/Zero` must exist and be public for Launcher to reach it.
