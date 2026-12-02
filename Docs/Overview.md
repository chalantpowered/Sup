# Gingerbread

Gingerbread ships **Sup** (the name for now; it lives in `Product` in `Config.js`). Launcher is a single HTML file that fetches the latest Sup from `chalantpowered/Sup`, verifies it, and opens it. The goal is one foundation that can later become many products, so the product name, the release file name and the cover text all follow that one setting.

## How Launcher starts

1. Read the saved copy from IndexedDB.
2. Fetch `Latest.json` (Raw GitHub first, then two jsDelivr mirrors, three rounds with backoff).
3. Verify the manifest's ECDSA P-256 signature against the public key in `Config.js`, and validate every field.
4. Ignore the manifest if it is older than the saved copy.
5. If the saved copy already matches the manifest hash, re-verify it and open it. Otherwise download the release.
6. The download streams into a preallocated buffer sized from the signed manifest. A dropped connection resumes on the next mirror from the same byte with a Range request. A stalled stream is cut after 15 seconds. Anything longer than the manifest says is refused.
7. Check SHA-256. If a resumed download fails the check it restarts once without ranges. A mismatch is never opened and never saved.
8. Save to IndexedDB, then replace the page with the release.
9. With no network, the saved copy opens if it still verifies. When a saved copy exists, one failed round of sources is enough to go offline, so a dead connection never stalls the start.
10. If a new release fails (damaged, or the connection drops for good), the verified saved copy opens instead.

## Branding

The look of the loading screen and the tab ride along with each release, so they change with an update and never need a new Launcher.

- Put `Brand.json`, the logo and the favicon in the release folder. `Publish.js Sign` hashes them into the signed manifest.
- Launcher shows the last saved brand the instant it opens, before any network. When a new manifest arrives it fetches only the assets whose hash changed, verifies them, applies them live and saves them.
- A release without a brand clears the saved one and returns to the built-in look.
- A failed asset never blocks the launch. The rest of the brand still applies, and it retries next start.
- Cover modes: `Full`, `Bar`, `Skip`. `Skip` opens the moment the release is ready, with no waiting. The timeline timings, the intro and fade lengths and the dissolve length are all settable per release. Accent colour, the two corner lines and a right-hand text (`{Version}` is filled in), tab title and favicon are all settable. See `CLAUDE.md` for the schema and limits.
- Logo and favicon are shown as images from data URLs, so even an SVG cannot run script. Texts are set as plain text.
- The background is always black. There is no gradient: the cover is the logo, the bar and two small texts on plain black.

## Cover

The cover is blank black for the first half second, then every part of it fades in together. The cover is the hand-drawn Sup logo above the progress bar, centered together, with `Sup [Version]` bottom left and `© Chalant ARX` bottom right. There is no status text under the bar. With no update the app loads quickly: the version just shows, and the app opens at a 3 second minimum (`Floor` in `Config.js`). During a real update the version text holds for 1 second, crossfades to `(Updating)` for at least `Linger` ms (or as long as the download takes), then crossfades back to the new version for the last second before the release opens.

The loading screen dissolves into the release: the finished cover is mounted over the release in an isolated layer and fades out, so nothing blinks in between.

## Errors

When something fails the cover shows no message, only a code: the version text fades out, `Error E[X]` (E1 to E13) fades in, and the bar stops. Each code, what it means and what to check is in the table in `CLAUDE.md`. The device keeps a log of every error with its meaning in `localStorage` (`SupErrors`, plus the full table in `SupErrorCodes`).

## Intro and the first load

The Launcher ships with the baseline build embedded, signed and verified like a download. On the very first load there is no loading screen: the Sup logo fades in at once as a silent 3D animation, and fades straight into the app, which opens from the embedded copy with no network. Every load after that runs the loading and update screen, and the animation never plays again. The one exception is a video a release ships and flags to play on open after it installs. See `CLAUDE.md` for the details, the limits, and how to ship a new Launcher.

