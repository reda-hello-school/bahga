# بهجة — a walkable 3D garden

A first-person, phone-portrait 3D garden in Egyptian Arabic (RTL). The user walks a
garden path with one thumb, plants seeds in soil beds and terracotta pots, waters them
and watches them grow over real days. The plant state persists in the browser.

Live: https://reda-hello-school.github.io/bahga/

Everything is static files. There is no build step, no bundler and no framework.
`index.html` loads `three.min.js`, then `app.js`, and `app.js` builds the whole scene.

---

## File map

| File | What it is |
| --- | --- |
| `index.html` | The page: head/meta, all CSS, all UI markup (top bar, prompt pill, seed sheet, save sheet, line bar, buttons). |
| `app.js` | The whole application: scene, terrain, trees, beds, pots, plants, growth, store, UI wiring. |
| `three.min.js` | three.js, vendored. |
| `lines365.json` | 365 daily lines in Egyptian Arabic, one per day of the year. |
| `tex/` | Every texture: painted skies, surfaces, foliage cards, blooms, sprigs, fruit, props. |
| `audio/` | Ambience beds and sound effects (see `LICENCES.md`). |
| `NOTES` / `BUILD-LOG.md` | The build log, newest at the bottom. Read the last few sections first. |
| `SPRITES.md` | How plant and prop sprites are made and wired. |
| `LICENCES.md` | Asset provenance and licence, per file. |

---

## Run it locally

Serve the folder over HTTP (not `file://` — textures and audio need real requests):

    cd bahga3 && python3 -m http.server 8100
    # open http://127.0.0.1:8100/index.html?go

`?go` skips the intro tap. `?day` and `?night` pin the clock at 11:00 and 22:00, which is
how day/night is compared without waiting for the hour to come round.

Headless check at phone size (this is how every visual claim in the build log was made):

    google-chrome --headless=new --no-sandbox --disable-gpu --enable-unsafe-swiftshader \
      --hide-scrollbars --window-size=390,844 --screenshot=/tmp/shot.png \
      'http://127.0.0.1:8100/index.html?go&day'

A headless browser here renders on the CPU, so it is roughly 0.3 fps. That is fine for
stills and for comparing relative cost, and useless as a frame-rate figure for a phone.

---

## Deploy

The live site is GitHub Pages on `reda-hello-school/bahga`, branch `main`. There is no
git checkout on this machine; deploys go through the GitHub API with a fine-grained token
in the vault (`github-publish-token-hello-school-…`), building blobs, a tree and a commit,
then fast-forwarding the branch.

The deploy helper (`deploy.sh`, kept outside the repo) uploads: `index.html`, `app.js`,
`three.min.js`, `lines365.json`, `audio/*.mp3`, `tex/*.webp`.

### The rules a deploy has to follow

1. **Bump the version.** `index.html` loads `app.js?v=N`. GitHub Pages serves stale files
   for up to a couple of minutes, so every deploy bumps `N` by one.
2. **Strip the debug handles before uploading.** The working copy carries
   `window.__debug = {…}` and `window.__scenes = COUNT;` for headless inspection. Replace
   them with a comment line before the push, and restore them in the local copy afterwards.
   Never ship them.
3. **Pull before you push.** Read the remote `app.js` and `index.html` and diff them against
   the local files first, so a deploy never silently reverts someone else's work.
4. **Keep the six install/identity head lines** in `index.html`, byte for byte:

       <meta name="mobile-web-app-capable" content="yes">
       <meta name="apple-mobile-web-app-capable" content="yes">
       <meta name="apple-mobile-web-app-title" content="بهجة">
       <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
       <title>بهجة</title>
       <link rel="manifest" href="manifest.webmanifest">

   The app's name is **بهجة**. Never "مس رضا" or anything else.

### Verify after every deploy

- Poll `index.html` until the served `<script src>` shows the new `?v=N`.
- `md5sum` the served `app.js` and compare it with the file you uploaded. They must match.
- Diff the live `<head>` against the local head; it must be byte-identical.
- Fetch the textures the change touches and confirm HTTP 200.
- Take a screenshot from the **live URL**, not the local build, at 390×844, and look at it.

---

## Hard design rules

These come from the user and from her designer across the build. They are not stylistic
suggestions; breaking one is a defect.

**Never**
- No boundary wall, hedge or fence around the garden.
- No fish and no fountain. The pond is scenery: the player must not be able to walk on water.
- No hard straight edges or pale rectangles in a painted scene. A bright or pale background
  baked into a card texture reads as a hole or a panel: key it out and diffuse-fill, never
  move geometry to hide it.
- No new point lights. Lamps share one glow material and one merged ground pool.
- Never shrink a soil bed or a bed pad to fit a prop, and never wall off the walkway.

**Always**
- Planting outranks graphical detail. If something has to be cut, cut scenery.
- Any procedural pass uses its own local RNG seeded for that pass. The global RNG stream
  must not move, or every other element in the garden shifts.
- Density must not read as clutter. Current counts: 6 lamps, 2 benches, 3 stone clusters
  (9 stones), 7 flower borders (73 flowers), all from the scenes pass.
- Benches sit on the grass beyond the bed row facing the beds, never inside a bed.
- Props keep clear of the pots: the tall photo cut-outs are held 1.45 m from every pot so
  the player never stands inside a flower.
- Portraits are 390×844. Every frame shown to the user is that size.
- The pill reports the nearest plot within 2.4 m. Near the pots that is often the bed beside
  them, which is correct behaviour and was deliberately left alone.

---

## Where things are in the scene

- Spawn: `(3.05, 13.4)`, eye height 1.62 m, facing −z. The saved position is deliberately
  not restored: the app always opens on the same opening picture.
- Soil beds: 8 plots at x 5.2 / 6.9, z from 11.6 down to 5.0.
- Pots: 5 terracotta pots at x ≈ 4.4–4.6, z 11.0 / 9.35 / 7.7 / 6.05 / 4.6. Pot height
  0.215 m, radius 0.185 m; a plant sits at the rim.
- Pond: centre `(-1.5, -1.0)`, radius 3.5 m. Blocked for walking.
- Growth: `STAGE_AT = [0, 5, 14, 26, 40]` effective hours, five stages (بذرة، برعم صغير،
  نبتة، براعم، مزهرة). A pot planted minutes ago is stage 0 and must already read as
  planted: turned soil plus a green shoot about 30 cm above the rim.

## Seeds

`SEEDS` in `app.js` defines the six: ورد، ياسمين، ريحان، نعناع، طماطم، عبّاد الشمس.
Each has a height, a plant type (`bush`, `climber`, `spread`, `vine`, `tall`), a leaf card
and a flower kind. Per-seed art drops in by filename with no code change — see `SPRITES.md`.

## Store

One localStorage key, `bahga.v1`: `{v, d, t}` where `d` holds `plots` (per-plot record:
`seed`, `dug`, `plantedAt`, `wateredAt`, `growth`, `lastTick`), `digs` (open-ground patches
she dug), `lineIdx`, `muted`, `pos`, `watered`. A plant is stage-computed from `plantedAt`
and `growth` on every load, so a plant keeps growing while the tab is closed.
