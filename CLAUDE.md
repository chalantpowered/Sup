# Gingerbread

Project Gingerbread. Follows the shared conventions in `../CLAUDE.md`. This folder is the root of the GitHub repo `chalantpowered/Sup`.

The product is called **Sup** for now. The product name lives in one place, `Product` in `Config.js`. The release file is `Sup.html`, and the cover text, error messages and storage names all follow `Product`. Note that `Platform/Zero/` is the source folder from the shared conventions, not the product name.

## Layout

- `Platform/Zero/` all source, flat:
  - `Launcher.html` page and styles. Motion rules (durations as variables, the intro reveal, the bar dim) come first in the stylesheet, then layout, then modes
  - `Sup.svg` default cover logo, the hand-drawn green Sup. A copy of the master with the viewBox trimmed to the artwork (480 700 1440 1000); the drawing itself is unchanged. `Icon.svg` is the same art cropped square for the tab icon. A release's `Brand.json` logo and favicon override both
  - `Config.js` every setting, grouped, with `Motion` first (see the map below)
  - `Motion.js` every fade and animation: intro timings, text swap, bar drawing, error dim, the dissolve veil
  - `Intro.js` the intro: the Sup logo drawn live as a 3D extrusion on a canvas (about 7 KB of code, no video), plus the player for a release's video
  - `Errors.js` error codes: which code, the detail text, the on-device log
  - `Backend.js` manifest, signature check, resumable download, checksum, offline store
  - `Frontend.js` orchestration only: the cover's words and skin, the timeline, the handoff
  - `Deploy.js` publishes the Firestore rules, the Realtime Database rules and the indexes with a service account (the `Deploy` workflow)
  - `Publish.js` writes and signs `Latest.json`, and a copy beside the release as `Signed.json`
  - `Bundle.js` inlines the scripts and images into one portable file, and embeds the signed build the Launcher ships with (the `Shipped` version). It refuses to build if that build does not match its signed manifest
  - `Model.js` Sup's data shapes, limits and ids (pure, shared by app and tests)
  - `Firestore.rules` Sup's whole backend: every permission and invariant
  - `Indexes.json` Firestore composite indexes
  - `Cloud.js` every Sup operation (DMs, groups, servers, board, stacks, forums, files), written against a driver
  - `Web.js` driver over the Firebase browser SDK; `Rest.js` driver over the Firestore REST API (tests, Node tools). Both give refusals `Code: "Denied"` (and `Missing`, `Failed`), which `Cloud.js` relies on; `Web.js` maps the SDK's `permission-denied` and `not-found` to them
  - `Arx.js`, `Alphabet.js` and `Realtime.js` the live lane and its text codecs, copied from the ARX repo (`chalantpowered/ARX`, its `Platform/Zero/`). Change them there and copy them over; see ARX below
  - `Voice.js` the call engine: Opus frames packed and sent over the live lane, plus the browser gear (microphone, speaker, ring tone). `Calls.js` the call card: ringing, accept, decline, mute, hang up
  - The app (version 26.12.7), bundled into `Platform/Releases/26/12/7/Sup.html` by `Bundle.js`:
    - `Shell.html` page, styles and script order; plain on purpose
    - `Setup.js` the app's version, the opening marker key, and the Firebase config (`Firebase` is `null` until a project is chosen; `Emulator` is `{ Host, Auth, Firestore }` for local use)
    - `Remote.js` picks the backend project: signed `Project.json` from the mirrors, the saved copy, or the built-in one
    - `Link.js` loads the Firebase SDK from gstatic, password sign in, and hands out a `Web.js` driver. `Live()` imports `firebase-database.js` on first call only and returns a `Realtime.js` driver
    - `Mark.js` draws in the intro's 3D style (green face, dark green extrusion, round caps): the 3D logo above the auth card, and the two wavy lines on Camera, on transparent canvases sized by CSS and redrawn on resize
    - `Dom.js` the element builder and small helpers (text only, no innerHTML)
    - `Terms.js` the Terms Of Service text as data. `Terms.Sections(Limits, Version)` builds it (and `Terms.Plain` the plain text the footer's TOS link opens) from the real limits in `Model.js` (group size, file size, attachments, message length) and the app version, so the numbers it states cannot drift from what the rules enforce. It is a draft written to match what Sup actually does (usernames, DMs, GCs, Team Sup, Sups, calls, files, contacts) and has not been reviewed by a lawyer; it names no jurisdiction or contact address, and never the backend, the host or ARX
    - `Alerts.js` the error pills: codes E14 and up, the bottom right stack, the on-device log
    - `Parts.js` shared pieces: message feed with edit, delete, reply, reactions, files and comments; reactions; file attach and download
    - `Photos.js` the Photos tab: your week and your friends' weeks (see Photos)
    - `Screens.js` every screen: Account (sign in and sign up), Profile, Sups, Photos, Chats and Chat (both `Messages.js`), Contacts (`Contacts.js`), Servers, Server, Channel, Board, Stacks, Article, Write, Forums, Forum, Thread, Me
    - `App.js` boot, routing and sign in state
- `Firebase.json` Firebase CLI config (always pass `--config Firebase.json`). It deploys Firestore (`Firestore.rules`, `Indexes.json`) and the Realtime Database (`Live.json`)
- `Platform/Zero/Live.json` a copy of ARX's Realtime Database rules, so Sup deploys everything from one place. Change it in ARX and copy it over
- `Platform/Releases/YY/MM/N/` shipped builds, `Sup.html` lives here
- `Platform/SDK/` tests
- `Platform/Dist/` bundled `Launcher.html`, ignored by git
- `Latest.json` signed manifest of the newest release. Each release folder also has its own `Signed.json`, the same signed manifest, which the Launcher embeds as its shipped build
- `Docs/Overview.md` the full manual

## Releases

- Newest: 26.12.7 (no Connecting screen; the Launcher checks for an update during the first open's intro). 26.12.6 stopped messages redrawing on every update and brought the new Friends flow with Find. 26.12.5 removed the R and D dev hotkeys. 26.12.4 brought Photos, Reply, Add To Week, every notice a pill, calls off and the Team Sup welcome. The Launcher ships 26.12.7 inside it (`Shipped`). 26.12.4 and later are signed with the current key only, so a Launcher from before 26.12.3 never updates to them: replace it with a new `Launcher.html`.

- Path is year, month, version: `Platform/Releases/26/12/1/Sup.html`.
- Version counts within the month and restarts at 1 when the month changes. Next in November is `26/11/2`; December starts at `26/12/1`.
- The year works the same way: January restarts at `27/01/1`.
- Year and month are two digits (`26`, `11`). Version is a plain number (`1`, `2`, `10`).
- A release folder is immutable once published. Fix forward with the next version.

## Shipping a release

1. Put the build in `Platform/Releases/YY/MM/N/Sup.html`.
2. Sign it: push the release and the `Sign` GitHub Action does it (below), or run `node Platform/Zero/Publish.js Sign` with the key, which rewrites and signs `Latest.json` and the release's own `Signed.json`.
3. Commit and push. Launcher picks it up on its next start (a normal load, with the update screen).

To ship a new Launcher with a newer build inside it: set `Shipped` in `Config.js` to that version, run `Sign` for it, then `node Platform/Zero/Bundle.js`. The bundle embeds the release matching `Shipped`, so `Shipped`, the release folder and its `Signed.json` must agree. A mismatch fails the build rather than shipping the wrong thing.

Signing keys. `Source.Key` in `Config.js` and in `Setup.js` (they must match; a test checks) is a list of public keys, and a manifest or `Project.json` signed by any one of them is accepted (`Backend.js` and `Remote.js` try each). The list is the current key first, then the older one:

- Current key (since 26.12.3, made in a cloud session while the Mac was away): its private half lives only in the repo's GitHub Actions secret `ZEROKEY` (Settings, Secrets and variables, Actions). It never goes in the repo.
- Old key: `~/.zero/Signing.json` on the Mac. Still accepted, so it can sign too once the Mac is back.
- Launchers built before 26.12.3 know only the old key. They refuse anything signed with the new one and keep opening their saved copy (26.12.2) until they are replaced with a new `Launcher.html`. Every Launcher from 26.12.3 on accepts both keys, so a future change of key only needs the new key added to the list before it is used.

The `Sign` workflow (`.github/workflows/Sign.yml`) signs on GitHub: on every push that changes a release's `Sup.html` or `Brand.json`, it runs `Publish.js Check` (exit 0 when `Latest.json` already names the newest release with the same SHA-256) and, if stale, `Publish.js Sign` with the secret, then commits `Latest.json` and `Signed.json` back to the same branch. Run it by hand from the Actions tab (Sign, Run workflow) to re-sign after a brand-only change, or give it a project name (I, II, III) to also sign `Project.json`. The key file exists only for the job and is deleted at the end. Locally, `ZEROKEY=<path> node Platform/Zero/Publish.js Sign` still works with either key. Losing every key means issuing a new one and re-shipping the Launcher.

## App look

- The cards and panels follow REDLINE's menu: page `#0c0c0c`, panel `#161616` with a 22 px radius and 18 px padding (nested panels `#0f0f0f` with the faint top highlight), inputs `#0a0a0a` with a 1 px inset `#222` edge (`#3a3a3a` on focus) and a 12 px radius, small uppercase `#737373` captions, press-scale on buttons, and the rise-in entrance (`.55s cubic-bezier(.2,.8,.2,1)`). The accent is Sup green `#25D366`. Tokens are the `:root` variables at the top of `Shell.html`; the font is Geist when present, else the system font (no font file is shipped).
- Auth look ("barely there", the first piece of the new look): both auth pages sit on a near-black green page (`--Night` `#040a06`, also the page behind them via `body:has(.Account)`), the card is `--Panel5` `#0b130d` with a 40 px radius, and every control is a pill: inputs, the tab well and the button at 22 px on `--Night`, and the tab highlight `--Pill5` `#18241b` at 18 px. All of it is scoped to `.Account` in `Shell.html`; the radius test allows 40 and 18 px only there.
- The Account screen opens on Sign Up. It is a centered card with Sign Up (left) and Sign In (right) tabs (a pill slides between them; the confirm box folds away for Sign In; the button word crossfades between Sign In and Sign Up), no caption text and no version text, each box's placeholder naming its purpose (Username, Password, Confirm Password; `Bare: true` in `Parts.Field`), Enter submits, and errors show as pills (see Error pills). Everything on this screen is in Pascal Case, except the title and the footer. A footer runs along the bottom (`.Foot5`, 13 px text in the placeholder colour `--Hint5`, sitting as far from the bottom as from the side: 26 px, 14 px on phones): on the left "By Authenticating for Sup, You Agree to TOS." (`.Left5`; TOS is an underlined link that opens the Terms as plain text in a new tab, see Terms below), and on the right "Sup ARX © Chalant" (`.Right5`), hidden on phones (760 px and below), which fades out on `--Curve` whenever an error pill or note is showing (`body:has(.Alert:not(.Gone))`), so the pills cleanly cover it, and fades back when they leave. Above the card sits the Sup logo drawn in 3D in the waves' style (`.Logo5`, a 200 px canvas, `Mark.Mount(..., "Logo")`: the five strokes of `Sup.svg` copied into `Letters` in `Mark.js`, green face, dark green extrusion, tilted by its own camera in `Kinds.Logo`), inside an `h1` labelled "Welcome to Sup" (`.Hello5`) for screen readers; it fades in once drawn, like the waves. The logo and card form one group (`.Stack5`, 28 px gap, as wide as the card so the waves still clear it) centered vertically. On Sign In the group gains 56 px of bottom padding (`In5`, the height of the folded confirm box and its gap, on the same .26 s `--Curve`), so the logo never moves when you switch tabs. Below 600 px of window height the logo is hidden.
- There is no second sign up page. Signing up makes the profile at once (`Screens.Make`, called from `Enter` in `App.js` when the account has no profile): it records the agreement as `Users/{uid}/Terms/{version}` (`{ Version, At }`, written once by its owner, readable only by them, never changed or deleted; ops `Cloud.Agree` and `Cloud.Agreed`; signing up is the agreement, the footer says so), then creates the profile with the username as both handle and name and an empty bio (`Cloud.Register`), and opens the app. Name, bio and photo are set later on Profile. A failure to record the agreement shows E26 and carries on; a failure to create the profile shows E42 (or the block list's refusal) and signs out. Signing in to an existing account records nothing. If an older account holds the username, a `That Username Is Taken.` pill rises, the new login is deleted (`Link.Drop`) and Sign Up comes back. An older email account (not `@sup.invalid`) with no profile gets one small page instead (`Screens.Profile`, `.Account Profile5`): the logo, a Username box and Continue, which records the agreement and makes the profile the same way; a taken username is a pill there.
- Text boxes have no edge; typed text is white and the placeholders are the panel colour brightened three times on the same hue (`--Hint5` `#213927`, focused or not), scoped to `.Account`; the TOS line has no hover effect. Spacing is one rule: the card is a flex column with a 12 px gap (the tabs and the fields are 12 px apart; the button alone gets 8 px more above it, `.Account .Card > .Go`, so it sits 20 px from the field above), fields have no margin of their own, and a folded-away part also cancels its gap with `margin-top: -12px`, so the spacing is the same in every state. The auth pages have no wavy lines any more: just the 3D logo and the card, centered. The two wavy 3D lines (`Kinds.Top` and `Kinds.Low` in `Mark.js`) are no longer drawn anywhere; `Mark.js` keeps them, tested, for later. Each canvas is drawn at most 2400 px wide. Sup Pass (a passkey sign in button) was tried and set aside for a later version.

Minimum size: below `Minimum` in `Setup.js` (320 wide or 420 high) the app fades out and "Screen Too Small." fades in, white and centered; it fades back when the window grows. It is pure CSS (`#Small` and the media query in `Shell.html`, 0.4 s), so the two numbers appear in both places and `Platform/SDK/Shell.js` checks that they agree. 320 by 420 is the smallest phone in portrait; the Account card shrinks to fit. Change it when screens need more room.

Phone layout (not yet released; it ships in the next build): two breakpoints in `Shell.html`.

- 980 px and below: the two-pane screens (Messages, Contacts, Profile) show one pane at a time. Opening a chat, a contact or a Profile section sets `Picked` on the `.Mail` root (`Mail Picked`), which crossfades the list out and the open pane in (both stacked in one grid cell, .26 s `--Curve`, scale .98, no translate). A Back button (`Parts.Back`, class `Back5`, hidden above 980 px) sits at the head of the open pane and clears `Picked`. The details panel becomes an overlay over the thread. Camera stacks the studio and Waiting For You and scrolls.
- 760 px and below: the sidebar becomes a 64 px bottom tab bar (plus the safe area; the S and Back are hidden), the page fills the screen above it, panes use 14 px padding, the call card spans the width above the bar, the picture viewer is full screen, and inputs use 16 px text so iOS does not zoom.
- Touch: message actions are always visible (`@media (hover: none)`), and Enter in the composer makes a new line on touch screens (`Parts.Touch`), so Send is the button.
- The viewport meta has `viewport-fit=cover` and `interactive-widget=resizes-content`, so the page shrinks above the keyboard.
- Tests: the phones case in `Platform/SDK/Shell.js` and `Platform/SDK/App.js`.

## Deploying the rules

The `Deploy` workflow (`.github/workflows/Deploy.yml`, run by hand from the Actions tab: Deploy, Run workflow, project id, default `unifiswitcheri`) runs `Platform/Zero/Deploy.js` with a service account from the repo secret `FIREBASE` (the JSON from Firebase console, Project settings, Service accounts, Generate new private key). `Deploy.js` uses `firebase-admin` (installed only in the job) to release `Firestore.rules` and set `Live.json` on the default Realtime Database, then creates each index in `Indexes.json` through the Firestore REST API (one already there is fine; a refusal, which the console's Admin SDK key gets, is logged as skipped and the index is added by hand in the Firebase console). It does not use the Firebase CLI, because the console's Admin SDK service account may not read Service Usage, which the CLI checks first. The key file exists only for the job. It never deletes indexes. Every client from 26.12.3 on needs these rules: the older rules refuse its rate documents, so every write fails with You Can't Do That. Older clients stop writing once they are deployed.

## Web build (Vercel)

`node Platform/Zero/Bundle.js Site` writes `Platform/Dist/Site/index.html`: the app from `Shell.html` as one file, outside the Launcher (no signing, no update screen, no intro). `vercel.json` at the repo root builds it on Vercel (no install step, output `Platform/Dist/Site`, no-cache, camera and microphone allowed for the page). Import `chalantpowered/Sup` in Vercel once; every push then deploys, branches as previews. It talks to the same Firebase project as the release (`Remote.js` still applies), so rules that are not deployed yet refuse what needs them.

Motion: nothing in the app cuts. REDLINE's menu uses `transition: background .15s, color .15s, transform .1s` with `:active { transform: scale(.97) }` on buttons (primary buttons `transform .18s cubic-bezier(.4,0,.2,1), background .2s`, mode buttons `.3s`), inputs `box-shadow .15s`, and panels rising in with `opacity .3s ease, transform .55s cubic-bezier(.2,.8,.2,1)` after a .12 s delay (`rl-rise`: from opacity 0 and 16 px down). Ours keep the same curves and gestures but are quieter and snappier, in the feel of the launcher's error text swap (a short, clean crossfade with almost no movement): hover, colour and edge changes `.2s ease`, press in `.12s cubic-bezier(.4,0,.2,1)` to `scale(.98)`, release `.3s cubic-bezier(.22,1,.36,1)`, the button word crossfade `.22s`, tab pill `.3s`, folds `.32s` (fade `.22s`), entrance 6 px of movement over `.4s` with a `.3s` fade, waves fading in over `.9s`, the too-small message `.3s`. They are the variables `--Soft`, `--Press`, `--Release`, `--Ease` in `Shell.html`. Screen changes fade the page out for 180 ms (`Fade` in the boot script; `App.js` swaps only after it) and the next screen rises in. Anything that appears or disappears does it with a transition, including the error pills, the confirm box, and the button word.

## Building the app

- Set `Version` in `Setup.js`, then `node Platform/Zero/Bundle.js App 26.12.7` writes `Platform/Releases/26/12/7/Sup.html` (it refuses if `Setup.js` disagrees with the version asked for).
- Then `node Platform/Zero/Publish.js Sign`, then `node Platform/Zero/Bundle.js` to put the new build inside the Launcher if it is the `Shipped` version.
- The app has no connection until `Firebase` in `Setup.js` holds a real project config, with Email/Password sign in enabled and `Firestore.rules` and `Indexes.json` deployed. Until then it opens to "Not connected" and the version. While it connects the page is blank (no Connecting text); the next screen fades in.
- Every backend operation has a screen: profile and handle, blocks, direct and group chats, servers with channels, ranks, nicknames, invites, bans and ownership, the admin board, stacks (drafts, publishing, tags), forums with categories and moderation, files, reactions, comments, edits and soft deletes. Rule refusals show as error pills.
- Test the app (needs the emulator; it runs the real screens on a small fake DOM against the real `Cloud.js` and rules, no browser): `node --test --test-concurrency=1 Platform/SDK/App.js` inside the emulator command below, together with `Cloud.js` and `Backend.js`.
- Not covered by tests: `Link.js` and `Web.js` against the real Firebase SDK, real Firebase Auth, and everything about how it looks.

## Choosing the backend project

The app starts on the project built into `Setup.js` (UniFi Switcher I, `unifiswitcheri`) and can be moved to any other project remotely, at any time, with no new release and no new Launcher.

- `Platform/Zero/Projects.json` lists the Firebase web configs by name: `I`, `II`, `III`. Add a project by adding its web app config there.
- `node Platform/Zero/Publish.js Project II` signs `Project.json` at the repo root (same key as releases) with the next serial. Commit and push it. The Launcher does not need to change.
- On each start the app (`Remote.js`) fetches `Project.json` from the same mirrors as releases, waits at most `Wait` (3 s), verifies the signature, and uses it. It saves the last good one and uses that when offline. An older serial never replaces a newer one, and a forged, wrong-product or malformed file is ignored. With nothing saved and nothing reachable it uses the built-in project.
- The move takes effect on the next start of the app. Accounts and data live in each project, so moving means people sign in again against the new project, and data does not carry over.
- Me shows the backend in use and where it came from.
- Each project must have Email/Password sign in enabled, a Firestore database, and the rules and indexes deployed (`firebase deploy --only firestore --project <id> --config Firebase.json`).
- Test: `Platform/SDK/Remote.js` (no emulator needed).

## Temporary

Nothing is temporary right now. The R hotkey (replay the intro) and the D hotkey (demo data, `Demo.js`) were removed in 26.12.5.

## Branding a release

Look and tab metadata ship with a release, signed into `Latest.json`. Add `Brand.json` next to `Sup.html` in the release folder, with the logo and favicon files beside it:

```
{
  "Title": "Sup",
  "Keep": true,
  "Cover": { "Mode": "Full", "Accent": "#25D366", "Left": "Sup {Version}", "Note": "© Chalant ARX", "Blank": 500, "Appear": 600, "Dim": 600, "Hold": 1000, "Linger": 1800, "Tail": 1000, "Dissolve": 700 },
  "Logo": "Logo.svg",
  "Favicon": "Favicon.png"
}
```

- Every field is optional. No `Brand.json` means the built-in look, and a release without one clears whatever brand was saved.
- `Cover.Mode` is `Full` (logo, bar, the corner texts, the timeline below), `Bar` (bar only, opens 250 ms after it is ready) or `Skip` (nothing visible, opens the moment it is ready; errors still show). Only `Full` plays the timeline.
- `Cover.Blank` is the blank-black time, `Cover.Appear` the fade-in, `Cover.Dim` the error fade to gray, `Cover.Floor` the minimum time before a no-update start opens, `Cover.Hold`, `Cover.Linger` and `Cover.Tail` the real-update timeline, and `Cover.Dissolve` the fade into the release (0 means a hard cut). All are whole numbers from 0 to 10000. Any you leave out use the built-in value.
- The bottom-left is one line, `Cover.Left` (default `Sup {Version}`). The bottom-right is `Cover.Note` (default `© Chalant ARX`). While an update downloads, the `{Version}` text fades to `(Updating)` and fades back to the new version when done.
- `Title` and `Favicon` set the tab. `Keep` (default true) reapplies them after the release page opens, over the release's own.
- Logo: svg, png, webp or jpg. Favicon: svg, png, webp or ico. 256 KB each. `Cover.Accent` is a hex colour; texts are 120 characters max.
- `Publish.js Sign` hashes the assets and refuses anything invalid. Launcher verifies each hash, caches the brand, and shows it instantly on the next start.

## Logo

- The cover logo is `Platform/Zero/Sup.svg` and the tab icon is `Platform/Zero/Icon.svg`. Both are hand-made art, not rendered. To swap them, replace the files keeping the names (trim the viewBox to the artwork), then run `node Platform/Zero/Bundle.js`, which inlines PNG and SVG files into the bundled Launcher.
- `Docs/Light.png` and `Docs/Dark.png` are the standard repo wordmarks from the Wordmark rules in `../CLAUDE.md`, rendered by the Logo project:

```bash
node ../Logo/Platform/Zero/Render.js Gingerbread
```

## Commands

- Test the launcher: `node --test Platform/SDK/Backend.js Platform/SDK/Cover.js Platform/SDK/Bundle.js`
- Test the rest without the emulator: `node --test Platform/SDK/Alerts.js Platform/SDK/Web.js Platform/SDK/Shell.js Platform/SDK/Guard.js Platform/SDK/Remote.js Platform/SDK/Rates.js Platform/SDK/Voice.js` (`Cover.js` plays the whole cover, timeline and every error against a fake clock, so no browser is needed)
- Test the Sup backend (needs Java 21, installed keg-only at `/opt/homebrew/opt/openjdk@21`):

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@21 PATH=/opt/homebrew/opt/openjdk@21/bin:$PATH firebase emulators:exec --only firestore --project demo-sup --config Firebase.json "node --test --test-concurrency=1 Platform/SDK/Cloud.js Platform/SDK/Backend.js Platform/SDK/App.js"
```
- Bundle: `node Platform/Zero/Bundle.js` writes `Platform/Dist/Launcher.html`
- Beta: `node Platform/Zero/Bundle.js Beta` writes `Platform/Dist/Beta.html`: the Launcher with the current app built from `Shell.html` embedded and signed (key at `~/.zero/Signing.json` or `ZEROKEY`). It never touches Git: the launcher's `Source.Hosts` and the app's `Setup.Source.Hosts` are emptied, the app's remote project picker (`Pick` in `Shell.html`, removed by `Bundle.Detach`) is gone so it uses the built-in Firebase config, and its saved build lives in its own IndexedDB (`SupBeta` plus the first 12 hex of the build's SHA-256), so every Beta opens its own build. The build fails if any Git host is left in it.
- Site: `node Platform/Zero/Bundle.js Site` writes `Platform/Dist/Site/index.html` for Vercel (see Web build).

## Launcher rules

- Every byte that runs is verified: signed manifest, then SHA-256 of the file. Mirrors are safe only because of this; never weaken it.
- The manifest is never older than the saved copy. No rollbacks.
- Progress is real. The bar moves only on actual phase or byte progress and never goes backwards.
- Nothing is saved to the offline store until it passes verification.
- A verified saved copy always beats an error: offline, forged manifest, or a failed new release all open it.
- The shipped build beats an older saved copy: when the build embedded in the Launcher is newer than the one saved on the device, it replaces it (`Upgrade` in `Backend.js`), online or offline, so a new `Launcher.html` always opens at least its own version.

## Config map

Every key is one Pascal word, grouped by what it controls. Groups are in priority order in `Config.js`.

| Group | Keys | Controls |
| --- | --- | --- |
| `Motion` | `Blank`, `Appear`, `Fade`, `Dim`, `Ramp`, `Hold`, `Linger`, `Tail`, `Dissolve`, `Floor` | every fade and animation, in ms (see below) |
| `Intro` | `Key`, `Wait`, `Grace` | the on-device marker for which opening has played, how long a remote video may take to start (ms), and how long past the first open's intro an update may take to be ready (ms) |
| top level | `Product`, `Shipped` | the name, and the version of the build embedded in the Launcher |
| `Source` | `Repo`, `Branch`, `Manifest`, `Hosts`, `Key` | where releases come from and the public key that signs them |
| `Net` | `Rounds`, `Backoff`, `Check`, `Connect`, `Stall`, `Asset`, `Reel`, `Watchdog`, `Limit` | retries and timeouts in ms, and the largest allowed release |
| `Phases` | `Check`, `Download`, `Verify`, `Save` | how the bar's 0 to 99% is split |
| `Store` | `Database`, `Table`, `Build`, `Brand` | names inside the on-device IndexedDB |
| `Page` | `Handoff`, `Chunk` | the handoff key and the page write size |
| `Errors` | `Log`, `Table`, `Keep`, `Codes` | the on-device error log and the code meanings |

`Motion` in detail:

| Key | Default | Meaning |
| --- | --- | --- |
| `Blank` | 500 | the cover is blank black this long first |
| `Appear` | 600 | then every component fades in together over this |
| `Fade` | 520 | the version text crossfade: the old text fades out while the new text fades in, both over this, starting and finishing together |
| `Dim` | 520 | on an error, the bar and the logo fade to gray over this. Keep it equal to `Fade`, so the bar, the logo and the error text all start and finish together (a test enforces the default) |
| `Ramp` | 200 | the bar's width easing |
| `Hold`, `Linger`, `Tail` | 1000, 1800, 1000 | the real-update timeline below |
| `Floor` | 3000 | the minimum time a start with no update takes before it opens |
| `Dissolve` | 700 | the fade from the cover into the release |

The stylesheet reads these as CSS variables (`--Appear`, `--Fade`, `--Dim`, `--Ramp`), which `Motion.Tune` sets from the plan, so a release's `Brand.json` can change them too.

## Intro and the first load

The Launcher is shipped with the baseline build inside it (`Shipped`, 26.12.7). The signed manifest and the build are embedded in `Launcher.html`, and verified when used, exactly like a download: the manifest's signature against `Source.Key`, then the build's size and SHA-256 against the manifest.

**First load** (nothing in the browser's local storage under `SupOpening`):

- The loading screen does not run at all. The intro plays and fades straight into the app.
- The intro is the whole experience: its first frame is black and the logo fades in at once over 0.5 s, it plays silently for 10.5 s, then the last frame fades out over `Dissolve` while the app fades in underneath.
- While the intro plays, the launcher runs the normal update check in the background (`Engine.Run`, unseen: no bar, no version text). If a newer verified release is ready by the end of the intro, or within `Intro.Grace` (1.5 s) after it, that opens; otherwise the embedded build opens (`Engine.Local`). This matters where the browser never keeps local storage (a preview, a private window): every open there is a first open, and before 26.12.7 such a launcher never updated.
- The build is saved to the device on the way, so the next load has it.
- If the embedded build is damaged (it does not match its signature), the loading screen appears after the intro with `Error E9`.

**Every load after the first** runs the loading and update screen (see Opening below). The built-in animation never plays again.

**The one exception: a release video.** A release can flag a video to play on open after it installs. In `Brand.json`: `"Intro": { "Play": "Update", "Video": "Intro.mp4" }` with the file beside it. `Play` is only valid with a `Video`, so a flag alone is refused when signing. The launcher saves each brand with the release version it came from. On the next open, if the saved brand carries a flagged video and its version differs from the version whose opening last played, the video plays, then fades into the loading screen as usual. That is the open after the update installs, never mid-update. It is hashed into the signed manifest like the logo, fetched and verified when the update installs, and saved so it plays offline. MP4 or WebM, at most 12 MB, with up to 60 seconds to download. A video that errors or does not start within `Intro.Wait` (4 s) is skipped. It does not play in `Skip` mode.

The animation is not a video file. It is the logo's own vector paths drawn live on a canvas, with four camera shots, so it costs about 7 KB of code. `SupOpening` stores the version whose opening last played. Clearing the site data makes the next load a first load again (the build is still saved, so it opens locally).

If the Launcher is built without an embedded build (a development copy), a first load falls back to: intro, then the normal loading screen.

The built-in animation is silent for now. Sound comes later with release videos, which carry their own audio. The old track is kept in `~/.zero/Archive/Intro.m4a` (AAC 64 kbps). To change the animation itself, edit `Intro.js`: the camera shots are the `Shots` list. The four shots are the same length (2.625 s each, the first starting at -0.5 s so the 0.5 s fade-in sits inside it) and a test enforces that. If you change the length of one, change them all.

## Opening: no update, or an update

The cover first sits blank black for `Blank` (0.5 s), then every component fades in together over `Appear`.

**No update (the common case).** The file loads quickly into the app. There is no fake `(Updating)`. The version just shows, the bar fills, and the app opens at the 3 second minimum (`Floor`, measured from the page start, or from the end of the intro when one plays). The minimum exists so the screen never flashes past. If the check itself is slow, the app opens a quarter second after it finishes at most, so it is never delayed by the minimum on top. This applies to every start that is not a real download: from the saved copy, offline, and the fallback after a failed update. `Skip` mode ignores the minimum and opens the moment the release is ready. `Bar` mode keeps it.

**A real update.** The bottom-left version text follows one timeline, and the timeline clock starts when the cover appears so the version is visible for its full hold:

1. The version holds for 1 second (`Hold`; `Cover.Hold` overrides it). `(Updating)` never appears earlier, even if a download starts sooner.
2. It crossfades to `(Updating)` and stays for at least `Linger` ms (`Config.js` default 1800; `Cover.Linger` overrides it), or until the real download finishes if that takes longer.
3. It crossfades back to the version (the new one) and holds for the last second (`Tail`; `Cover.Tail` overrides it). Each fade is `Fade`, 520 ms. Then the release opens.
- There is no separate first-install download any more: the embedded build is always the installed version to start from, so the first update the launcher finds is an ordinary update on top of it.
- The version shown stays pinned to the installed one until the update finishes, so it never changes during the first second. The backend announces the saved version in its very first progress event, so the cover shows nothing until it knows which version to show. With no saved copy the embedded build is used (and saved), so the version is always known.
- The bar is aligned with this. Before the result arrives it fills at the slower of the real progress and a clock, so it never runs ahead of real work. Once the result is known, it ramps linearly from where it is and reaches 100% exactly when the release opens.
- When the timeline ends, a copy of the finished cover is mounted over the release in an isolated shadow root and fades out over `Dissolve` ms (`Config.js` default 700; `Cover.Dissolve` overrides it). The release is already running underneath, so the cover dissolves into it.
- What is not remote: the built-in fallback look and wording, the 520 ms fade speed, the bar size, the error codes and their wording, the sources and the signing key. Those change only by shipping a new `Launcher.html`.

## Errors

There is no error screen. No card, no buttons, no log viewer. When something fails, the version text in the bottom-left crossfades into `Error E[X]` (the version fades out as the error fades in), the bar and the logo fade to gray, and the bar stops. All three fades use the same duration and the same easing, and begin in the same instant: the bar fades to a mid gray (`#7a7a7a`) over `Dim`, the logo fades to the same gray through a CSS filter (`grayscale` then `brightness`, tuned so the default green logo lands exactly on it), and the text crossfades over `Fade`, which equals `Dim`. Nothing cuts. If an error lands while the text is already mid-swap, the error text gets its own layer, so it starts at that instant and everything finishes together. A release that overrides `Cover.Dim` breaks that match on purpose. A release logo in other colors goes gray by the same filter, so its gray is close to the bar's, not exact. In `Bar` and `Skip` mode the corner is shown anyway, and an error that lands during the intro still waits for it to end, so the screen always starts blank and the error then fades in with everything else.

| Code | Meaning |
| --- | --- |
| E1 | No network, and nothing is saved on this device yet |
| E2 | The release is not published: every source answered 404 |
| E3 | The sources refused the request: blocked or rate-limited (403 or 429) |
| E4 | The sources did not answer: timeouts, server errors or a network problem |
| E5 | A release manifest failed its signature check, so nothing was opened |
| E6 | The release manifest is malformed or belongs to another product |
| E7 | The download was damaged: it did not match its signed checksum |
| E8 | No source delivered the release file |
| E9 | The saved copy on this device is damaged and nothing newer could be fetched |
| E10 | This browser is missing something the launcher needs |
| E11 | Unexpected launcher error |
| E12 | The release downloaded and verified but could not be opened |
| E13 | The launcher made no progress for 60 seconds and gave up |

- The meanings live in one place, `Errors` in `Config.js`. Add a code there, make `Errors.Which` in `Errors.js` return it, and add a case to `Platform/SDK/Cover.js`.
- The backend says why a start found nothing (`Why`: Missing, Blocked, Signature, Format or Silent, plus the per-source `Causes`). `Which` turns that into E1 to E6. E1 versus E4 depends on whether the browser reports being online.
- The log is kept on the device in `localStorage`: `SupErrors` holds the last 50 errors, each with time, code, what it means, the technical detail, the version and whether the browser was online. `SupErrorCodes` holds the full code to meaning table, so the device always carries it. Read them in the browser console, for example `JSON.parse(localStorage.SupErrors)`.
- There is no other logging: no debug journal, and no device details are collected.

## Working with Claude

- No visual checks from Claude unless the user asks for screenshots. Otherwise the user tests the visuals and Claude verifies with the test suite and by reading code. When asked: bundle `Site`, serve it with the Firebase SDK files from npm (`firebase@10.12.2`, their gstatic imports pointed at the local copies, since gstatic is blocked in cloud sessions), set `Emulator` to the auth and Firestore emulators, and sign up in Playwright.

## Rules

- Vanilla JS only.
- Every file and folder name is one word, PascalCase.
- No comments. Variables are PascalWords.
- Source stays flat in `Platform/Zero/`, no feature subfolders.
- No gradients in the app: flat colors only (faces, tiles, overlays, the clock, the grip). A test in `Platform/SDK/Shell.js` fails on the word `gradient` in the app's styles and screens. The 3D waves are drawn in solid colors on a canvas and are not gradients.
- Chats are called DMs and GCs everywhere on screen (the data kinds stay `Direct` and `Group`). Not Solos and Squads.

Center rule: every animation in Sup.html grows from the center. There is no sideways or vertical movement anywhere (no `translate` in `Shell.html`, enforced by `Shell.js`); entrances and folds scale from the center, the tab highlight fades and scales in behind the active tab instead of sliding, and `transform-origin: center` is set globally.

Panel changes (tab highlight, folds, button word) use `--Curve: cubic-bezier(.65, 0, .35, 1)`, slow-fast-slow, at .24 to .26 s.

Terms: there is no TOS popup. The footer's TOS is a link (`Law` in `Screens.js`, `.Terms`, underlined, the footer colour in every state) that opens the Terms as plain text in a new tab: `Terms.Plain(Limits, Version)` writes the same sections as plain text (title, version, each section's title in capitals, then its paragraphs), and the link points at a `text/plain` object URL of it, made once. No file ships for it, so the numbers still come from `Model.js`. No scrollbars anywhere in the app: one global rule at the top of the stylesheet hides them.

Scrolling: wheel scrolling on the app's lists goes through `Parts.Glide`: each wheel tick moves the target its full distance (`Speed` 1, line and page deltas converted to pixels) and the area closes 24% of the gap each frame (`Catch` .24), so it is quick and eased. Touch scrolling is native. CSS `scroll-behavior` is not used.

Instant fade on submit: pressing Sign In or Sign Up (or Enter) fades the page out at once (`Ctx.Fade(true)` sets `#Root.Out`, which also blocks clicks), before the sign in answers. When it succeeds, the next screen swaps in right away because the page is already faded; when it fails, the page fades back in and an error pill rises (`Ctx.Fade(false)`). Validation errors (passwords differ, a short or obvious password, a bad username) do not fade the page. Continue on the older account's username page fades the same way. After sign in the page stays faded through the empty placeholder (`Frame(..., Keep)` in `App.js`) and fades in once, on the home screen.

Sidebar (home screens): on every tab screen the page gets `Home` on the body: a 92 px sidebar on the left like REDLINE's nav (`#Side`, filled by `App.js` once from `Icons.js`) and the content in a rounded 22 px frame (`#Root`, inset 22 px) on a `#161616` page. The sidebar has the S of the logo at the top (`Icons.Mark`), three tabs centered (Chats, Camera, Photos, with your avatar at the bottom opening Profile; routes `Chats`, `Sups`, `Photos`, and `Me` from the avatar, defined as `Tabs` objects with `Route`, `Label`, `Icon` and `Big` in `App.js`) as Gravity UI icons chosen to share round shapes (comment, circle-dashed, circles-intersection for Photos; `Icons.Chats`, `Icons.Camera`, `Icons.Circles`; 21 px, gray `#949494`, white when open, scale `.9` on press). Unread: when any chat other than the open one has a newer message than your last visit (`Seen` marks), the Chats icon becomes `Icons.Fresh` (comment-dot with the dot as a solid `#25D366` circle) and its label `Chats, Unread` (`Glow` in `App.js`). It is live: one `Cloud.Inboxes` listener (your chats by `Updated`, 50 at most) runs from sign in to sign out (`Ctx.Quiet` stops it). Camera sits in the middle and is bigger (`Hub`: a 64 px button with a 31 px icon; 56 and 27 on phones). The S sits level with the panels' top and the avatar's bottom level with their bottom (both 26 px from the edge). On phones the same three are the bottom tab bar, with no hairline above it. The open tab includes its sub-screens (`Group` in `App.js`): Chats includes `Chat` and Friends (`Contacts`), which opens from the persons button in the Messages strip, beside New Chat. The header and version line are gone from these screens (the version is on Me). The sidebar and page colour fade instead of cutting. Icons are Gravity UI (MIT): comment, circle-dashed (Camera), persons (Contacts), person, arrow-left (plus square-article for Friends, megaphone, layers, hashtag, xmark, arrow-rotate-left, plus, check, copy for tiles and screens, and handset, microphone, microphone-slash, file, picture and arrow-down-to-line for calls and attachments), copied as strings into `Icons.js` so the app stays one file. The app's favicon is the S (`Letter.svg`, the `href` of the icon link in `Shell.html`, inlined by `Bundle.js`). To change it later, point that `href` at another one-word `.svg` or `.png` in `Platform/Zero/` and rebuild; a release's `Brand.json` `Favicon` with `Keep` still overrides it.

Today is gone: no tab, no screen, no `Today.js`. Messages (`Chats`) is the default screen after sign in (`Setup.Home`), the official first page.

Your avatar: a 44 px circle (36 px on phones) (`.Me8`, labelled You, made once in `App.js`, redrawn by `Own` on every screen swap and by `Ctx.Mine` when Profile saves) sits at the bottom of the sidebar (`#Side .Foot`, where Back used to be; there is no Back in the sidebar any more) on every tab screen and opens Profile. On phones the foot moves to the top right (fixed, right 16 px, in the header row) and `.Cap3` and `.Top6` leave room for it.

The favicon is the S mark alone (`Letter.svg`, the icon link's `href` in `Shell.html`; a test keeps its path equal to `Icons.Mark`). An underline was tried and taken off. The app's page and panels are Sup's dark green: `--Bg #040a06` (the same as the auth `--Night`) and `--Panel #0b130d` (the auth card's `--Panel5`); the sidebar page behind the frame is `--Panel`. Direction: a more minimal Darkroom. The empty right column on Messages is one plain line, `Pick a Chat` (`.Hollow2`, centered in the pane, no badge, no second line). Forums and Stacks are hidden: no tab, but their screens, backend and tests stay (reachable only through `Run.Go` in tests); the old Board screen is reachable the same way.


## Usernames

People sign up and sign in with a username, not an email. Firebase Auth still needs an email, so `Screens.Login` turns `ann` into the hidden login `ann@sup.invalid` (`.invalid` can never be a real address). The username is trimmed, a leading @ dropped and lowercased, must match `Limits.Handle` (3 to 20 of a-z, 0-9, _), and on sign up must pass `Guard.Check(Name)`. Sign up takes the handle from the login (`Screens.Named`), so the username and the handle are always the same; Profile shows it read only and there is no handle change any more. An older email account (not `@sup.invalid`) picks a username on its own small page. No password reset: there is no inbox to send it to. If an older account still holds the handle, a `That Username Is Taken.` pill rises, the new login is deleted (`Link.Drop`) and Sign Up comes back.

## Sups

A Sup is a Snap: a photo from the camera, encoded as base64 text, sent to one or more chats, viewed once. Camera is the Sups tab, in the middle of the sidebar, with a dotted-ring icon. Chats are worded DMs (two people) and GCs (groups of up to 25); the data kinds stay `Direct` and `Group`. Servers merging into GCs is a later round.

- Data: `Chats/{Chat}/Sups/{Sup}` holds `{Author, Caption, At, Opened, Size}` and `Chats/{Chat}/Sups/{Sup}/Body/Image` holds `{Image}` (JPEG base64, 200 to 300000 characters, captions up to 120). The body is a separate document so lists never download pictures. `Model.Sup` validates, `Firestore.rules` guards it (`Door`, `Glance`, `Finished`).
- View once: opening a Sup (`Cloud.Peek`) fetches the body and adds you to `Opened`, then tries to delete body and Sup. The delete is allowed once every member except the author is in `Opened`, so a DM's Sup is gone after one view and a GC's after everyone has looked. The author can unsend any time (`Cloud.Unsend`). Hiding after opening is enforced by the app, not the rules, and there is no expiry (no Cloud Functions on Spark).
- Cloud ops: `Snap`, `Sups`, `Waiting` (everything unopened and not yours, newest first), `Peek`, `Unsend`.
- Screen (`Sups.js`): `Sups.Lens` builds the camera stage and its whole flow (used by the Camera tab and over a chat); camera stage with a round shutter, a still with caption, chat chips (DM or GC, preselected when opened from a chat via Send A Sup) and Retake and Send, a "Waiting For You" rail, and a full-frame viewer that closes on Close, Esc or the backdrop. Pictures are re-encoded to 240000 characters or fewer (640, 480, then 360 px, quality .7, .55, .4, mirrored like the preview). The camera is `Ctx.Gear` (`Open`, `Shoot`), replaced by a fake in tests; the real one uses `getUserMedia` and a canvas.
- Not yet checked by hand: the real camera, the canvas encode, the live Firebase and every visual. The Sups rules need a deploy to the project.

## Camera, Contacts and Profile

- Camera (`Sups.js`, route `Sups`): the Messages layout (`Booth Mail`, flush): a 340 px left pane with a `Camera` title (`Top6`, `Title6`) and Waiting For You as rows styled like the Chats rows (`Gift`: the face in a green ring (`Halo8`), the sender, `Sent You A Sup` or `In <GC>`, and the age in green; empty, one plain line `No Sups Waiting`), and a right pane (`Studio`) holding the deck. In the deck a portrait frame (9:16, `.Stage`, alone and centered in `.Deck`, a flex box; no waves or other decoration beside it, the clean base the coming Photos page will share) with one primary take button, the round shutter. The buttons over the picture are frosted dark green circles. On phones the studio leaves 58 px at the top so the avatar never covers the frame. Flow, as the stage class: `Dark` (no camera, Allow Camera), `Aim` (live view; Flip Camera or double-click flips front and back, Flash is a white screen for the front and the torch for the back), then the shutter blinks black (`.Blink.Hit`, 70 ms, fades out in .22 s) and the stage becomes `Edit` (the still, with Retake, Draw, Add Text, Undo and the primary Send To), then `Choose` (Send To: a bare Back circle and a `Send To` title on the left, DMs and GCs as pill rows like the Chats rows (`--Pill5` when picked, with a green check), never Team Sup, and a full-width Send, a dim green well until one is picked; the chat that opened the camera is preselected), then `Aim Thanks` for 1.4 s. In `Edit` a frosted `Add To Week` pill sits bottom left (`More2 Keep9`, plus icon): it composes the picture the same way and keeps it in your week (`Cloud.Keep`), says `Added To Your Week` in a pill and goes to `Aim Thanks`. Reply: every opened Sup in the viewer (`Sups.Show(..., Reply)`) has a green `Reply` pill with the camera icon (not for Team Sup). On Camera it closes the viewer and swaps the deck's stage for a quick one aimed back at that chat (`Lens({ Preset, Reply, Done })`, `Mount` in `Sups.Make`), with a frosted `Replying To <name>` chip at the top centre (`.Chip9`, while aiming and editing), Close Camera, and `Send` straight to the chat; sending or closing puts the normal stage back. From the Chats Sups row, Reply opens that chat and the camera over it with the same chip (`State.Reply` in `Messages.js`). Stage class names avoid the older rules `Live`, `Off`, `Done`, `Sent` and `Gone`. Drawings: pen strokes in six colors, stored as relative points on the `.Ink` canvas (360 by 640). Text boxes: full-width dark bands with a grip you drag up and down, as many as you like, stored by relative Y. Nothing is sent as separate data: on Send, `Gear.Compose(Shot, Marks)` paints the strokes and bands onto the picture (`Paint`, shared by the screen and the encoder) and re-encodes it under the 240000-character budget; an unmarked picture goes as taken. Captions are not used now (the Sup caption is empty). The shot is center-cropped to 9:16 at up to 1280 px, mirrored for the front camera only. No video, filters or Memories yet.
- Friends (`Contacts.js`, route `Contacts`, persons icon; the data and code keep the name Contacts). It reuses the Messages layout (`Mail`, flush): a list pane with three tabs, Friends, Find and Blocked, and an Add Friend button (person-plus) that opens Find, and a card pane.
  - Friends: your friends, the ones online first (from the one `Cloud.Around` read, no extra reads). Empty: `No Friends Yet` with a green `Find People` pill that opens Find (`.Lead9`).
  - Find: a `Search Usernames` pill (`Seek6` in `.Find9`) that looks up as you type (250 ms after the last key, `Cloud.Find`, one read): `Keep Typing…` under 3 characters, the username rule when it cannot be one, `No One Is Called @x.`, `That's You.`, or the person as a row with a one-tap green `Add` (`.Line9`, `.Add9`; it turns into a green `Added` and a pill says `Added @handle`). Enter adds the person found, looking them up first if needed. Below it `Online Now`: everyone online who is not your friend and not blocked (`Cloud.Around`: `Presence` with `At` in the last 5 minutes, newest first, up to 100, you left out), each with the same `Add`. Empty: `Nobody New Is Online. Search A Username Above.` Leaving Find clears the search.
  - A row is the face, with REDLINE's online ring when online (`.Face.Live2`: `box-shadow: 0 0 0 2px <row color>, 0 0 0 4px` green; ours uses the Sup accent), the nickname or name in white, and under it `Online` in green when online, else `@handle` (`Blocked` on the Blocked tab).
  - The card: a 56 px face, name, `@handle · Online` (or `Last Seen ...`), the bio. For a friend: Message (opens the DM) and Send A Sup, Edit (Nickname up to 40, Note up to 300, only you see either), and Manage (Remove Friend, Block or Unblock). For someone not yet a friend: `Add Friend` first (green) and Message, with the line `Friends See Each Other's Photos And Can Send Sups.`, and Manage (Block).
  - Empty texts: No Friends Yet, Nobody Blocked, and the card pane's one plain line `Pick a Friend` (`.Hollow2`, like Messages).
- Contacts data: `Users/{uid}/Contacts/{other}` `{ Nick, Note, At }`, read and written only by the owner, only for a real user, never yourself, `At` fixed at creation (ops `Contacts`, `Befriend`, `Relabel`, `Unfriend`). Presence: `Presence/{uid}` `{ At }`, readable by anyone signed in, written only by its owner with the server time (ops `Beat`, `Presence`). `App.js` beats on a screen change at most once a minute, with no timers, so online means seen in the last 5 minutes (`Contacts.Live`). The rules need a deploy. Calls (audio and video) come later.
- Profile (`Settings.js`, route `Me`, opened from your avatar; it has no tab): the Messages layout (`Settings Mail`, flush). Left pane: you (`Card3`: an 88 px face that opens Picture, name, `@handle · Admin`, bio), then the sections as inbox-style rows with a badge and a hint (Account, Picture, Privacy, About), and Sign out at the bottom. Right pane: the open section with a heading (`Top3`). Account: the username (read only, it is the sign-in name), name, bio, Save. Picture: a 120 px preview, Upload Photo (or Replace Photo) and Remove Photo, and the emoji grid always open. Privacy: blocked people with Unblock, and Block a handle. About: the version only. No preference toggles yet.
- Servers are not in the nav now (they merge into GCs later); their screens stay reachable through `Go` in tests.

## Photos

The slow half of Sup, after Retro (a friends-only journal of weeks): photos are kept, not opened once, grouped by the week they were added, and only friends see them. Tab `Photos` (circles icon, the third tab), `Photos.js`, the Messages layout (`Album9 Mail`, flush).

- Left pane: a `Photos` title, `Your Week` (`N Of 12 This Week`), then a `Friends` caption and one row per friend who has photos you may see, newest first: their face (in a green ring when they added something this week), the name, and `N Photos This Week` in green or `Last Added <day>`. Empty: `No Friends' Photos Yet`.
- Right pane (`Wall9`): the person's head (face, name, `@handle`, or `Only Your Friends See These` for you) with `Add Photo` (a picture file, encoded like a Sup by `Gear.Load`), then their weeks newest first (`Week9`: a caption `This Week`, `Last Week` or `Week Of Dec 1`, and a grid of prints). A print (`Print9`) is a 3:4 picture in a 14 px frame on a `#111b14` card with the weekday stamped under it in small capitals. Tapping one opens the shared viewer with the name, day and week; yours has `Remove From Week`. Your empty week says `Nothing Yet. Add A Photo, Or Take One In Camera.`
- Adding: from Camera (`Add To Week` after the shot) or `Add Photo`. At most 12 a week (`Limits.Moments`; the client checks, the rules cannot count; over it the pill is E43 `Your Week Is Full.`).
- Data: `Users/{uid}/Moments/{id}` `{ Week, Caption, At, Size }` and the picture in `.../Body/Image` `{ Image }` (base64 JPEG, 200 to 300000), written together like a Sup (`Model.Moment`, `Model.Week` gives the Monday of the local week as `YYYY-MM-DD`). Ops `Keep`, `Moments(Uid)`, `Develop(Uid, Id)` (the picture), `Discard(Id)`, `Weeks()` (your contacts' photos, up to 50 contacts, 60 photos each; a contact who has not added you back is skipped).
- Who sees what (rules): you, and anyone you have added as a contact who is not blocked by you. Adding someone is what lets them see your weeks. Only you write or delete; nothing is ever changed. Rate kind `Moment` (1 s, 10 a minute, 60 a day). These rules need a deploy.
- Tests: the weeks case in `Platform/SDK/Cloud.js`, the Photos and Reply cases in `Platform/SDK/App.js`.

## Messages

`Messages.js` (routes `Chats` and `Chat`, the Messages tab, chat icon) holds every DM and GC conversation on one screen: an inbox pane (340 px) and a thread pane side by side, one column below 980 px. Everything is the Account's motion and parts reused as they are: the sliding-pill `.Tabs` (DM and GC in the New Chat form), the `.Fold` and `.Inner` collapse (the New Chat form, the DM and GC field groups, the emoji picker and the reply note), the crossfading `.Word` pair on the `.Go` button (Open and Create), the `Rise` entrance when a thread opens, `Bloom` on the panes, `Appear` on each message, the eased wheel glide (`Parts.Glide`, the same as the Terms sheet) on both scroll areas, no scrollbars, `--Curve` timings and no sliding. A new motion needs a new reason; it does not get new curves.

- Layers (Chats page, `Chats3`): two separate panels, no hairline. On desktop the list and the thread are each their own `--Panel` surface (22 px) with the grid's 16 px gap between them (the details panel is a third, in the same way); on phones (760 px and below) the page drops its padding and the panes take the page colour edge to edge. Icon buttons in the headers are bare (`Icon6`: 36 px, no fill, a tint on hover). The composer is one `#1f1f1f` field and Send is green. `.Square.Back5` is hidden above 980 px (the `.Square` rule used to show it on desktop).
- List: no title. The top row (`Top6 Bar6`) is the Search field (`Seek6`, magnifier, filters the rows on screen by name and preview; no reads), shortened on the right to make room for two 40 px circle buttons on `#111b14`, Friends and New Chat (the New Chat fold opens right under the row); then the Sups row, then the rows. The selected row is rounded and highlighted in `--Pill5`.
- Sups row (`Stories8`, like Instagram Stories; it replaced the Darkroom mockup's Sups Developing card): one circle per person with Sups waiting for you (`Cloud.Waiting`, grouped by sender), their face as a circle inside a 2 px green ring (`.Ring8 .Halo8`), with no name under it. Tapping opens their oldest waiting Sup in the shared viewer (`Sups.Show`, the same one Camera uses; `Cloud.Peek`, so it opens once); closing it reloads the row. The row folds away when nothing is waiting.
- Opening: Messages always opens a chat. With no chat asked for, it opens the first row, which is the chat with the latest message, or, when no chat has a message, the first row (Team Sup). That open is quiet (`Open(Id, true)`): it does not set `Picked`, so phones still show the list first. A row: a 48 px thumbnail (`Parts.Room`), the name, the time of the last message on the right (a clock today, Yesterday, a short weekday within the week, else a short date; `When`), and under it the latest message in gray, cut with an ellipsis (`This Message Was Deleted`, `Attachment` or `No Messages Yet`). Unread (newer than your last visit, not the open chat): the time turns green, the preview lighter, and a green dot sits at the end (`New6`, `Dot6`). The list is live: it follows the app's one inbox listener (`Ctx.Follow`, fed by `Cloud.Inboxes` in `App.js`), so a new message moves its row to the top and refetches only that row's preview. Previews are fetched per row (`Cloud.Messages` with a count of 1) and kept; they update when the open thread receives or sends. The pencil button folds open New Chat: DM (a handle) or GC (a name and handles, up to the limit); Open and Create start it and open it. The list refreshes after you create or send.
- Thread, modelled on WhatsApp (researched: WhatsApp's help pages on check marks, its 15 minute edit window and roughly 60 hour delete for everyone, and the chat list patterns in Stream's and MUI's chat kits): header with the thumbnail, the name as a button with a chevron (`Who2`, AriaLabel Details) and under it `N Members` for a GC or, for a DM, `Online` in green, `Last Seen <day> At <time>` or the `@handle`; and Call (handset) on the right. Send A Sup is not in the header: it is a dotted-ring circle in the composer, after the emoji and clip (`Shoot`, `.Pick2`, AriaLabel Send A Sup, shown with the Sups permission, never in Team Sup). It works like Snapchat's camera from a chat: the camera opens over the thread (`Snap8`, a layer on the thread pane, fading and scaling in from .98 on `--Curve`; full screen on phones, where the thread fills the screen), not as a tab switch. It is the same stage as Camera (`Sups.Lens(Ctx, { Preset, Done })`) in quick mode: a Close Camera circle top left while aiming, and after the shot the primary button is `Send` (paper plane), which sends to that chat at once, with a frosted `Send To` pill bottom left (`More2`) for adding others through the usual Send To sheet (the chat preselected). Sending, Close Camera, Esc or a click on the backdrop closes it back to the thread and stops the camera; switching chats or screens closes it too (`Unsnap`, from `Halt`). Friends' Send A Sup still opens the Camera tab.
  - Stream: newest at the bottom, stuck there while you are near it; a centered day label (`Day2`: Today, Yesterday, a weekday within the week, then the date); once per open, an `N Unread Messages` divider before the first message from others newer than your last visit (`Ctx.Seen`), opened scrolled to it; it goes away once you scroll to the bottom yourself (a wheel, touch, key or pointer in the stream, then reaching the bottom), press Down, or send; a `Down` button appears when you scroll up, with a green count of new messages, and jumps back; scrolling to the top loads 50 older (re-listens with a larger count and keeps your place).
  - Bubbles: grouped into runs by sender, day and 15 minute gaps (`Gap`); yours dark green on the right, others `#1d1d1d` on the left. Each bubble is lean like an error pill (22 px radius, at least 36 px high, 8px 16px padding, 500 14px/20px) and holds only its content: no name and no time inside. The last bubble of a run carries a small rounded tail at its outer bottom corner (`.Bub.Last::after`: a soft `clip-path` curve 18 px high, no taller than the bubble's corner so it meets the edge cleanly, in the bubble's own colour, mirrored by `scaleX(-1)` for yours, under the text through `isolation`; not on large emoji). In GCs the sender's name sits above the run, outside the bubble, in one of five colors (`Ink0` to `Ink4`, by `Parts.Hue`), lined up with the bubble text, and the sender's face sits beside the run's last bubble; DMs have no faces or names. Times are centered labels like the day labels (`Day2`): the day label carries the time of its first message (`Today 12:13 PM`), and a gap of 15 minutes or more inside a day gets its own time label (`Day2 Time8`). Under a bubble a small gray line (`Under8`) says `Edited` when it was edited, and under your newest message it shows the status with its icon: a clock and Sending, one check and Sent, or two blue checks and Read once every other member has read it. A message of only emoji (up to 8) shows large with no bubble. Links are clickable and open in a new tab (`noopener noreferrer`). A reply shows a quote (sender in their color, one line of text, accent bar) that scrolls to and flashes the original. Deleted reads `This Message Was Deleted` (`You Deleted This Message` for yours) in gray italics with a ban icon. Reactions are chips overlapping the bubble's bottom edge, most used first, green when yours.
  - Actions on hover beside the bubble: React (the six quick emoji) and More (Reply, Copy, Edit for your own within 15 minutes, Delete For Everyone for your own within 60 hours or anything if you own the GC, and Delete For Me, which hides it on this device in localStorage `SupHidden:<uid>`).
  - Parts on the green palette (`.Chats3` block in `Shell.html`): reaction chips are pills on `#16241a` (yours `#133a24` with an accent inset edge), the hover tools are bare circles, the quick emoji tray is a pill, the More menu is a 22 px `#16241a` sheet with pill items, a reply quote inside a bubble is a 14 px inset with a 3 px accent bar (`::before`), file cards and pictures in a bubble are 14 px, the reply or edit note above the composer (`Cite`) is a 22 px well with the same bar and a round close, and the attached files strip (`Tray2`) is a row of 32 px pills (`Chip3`: icon, name on one line, size, remove) on `#111b14`, like the composer.
  - Composer: an emoji tray button, the attach clip, Send A Sup, a text box that grows to about six lines, and Send. Enter sends, Shift+Enter breaks the line, Esc cancels a reply or edit, Up in an empty box edits your last message. Edit happens in the composer (an `Editing Message` note above it). Sending shows the message at once with a clock (`Wait`), and it becomes the real one when stored; if sending fails the text comes back.
  - Read receipts (26.12.3) travel over ARX, not Firestore: each member keeps one number in the chat's live room, `R/{Live}/S/{uid}`, the time (`At`) of the newest message from others they have seen (kind `Seen`, kept: it is not removed on disconnect or when the room is left). Opening a chat, or a message from others arriving while it is open, sends yours (`Parts.Lane` joins the room; `Mark` in `Messages.js`). The thread listens to `S` and shows two blue checks once every other member's number has reached the message. A message arriving or being sent wakes the lane, so receipts update live for the 30 s after activity; after that the lane idles off and the next open reads the stored numbers. No receipts in Team Sup. The old `Reads` collection, its rules, the `Read` and `Reads` ops and the `Read` rate kind are gone. The rules also enforce the 15 minute edit and 60 hour delete windows for chat messages (a GC owner can still delete anything). These rules need a deploy.
  - The call banner under the thread header has no negative fold margin when shut (`.Banner4.Fold.Shut`), so the stream never slides under the header.
  - Not yet: typing indicator, delivered (two gray checks), message info, forward, star, pin, voice notes, search in a chat, and delete-for-me syncing across devices.
- Sup General (a GC everyone was in) was removed: not a good idea. Its client code, model and rules are gone; a `Chats/General` document left in a project is unreadable now (no members).
- Team Sup: one update thread everyone has, like Team Snapchat (chat id `Team`, `Kind: "Team"`, `Members: []`, no owner, name `Team Sup`, no emoji, `Model.Team`; its face is the S mark on `--Pill5`, `.Team8`). `Cloud.Inbox` fetches it (creating it if missing; the rules allow only that exact document) and merges it in; with no messages it sorts last (`Model.Order`). Everyone signed in reads it; only admins (`Admins`) send, edit, delete or react there (rules: `Chat != 'Team' || Admin()` on message create and update, `Admin() && Bump()` on the chat); Sups, calls, leave, rename and add are refused. Admin posts pay the `Hall` rate. For everyone else the thread has no composer, only `Only Team Sup Can Send Here` (`.Only8`), no React and no Reply; the thread always opens with a built-in welcome run from Team Sup (`Welcome` in `Messages.js`, five bubbles under a `Welcome` label, `.Hello8`: what Sup is, DMs and GCs with the real group limit, adding friends, Sups and the camera button, and that updates show up here), drawn by the client, never stored, with no React or More; with no messages the inbox preview is its first line, `Welcome to Sup 👋`. The header says `Updates From Sup`; the details panel has an About line and its own Permissions. No read receipts. Files there are scoped `Chat/Team`, readable by everyone. These rules need a deploy. Test: the Team Sup case in `Platform/SDK/Cloud.js`.
- Details panel (GC Info): the name chevron slides a 320 px panel in from the right (`.Split`: the second grid track grows from 0 to 320 px with `--Curve`, the panel scales .96 to 1 and fades, nothing translates; the chevron turns 180 degrees; Close or the chevron folds it; it stays open across chat redraws while it is that chat). Everything in it is a pill on the green wells (`#111b14`, hover `#16241a`, open `--Pill5`), styled under `.Chats3 .Side2`. It holds the head (face, name, members, Close), then:
  - Members · N: owner first, then admins, then everyone else, each a pill row (face, name, an `Owner` tag in green or `Admin` tag in mint, `@handle · bio`). A row you can act on is a button (`Opens`, AriaLabel Manage, chevron turns 90 degrees) that folds open its pills: Make Admin or Remove Admin (with the Promote permission), Make Owner (owner only), Remove (red `Hot3`, with the Remove permission; only the owner removes admins). In a DM the other person's row folds open Block.
  - Add People (with Add): a pill field for comma separated usernames and Add.
  - GC Info (with Edit): GC Emoji, Upload, Replace or Remove Photo, Rename.
  - For the owner, Members Can and Admins Can: ten switches each (`Switch8`, a pill track whose knob crossfades from the left dot to the right one, no sliding), one per permission. For everyone else a read only Permissions list with who can do each. Team Sup and DMs keep a short fixed list.
  - Leave GC (red) for anyone but the owner.
- GC roles (26.12.3): a GC has an owner, `Admins` (uids, members only, up to 25) and `Perms` (a map from permission to `Everyone`, `Admins` or `Owner`). Both fields are optional, so older GCs use the defaults. The permissions are `Model.Acts`, with defaults in `Model.Standard` and the same table in `Standard()` in the rules: Send, React, Files, Sups and Calls default to Everyone; Add, Remove, Edit (name, emoji, photo) and Delete (anyone's messages) to Admins; Promote (make and unmake admins) to Owner. The owner can always do everything, and only the owner changes `Perms` or hands over ownership. `Model.Can(Data, Uid, Act)` and the rules' `Can(Data, Act)` answer the same question. The rules split the old owner-only `Manage` into `Retitle` (Edit), `Enlist` (Add, members only grow), `Dismiss` (Remove: never the owner or yourself, admins only by the owner, clears `Live` and drops the removed from `Admins`) and `Appoint` (Promote, admins must be members), all paced as Manage, and the owner's `Manage` now also checks `Admins` and `Perms` (`Crew`). Sending checks Send and, with files, Files; reacting React; deleting others' messages Delete; Sups and calls Sups and Calls. Leaving drops you from `Admins`. Ops: `Cloud.Promote`, `Cloud.Demote`, `Cloud.Permit(Chat, Act, Level)`; `Exclude`, `Leave` and `Repicture` follow the roles. On screen: without Send the composer becomes `Only Admins Can Send Here` (or `Only The Owner Can Send Here`), without React the React button goes and the chips stop toggling, without Files the clip goes and paste or drop is ignored, without Calls or Sups their header buttons go. These rules need a deploy. Tests: the GC roles case in `Platform/SDK/Cloud.js` and the GC Info case in `Platform/SDK/App.js`.
- Nothing redraws for a live update: the thread keeps each message's element while its data, its place in a run, its status line and its open menus are unchanged (a signature per message, `Built` in `Thread`), and keeps day and time labels and the Team welcome the same way; only new or changed messages are made, and a changed one gets `Kept` so it does not replay the entrance (`.Msg.Kept`). `Dom.Patch` puts the list in place without moving what is already there. The inbox rows work the same way (`Listed` in `Messages.js`): a row is rebuilt only when its chat, unread state or time changes, and even then it keeps its face and name, so photos never flash back to emoji; a changed preview keeps its old text until the new one arrives. The Chats icon only swaps when the unread state changes. Test: the in place case in `Platform/SDK/App.js`.
- Opening a chat (and receiving in it) marks it seen. The stream is live (`Cloud.Listen`), so new messages appear without a reload.
- Not checked by hand: how it looks and feels, long threads, attachments in a real browser. Older messages beyond the newest 50 are not loaded yet.
- Pills on Messages (asked for: pill-ify everything there): every control on the Chats screen is a full pill, `border-radius: 999px` (`Seek6`, the rows' hover and selected highlight, the icon buttons, Back, Send, Down, day labels, `Only8`, pill buttons, `Go`, reaction chips, emoji, menu items, the New Chat tabs and inputs), and the composer, the More menu and reply quotes are 22 px (a pill at one line that stays rounded as it grows). There are no inbox filters: All, DMs and GCs are gone. The radius test allows 999px.
- Radii, one scale for the whole app (a `Shell.js` test enforces it): the big panels of the two-pane screens (`.Mail .Pane`, `.Chats3 .Pane`) are 40 px, concentric with what sits in their corners (a 40 px circle 20 px from the edge, the 44 px composer 18 px from it, the camera frame 18 px inside the studio), and the test allows 40 px only on panes and the auth card; 22 px surfaces (frame, panes, panels, tiles, stage, sheets, bubbles, the composer, menus, quotes), 14 px and 12 px for larger groups and rows (inputs, member and permission rows), full pills (`999px`) for every small part (reactions, emoji, chips, tags, pills, day labels, menu items, search, list rows, tab highlights, the grip), and every square thing is a circle (`50%`: faces of every size, badges, ticks, dots, icon buttons, `Square`, `Round`, Send, Down, the sidebar buttons). The test checks that any rule with equal pixel width and height and a radius uses 50%. Circles were asked for, replacing the older rounded squares and the old never-a-face-circle rule.
- Faces: a person's face is their photo or, without one, an emoji on a dark tint (`Hue0` to `Hue4` by a hash of the uid), as a circle, never initials (`Parts.Face`, `Parts.Paint`, `Parts.Room`). The profile's `Avatar` is either an emoji (up to 16 characters) or a photo's file id (20 letters and digits, `Model.Photo`); the model and rules allow up to 64. Photos: Profile's Picture section crops the picked image to a 256 px square JPEG at .85 on a canvas (`Settings.Square`), `Cloud.Picture` uploads it as a Public file (`Files`, at most 400000 bytes), points `Avatar` at it and forgets the old photo; `Cloud.Unpicture(emoji)` goes back to an emoji and forgets the photo. Faces download a photo once per session and show it as an object URL (`Parts.Snap`); if it fails they keep the emoji. The emoji grid's cells are bare: dimmed, full on hover, the chosen one larger. With no `Avatar` the emoji is picked from `Parts.Glyphs` by a hash of the uid (`Parts.Glyph`). Picking an emoji on Profile saves on pick. A GC's face is the chat's `Emoji` field (null at creation, set only by the owner): an emoji (`Cloud.Restyle`, 16 characters at most) or a photo's file id (`Cloud.Repicture(Chat, Bytes, Type, Hash)`: screened like a profile photo, uploaded scoped `Chat/<id>` so only members can download it, and the old photo is forgotten; picking an emoji forgets it too). The owner changes it from Settings in the details panel: GC Emoji, Upload Photo (Replace Photo) and Remove Photo, which goes back to the hashed emoji. With none set it is hashed from the chat id. The rules allow an emoji or a 20 letter id; they need a deploy. The Chats rules now expect `Emoji` on new chats, so they need a deploy. When in doubt, match the Account page.
- Placement: on Messages, Camera, Contacts and Profile the page drops the rounded frame (`body.Home.Flush`, set by `App.js` when the screen's classes include `Mail`): the two panels sit straight on the `#0c0c0c` page, their top level with the top of the S logo (26 px, the same number as `#Side .Mark`), with the same 26 px below and to the right, and the left edge at the sidebar's 92 px. A test keeps the logo top and the panel margins equal.

## Block list

`Platform/Zero/Guard.js` (loaded before `Model.js`; `Model.Vet` and `Model.Watch` use it). Tests: `Platform/SDK/Guard.js`, plus the block list, banned picture and gaps cases in `Platform/SDK/Cloud.js`, and the live text cases in ARX.

- Policy: cursing is fine everywhere, names included. Blocked everywhere, worst first: `Minor` (loli, pedo, jailbait and the like; sexual or suggestive words next to an age under 18 or child words; cp next to trading words), `Slur`, `Harm` (self harm said about yourself or at someone: kys, kill yourself, I want to die; the message points to 988 and findahelpline.com) and `Sexual` (explicit words only: porn, nudes, blowjob, rape...; insults like dick or slut count as cursing). `Guard.Check(Text)` returns `{ Ok, Kind, Note }`; the old `Where` argument is ignored. Blocked writes throw `Code: "Blocked"`. Every user text that goes through `Model.Text` is vetted, so every field is covered on the client.
- Terms are kept base64 in `Lists` by kind and mode: `Any` (letters may be split by anything, spaces too: the n-word family and faggot), `Part` (inside words) and `Whole` (a whole word, plus s or z; phrases like kill your self allow any gap between words, including none). `Safe` words are removed before matching (sniggering, torpedo, spic and span, cum laude...; a trailing `*` takes any ending). `Hint` holds suggestive words that count only next to an age.
- How text is folded, the same on the client and in the rules: lowercase; strip invisible and joining characters (format characters, combining marks, Hangul fillers, braille blank, `*`, `_`, `~`, backtick); map every look-alike letter to a-z (a table built from NFKC, accents and a hand list: Cyrillic, Greek, Cherokee, small caps, superscripts, IPA, strokes, upside-down letters, fullwidth, math, circled, parenthesized, squared and regional indicator letters); `ph` to `f`; remove safe words. Patterns then allow leet inside a word (`4@^` a, `3` e, `1!|` i or l, `0` o, `5$` s, `7+` t, `96` g, `8` b, `2` z, `<` c; not at the first or last letter except in `Any` terms, so "lol!" stays lol), repeats (`niiiigger`), letters spaced one by one with anything between (`n.i.g.g.e.r`, `k y s`), and doubled letters must stay doubled (so Nigeria, con and pros and cons pass).
- The client also catches what the rules cannot: multi-character leet (`|\|`, `\/`), upside-down text, kms (not after a number) and cp, and the age context.
- Rules: `Guard.Rule()` writes `Folded` and `Decent` into `Firestore.rules` (`node Platform/Zero/Guard.js Write`); a test fails if they differ. The rules engine allows 4096 characters and 100 groups per regex, so the patterns have no groups (the folded text is padded with spaces for word edges) and are split into several `matches`. Backslashes are doubled and Unicode is written as `\\x{...}`. `Decent` is on every text a user writes that others see: messages and edits, profiles, GC names, Sup captions, server names, about and nicknames, ban reasons, channel names and topics, board posts, articles, forums, threads and file names. Contact nicknames and notes are private and not checked.
- The live lane: `Guard.Live()` is the check for typed live text in ARX's `Live.json` (`node Platform/Zero/Guard.js Wire ../arx/Platform/Zero/Live.json`, then deploy from ARX). The Realtime Database cannot replace by regex and refuses big combined patterns, so live text must be plain printable ASCII and is checked with one regex per pattern. `Guard.Lane(Text)` is the same check on the client; `App.js` passes it to `Arx` as `Vet`, so text that would be refused is never sent.
- False positives are checked against a 274,000 word English list and 500,000 random three-word phrases: what is left are real slurs and a few obscure words (paedo, sext).
- Pictures: `Guard.Sniff` reads the real type from the bytes (JPEG, PNG, GIF, WebP; anything else is not a picture, whatever it claims). `Guard.Fingerprint` makes a 64-bit difference hash (dHash, 9 by 8 gray) in the browser, and `Guard.Distance` compares two. Admins ban a print with `Cloud.Forbid(hash)` into `Banned/{hash}` (rules: admins create and delete, everyone signed in reads), and `Cloud.Screen` refuses a picture within 10 bits of any banned print, so resized or recompressed copies are caught. Profile photos, image attachments, Sups and week photos all go through it: `Cloud.Snap` and `Cloud.Keep` take the print as a last argument (`Sups.Fingerprint(Base64)` makes it in the browser), check the real type from the bytes and refuse a near copy of a banned print with `Blocked` (E30), after the shape check. The banned list is read once per 10 minutes per session (`Known` in `Cloud.js`), not once per picture. `Guard.Images.Classify` is an empty hook for a real nudity classifier (an on-device model, or a vision API from a server).
- Not done, and honest about it: the image checks run on the client; a slur split across two messages, written as a picture or in another language passes; tags and forum category names are checked on the client only (the rules cannot loop over a list).

## Error pills

Every error in the app is a pill in the bottom right (`Alerts.js`; `Ctx.Fail(Key or Problem)`, made in `App.js` on the page body and given to every screen and the profile and Account contexts; `Parts.Try` and `Parts.Say` send to it). Mistakes the person can fix themselves say so in plain Pascal Case words (a short or obvious password, passwords that differ, a missing name, the TOS not ticked, a wrong password, a taken username, too many files, slow down, no connection, a refused message). Anything else, which only support can untangle, reads `Sup Error E<N>. Ask Support.` and nothing more. Every error has a code either way, and the code is what the device log records.

The pill matches the other pills verbatim, with no border: Upload Photo's shape (at least 36 px high, 8px 16px padding, 22 px radius, 500 14px/20px), all one width like Sonner's (360 px, or the window less 28 px), text on the left and wrapping when long in `--Pill5` on the auth pages and `#222` (the `.Pill` grey) elsewhere. The stack follows shadcn's toasts (Sonner 2), measured from its source:

- Layout: an `ol.Alerts` 26 px from the bottom right (on phones 14 px, above the tab bar). The newest is in front (`D0`); the two behind (`D1`, `D2`) take the front pill's height, rise 14 px each (`Lift`) and shrink 5% each (`Shrink`), dimmed to .7 and .45 with their words hidden. Three show at most (`Most`); a fourth waits hidden (`Hide`) and comes in as others leave.
- Hover, press or keyboard focus fans them out (`Wide`): each at its own measured height, 14 px apart (`Gap`), at full size, with a 14 px bridge above so the pointer can move between them. Leaving collapses them again.
- Timers: 5 s each (`Alerts.Life`), run only for the visible three, paused while the stack is open, pressed, focused or the tab is hidden, and they keep the time left (Sonner's remaining time), so a pill never loses or gains time. A repeat of the same words already showing restarts its timer instead of stacking.
- Motion: a new pill fades and scales in from .96 (`Shut`) and the others step back on `--Curve` (.32 s). An expired one just fades out where it is (`Gone`, opacity only) and is removed after 320 ms (`Leave`), so a pill behind never comes forward as it leaves. `prefers-reduced-motion` turns the transitions off.
- Access: labelled `Notifications Alt+T`, `aria-live` polite. Alt+T opens the stack and focuses it, Esc collapses it and gives focus back.
- Notes: `Ctx.Notify({ Title, Text, Action: { Label, Run }, Life, Closed })` puts any notice in the same stack (a title over gray text, an optional action button `Act7`, `Life: Infinity` to stay until closed) and returns `{ Close }`. Errors go through `Ctx.Fail`, which is `Raise`: it logs, then notifies.
- The stack's rise and fan are the one vertical movement in the app, asked for to match shadcn; they move by `bottom`, not `translate`. Plain notices that are not errors (Saved, Copied, Blocked, Sent To 1 Chat, Added To Your Week) are pills too: `Ctx.Say(Text)` is `Notify({ Text })`, so nothing on the page ever moves for a notice. There is no status line any more. The call card keeps its own end words.

Obvious passwords (`Obvious` in `Screens.js`, sign up only): a short list of the most common passwords, anything containing the username, one character repeated, or a straight run of a-z0-9 forwards or backwards. Under 6 characters is caught before asking too.

The codes start at E14 so they never collide with the Launcher's E1 to E13. `Alerts.Codes` is the one table (key, number, meaning, plain words or null); `Alerts.Which` maps a Firebase auth code, a driver code (`Denied`, `Slow`, `Blocked`, `Missing`) or the message text to a key. Each error is also logged on the device in `localStorage.SupAppErrors` (the last 50: time, code, meaning and the technical detail), for support.

| Code | Meaning | Shows |
| --- | --- | --- |
| E14 | Wrong username or password | Wrong Username Or Password. |
| E15 | That username is taken | That Username Is Taken. |
| E16 | The password is shorter than 6 characters | Passwords Need At Least 6 Characters. |
| E17 | The username is not 3 to 20 of a-z, 0-9 and _ | Usernames Are 3 To 20 Of a-z, 0-9 And _. |
| E18 | No password was entered | Enter Your Password. |
| E19 | Too many sign in attempts | Too Many Attempts. Try Again Later. |
| E20 | No connection | No Connection. Try Again. |
| E21 | Sign in is turned off for this project | Sup Error E21. Ask Support. |
| E22 | The two passwords do not match | The Passwords Don't Match. |
| E23 | The username was refused by the block list | Pick A Different Username. |
| E24 | No name was entered (retired with the profile step) | Enter Your Name. |
| E25 | The Terms were not ticked (retired with the profile step) | Agree To The TOS To Continue. |
| E26 | The Terms agreement could not be recorded | Sup Error E26. Ask Support. |
| E27 | The profile photo could not be saved | Sup Error E27. Ask Support. |
| E28 | The rules refused the request | Sup Error E28. Ask Support. |
| E29 | A rate limit was reached | Slow Down. Try Again In A Moment. |
| E30 | The text or picture was refused by the block list | That Can't Be Sent. plus the reason (`Refusals` by kind; the self harm one points to 988 and findahelpline.com), or That Picture Isn't Allowed On Sup. |
| E31 | The account could not be loaded | Sup Error E31. Ask Support. |
| E32 | More than 10 files in one message | At Most 10 Files At Once. |
| E33 | The file is empty | That File Is Empty. |
| E34 | The file is over 4 MB | Files Can Be Up To 4 MB. |
| E35 | Already in a call | You're Already In A Call. |
| E36 | This browser cannot make calls | Calls Aren't Supported In This Browser. |
| E37 | That Sup was already opened or unsent | That Sup Is Gone. |
| E38 | The picture could not be read | Sup Error E38. Ask Support. |
| E39 | Something asked for was not found | Sup Error E39. Ask Support. |
| E40 | Unexpected error | Sup Error E40. Ask Support. |
| E41 | The password is too easy to guess | Pick A Less Obvious Password. |
| E42 | The profile could not be created at sign up | Sup Error E42. Ask Support. |
| E43 | This week already holds 12 photos | Your Week Is Full. |

Add a code at the end of `Alerts.Codes` and this table; never reuse a number. Tests: `Platform/SDK/Alerts.js` (no emulator), and the Account and profile cases in `Platform/SDK/App.js`.

## Wording

The app never names Firebase, UniFi, the project or "backend" on screen. Errors are only codes (Error pills). What other text is left (the call card's end words, a screen that fails to draw) goes through `Parts.Plain`, which turns permission errors into "You Can't Do That", network errors into "No Connection. Try Again." and anything else that mentions Firebase, Firestore, Google APIs, the project or the emulator into "Something Failed". The config in `Setup.js` still holds the project id, since the app needs it to connect.

## ARX

ARX is Sup's live lane: anything stale within a second (typing, keystrokes, calls) goes over the Realtime Database, everything kept stays in Firestore. The code and its docs live in the ARX repo (`Docs/Scope.md` there); Sup carries copies of `Arx.js` and `Realtime.js`.

- `Ctx.Arx` is made at sign in (`Arx.Create` in `Build` in `App.js`). Nothing loads or connects until a screen calls `Ctx.Arx.Join(Key)`; it drops the connection after 30 s without sending or `Wake()`.
- Room keys: every DM and GC has `Live`, a random 20 letter key (`Model.Direct` and `Model.Group` take it, `Cloud` makes it with `Driver.NewId()`). Only members read the chat document, so only members can reach its room. `Cloud.Room(Chat)` returns the key (Team Sup has none), arming an older chat that has none. Leaving (`Cloud.Leave`) and removal (`Cloud.Exclude`) set it to null, so the next member to join a room makes a new one and the one who left loses it.
- Rules (`Firestore.rules`): new chats need a valid `Live` (Team Sup's is null), `Arm` lets any member set it once while it is null, `Leave` must clear it, and the GC owner may set it to null or a new key. These need a deploy.
- The Realtime Database rules are `Platform/Zero/Live.json` in ARX, deployed from there: `firebase deploy --only database --project unifiswitcheri --config Firebase.json`.
- The database URL comes from the Firebase config's `databaseURL`, else the SDK's default for the project (`https://<projectId>-default-rtdb.firebaseio.com`, US).
- Tests: room keys in `Platform/SDK/Cloud.js`, the `Web.js` codes in `Platform/SDK/Web.js`. The live lane itself is tested in ARX.
- The app uses it for read receipts (`Seen`) and voice calls (`Call`, `Voice`); see Calls. Typing is next.
- Tests: the App tests run the real screens on an in-memory lane (`Memory` in `Platform/SDK/App.js`); the Realtime Database rules for `S`, `C` and `V` are tested in ARX.

## Files and pictures

Attachments in DMs and GCs (26.12.3). `Parts.Attach`, `Parts.Files`, `Parts.Shrink`, `Parts.Look` in `Parts.js`.

- Attaching: the clip, pasting a picture into the message box, or dropping files on the thread. Each file shows as a chip above the composer (icon, name, size, remove) in a fold; up to 10 a message, 4 MB each. Sending shows the message at once with `Sending N Files` (then `Sending 2 Of 5`), and the chips clear when it is stored; if it fails, the text and the chips stay.
- Pictures (JPEG, PNG, WebP, by their bytes, `Guard.Sniff`) are re-encoded before upload when longer than 1600 px or over 500 KB: JPEG at .82, on white, at most 1600 px on the long side (`Shrink.Most`, `Shrink.Keep`, `Shrink.Quality`), kept only if smaller. Re-encoding also drops the photo's metadata (location included). GIFs go as they are. Every picture is screened (`Cloud.Screen`, banned prints) and stored with its real type; a file that claims to be a picture but is not one is stored as `application/octet-stream`.
- In the thread, a picture shows inline (at most 280 by 320 px) and opens the viewer (`Parts.Look`: one shared full-frame `.Viewer` on the body, with the name, Save and Close; the backdrop and Esc close it). Any other file is a card: a file badge, the name, the size and a download arrow. Pictures download once per session (`Parts.Snap`, the same cache as faces).
- Storage: unchanged in shape (`Files/{id}` and `Files/{id}/Chunks/{n}`, 512 KB chunks, scoped `Chat/<id>`), but chunks are now Firestore bytes, not base64 text, so a file costs about a quarter less storage and download. The rules accept only bytes (`Data is bytes`, at most 524288). `Model.Join` still reads old text chunks. Both drivers carry bytes (`Rest.js` as `bytesValue`, `Web.js` as `Bytes`). These rules need a deploy.
- Tests: the bytes case in `Platform/SDK/Cloud.js`, and the Files and pictures case in `Platform/SDK/App.js`. Not checked by hand: the canvas re-encode, paste and drop in a real browser, and how it looks.

## Calls

Voice calls in DMs and GCs (26.12.3), no WebRTC: ringing is a Firestore document, the voice goes over ARX.

Turned off for now: `Calls: false` in `Setup.js`. Real audio was never checked on a device, and they need the ARX database rules and the `Calls` index deployed. With it off `App.js` makes no `Ctx.Calls`, so there is no Call button, no Join banner, no ring listener, no call listener per thread and no Start Calls permission switch. The code, rules and tests stay; the calls test launches with `Calls: true`. Set it to true once calls are tried on two real devices.

- Ringing: `Chats/{chat}/Calls/{call}` `{ Caller, Members, At, State, Ended }` (`Model.Call`). Members start one (`Cloud.Ring`, rate kind `Call`; never in Team Sup, not to someone who blocked you, `Members` must equal the chat's). `State` goes `Ring` to `On` (`Cloud.Answer`) and anything to `Over` with the server time in `Ended` (`Cloud.Hang`); nothing else changes and nothing is deleted. Everyone signed in listens once for their own rings (`Cloud.Rings`: a collection group query on `Calls`, `Members` array-contains you, `State == "Ring"`, limit 10; the rule only lets you list calls you are in), and an open thread watches its own (`Cloud.Calls`). The collection group needs the `Calls` index in `Indexes.json`. Rules and index need a deploy.
- Voice: in the chat's live room. `R/{Live}/C/{uid}` is who is in the call (your join time, removed when you leave or drop), `R/{Live}/V/{uid}` your latest packet. The microphone goes through an AudioWorklet into WebCodecs `AudioEncoder` (Opus, 48 kHz mono, 16 kbps, 20 ms frames, DTX and in-band FEC), so silence costs almost nothing. `Voice.Create` gathers frames and sends them as one packet whenever the previous one is acknowledged (at most every 100 ms through the lane's pacing): two bytes of sequence, a count, then each frame with its length, encoded Base93 (`Voice.Pack`). A slow network makes packets bigger, not lost; a backlog keeps only the newest 25 frames (half a second). Each listener plays every frame newer than the last it heard (16-bit sequence, wrapping), through `AudioDecoder` into a per-person playhead about 120 ms ahead, reset when it starves or lags past 600 ms. About 2.5 KB a second per speaker while talking.
- At most four in a call: by join time, the fifth sees Call Is Full and leaves (`Voice.Most`; enforced by the client, the database cannot count).
- Screen (`Calls.js`, created at sign in on the page body): Call (handset) in the thread header, not in Team Sup. The call card sits bottom right: the chat's face and name, `Calling…`, `Connecting…` or the running time, the faces of the others (a green ring while they talk), Mute and Hang Up. Incoming: `Incoming Call` or `Incoming GC Call` with Decline and Accept, and a soft two-tone ring (`Voice.Gear.Tone`) for up to 45 s. Declining a DM ends the call; declining a GC call only dismisses it. An open GC (or DM) with a call in progress shows `Call In Progress` (or `Call Ringing`) with Join under the header. No answer in 45 s ends an outgoing call, nobody there in 12 s ends a join, and the last one left ends the call; hanging up a GC call you are not alone in only leaves it. Sign out hangs up. The lane is held online for the whole call.
- Browsers: needs WebCodecs Opus and AudioWorklet (current Chrome, Edge and Firefox; Safari only where it ships `AudioEncoder`). Otherwise the app says Calls Aren't Supported In This Browser. A refused microphone says Allow The Microphone To Call.
- Usage on Spark: Firestore pays three writes a call (ring, answer, end) plus one read per ring per person. The Realtime Database pays the voice: about 9 MB an hour downloaded per listener while the other talks, so the 10 GB a month covers roughly a thousand person-hours of talking.
- Tests: `Platform/SDK/Voice.js` (packing, ordering, backlog, mute, leaving, four at most; no emulator), the calls case in `Platform/SDK/Cloud.js`, and two Voice calls cases in `Platform/SDK/App.js` with a fake microphone and speaker (`Phone`). Not checked: real audio, echo, latency on a real network, and how it looks. The real gear (`Voice.Gear`) is not covered by tests.

## Rate limits

Every write that matters is rate limited on the server, in `Firestore.rules`, so a modified client or a script writing to Firestore directly is held to the same limits. Spark has no Cloud Functions, so the rules are the only place this can live.

- Each user has one document per kind at `Users/{uid}/Rates/{Kind}`: `{ At, Minute, Minutes, Day, Days, For }`. Every limited write must update it in the same commit, with `At` the server time and `For` the path of the one document it pays for (`Paced(Kind, Path)` in the rules). One bump pays for one document, so batching does not get around it.
- The rules check every step of the rate document (`Rated`): at least the gap since the last one, the minute and day counters go up by exactly one and stay under their caps, and a window resets only once it has really passed (60 s, 24 h). It cannot be deleted, and only its owner reads it.
- The table is `Model.Rates` and `Rates()` in the rules, the same numbers (a test keeps them equal): `[gap ms, per minute, per day]`.

| Kind | Gap | Minute | Day | Covers |
| --- | --- | --- | --- | --- |
| Send | 200 ms | 40 | 3000 | DM and GC messages |
| Hall | 1.5 s | 10 | 400 | Team Sup messages (admins) |
| Touch | 200 ms | 60 | 3000 | edits, deletes and reactions in chats, opening a Sup |
| Chat | 1 s | 10 | 100 | new DMs and GCs |
| Manage | 500 ms | 20 | 300 | rename, emoji, photo, add, remove, hand over, leave |
| Sup | 300 ms | 30 | 300 | sending a Sup |
| Beat | 20 s | 3 | 1500 | presence |
| Profile | 1 s | 10 | 100 | sign up, name, bio, picture, handle |
| Social | 300 ms | 30 | 500 | contacts and blocks |
| File | 1 s | 10 | 100 | uploads |
| Chunk | 0 | 40 | 160 | upload chunks (512 KB each, so about 80 MB a day) |
| Post | 300 ms | 40 | 600 | servers, board, stacks, forums |
| Call | 3 s | 6 | 100 | starting a call (answering and ending are Touch) |
| Moment | 1 s | 10 | 60 | adding a photo to your week |

- Not limited: deletes (each document can be deleted once and every create is paced, so deletes are bounded by creates), arming a chat's room key (only while it is empty, and emptying it is paced), Team Sup's creation (one document, once), and admin bans. A Sup's picture can only be written in the same commit as its Sup, a joined mark only with the membership it marks, a handle only with the profile that names it, and agreeing to the Terms is paced as Profile.
- Reads: every list query must carry a limit, at most 100 (500 for messages, contacts and members, 200 for blocks, joined, bans and channels, 1000 for banned prints), checked by `Capped(N)` in the rules and clamped in `Cloud.js`, so no one can pull a whole collection in one read. Single reads cannot be limited by rules.
- Live lane (ARX): every live write carries the server time in `P/{uid}`, in the same update, and the rules refuse one sooner than 50 ms after the last; the client sends at most one every 100 ms, keeps only the latest value of each path, and retries once if refused.
- The client (`Do(Kind, Path, Writes)` in `Cloud.js`, also exposed for tools and tests) learns its rate document once per kind per session, waits out the gap itself, queues writes of one kind, and guesses window resets from its own clock with a margin. If a guess is refused it reads the document again and retries once counting up only, which is always allowed under the cap. Over a cap it throws `Code: "Slow"` with "Slow Down. Try Again In A Moment." without sending anything.
- Each limited write costs one extra write (the rate document), and a refused rule check still costs nothing.
- Tests: `Platform/SDK/Rates.js` (the table matches, no create or update rule outside the exempt list skips pacing, every list rule is capped, and the exempt writes are tied) and the rate and gaps cases in `Platform/SDK/Cloud.js`. The Cloud tests take a few minutes because the client waits out the gaps.
- These rules need a deploy, together with the new release: older clients do not send rate documents, so every write from them is refused once the rules are live.

## Fixed in the bug pass

- `Web.js` gives SDK refusals the codes `Cloud.js` checks (`Denied`, `Missing`, `Failed`); new DMs and viewing a GC's Sup failed in the browser without it.
- Messages no longer re-fetches the newest 50 messages and every chat's preview after each send, edit, delete or reaction (the live listener already has them); the inbox reorders locally. This was over 100 reads per message.
- `Rest.js` `Watch` polls (every 150 ms, or `Poll`) and calls back on changes, like the SDK's live listener, so tests exercise the same path as the browser.
- Opening chat A then quickly chat B no longer shows A's thread under B.
- Signing out or switching accounts while an earlier sign in is still loading no longer shows the earlier account's screens (`Turn` in `App.js`); signing out closes the live lane (`Arx.Close`); the back trail keeps the last 50 screens.
- The camera no longer stays on when you leave Camera while the permission prompt is open, or flip twice quickly.
- Changing a handle must free the old one (rules), so handles cannot be hoarded; `Cloud.Find` returns null for anything that is not a valid handle; Sup captions pass `Decent`.
- A failed upload deletes its partial file; downloading an incomplete file says so; downloads release their object URL.

Known and not fixed: anyone with the Add permission (admins by default) can add anyone (including someone who blocked them) to a GC, because rules cannot loop over the member list; the person added can leave. The rules cannot check a picture's content, see Block list. Limits are per account, so many throwaway accounts get many budgets; Firebase Auth throttles sign-ups per address, and App Check would be the next step.