## Progress bar

The bar shows real progress across the whole start: check 0 to 4%, download 4 to 92% by bytes received, verify 92 to 96%, save 96 to 99%, then 100% as the page opens. It never moves backwards, and it never runs ahead of the real work. Once the result is known it ramps to 100% so it lands exactly when the release opens, in step with the last second of the version text.

## Files

- `Platform/Zero/Launcher.html`, `Frontend.js`, `Backend.js`, `Config.js`, `Publish.js`, `Bundle.js`
- `Platform/Releases/26/12/1/Sup.html`
- `Platform/SDK/Backend.js` and `Platform/SDK/Cover.js` tests
- `Latest.json` signed manifest

## Publishing

`node Platform/Zero/Publish.js Keygen` makes the signing key once. `node Platform/Zero/Publish.js Sign` signs the newest release into `Latest.json`.

## Not done yet

- The real logo, favicon and meta text. The mechanism is built; ship them in the next release's `Brand.json`.
- Real fullscreen. The browser only allows it after a click or key press.
- jsDelivr refuses GitHub files over 20 MB, so for a release that size only raw GitHub can serve it. The mirrors still serve the manifest and brand assets.
- Tested in Chrome only (headless, from `file://` and `http://`). Safari and Firefox are untested.

## Sup backend

Sup is a messaging service on Firebase Spark: DMs (DMs), GCs (group chats up to 25), Sups (camera photos sent as text and viewed once), Discord-style servers with ranks, channels, invites and bans, organized forums, Stacks (Medium-style articles) and a main board where only Sup admins post. Reactions, comments, edits and soft deletes work across all of them, and files of up to 4 MB are stored in chunks.

There is no server code. `Platform/Zero/Firestore.rules` enforces everything, and `Platform/SDK/Cloud.js` tests it in the Firestore emulator. Those tests drive the same operations the app will use, and they also attempt forged writes to prove each rule refuses them. See `CLAUDE.md` for the data model and the test command.

Not done yet:

- No Firebase project exists yet. Sign-in providers, App Check and deployment come with it.
- `Web.js` (the browser driver) has not run against the real Firebase SDK. Only the REST driver is tested.
- Spark cannot run server code, so there are no push notifications, no server-side search and no rate limits. A hostile signed-in user could burn the daily write quota. App Check is the first defence.
- Deleting a server leaves its channels and messages behind, since nothing can cascade without server code.
- Group owners can add people without their consent.
- Typing indicators, presence and unread counts are not built.

## Sup app

Release 26.12.1 is the first real app: a plain, working frontend over everything in the backend. It is bundled from `Shell.html`, `Setup.js`, `Link.js`, `Dom.js`, `Parts.js`, `Screens.js` and `App.js` with `node Platform/Zero/Bundle.js App 26.12.1`. Sign in with email and password, make a profile, then use Today, Messages, Camera, Contacts and Profile. Today carries the News tiles (only admins post), the unread count, a clock and the Sups waiting for you; Stacks and Forums are hidden for now. It needs a Firebase project in `Setup.js`; until then it shows "Not connected". While it is a work in progress, pressing R replays the intro on the next reload. `Platform/SDK/App.js` tests every screen against the emulator. How it looks and the live Firebase connection are checked by hand.


## Sups

A Sup is a photo taken with the camera, encoded as base64 text (at most 300000 characters, the app sends 240000 or fewer) and sent to one or more DMs or GCs. It is a metadata document plus a separate body document. The recipient opens it once: opening records them in `Opened`, and when every recipient has opened it the Sup and its body are deleted. The sender can unsend at any time. In a GC the picture stays until everyone has looked, and there is no expiry. Hiding after opening is enforced by the app. The Sups rules in `Firestore.rules` must be deployed to the Firebase project before Sups work live. The camera and the picture encoding run only in a browser and are checked by hand.
