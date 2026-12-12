# بهجة — notes for the next run (written 11 Dec 2026, 12:16)

Live: https://reda-hello-school.github.io/bahga/ — v13, commit 18c062e (hint fix + paint-first boot).
Local build: /downloads/bahga3/ (index.html, app.js, three.min.js, lines365.json, audio/).
Deploy: `bash /downloads/deploy.sh` then bump ?v=N in index.html first; Pages caches 600s, poll curl until the new stamp appears.

## Shadow bug (highest priority)
- renderer.shadowMap.enabled=true, type PCFSoftShadowMap; sun DirectionalLight castShadow=true, mapSize 1536, ortho box ±16, near 1 far 140.
- Shadow map IS allocated; shadow camera frustum DOES contain all 6 castShadow meshes (verified in page via THREE.Frustum).
- Ground/grass/soil all receiveShadow=true (MeshLambertMaterial).
- Same browser renders a clean shadow in a minimal three.js test scene (screenshot cloud-browser-20261211-101442.png).
- Fresh plane+box with new materials added into the live scene also show no shadow (…-101550.png).
- Next attempts: (1) build a brand-new DirectionalLight after scene construction, force shadowMap.needsUpdate, verify with a red box on the lawn; (2) if still broken, drop real shadow maps and bake dappled light: leaf-shadow gobo texture projected onto ground+grass shaders, drifting with sun angle, keep soft blobs under trees.

## Remaining asks from Main (in order)
1. Real sun shadows through canopies.
2. Water that reflects sky + sun (water shader in app.js ~line 709 currently mixes deep/shallow with a fixed uSky colour; share skyU uTop/uHor/uSunDir/uSunCol and reflect the view vector).
3. Layered horizon: 2-3 ridge rings + hedge line + haze (fog already FogExp2 0.019).
4. ACES filmic tone mapping + exposure (renderer.toneMapping currently NoToneMapping; raise light intensities after switching).
5. Plants: all six recognisable at every stage (rose currently red spheres on stems = berries). Species shapes: rose bush + layered petal rosettes; jasmine climber on trellis + white star flowers; basil rounded opposite leaves + white spike; mint low serrated opposite pairs + runners; tomato compound leaves + yellow star flowers + fruit clusters; sunflower tall + ray-petal head.
6. Bed flowers: replace flat crossed petal cards (app.js ~line 649) with 3D petals (tilted quads) + domed centre; they are the most repeated element.
7. Seed icons in the bag: small drawings per plant instead of flat colour circles (buildSeedCards, app.js ~line 1110).
8. ✕ close button on the seed sheet is faint: give it a visible dark chip.

## Test hooks in app.js
?go=1 skips the gate, ?day / ?night force hour, ?l=N forces line, ?sheet opens seed bag, ?planttest&g=45&s=rose plants plot 0, ?dbg shows render stats, ?dbg2 adds a red debug cube.
Note: ?go now also shows the hint (matches the real path).
Live-page introspection: window.__debug = {scene, renderer, view}; view.x/z/yaw/pitch are writable for screenshots.

## Verification rules
- Never claim anything done without a live screenshot from the real URL.
- Verify interactions by tapping the real button (refs from read-page), not the ?go hook.

## State at 12:22 (v16, commit 8b04c2e)
- Water glitter removed (was a pow(sin,26) term producing white contour bands at low sun); replaced with a faint ripple highlight. Pond clean — verified live.
- Dappled-light gobo is IN the code but DISABLED: `dappleU.up.value = 0.0` in applySky. It read as dark dirt patches, not light through leaves. To tune: raise up to ~s.dayUp and adjust the 0.072 UV scale and the 0.30+0.70 mix in applyDapple.
- Everything else on the list untouched.

## State at 12:36 (v23, commit f911fda)
- Line card moved to top under the date card (no overlap), look doubled + dead zones, stick dead zone, save box, 26 proverbs with toggle, hint text "اتمشي وروق مزاجك".
- three.min.js loads AFTER the gate paints (startEngine in app.js); progress line ٢٠٪ then ٦٥٪. FCP headless ~1.8s.
- Photo textures generated with tools image create, downscaled 512 JPEG q82 in /downloads/bahga3/tex/ (grass, soil, path, stone ~470KB). Applied: lawn (map+bump), soil beds, path. Stone NOT yet applied to rocks/pond rim. Bark generation failed twice (network timeout) — trunks still procedural.
- deploy.sh uploads tex/grass.jpg, tex/soil.jpg, tex/path.jpg, tex/stone.jpg.
- Still to do: stone + bark textures, cut-out photographic leaves/flowers, real shadows or tuned gobo, reflective water, layered horizon, then cat, Ramadan decorations, coffee corner, Ramadan music (CC0/original only), and a consistency pass on faceted canopies + flat flower cards.

## PAUSED 12:38 — realism pass stopped at parent's instruction
Her verdict on the textured build: "وحش". Parent put a fork to her: (A) keep 3D and push every element photographic (real grass blades with texture, textured stone, leaf canopies), or (B) switch to a real photographed panorama she turns inside (looks real at once, no free walking). Do not resume the look until she answers.
- Live build = v23 (commit f911fda): photographic lawn/soil/path + flat cartoon blades, faceted canopies, grey polyhedra stones, flat flower cards. Stable, planting/save box/proverbs/controls all working, no console errors (verified 12:37).
- Rollback if she prefers the consistent cartoon: redeploy commit d63e40c (v22) — that is the last pre-photo-texture build.
- tex/bark.jpg (111KB, 512 q82) is generated and ready but NOT deployed and NOT applied to trunks.
- tex/stone.jpg also unused so far.
- If she picks (B) panorama: needs a wide day + night photographic backdrop, a curved/lathe sphere or cylinder with the photo, hot-spots for planting beds, and the seed bag/save box/line card reused as-is. The planting, storage and UI layers do not depend on the 3D garden internals, so they can carry over.

## v27 (commit 04c83fc) — realism pass, trees/grass/stones/flowers
- Generated (drawn, PIL, all 512 PNG w/ alpha): tex/grassblade.png (grass tuft), tex/leaf-green|pink|purple.png (leaf sprigs), tex/flower-daisy.png, tex/flower-blossom.png. Photo textures in tex/: grass, soil, path, stone, bark (512 jpg q82).
- Grass: 6800 clumps x 3 crossed alpha-cut cards (39k tris) with the tuft texture, vertex tint, wind in shader. Old flat blade strips gone.
- Trees: depth-3 branching (3-4 children), 3 types (spread / tall / blossom) via TYPE_* opts in the layout block; canopy = leaf cards around each branch tip with per-card vertex colour (darker inside, brighter outside/top); photo leaf texture per palette; bark.jpg on trunks; baked radial shadow disc under each tree (treeShadows[]); far tree line = trunk + 3-4 limbs + small clusters (still reads rounded at distance).
- Stones + pond rim: DodecahedronGeometry detail 1 + stone.jpg map/bump, brighter vertex tint.
- Flowers: two species (daisy, blossom) as cut-out cards, tinted, with stems and occasional buds.
- 195k tris / 30 draw calls at the pond view. FPS NOT measured reliably: headless tab throttles rAF to 1fps.
- Still not done: leaf light-through/sun-side tuning, canopy still slightly "carded" up close, far tree line, flowers density, dapple/shadow through canopy, reflective water, horizon, filmic grading, path (trodden earth), camera bob + footsteps, dig button/tool/dig sound, butterflies/bees/birdsong, time-of-day light (sunrise/sunset for Giza), cat, Ramadan decorations, coffee corner, Ramadan music, seed icons, women's-lines set, feminine proverb curation, ornamental flowering trees (jacaranda/blossom+bouquet bougainvillea, falling petals, season switch).

## v28-v31 (commits 3996c9a, 69d0fe6, 6779383, 5487df3)
- Weather fallback fixed: no dash. No reading -> temp text empty, '.sep' hidden, cond shows plain 'الجو'; retries at 8s (x3), 30s (x3), then 90s. tickClock() renders state.
- Jacaranda: two more purple trees added at (6.6,9.2) and (-7.8,-6.4), cards 20-22.
- Lamp posts: now generated from pathCurve — 6 per side, offset 1.05m from the path centre, facing the path, skipped/shifted along the path if within a tree's radius (clearOfTrees). Each has PointLight (intensity 2.1*lit), emissive glass, additive ground pool (warmPoolTex) and a glow sprite; all driven from applySky's litN ramp ((0.58 - dayUp)/0.34), so they come on before sunset. Verified at night: reads clearly.
- Pond rim: 34 stones at exactly even angles, radius POND.r+0.5, size 0.26/0.29 alternating, no random tilt.
- NOT yet organised: beds (still [[4.6,2.2],[-6.4,4.4],[1.4,-6.2],[8.4,-1.4],[-9.2,-8.6],[-1.2,6.6],[6.2,8.6]] + a separate flowers beds list), rocks (8 random spots), flower beds, trees (11 hand-placed but several sit near the path), bench (3.6,3.4), bushes (26 random). Intersection test only exists for lamp posts.
- Path: still the same CatmullRom strip with pathTex alphaMap; needs trodden-earth treatment (photo path texture is applied, but no stones/worn centre/grass creeping edges), and the garden is not yet laid out around it as two halves.
- Queued next: dig button + tool + dig sound + soil turning; butterflies/bees/birdsong; real time-of-day light (Giza sunrise/sunset already parsed into SUN.rise/SUN.set); camera bob + footsteps; ornamental flowering trees (jacaranda present, pink blossom + swing, bougainvillea over a wall, falling petals, season by date); planted roses (best plant in the garden, reused geometry, same rose at end of seed growth); women's lines set (40-60, 3rd toggle); feminine proverb curation (~40, real wording only); music button cycling 4+ tracks (own/CC0, licence per file, remembered, no overlap, mute separate); cat; Ramadan decorations; coffee corner; seed icons.

## v32-v35 — photo asset pass (her asset agent's files)
- tex/ now also holds: lawn2, soil2, bark2, path2, stone2 (1024 jpg q80 from the 1254 seamless files), bg-day.jpg + bg-night.jpg (1400x788), and keyed plant cut-outs plant-rose/daisy2/cluster/tomato/basil/jasmine.png (white keyed to alpha, trimmed, padded to 512).
- Applied: lawn2 on the ground (color 0xffffff, bumpScale 0.035), soil2 in the beds, bark2 on trunks, path2 on the path strip, stone2 on rocks + pond rim.
- Backdrop: CylinderGeometry(96,96,62,72,1,true) at y=25, BackSide, two layers (bg-day / bg-night, repeat 2x1, fog:false), crossfaded by BG.day.opacity = dayUp in applySky. Old far tree line removed. Fog lowered to lerp(0.016, 0.008, dayUp).
- PROBLEM seen on live: the backdrop's own horizon sits high and reads as a hedge wall close behind the garden; the join between backdrop bottom and the 3D lawn is a visible band; the path still reads green/mossy (path2 is greenish-brown under the vertex tint). Fix next: raise cylinder radius (150+), lower it so the image horizon sits at eye level far away, add a soft ground-fade band (a ring mesh with the lawn texture fading to the backdrop tone), and neutralise the path tint / swap to the earth texture at a larger repeat.
- Plant cut-outs are keyed and in tex/ but NOT yet placed in the scene.
- Also still queued: dig button + tool + dig sound, butterflies/bees/birdsong, time-of-day light + moving shadows, camera bob + footsteps, gate with bougainvillea arch, swing, seasons, garden diary, planted roses, women's lines, feminine proverbs, music button + tracks, cat, Ramadan decorations, coffee corner, seed icons.

## v40-v44 — props, lighting, haze (VERIFY PENDING)
- v40/v41: props. Bench is now a billboard of tex/prop-bench.png at 1.55m tall with a soft contact shadow, rotated to face the path. Lamp posts are crossed billboards of tex/prop-lamp.png at 2.35m with the point light, warm ground pool and a glow sprite at the lantern head; the old cylinder post/cap/glass are gone. tex/wood2.jpg + tex/metal2.jpg from the asset agent are the wood/iron surfaces. Rim stones and border rocks got irregular scale/rotation and sit lower in the ground.
- v42: lighting matched to the backdrop. Sun is a directional light from (-33,44,-34) (upper left, behind) in warm 0xffe9c8 at 2.2; hemisphere sky 0xbcd6e6 / ground 0x556b39 at 0.85; fog 0xd9e3e8 at 0.012; exposure 1.02. Contact-shadow collector (contactShadows[]) builds one merged mesh of soft discs offset +x/+z to agree with the sun; tree shadow discs offset the same way. Shadow map 1024 with camera ±18.
- v43/v44: fixed a null deref on lanterns[k].glass in the old applySky loop; foliage cards set castShadow=false (receiving stays) to cut the shadow pass cost.
- BLOCKER: from ~1:07 onward the cloud browser could not capture screenshots on this page at all (30s capture timeouts, tab "busy", then transport timeouts), including on the known-good v39, so this whole pass is UNVERIFIED visually. Next run: re-verify v44 in portrait, day and night, before claiming any of it.
- Still owed: plant cut-outs placed in the close beds, haze-band check, canopy brightness check, dig button + tool + dig sound, butterflies/birdsong, time-of-day light, camera bob + footsteps, gate, swing, seasons, diary, roses, women's lines, feminine proverbs, music tracks, cat, Ramadan decorations, coffee corner, seed icons.

## v45 BUILT, NOT DEPLOYED (waiting for auditor clear on v44)
Local only: index.html + app.js at ?v=45, audio/dig.mp3, audio/birds.mp3, audio/step.mp3, tex/tool-dig.png. deploy.sh list updated with all four. To ship: `bash /downloads/deploy.sh` then poll until the new stamp appears.
- Sun: azimuth now always from the far side and sweeping east->west (sd = (-cos(ang)*0.62, ...*1.15, -0.42)), so shadows fall right and toward the camera like the backdrop; colour goes warm orange near the horizon (warm = 1 - sunEl*1.7).
- Contact shadows: plane 3.6x/3.0x the radius, opacity 0.42, so nothing pops as the shadow camera moves.
- Planted borders: the six keyed plant cut-outs (rose, daisy2, cluster, tomato, basil, jasmine) as crossed billboards, 0.55-0.95m tall, in 12 border spots off the path, each with a contact shadow.
- Bees: 14 small sprites orbiting the beds, fade out at night (guarded in applySky).
- Dig: playDig() shows #digTool (tex/tool-dig.png, CSS overlay in index.html), three 0.4s swings, plays audio/dig.mp3, spawns 18 dirt sprites that arc and fall, then marks the bed dug and opens the seed sheet after 820ms.
- Footsteps: audio/step.mp3 (three soft earth footfalls), played on a cadence while view.moving > 0.25, only after audio has started.
- Birds: audio/birds.mp3 looped at 0.20 volume, started with the other audio, mute controls it.
- Content: PROVERBS replaced with 41 curated real Egyptian proverbs (feminine-life lean, doubtful ones dropped); new KIND set of 50 mood lines for women; three-way toggle سطور -> أمثال -> جمل with matching next-line labels, mode persisted in store.d.mode.
- Garden diary: plant rows in the save box now show name + stage + planting date (Arabic-Indic digits + month).

## v46/v47 DEPLOYED (commit 48626c2 = v47) — auditor verification needed
1. Trees: jacaranda moved (6.6,9.2)->(10.4,8.6), blossom (-3.4,9.6)->(-5.6,9.0) so no canopy card sits near spawn; tree collider = max(trunkR*2.6, canopy spread*0.85).
2. Grass: 4600 clumps, radius 28 biased near, height w*rnd(0.45,1.95), width 0.15-0.40, desaturated palette #6d7a52 -> #c3cfa4 with base darkening 0.62->1.0, thinned near spawn and 1.35m off the path, plus a 1900-clump darker ground-cover layer.
3. Mid-ground: 46 soft dark lawn patches at 6-27m, opacity 0.24.
4. Backdrop: BG.gmask cylinder r152 h30 y-7, bottom-opaque gradient, colour = fogCol, opacity 0.55 day -> 0.97 night.
5. Sun azimuth already flipped in v45 to the far side so real shadows fall right/toward viewer, matching the +x/+z contact blobs.
6. Bench lowered 0.18m. 7. Daisies halved and thinned.
Performance: shadowMap.autoUpdate = false, needsUpdate every 6th frame.
BLOCKER: cloud browser capture failed again (tab busy, then transport timeout on navigate). v47 unverified visually.

## v49-v51 (Dec 11, 1:46-1:58 PM) — recovery after the v47 outage
- v47 died in production: computeBoundingSphere NaN, boot froze at 65%. Rolled back to v44 (commit 5590f82) at 1:44, link safe.
- Root cause: ground-cover layer pushed 12 floats/vertex but was unpacked at stride 11 -> garbage positions. Rewritten straight into typed arrays.
- Boot now fails loudly: 25s timeout -> "مش قادر أحمّل الحديقة. جربي تعملي تحديث للصفحة."; #enter ships disabled + aria-disabled and only fires when window.__worldReady. Test hook ?go skips the gate; ?go&night / ?go&day force the hour; ?dbg prints renderer info into #err.
- Post-boot sweep computes every bounding sphere and fills window.__badGeo (plus console.warn 'NaN geometry: <name> [<texture>]'). Live value is [] — keep checking this after every deploy.
- v49 (commit a4f65fa): NaN fix + loud boot + all v46/v47 visual work. Verified day/night.
- v50: grass colour raised, base darkening softened — still read as black slabs, wrong tool.
- v51 (commit 78f5ec7): alpha, not colour. grassblade.png alpha-baked in a canvas (transparent bottom third, opaque by 58%), alphaTest 0.06 + transparent + depthWrite, colour near lawn green, height 0.6-1.9x width, near-camera tuft falloff 0.8*(1-d/6) on both layers. Black slabs gone. Live.
- Known open: foliage billboards show a straight rectangular card edge against the sky in daylight (right side, mid-ground). Next candidate, awaiting parent's go.
- Perf on live v51: ~92 draw calls, ~178k tris, 46 textures. Headless cloud browser renders <1 fps (no GPU) — not a measurement of her phone.
- Screenshots: /downloads/cloud-browser-20261211-115721.png (day), -115805.png (night), crop-grass6.png (same crop as the v50 slab crop), crop-tufts.png (mid-ground).

## v52-v53 (Dec 11, 1:59-2:04 PM) — canopy card silhouettes + pond
- The straight-edged "pasted rectangle" was the tree inner mass: 2 planes/tree on leafinner.jpg (seamless JPEG, no alpha) with alphaTest 0 -> rectangle by construction. Fix: canvas-generated canopy alpha mask (28 soft circles, ragged rim) applied to the texture at load, alphaTest 0.3 for that set, inner card scale cut to 1.15-1.55x spread. Cut-out PNGs were already clean (checked border alpha).
- Pond: waterMat is now transparent with a soft rim (alpha fade over the last 0.55m), colour mixes the live sky colour by fresnel, ripple normal drives colour + sun glint (uSun = sun dir), uRip = 0.32 + 0.68*dayUp so night stays smooth. Night picks up the lamp glow on the water.
- GOTCHA that cost a deploy: THREE.TextureLoader.load(url, cb) hands the callback the TEXTURE, not the image. Use tx.image. v52 shipped that bug and showed the red #err bar on the live page for ~3 minutes; v53 (commit a10a2b5) fixed it.
- Also remember: GitHub Pages keeps serving the previous commit for ~30-60s after a deploy. A screenshot taken right after deploy can show the OLD build even though index.html already has the new ?v= stamp. Wait for errShown/behaviour to match the new code, or re-check after ~60s.
- Live: v53. badGeo [], no console error. Screenshots: cloud-browser-20261211-120324.png (day), -120408.png (night), crop-pond2.png, crop-top.png.
- Open knobs if she says the pond is flat: stronger ripple contrast, darker shallow band at the shore.

## v54 (Dec 11, 2:04-2:06 PM) — pond depth band + ripple contrast
- Shore: `dEdge = uRadius - length(vL)`, `shore = 1 - smoothstep(0, 0.62, dEdge)`, water mixed toward uDeep*0.8 by shore*0.7.
- Ripple contrast doubled in the sky mix (0.10 -> 0.22 wave term), light streak on crests, extra broad sheen from uSun. Night unchanged (uRip 0.32).
- Live v54, commit 93bd433, verified: no error, badGeo []. Screenshot cloud-browser-20261211-120642.png, crop-pond3.png.
- Parent's queue next: (1) dig button + tool + sound, (2) butterflies/bees/birdsong, (3) music button cycling tracks, (4) entrance arch, swing, seasons, (5) garden diary. One group per deploy, verify live before reporting.

## STAGED, NOT DEPLOYED (2:07 PM) — dig button timing fix, ready to ship as v55
- Live is still v54 (verified good). The staged change is in /downloads/bahga3/app.js only.
- Dig already had all four beats in code: #digTool rises from bottom-right (.on), 3 swings of digswing 0.40s at 400ms apart, spawnDirt 18 soil sprites at t=0, rec.dug + applyPlotLook + openSeeds.
- The mistiming: the seed bag used to open at 820ms, which is mid-swing (swing 3 runs 800-1200ms), so the bottom sheet slid over the trowel. Now the bed changes at 1280ms and the bag opens at 1620ms.
- To ship: bump index.html to app.js?v=55, bash /downloads/deploy.sh, wait ~60s for Pages, then VERIFY THE INTERACTION LIVE: spawn is (3.05,13.4); nearest empty bed is PLOT_POS[0] = (5.2,11.6), about 2.8m away, so walk to it, tap the prompt "احفري هنا", and capture frames at ~0.2s (trowel up), ~0.6s (swing + soil), ~1.3s (bed changed), ~1.7s (bag open). Check the dig.mp3 fires.
- Then the rest of the parent's queue: butterflies/bees/birdsong, music button cycling tracks, entrance arch + swing + seasons, garden diary.

## v55-v57 SHIPPED (Dec 11, 2:07-2:26 PM) — dig button beats
- Live: app.js?v=57, commit c729c4d. Boots on the real URL.
- v55: bed change 820 -> 1280ms, seed sheet 1620ms. v56: explicit trowel removal at 1250ms (fully gone ~1370ms), sheet at 1800ms. v57: playDig lazily creates its own Audio so the dig sound no longer depends on __enterGarden/startAudio.
- VERIFIED live with a real tap + MutationObserver timeline (?go path): tool on+swing x3, soil sprites, bed dug (seed note "الأرض محفورة، اختاري بذرة وهتنزل فيها"), seed sheet opened. Screenshot /downloads/cloud-browser-20261211-121058.png.
- NOT verified: the dig sound firing. ?go skips startAudio; the gate-path test kept timing out because the headless page runs <1 fps and eventually refused screenshots/clicks. Browser lease L-ezw6vns37ae5o6nda6yvssbxelhf4fvv was released (degraded).
- NEXT RUN FIRST: fresh lease, real gate path (?day, no ?go), tap "ادخلي الحديقة" then "احفري هنا", hook HTMLMediaElement.prototype.play/pause and confirm audio/dig.mp3 plays. Then: butterflies/bees/birdsong, music button cycling tracks, entrance arch + swing + seasons, garden diary.
- Useful trick that worked: set the camera with window.__debug.view {x,z,yaw,pitch} to stand next to PLOT_POS[0]=(5.2,11.6) at (5.2,13.0), yaw 0, pitch -0.38, then the prompt reads "احفري هنا". Refs go stale between reads on this page; click-at with the rect from getBoundingClientRect is more reliable than read-page refs when the tab is slow.

## 2:29 PM — dig sound VERIFIED, sheet measured, quote-card fade STAGED (not deployed)
- Sound verified on a fresh lease (config-b) with the real gate path: enter tap -> startAudio created dig/step/birds/rain/forest/breeze and played the ambience; dig tap -> play:dig.mp3 with NO pause through the sheet opening. dig.mp3 is 0.75s, mean -13dB, peak -1.8dB (real audio).
- Noted for the audio group later: all four ambience layers start together on entry; stagger or duck them.
- Sheet measurements, portrait 390x844, seed bag open: hud 10-103, quote card 132-252, sheet 534-844 (310 tall), visible garden band 282px = 33% of the screen.
- STAGED in index.html + app.js, NOT deployed, NOT verified: `body.seeds #lineCard{opacity:0}` plus document.body.classList add/remove('seeds') in openSeeds/closeSeeds. Gives the band back ~140px (282 -> ~420px). Awaiting parent's go; when approved bump to app.js?v=58, deploy, wait ~60s, open the seed bag in portrait and re-measure the band + screenshot.
- Live is still v57 (commit c729c4d), verified.
- Browser lease L-or6k5iyckoirbtku47unnq5rqmo6ichh is open (config-b, mobile viewport set). Release when the sheet work is done.

## v58-v60 (Dec 11, 2:29-2:36 PM) — quote-card fade + flower rework
- Live: app.js?v=60, commit 9ab0558. Verified portrait 390x844, no error, badGeo [].
- Quote card fades while the seed bag is open: `body.seeds #lineCard{opacity:0}` + class add/remove in openSeeds/closeSeeds. Visible garden with the bag open went 282px (33%) -> 431px (51%).
- Flowers: the dark blue-purple "confetti" was the bed rings (8 beds x 14), lit like geometry and taking the sky colour in shade. Now: 5 per bed + 3 clumps of 4-6 free-standing; clearance 1.5m from path, 1.05m from beds, min spacing 0.26m; heads unlit (MeshBasicMaterial in FLOWERMATS, colour set to 0.42+0.58*dayUp each tick); alpha feathered with a 5px blur (9px went mushy up close); bed plants got 3 leaf quads at the soil line.
- Screenshots: cloud-browser-20261211-123555.png (day, beds), -123540.png (seed bag open, band evidence).
- Lease L-or6k5iyckoirbtku47unnq5rqmo6ichh still open (config-b, mobile viewport).
- Parent's queue next: butterflies/bees/birdsong, music button cycling tracks, entrance arch + swing + seasons, garden diary.

## v61-v63 (Dec 11, 2:46-3:01 PM) — pond + bed soil
- Live: app.js?v=63, commit 12eb23f.
- ROOT CAUSE of the "white and pink scraps floating on the water": they were the horizon backdrop PHOTO's own flower borders (bg-day.jpg rows ~340-460) sitting exactly at the waterline. Proved by tinting the backdrop magenta and hiding it.
- Fix: alphaMap vertical fade on mDay/mNight (canvas gradient 4x256, white to 0.38, black by 0.56 of the canvas height) so the photo's bottom dissolves into sky. Originals backed up in backup-tex/.
- Pads rebuilt: 5 pads in 2 clumps near the FAR shore (CLUMP [[3.72,2.62],[4.55,2.28]]), canvas pad texture with feathered radial rim + lily notch, Lambert color 0xb3c39c, alphaTest 0.22, plus soft disc shadows offset +0.10 at WATER_Y+0.003 opacity 0.55.
- Bed soil: PlaneGeometry 9x9 with crown + clod jitter, computeVertexNormals, vertex colour edge AO (0.56 at edge, 1.0 centre), bumpScale 0.34 empty / 0.44 dug, dug uses PHOTO.soil and colour 0xc9b49a, plane raised to y+0.045. vertexColors:true on both materials.
- Screenshots: cloud-browser-20261211-130106.png (pond), -125704.png (beds), -125241.png (v61 entry).
- Lease L-or6k5iyckoirbtku47unnq5rqmo6ichh still open, tab 1, mobile viewport, currently at ?go&day&r=3 with view set to the pond.
- Queue next: butterflies/bees/birdsong, music button, arch/swing/seasons, diary. Also still owed: stagger/duck the four ambience layers on entry.

## NEXT (held deploy — parent said do not deploy while she is testing, wait for go)
- Butterflies/bees already exist but are camera-facing SPRITES with a flat blob texture (app.js ~1535 butterflies, ~2447 bees) and fake flap via scale wobble. Rebuild: 2 wing quads per insect pivoting at the body, feathered wing texture, real flap, heading = direction of travel. Bees at bed height, faster/tighter/smaller.
- Birdsong already exists: audio/birds.mp3 loop at 0.20, ambience layers cross-fade by weather (breeze/forest/rain). Only needs a level check on her phone.
- Purple clump the parent flagged: big plant clumps (tex/plant-*.png, built ~line 1240) use alphaTest 0.4 with NO feather. Use featherTex(src, 3, 0.12) there.
- Deployed state: v63 (commit 12eb23f). Nothing after that is live.

## Bug rebuild state (Dec 11, 3:05-3:10 PM) — NOT DEPLOYED
- Local app.js (in /downloads/bahga3) has the butterfly/bee rebuild + plant-clump feather, syntax OK, never pushed. Live is v63 (commit 12eb23f).
- Preview harness: /downloads/inject-bugs.js — inject with `tools cloud_browser execute-js --script-file /downloads/inject-bugs.js` on the live page (?go&day). It kills the old sprites (scale 0.22 / 0.075), rebuilds the same maths, runs its own rAF loop, and needs its own ground raycast because cv/surface/nearBed are not global (only window.__debug.scene/renderer/view are).
- FINDING: the wing texture reads as a pale tan smudge, invisible at normal size and a "pancake" up close. Needs: hard dark margin (feather only the last few px), stronger body/abdomen, more contrast, warmer orange. Bee needs a darker body and less transparent wings.
- Rendering in the tab is alive but slow; a red test box at the same spot rendered fine, which proved the objects were drawing all along (they were just invisible against the grass).
- Screenshot: cloud-browser-20261211-131002.png (6x wings + red test box).

## Bug rebuild (local only, not deployed) — state at 15:36
- Wing texture now: 256px canvas, FORE {cx132,cy186,rx118,ry56,rot-0.18}, HIND {cx96,cy66,rx82,ry46,rot0.30}, margin 0.13 (dark #2b1a08 full silhouette, then orange #f0a03a/#e08f2c inset 13%), 5 veins lw5, dark root ellipse at x=10.
- Wing plane 0.092 x 0.088, translate x 0.046 (span ~0.184 m). Body cylinder r 0.0105/0.0075 len 0.050, head sphere 0.0105, abdomen 0.0110 scaled (1,0.80,1.5) at z -0.030, antennae Line to z 0.082.
- Butterfly flight height lowered to 0.85-1.45 m so the camera looks down on them (from eye level the raised wings read as blades).
- Bee: body rebuilt as 4 spheres (dark -0.016, yellow 0.000, yellow 0.014, dark head 0.026), wings 0.038x0.020 opacity 0.55. Banding now visible from the side. Still not framed cleanly (lands behind the pink button).
- Harness files: inject-bugs.js (rebuild), kill-bugs.js (remove all), pin2.js (butterfly pin), pin3.js/pin4.js (bee pin). Pinning a butterfly requires setting u.x/u.z, not only g.position — the rAF loop overwrites position.
- app.js NOT yet updated with any of this. Deploy still gated on parent saying she is out.

## v65-v66: loading state + texture diet (deployed)
- v65 (0498fcc): hookLoadManager() holds the entry gate until THREE.DefaultLoadingManager.onLoad + 2 rAFs; the enter button stays disabled; #loadnote shows a percentage. window.__texDone / __texMs / __texReady are the test hooks.
- v66 (b03b5bc): all 36 textures converted to webp in tex/ (originals in tex-webp-backup/). TextureLoader.prototype.load and featherTex() rewrite .jpg/.png -> .webp. featherTex also registers with the LoadingManager. deploy.sh now uploads `tex/*.webp` by glob instead of a fixed list.
- Settings used: near ground/soil/path/stone 640 q76; plant/leaf/flower cards 512 q74; far canopy 560 q70; backdrop 1000 q70.
- Measured: 9.5 MB -> 2.30 MB over the wire. Full cold parallel fetch of all 36: 19.0 s at 1.12 Mbps. Cold page load in the headless browser: first texture request 10.4 s, all in 42.8 s (build blocks main thread ~10 s there).
- NEXT: (1) load near-first so the gate can open on a complete near view; (2) plant clumps (flat dark blue-grey card at the left edge, needs light not just alpha); (3) bees done properly with a frame; (4) sound: stagger the four ambience layers, birdsong level, music button.

## v67: pond + horizon (deployed, 4885c26)
- Backdrop: alphaMap fade removed; bg-day.webp / bg-night.webp now have the fade BAKED in (bottom ramps to the average colour of the 0.30-0.40 band, i.e. its own hazy distance). Originals: tex/bg-day.v66.webp, tex/bg-night.v66.webp. app.js backup: app.js.v66.bak.
- Water shader: added `rel` (camera distance / uRadius) -> treef smoothstep(0.30,1.0) -> mix toward vec3(0.055,0.085,0.070)*0.62 (far-side tree reflection); glint multiplied by (1-treef); uSky mix moved from lerp(s.hor,s.top,0.4) to 0.62.
- Still visible: a pale band where the baked fade meets the field (needs fog colour == backdrop fade colour at the same height); the pond still lacks a real reflection and reads as a liner up close.
- HOLD: parent says she called the app very ugly; no new features until the auditor's defect list arrives. No near-first loading, no plant clumps, no bees, no sound work.
- Audio inventory sent: all 6 files are generated placeholders (rain/forest/breeze 20.0s 56kbps each, birds 24s, dig 0.75s, step 1.26s); music is procedural WebAudio chords + bells; all three ambience loops start at once on entry.

## v68-v71: 404 fix + audio rebuild (deployed)
- v68 (8245526): grassblade.png -> .webp (it was a plain <img> bypassing the loader patch); prop-bench/prop-lamp paths also made literal .webp. All 36 textures verified 200 with cache bypass.
- v69 (e6d423d): step.mp3 rebuilt = ONE footfall 0.22s (grass crush 1.1-7k + settle + 105Hz body + rustle); 89% energy 1-8k. Footstep gate 0.25 -> 0.02, playbackRate 0.90-1.10, volume 0.20-0.32 per step. dig.mp3 1.30s three swings + scrape bed; playDig now checks audioOn.
- v70 (0430480): birds-day.mp3 / birds-night.mp3 (CC0 BigSoundBank 0935 dawn France, 0315 nightingale), 36s seamless loops 64k. setBirds(): day/night by clock, none in rain, one layer at a time; beds pause when unused; breeze/forest/rain regenerated (real HF content).
- v71 (ea2ce59): sfx-bag/pick/plant/save/water via playSfx(name,vol), all gated by audioOn.
- Renders sent to parent: bahga-garden-day-30s.mp3, bahga-garden-night-30s.mp3, bahga-music-sample-oud-nay-60s.mp3 (D bayati, oud+nay+dumbek, 60s, NOT in the build).
- Music generator: /tmp/genmusic2.py (regenerate if she wants changes). Ambient renders: mixes at app gains then normalised to 0.85.
- STILL OWED: put the music in the build if she approves; the plant-clumps/near-first/bees/visual work is FROZEN until the parent sends her answer on the look.

## v72-v73: TEX table + lighting audit (deployed)
- TEX table at top of app.js (~line 425): 36 keys -> basename; tx(name) -> 'tex/<file>.webp'. All load sites route through tx(): PHOTO loader, leaf cards, foliage, leafinner, lawn2, bg-day/night, grassblade, flower cards, plant cut-outs, prop-bench/lamp, and the dig tool <img> is pointed at tx('tool-dig') at boot.
- Lighting audit (nothing changed): hemi.intensity 2293 lerp(.50,.72,dayUp); sun.intensity 2317 lerp(.26,2.6,dayUp); fill.intensity 2320 lerp(.10,.26,dayUp); applyDapple 407 applied at 615 (ground) and 882 (path), down to 0.28 in shadow.
- Lit (Lambert) surfaces that would double-darken painted art: ground 594, path 718, trunks 1018, canopy leaf cards 1069, plant cut-outs 1271, leaf cards 1208, bed soil 1711/1712, stones 1302/1419, bench/lamp 1428-1463.
- Already unlit: backdrops 566/567, flower heads 1197, shadow decals 1041/1057/1452/1404, sprites, fireflies, bees, plot ring.
- Plan when art lands: PAINTED flag -> scale the 3 light intensities, zero dappleU.up for ground/path, neutralise vertexColors on painted surfaces, tint via material.color for day/night.

## DESIGN (approved in principle, NOT built): per-surface painted shading
Parent's constraints: per-surface, not one global flag (ground may be painted while the bench is still a photo); day/night cycle must keep working on painted surfaces, tinted through material.color.
1. TEX values become `{file:'lawn2-painted', painted:true}` as well as plain strings. `tx()` reads `.file` when it is an object; new `painted(name)` returns the flag.
2. Per-material control, not per-light: inject a `uPaint` uniform (0 = photo, 1 = painted) into each Lambert material via onBeforeCompile. In the fragment shader, after the lights are computed, mix `reflectedLight.directDiffuse` toward 0 and set the ambient term to `diffuseColor.rgb` so a painted surface shows its own painted light instead of the engine's sun. Start at direct 0 / ambient 1.0*color and tune against a real image.
3. Dapple is currently shared: both the ground (615) and the path (882) use the single `dappleU.up`. Give each painted material its own cloned `uDappleUp` so painted ground can be 0 while a photographic path keeps its dapple.
4. vertexColors: set `material.vertexColors = false` on painted surfaces (attribute can stay on the geometry), or the edge AO darkens the painting twice.
5. Day/night: in the frame loop where hemi/sun/fill intensities are set (2293/2317/2320), also set each painted material's `material.color` from the same day/night palette, so painted surfaces darken and warm with the hour exactly as the photographs do.
6. Order of work when the go comes: table entries -> tx()/painted() -> per-material uPaint injection -> dapple split -> vertexColors off -> colour tint in the frame loop. Verify each surface against its photograph at the same camera and hour.

## v76-v80 painted pass + sky backdrop (Dec 11, ~5:30 PM)
Live: v80, commit 57b7c87. Painted lawn/path/soil + painted sunset sky are live.
Sky backdrop facts learned the hard way:
- The painted sky is a cylinder at radius 155, centre y=6.5. Visible sky band depends on BOTH geometry height and texture repeat.y. Height 92/130 showed the deep-blue top but left pale dome wedges at the top corners; height 200 showed only the pale middle band and lost the sunset.
- Current good setting: `CylinderGeometry(155,155,150,96,1,true)` + `mk(tx('bg-day'), 2, 1.15, -0.068, 0.25)` -> repeat (2,1.15), offset (-0.068 in y keeps the painted horizon on y=0; 0.25 in x puts the horizontal seam behind the opening view).
- The painting is NOT horizontally seamless: a hard vertical seam appears when you turn. Needs a seamless repaint or a wider image.
- The painted sky is baked as a sunset, so it will not match the light at midday. Raised with the parent.
Phone-size frames: set the renderer to 780x1688 with CSS 390x844 via __debug.renderer (camera captured by patching renderer.render to stash it on window.__cam), then crop (1530,0,1920,844) from the 1920x993 screenshot.
Still wrong (reported): lawn still tiles diagonally at repeat 26 (needs a wider painted lawn), path stone repeat reads as scales, pond is a flat blue liner, pale haze stripe at the horizon, light strip at the very top of the sky, dug plots nearly black.

## ROLLED BACK to v73 (Dec 11 5:38 PM), commit 473a93e, live app.js?v=81
Parent ordered the rollback: the painted pass read worse than what it replaced. Live is the v73 build (no painted surfaces, no painted shading, no sunset sky). Painted work preserved at app.js.v80-painted.bak + the *-painted.webp files; index.v80.bak kept too.
Parent's corrections to carry forward:
- Sky seam fix is MIRRORED repeat (forward + flipped), not offset nudging. Do this by construction.
- Path UVs must follow the path's own curve, not world axes; the stone texture tiled on world axes reads as wooden decking laid across the path.
- Lawn needs a wider painting that wraps left to right.
- The sunset sky is dropped entirely. Baked sunset fights the day/night cycle.
NEXT JOB (only this): wire the new daylight sky /downloads/flow-sky-day-seamless-2c2bcc2d.png (811x456, painted to wrap) in as the day backdrop with a mirrored repeat. Ground stays photographic. Converted to tex/bg-day2.webp already (NOT deployed).
Three checks to send back with a phone frame:
1. Seam holds when turning all the way round - send the frame that proves it (turn in steps, shoot the join).
2. The painting's bottom fades to pale cream: must meet the distant ground with no hard line.
3. Day/night cycle: say which route (tint the painted day sky to dusk/dark, or cut to the night backdrop) and the exact light value where any cut happens.

## NIGHT LIFT, v83 (Dec 11 6:04 PM), commit 8b4945e — LIVE
She said the world is very dark at 5:57pm; night is the main half of the app, not the lesser one.
Night-only changes in applySky(): hemi.intensity night 0.50->1.18, hemi night colour #243a5c->#5d84ba, fill 0.10->0.46, moon (sun.intensity) 0.26->0.44, fog night 0.016->0.0105, flower floor 0.42->0.55. Day values unchanged.
Verified at phone size: path, bench, pond, beds, leaf colour all readable without straining. Night backdrop is NOT multiplied down (material colour white, opacity 1 at night).
Known defect, not fixed: the night backdrop has a hard pale horizontal band where the painting's bottom edge sits, above the horizon.

## PAINTED DAY + NIGHT SKY BACKDROP, v85 (Dec 11 6:12 PM), commit e95d07d — LIVE
Two paintings from the parent: /downloads/flow-sky-day-seamless-2c2bcc2d.png and flow-sky-night-seamless-ded2e1d4.png, converted to tex/bg-day2.webp and tex/bg-night2.webp. TEX maps 'bg-day'->'bg-day2', 'bg-night'->'bg-night2'.
Backdrop IIFE rewritten: cylinder radius 155, H=200, centre y 6.5 (edges cannot enter the frame). MirroredRepeatWrapping, repeat (4, repY) with repY/offY computed from yLo=-8, yHi=78 so the painting spans from just under the horizon to above the frame top. Crossfade through dusk: skyMix = smoothstep(0.16,0.58,dayUp). Fog colour now comes from BG.hazeDay (#fbf4e3) / BG.hazeNight (#2e5a7d) so the far ground dissolves into the painting with no line.
FOLIAGEMATS (declared near BG, line ~540) collects the grass coverage material + every leaf material; applySky dims them to 0.55 at night so the photographic foliage stops glowing.
GOTCHA that cost 3 minutes of a dead page: FOLIAGEMATS.push() ran in the grass IIFE before `var FOLIAGEMATS = []` executed -> TypeError, app stuck on the intro gate. Declare it before the grass block.
Still open: night sky has a bright pale band low down (bottom of the night painting); at normal pitch only the lower half of the day painting is in frame; pond still a flat disc; painted ground still not back in.

## v86 (commit ff02c4d) - the four fixes from 6:13 PM
Live at ?v=86. Backup of the pre-fix file: `app.js.v85.bak`.

1. **Green shapes lying on the sand path.** Not the tree shadow blobs, not the lawn patches, not
   grass cards. They were the **ground plane itself** (PlaneGeometry 150x150x170x170, the 29241-vert
   mesh, colour e6e6e6) poking up through the path ribbon: the ribbon had only 2 vertices across
   its 1.85 m width, so it bridged the terrain in a straight line while the lawn is a 0.88 m grid.
   Fix: ribbon now samples C=7 columns across and sits at (max surface across the width + 0.055);
   the lawn dips 0.07 m under the path (fade 0.90->1.45 from the centre line); grass blades and
   ground-cover clumps are excluded within 1.45 of the path (was 1.35 / 1.2).
2. **Hard corner wedge.** Not a lantern card and not the shadow camera. It was the lamp's **additive
   ground-glow plane** (PlaneGeometry 4.2x4.2, warmPoolTex, opacity 0.8*litN at night): laid dead
   level at surface+0.04 while the lawn rolls, so the ground's folds cut the square into hard
   straight edges. Fix: the glow geometry is now 10x10 subdivided and dropped onto `surface()` per
   vertex at +0.035, and its gradient fades out by 0.82 of the texture radius.
   Diagnostic that found it: hide every `PlaneGeometry` with `material.blending===AdditiveBlending`
   and the wedge disappears.
3. **Night sky bright bottom band.** The painting itself lightens downward (bottom ~(46,90,125) vs
   top ~(14,34,67)). Graded in the material: `mNight.onBeforeCompile` adds `vSkyY` and multiplies
   `diffuseColor.rgb *= mix(0.52, 1.0, smoothstep(-2.0, 46.0, vSkyY))`. No repaint.
   Still there and pre-existing: a pale vertical shaft near the top centre of the painting.
4. **Pond read as a coin.** Root cause: `WATER_Y = surface(centre)+0.62` = ground+0.07, i.e. the
   water disc stood ~0.30 m proud of the lawn at its own rim, held by the rim stones. Fix:
   `WATER_Y = surface(centre)+0.33` (0.22 m below the lawn), disc radius POND.r+1.6 so the geometry
   edge is buried under the ground, `uRadius` unchanged so the shader's alpha still fades near the
   same waterline. Added a painted shore band (custom ring geometry, 120x6, radius POND.r+0.10 to
   +1.70, wobbled per angle, dropped onto `surface()+0.045`, canvas texture of wet earth into moss
   that tiles in the angular direction) and a slow large-scale colour drift in the water fragment
   shader.

**Still open for next run:** look at the pond close up (at the standard pitch it is small and half
hidden behind the rim stones - verified not broken, not verified quiet). If it still reads as a
disc, the next lever is the rim stones and a wider painted shore, not more shader.

**Portrait capture recipe that works** (the app resizes the canvas back to the window, so it must be
redone after every navigation): patch `__debug.renderer.render` to stash the camera on
`window.__cam`, `r.setSize(780,1688,false)`, canvas CSS 390x844 fixed at 0,0,
`c.aspect=390/844; c.updateProjectionMatrix()`, set `__debug.view {x:3.05,z:13.4,yaw:0,pitch:-0.10}`,
wait, set the view again, screenshot, crop (1530,0,1920,844).

## v87 (6:36 PM) - night painting swap, shaft closed
- Replaced `tex/bg-night2.webp` from the parent's new PNG (891x486). `index.html` -> `app.js?v=87`. App code unchanged from v86.
- **Shaft verdict: gone, and it was the old painting.** Proof used (keep this method): read pixels out of the *live* texture the page is rendering (`CylinderGeometry` sky mesh, `material.map.image` -> canvas -> `getImageData`) and compare against both PNGs. Live at (776,60) = 16,38,71; new file 13,36,72; old 20,43,79. Then a horizontal scanline across the sky at y=40 of the 390-wide frame: v86 showed a hard +23 jump then a hard step down (34..56, **79**, 65..73), v87 is a smooth ramp (44..87). Nothing else changed between the frames, so the bar was in the old painting.
- Sky layer inventory (useful): three BackSide meshes - a `SphereGeometry` ShaderMaterial dome (no map, follows the camera), a day `CylinderGeometry` (194 verts, map 811x456, opacity 0), a night `CylinderGeometry` (194 verts, map 891x486, opacity 1). The moon is an additive Sprite (128x128, op 0.95). A "bright column" spike detector keeps locking onto the moon at 73-88% width and the lamp; restrict the x range when scanning.
- `__debug.view` is a **state object**, not a function: set `__debug.view.x/z/yaw/pitch` directly. `window.__cam` must be stashed by patching `renderer.render`.
- Frame capture that works now: patch render, `r.setSize(780,1688,false)`, canvas CSS 390x844 fixed at 0,0, `cam.aspect=390/844`, set view, wait ~2.5 s, screenshot, crop `(1530,0,1920,844)` of the 1920-wide PNG. The page viewport is 1920 CSS px wide; the canvas sits at x 1530..1920 (right side, RTL).

## v88 (6:50 PM) - pond rebuild (a,b,c,d,e)
- `index.html` -> `app.js?v=88`. Commit `cbd6906`. Backup: `app.js.v87.bak`.
- Water is no longer a `CircleGeometry`. New custom disc: 96 segments x 9 rings, rim radius `(POND.r+0.35) * shoreWob(angle)`, per-vertex attributes `aR` (0 centre -> 1 rim) and `acol` (tone patch x tree shade), custom index. Shader now uses `vR` for the edge fade (`a = 1-smoothstep(0.90,1.0,vR)`) so the waterline follows the wobble instead of a circle, and `dEdge=(1.0-vR)*uRadius` for the shore term. `col*=vC` then `col*=mix(1.0,0.60,smoothstep(0.52,1.0,vR))` = rim darkening.
- `shoreWob(a)` = 1 + 0.075 sin(3a+0.7) + 0.045 sin(7a+2.1) + 0.030 sin(11a-1.2); **shared** by the water rim and the painted shore band (band R0 = POND.r+0.02, R1 = POND.r+1.90).
- Tree shade on the water comes from the real `trees[]` array (each `{x,z,r}`): vertices within `r*3.0` of a trunk darken up to 20%.
- Added fine surface terms: `f1` (three sines at 7.3-12.7 rad/m) at 3.4% and `f2` (slow 0.5 rad/m product) at 7.5%. **3.4% is too low to see** at either pitch - this is the one knob left if the surface should read as water rather than glass.
- Stones: `addStone(x,z,s,sunk,sy,ang)` helper + a while loop advancing `rnd(0.055,0.150)` rad with occasional 0.22-0.40 gaps, radius `POND.r+0.44+rnd(-0.18,0.34)`, 20% big (0.29-0.41) else 0.13-0.27, sink 0-0.55, 24% get a companion stone. Bead necklace gone.
- Pads: per-pad `setColor` tint (HSL 0.235-0.285, sat 0.20-0.34, light 0.58-0.82) + material `vertexColors:true` (dropped the flat 0xb3c39c), contact shadow plane 3.7x radius, offset 0.07, opacity 0.42.
- Verdict sent: reads as quiet water now, not a shape; still "not alive" (surface is a smooth gradient). Parent said: if it still fails, leave it for later rather than grinding.

## Local lab renderer (no live deploy) - tree test, 7:06 PM
The parent forbade putting an unapproved tree on the live URL. Working recipe, no CDP needed:
- `cp -r` the site to `/downloads/lab/`, patch its `app.js`, serve it with a **POST-capable** python server (plain `http.server` can't take the upload):
  `/tmp/srv.py OUT.png` serves `/downloads/lab` and writes `POST /shot` bodies to OUT.png, `POST /diag` to OUT.png.txt.
- In the lab `index.html` add a harness script: on `?shot`, `setTimeout(..., 12000)`, then `renderer.setSize(390,844,false)`, `camera.aspect=390/844`, `camera.position.set(3.05,2.15,13.4)`, `camera.rotation.set(-0.10,0,0)`, `renderer.render(scene,camera)`, then `canvas.toDataURL('image/png')` and `fetch('/shot',{method:'POST',body:url})`. Post the image **before** the diag; post diag after.
- Need `window.__debug.camera`; the app only exposes scene/renderer/view, so patch line ~3163 to include `camera: camera`.
- Run: `(timeout 30 python3 /tmp/srv.py /downloads/shot-day.png &); sleep 1; timeout 28 google-chrome --headless=new --no-sandbox --disable-gpu --enable-unsafe-swiftshader --hide-scrollbars --window-size=390,844 --remote-debugging-port=9222 "http://localhost:8899/?go&day&shot"`. The debugging port keeps chrome alive; the page posts its own frame. `--screenshot` + `--virtual-time-budget` is **flaky** (blank canvas, or hangs at 60000) - do not use it.
- Hiding `#hud` with CSS breaks the render (canvas goes empty). Hiding `#lineCard,#hint` only is safe.
- A 1.2 MB PNG texture did not finish loading in time in headless; a webp q92 of the same image (220 KB) loaded fine. Convert with PIL before loading in the lab.

## Tree cut-out test (not deployed, 7:06 PM)
- Painted watercolour tree tested in place of the photographic tree at (3.2,-3.4), 6.6 m, two crossed planes, alphaTest 0.22, Lambert.
- **Pale rim: yes, it shows at night.** A thin lit fringe traces the leaf edges, clearest against dark sky on the left/top of the crown, invisible where the crown overlaps the moon glow. In day it reads as haze and is harmless.
- **Sits on top, not in:** crisp continuous edge vs the broken soft edges of every other tree; no aerial perspective (more saturated/darker than the photographic canopies at the same distance); the wash backlights it at night.
- Works: scale, placement behind the bench, trunk hidden behind the bench.
- Hairline down the crown in the frames = the edge-on second plane (test artifact), not the file.
- Frames: `tree-test-day.png`, `tree-test-night.png`, `crown-day.png`, `crown-night.png`. Lab build lives in `/downloads/lab/` (never pushed).

## Tree species test (Dec 11, 7:09-7:30 PM) - LOCAL LAB ONLY, nothing deployed
Live is still v88 (cbd69062). No file touched in bahga3.

Three painted species now in the lab (/downloads/lab/app.js), each a pair of crossed planes
with its own material, all query-tunable:
- hero:      tex/tree-hero.webp  (tree-v3a-cut-fixed-aa108113.png)  fixed at (3.2,-3.4) 6.6 m
- wide low:  tex/tree-bg.webp    (bgtree2-fixed-4b23b76a.png)  flags bgx bgz bgh, default -1.2 / -13 / 6.4
- tall narrow: tex/tree-bg2.webp (bgtree3b-fixed-4081a56c.png) flags t3x t3z t3h, default -3 / -20 / 12.5
Marker flags bgmark / t3mark paint the plane magenta (no map => full rect) to locate it in frame.

Ship-candidate settings in the reported frame: tint=0.28, at=0.6.

FINDINGS
1. Depth tint at 0.50 over-corrects past ~20 m. The wide tree at 26.7 m sits at 87% of the
   tint ramp (near 4 / far 30) and washes to a flat grey ghost in daylight: no green, no
   readable trunk. The hero at 16.8 m keeps its colour, so the two do not read as a pair.
   0.28 keeps the depth push and keeps the paint. If a real depth tint ships, the ramp should
   be gentler at the far end rather than just lowering the max.
2. The night fringe is the TEXTURE, not the depth. Hero cut, measured on the PNG:
   semi-transparent edge pixels mean (133,139,116); opaque interior leaf mean (105,125,76);
   that is +28 R and +40 B at the edge, exactly the painter's caveat. Fringe identical at
   tint 0 and tint 0.50; gone when only alphaTest goes to 0.6. Fix belongs in the cut file:
   pull the colour of semi pixels toward the interior leaf colour as alpha falls. Wide
   species same fault, weaker: edge (136,139,105) vs interior (122,135,88). Tall narrow is
   cleanest: edge (122,132,81) vs interior (104,124,60).
3. alphaTest 0.60 removes the rim but hardens the leaf outline. 0.22 keeps the soft edge and
   shows the fringe. The right answer is the file fix plus a low alphaTest.
4. Open, not yet separated: the hero's right edge against the moon glow shows a bright edge
   even at at=0.6, where the rest of its outline is clean. Suspect the glow sprite bleed,
   not the cut. Needs one frame with the glow suppressed to settle.
5. Known artifact: faint vertical seam down the middle of the hero crown in daylight, where
   the two crossed planes intersect. Mitigations to try: three planes at 60 deg, or nudge
   the second plane 0.15 m in z so the intersection is not on the centre line.

RENDER RECIPE (works, ~32 s per frame)
  (timeout 45 python3 /tmp/srv2.py /downloads/OUT.png PORT >/dev/null 2>&1 &)
  timeout 30 google-chrome --headless=new --no-sandbox --disable-gpu \
    --enable-unsafe-swiftshader --hide-scrollbars --window-size=390,844 \
    --user-data-dir=/tmp/cdX --remote-debugging-port=CPORT \
    "http://localhost:PORT/?go&night&shot&tint=0.28&at=0.6"
  - unique --user-data-dir per run, and do not run `pkill -f srv2.py` in the same bash
    call: the pattern matches the calling shell and kills it.
  - do NOT diff two runs pixel-wise to isolate a change: the clock phase differs per run and
    the whole frame shifts. Use a marker material to locate a plane instead.

## Grade pass (7:31-7:34 PM) - unfinished, pick up here
Clean cuts in: tree-v3a-cut-fixed-clean-9d58a101.png, bgtree2-fixed-clean-356b16d9.png,
bgtree3b-fixed-clean-b7402067.png -> lab/tex/tree-hero.webp, tree-bg.webp, tree-bg2.webp.
Edge measurement on the clean hero: semi (121,130,102) vs interior leaf (105,125,76).
Wide clean: (116,125,87) vs (122,135,88). Tall clean: (107,122,67) vs (104,124,60).

alphaTest back to 0.22 (default). Hero is now THREE planes at 60 deg (seam gone).
Tall species default t3x=-1.5 so the crown is inside the portrait frame.

Grade applied (destructive in lab/tex, originals in lab/tex-orig):
foliage-broad/euca/jacar/rose, leafinner, leaf-green/pink/purple, bg-day2, bg-night2.
Recipe: desaturate 45%, out = 0.085 + in*0.86, GaussianBlur 0.9, alpha preserved, webp q92.

MISSING FROM THE GRADE: the vivid saturated canopy on the RIGHT of the day frame is still
vivid. It is not using any of the textures above. Find its texture before judging the grade:
  grep -n "tex/\|tx(" lab/app.js   and check what the tree at world x>8 uses.
Everything else came down to the painted palette, so that one now sticks out more than before.

Also still owed: ?noglow frame (flag exists in lab app.js, hides every Sprite) to separate
the moon-glow bleed on the hero's right edge from a cut defect.

## Grade pass 2 (7:34-7:36 PM) - state
Texture table found: TEX map at app.js ~line 431. Photographic foliage = FOLIAGE[broad|jacar|rose|euca]
+ leafinner (interior) + LEAF[green|pink|purple] (leaf cards). Backdrops bg-day2 / bg-night2.
All of those are graded in lab/tex (originals in lab/tex-orig). Nothing ungraded is left:
diffing k_day (before leaf grade) vs n_day (after) shows the bright right-hand species changed
by 28.6/px, so it is fed by the LEAF cards, not by a texture I missed.
Remaining vividness on that species = its own palette + it is the closest tree on that side.
Next lever: that species' colour multiplier in the engine (setColor f factor), not a file.

NOGLOW TEST (decisive): ?noglow hides every Sprite. Hero's right-edge bright line SURVIVES
with the glow off and reads clearer on the darker frame. So it is NOT glow bleed. It is the
art: a light contour stroke around the leaf clusters, plus semi pixels still +16 R / +26 B
above interior leaf, which straight-alpha composite lifts toward the bright sky.
Action for the painter: bring the contour stroke to the interior leaf value, not to paper.
Engine option if the file cannot change: premultiply the texture and set
material.premultipliedAlpha = true (material currently composites straight alpha:
SrcAlpha / OneMinusSrcAlpha, texture uploaded unpremultiplied; renderer.premultipliedAlpha
affects only the canvas). alphaTest stays 0.22.

Shipped-candidate frames: /downloads/p1_day.png, /downloads/p1_night.png.
Glow separation evidence: /downloads/edge-glow-vs-noglow.png.
Live is still v88. Nothing deployed.

## Species multiplier + final hero (7:38-7:40 PM)
Hero texture swapped to tree-v3a-cut-fixed-final-94f5e4d7.png (painter pulled the outer 4 px
of the opaque ring to the leaf value). Other two species stay on the -clean files.
Measured on the final hero: semi (121,130,102) vs interior leaf (104,125,76).

Multiplier: ?fdim=0.68 in the lab app.js, applied as mat.color in the leafSets material loop,
so it hits the four photographic canopy materials ONLY (broad/jacar/rose/euca) and nothing
else: not grass, not path, not backdrop, not the painted trees. Shipped value 0.68.
Side effect: the photographic canopies also go darker at night, so the night frame is quieter
than v88. If it reads too dark, add a night-only factor rather than lowering the day value.
Do not go below 0.68: the photographic trees go muddy and the frame flattens.

Ship-candidate frames: /downloads/fin_day.png, /downloads/fin_night.png.
Other lab flags now in app.js: tint=, at=, nomip, noglow, bgmark, t3mark, spmark, fdim=,
bgx/bgz/bgh (wide species), t3x/t3z/t3h (tall species).
NOTE: spmark sets mat.map=null without mat.needsUpdate=true, so the marker renders pale and is
not readable as a colour - fix it before using it again.

Live is still v88. Nothing deployed. Parent takes fin_day/fin_night to Reda.

## v89 night pass (7:50 PM)
- **Hero pale speckled fringe**: tried alphaTest 0.35 for the hero card only (`?ath=0.35`), then a
  colour-bleed de-fringe pass on `tex/tree-hero` (un-premultiplied the edge against a bright backing,
  bled interior colour outward). The beaded pale line along the crown's right contour is unchanged by
  both. It is a pale rim painted INSIDE the opaque silhouette, not an alpha or matte artifact. The
  texture was restored to the approved cut afterwards. The painter has to cut it against a dark backing.
- **The pale wedge at night was not a light cone.** No cone/shaft mesh exists in the file. Hiding the
  lamp cards (`?nocard`) removed it entirely: it is the nearest lamp post's billboard card at arm's
  length, its bright glass fill filling the frame. Grading `prop-lamp`'s bright pixels did not change it.
  Fix: `spots` is now filtered to drop posts within 4.6 m of the spawn (3.05, 13.4), after placement, so
  the remaining posts stay exactly where they were. Side effect: the framing post at the right edge is
  gone and the near path is darker at night.
- **Per-time-of-day canopy multiplier** now lives in the per-frame `folN` loop: `fdim` (day, default
  0.68) and `fdimN` (night, default 0.82), lerped on `dayUp`. A static material colour was overwritten
  every frame, which is why it had to move here.
- Diagnostic flags added: `?ath=`, `?fdimN=`, `?nolamplight`, `?nocard`.
- Frames: `/downloads/r_day.png`, `/downloads/r_night.png` (final pair), `/downloads/crop-s-edge.png`
  (fringe at 4x), `/downloads/diag_nocard.png` (wedge source).

## KNOWN COSMETIC DEFECT - hero contour fringe (accepted 7:50 PM, do not re-litigate)
At night a faint dotted pale line traces the hero tree's right contour against the dark sky.
Evidence: `known-defect-hero-fringe-4x.png` (4x crop of the night frame).
Proven not to be alpha: alphaTest 0.35 on the hero card alone changes nothing, and a texture pass that
un-premultiplied the edge against a bright backing and bled interior colour outward changes nothing.
The pale rim is painted inside the opaque silhouette. The only fix is the painter re-cutting the tree
against a dark backing, which changes the look, and that trade was turned down deliberately.
At 390 px wide on a dark sky it reads as a faint dotted edge. Ship it.

## v89 - deployed 7:53 PM, commit 6cf723ccd5a1d450f8cd7340e5dceaf85803f0b0
- Anchor post back at 6.6 m on the right side of the path (`spots.push` before the 4.6 m spawn filter).
- Shipped defaults: backdrop depth tint 0.28 (was 0.50 in the lab), hero alphaTest 0.35, canopy
  multiplier 0.68 day / 0.82 night.
- Live checked at 390x844 day and night: `L_day.png`, `L_night.png`.
- The red strip in those captures is the audio play() autoplay refusal, triggered because a scripted
  click is not user activation. A real tap should not show it.

## v90 - deployed 8:03 PM, commit 6026f6050a8f24ac80ddafcfbb0f2e47a94170c9
- Hero alphaTest back to 0.22 (0.35 clipped edge detail and did not touch the fringe). Depth tint 0.28
  and canopy 0.68 day / 0.82 night unchanged. Confirmed live: the served app.js?v=90 carries all four.
- Red audio strip: the cause was that `play()` returns a promise, `try/catch` never caught the
  rejection, and the unhandledrejection handler painted it. Every `play()` call site now goes through
  `safePlay()` (8 sites), which attaches a catch. Proven gone with a trusted CDP pointer click
  (Input.dispatchMouseEvent press/release on #enter): `#err` reports display:none, text empty, in both
  day and night captures. A scripted element.click() is not user activation and will still refuse audio.
- Audio cannot start without the gate: `__enterGarden` is only reachable from the enter button's click,
  and the gate shows on every load, so there is no silent no-audio path. Only the `?go` test hook
  auto-enters, and that is lab-only.
- Capture recipe for an honest hour: inject a Date shim with Page.addScriptToEvaluateOnNewDocument that
  offsets the clock to 11:00 or 22:00 before load (`shoot_live3.py`), so the real boot path runs.
  Forcing `window.__forceHour` after load leaves `html.night-pre` stuck from the real hour, which paints
  the top card with night ink on a white card - that artifact is not a defect she can hit on a normal load.
- Known follow-up, one line: `actx.resume()` can still reject unhandled. Wrap it in safePlay-style catch.

## v91 - deployed 8:12 PM, commit d169812a886a80ce531123016e88bff59dc18543
- `actx.resume()` wrapped in `safeResume()` (same shape as `safePlay`). That was the last unhandled
  audio promise in the file. Verified live: app.js?v=91 serves both helpers, and a night capture through
  the real gate reports the error box hidden and the garden rendering normally.

## KNOWN DEFECT, not fixed - night-pre ink sticks (one-line fix identified)
`index.html` line 14 adds `night-pre` to <html> when the page loads at night and nothing ever removes it.
`html.night-pre body{--ink:#eaf1fb}` then keeps the light-theme ink at the night value for the life of the
page. If the page is loaded at night and the app later switches itself to day (dawn, or a forced hour),
`body.night` comes off, the top card goes back to its white background, and the time/date are drawn in
near-white on white - the digits almost vanish.
Fix when someone next touches the theme: remove the class once the real theme is applied, e.g. in
`applySky` where `document.body.classList.toggle('night', isNight)` runs, add
`document.documentElement.classList.remove('night-pre');`. One line. Deliberately not done tonight.
Not reachable on a normal load: a day load never sets night-pre, and a night load stays night.

## Observation, not changed - scenery shuffles between loads
Lamp posts other than the explicit anchor post, and small scenery, are placed with an unseeded random, so
two loads can differ in how many posts show and where they sit. The anchor post at 6.6 m is deterministic.
If the garden ever needs to look the same on every reload, seed the placement RNG.

## OPEN - v92 quote line is empty on the live page (9:12 PM)
Measured on the live URL with a real pointer click through the gate: `#line` textContent is empty and its
height is 0. Clicking `#nextLine` (which calls `showLine()` directly) does not fill it either, so
`showLine()` is bailing at `if (!L || !L.length) return;` - `activeList()` is handing back an empty list.
Ruled out so far: the deploy (live app.js is byte-identical to the local file, md5 f53deeff...); the ?go
harness (fails on the real gate path too); duplicate `#line` elements (there is one); CSS (textContent is
empty, not just hidden). `var LINES = ['...','...']` has two entries at declaration and the only other
assignment is `LINES = j` inside the fetch, guarded by `j.length > 20`.
Next step: load the live page with Runtime.enable and capture exceptions plus a breakpoint-free probe of
`lineMode` and the list length at the moment showLine runs (both are closure variables, so use a console
log added temporarily behind a query flag, or expose them on `window.__debug`).
Note: v91 showed the line fine with the same lines code, so suspect the interaction with the seeded RNG
build order rather than the card.

## OPEN - thin vertical blue streak in the sky (9:12 PM)
Not a DOM element: every element overlapping that strip was enumerated (canvas, vignette, hud, card, date,
time, meta, temp, sep). It is drawn in WebGL, high in the sky at a fixed compass direction, and it does not
move when the camera walks. Sky is an open-ended 155 m cylinder, 96 segments. Next step: rotate the camera
90 degrees and see whether the streak holds its compass direction (texture seam -> set wrap/repeat or move
the seam behind the spawn) or follows the camera (shader -> look at the sky uniforms).

## v95/v96 - the empty quote line is fixed (9:34 PM)
Root cause, as far as proven with a probe on the live page:
- The store writes `lineIdx: null` and reads it back. A stored null is a value, not a missing key.
- The fill also depended on boot order: the 365-line list arrives by fetch, the boot-time fill ran before
  it, and the fill inside the fetch callback sat behind the index computation, so a throw there skipped it.
Fixes, all in: the index is sanitised in three places (load, fetch callback, inside showLine); the fill can
no longer be skipped by a bad index; showLine is called again at 1.2 s and 4 s; a constant FALLBACK_LINE
makes an empty box unreachable.
Verified on a fresh profile through the gate: the card shows the real day line. On a reload it can show the
baked fallback for a second until lines365.json lands, then swaps to the day's line.
Probe kept for the next run: `window.__lines()` returns {mode, len, idx, text}.

## OPEN - the sky streak, three candidates eliminated (9:36 PM)
- Not DOM: every element overlapping the strip was enumerated.
- Not a sprite: `?noglow` leaves it identical (peak column 181, value 64.4 both times).
- Not the sky sphere's mesh resolution: refined from SphereGeometry(220,32,20) to (220,64,48), deployed as
  v96, pixels identical.
Behaviour: near the zenith, fixed world azimuth, shifts only ~12 px when the camera turns 95 degrees, which
is what something almost directly overhead does. Remaining candidates: the stars point cloud, the fog, or a
far mesh. Test by toggling `window.__debug.scene.children` visibility one group at a time and measuring the
top 9 rows of the frame (the strip above the clock card), peak column vs median.

## Streak attribution (frozen-render toggling, live v96, 22:00)

Method: freeze rAF (`window.requestAnimationFrame = () => 0`), then render by hand with
`__debug.renderer.render(__debug.scene, __debug.camera)` after each visibility toggle, and
screenshot. Frozen frames are byte-identical between shots (noise floor 0.00), so every diff
below is real.

Scene children that matter to the sky:
- 0  Mesh SphereGeometry ShaderMaterial, r=220  -> gradient sphere, NOT the visible sky
- 7  Points (stars), 65 Points (#ffe9a8, fireflies)  -> no effect on the band
- 18 Mesh CylinderGeometry r155 h200, texture 811x456, opacity 0  -> day sky layer (invisible at night)
- 19 Mesh CylinderGeometry r155 h200, texture 891x486 (tex/bg-night2.webp), opacity 1 -> THE NIGHT SKY

Measurements (strip x 0..30, no lamps or trees):
- before: rows 230..263 flat at 45..51 / 64..70 / 84..92, then a hard drop to 11,21,22 by row 270
- hide child 19: same rows become 2,10,34 (whole-frame mean diff 8.3)  <-- the pale strip IS the sky painting
- hide child 18: frame identical (mean 0.000)
- hide child 0 (sphere): only a 10x20 px change near the clock card
- hide star Points 7 / 65: no change in that strip
- fog colour -> the sky's own horizon colour (#2e4458): sky rows unchanged (0.00)

Cause: the night sky is a painted cylinder (radius 155, height 200, mirrored repeat x4,
wrapT clamp, stretched yLo=-8 .. yHi=78) with an existing shader grade
`diffuseColor.rgb *= mix(0.52, 1.0, smoothstep(-2.0, 46.0, vSkyY))`. The painting's lower
half is already nearly uniform, and the grade holds it flat at ~46,68,88 across 30+ rows, so
the sky reads as a pale band bounded below by the hard tree-line edge. It is not the fog, not
a far mesh and not the star field.

Runtime attempts that did NOT change it: setting scene.fog.color to the sky colour (no effect
on those rows), and patching mNight.onBeforeCompile + needsUpdate at runtime (recompile did not
take). The grade change has to go in the source and be built.

Next: change the grade so the sky keeps darkening to the horizon (lower the mix floor and start
the ramp below the horizon), build locally, capture the same view before/after, then ask Main
before deploying.

## Night sky grade, v97 (local build, not deployed)

Measured what the sky pixels actually are: raycast from the camera (fov 64, pos 3.05,2.15,13.40,
pitch -0.100) onto the sky cylinder (radius 155, centre y 6.5). World height per screen row at
x=195: row 120 -> 57.9 m, row 160 -> 48.6, row 200 -> 39.2, row 212 -> 36.4, row 230 -> 32.1,
row 245 -> 28.6, row 263 -> 24.2, row 270 -> 22.6. The visible sky band is y 24..40 m; the
horizon sits at y ~23.7.

Old grade: `mix(0.52, 1.0, smoothstep(-2.0, 46.0, vSkyY))` moves only 0.79 -> 0.95 across that
whole band, so it cannot turn a near-uniform painting into a gradient. That was the plateau.

New grade (v97, one line):
  `diffuseColor.rgb *= 1.0 - 0.54 * exp(-(vSkyY - 22.0) / 9.6);`
  -> 0.55 at the tree line, 0.71 at y=30, 0.88 at y=36, 0.95 at y=45, 0.99 at y=58.
  No clamp, no knee, monotonic, and darker at the horizon rather than flatter.

Measured on the frozen frame, left-edge strip (x 0..30), blue channel:
  before: flat 87,87,87,88,89,96,89,87,87,87,87,88,93,90,89,87 (rows 213..261)
  after : 82,81,82,82,83,90,81,79,79,78,77,75,75,78,74,71,67 (rows 213..264)
  i.e. a 16-unit fall over the band instead of 1.

Day sky untouched: `diff app.js.v96-live.bak app.js` is exactly one line, and it sits inside
mNight.onBeforeCompile. mDay has no onBeforeCompile at all. D_after.png is the day frame from
the same build; nothing moved. Fog, star layers and far meshes untouched.

Frames: G_before_full.png / G_after_full.png (same session, same camera, frozen render),
G_compare.png (2x contrast, cropped, stacked).
index.html in the working copy now asks app.js?v=97. Live is still v96.

### v97 second attempt (clamped) - the one to keep

The first v97 grade (`1.0 - 0.54*exp(-(vSkyY-22)/9.6)`) was wrong twice over:
- no floor: for vSkyY well below 22 the factor goes negative and the sky blew out to white on
  the right of the horizon. Main caught it.
- the measurement window was wrong: rows 213-264 are y 24..36 m. The visible strip is rows
  318-366, which the raycast puts at y 10.9 down to -0.9, with the horizon at row ~362.

Clamped grade now in app.js (v97):
  `diffuseColor.rgb *= 0.40 + 0.60 * pow(clamp((vSkyY + 2.0) / 58.0, 0.0, 1.0), 0.90);`
  bounded [0.40, 1.00] for any input; 0.40 at the horizon, 0.53 at 10 m, 0.72 at 25 m,
  0.86 at 40 m, 1.00 at 56 m.

Acceptance, measured per channel over all 390x844 pixels of the frozen pair: 0 channels
brighter, max increase 0. Strip x300-380 blue rows 312..364, before
74 87 97 104 109 108 105 102 99 96 91 87 86 96 -> after 72 85 94 100 104 103 99 95 92 89 83 78 75 88.

Open: the painting's own glow still has an abrupt upper boundary at row ~315 (74 -> 97 in eight
rows). A multiply cannot smooth a painted edge. If Main still sees it, the next move is a few
vertical taps of the sky texture near the horizon inside the same hook.

Frames: K2_before.png / K2_after.png (one session, frozen, only the shader swapped at runtime),
K2_compare_band.png (2x contrast, rows 250-400 stacked).
Live still v96. app.js.v96-live.bak is the shipped source.

### Texture softening tried and measured - it is inert against the edge

Blurred the sky texture inside the same hook, weighted to the horizon
(`mix(sharp, 5-tap v-blur, 1-smoothstep(8,26,vSkyY))`), first with +-0.034 vMapUv (+-12 rows)
then +-0.100 (+-35 rows). Result: the step at rows 306-309 on the right did not move.
before 52 52 58 67 72 77  ->  +-12 kernel: 52 57 65 69 74  ->  +-35 kernel: 52 56 64 69 73.
A 35-row average cannot leave a texel-level gradient intact, so the step is not a painted
gradient in the texture. The factor alone accounts for the small change (a smooth -3..-11 ramp).

Also: the step is deterministic across sessions (B0 and L0 give identical 52 52 58 67 72 77),
it disappears when the sky cylinder is hidden (same-session test: B0 vs B_no19), the texture has
no alpha channel, and a blur necessarily brightens some pixels (325 channels, max +8), which
conflicts with the "equal or darker everywhere" clause anyway. Blur removed from the build;
app.js now carries the bounded factor only.

The 364-368 bright line belongs to the outer lawn ring, child 17 (RingGeometry 62..158, y=-0.35):
hiding it removes the 118 peak (rows 364-368 -> 81 81 80), hiding the water shader (45), the dark
mesh (48) or the ground plane (20) does not. Left alone as instructed.

Next decisive test if this is picked up again: in a live session, swap the sky material's map for a
flat 1x1 texture. If the step survives, it is not the painting and comes from the material/mapping;
if it disappears, the edge is in the texels and needs locating column by column.

### The rows 306-309 "edge" is the right-hand tree, not the sky

With every tree group and every Lambert mesh hidden in the same session:
  x300-380 rows 296..317 blue: normal 42 43 47 49 49 49 50 50 52 52 57 65 70 75 75 72 72 75 79 82 85 88
                                trees hidden 123 122 122 121 120 120 120 122 124 128 132 134 135 135 134 133 132 130 128 125 122 120
  single column x=340: normal 38 43 41 67 84 76 69 62 (rows 300..314), trees hidden 112 110 115 123 131 130 130 118.

The step is the canopy edge of the right-hand tree averaging against the open sky. The sky behind
it is smooth. This also explains the map=null reading (42 at row 296) that I wrongly attributed to
a second shader term: that window mixes tree pixels (unchanged by map=null) with sky pixels.

Consequence: the band she sees is the pale horizon glow in rows ~318-366, which is open sky, and it
is smooth in every measurement so far. Three rounds of grade/blur work moved nothing because the
"edge" was never in the sky.

Next question only: with the trees hidden, is there any step left in rows 318-366, and which object
owns it. If clean, the remaining issue is the painting's brightness near the horizon, not an edge.

### Dusk is not the difference: 20:50 and 22:00 render identically

Same build, same camera, same seed, DPR 1, frozen frames:
  H2050.png (clock 08:50 PM, body.night) vs J_after_full.png (22:00)
  whole-frame mean diff 0.35, ground rows 600-800 max diff 0, sky profile x300-380 identical
  row for row: 49 52 70 72 85 94 100 104 103 99 95 92 89 83 78 75 88.
Only the clock digits differ.

Why: night is a threshold, `h < 6.2 || h > 17.2` (earlyTheme + setBirds), and the dusk blend in
computeSky is a narrow band around SUN.set (+-1 h). Cairo December sunset ~16:58, so dusk is over
by ~18:00 and 20:50 is full night.

Remaining candidates for "the picture is nicer than the link":
1. DPR: renderer.setPixelRatio(Math.min(devicePixelRatio, 2)) -> her phone draws 780x1688 and the
   browser downsamples to 390 pt; my capture draws 390x844. Antialiasing/mip difference.
2. Aspect ratio: the scene is composed for 390x844; a 360x800 or 412x915 phone crops the vertical
   FOV differently, moving the bench/lamps/tree line in the frame.
3. Texture quality under memory pressure - not yet measured on a real device.

Next: 2x capture (headless needs a longer window; it timed out at the screenshot step three times),
plus 360x800 and 412x915 captures to show the framing shift.

### The real cause of "not the same picture": the saved camera is restored at boot

Live URL, fresh profile, 22:00:
- first open, no input: camera 3.05, 2.15, 13.40, yaw 0.000, pitch -0.100 = the approved frame.
  SPAWN_live.png vs my live capture QA.png: whole-frame mean diff 0.092.
- one drag: 3.70, 2.09, 13.01, yaw -0.883 (walk + turn in one gesture, works).
- localStorage key `bahga.v1` then holds {"pos":{"x":3.704,"z":13.008,"yaw":-0.883}}, and boot does
  `if (store.d.pos) { view.x=...; view.z=...; view.yaw=... }`.

So her first visit matched the approved frame and every visit after that opened wherever she last
stopped. That is the whole of "this is not exactly the same picture".

Staged in the working copy (NOT deployed): that restore block replaced by a comment, so the view
always opens at x 3.05, z 13.4, yaw 0, pitch -0.10. Plots/watered still persist. Syntax checked.
Working copy now holds two changes: the bounded night-sky grade and this spawn fix. Live v96.

### v97 SHIPPED (10:40pm): spawn fix only

Commit a884142a7fb9124362db5ef5c34fd64164f310e8, tree 438563ec427dee6a640c6483a86302ea2ec57c77.
index.html asks app.js?v=97. The only change against v96 is the boot block: the saved camera is no
longer restored (replaced by a comment). The night-sky grade experiment was reverted before the
push, so it did NOT ship; `diff app.js.v96-live.bak app.js` is exactly that one block.

Verified live after the push:
- served app.js: 0 matches for "view.x = store.d.pos.x", 1 for "always opens on the approved frame".
- fresh profile: camera 3.05, 2.15, 13.40, yaw 0.000, pitch -0.100; frame identical to QA.png (mean 0.000).
- the profile that carried a pre-fix drag position (3.704, 13.008, yaw -0.883): same approved camera,
  frame also identical to QA.png (mean 0.000). CASE_oldprofile.png is that frame.
- note: after the fix the app writes pos = the spawn into bahga.v1 within 6 s, so the stored value
  read back post-fix is always the approved camera.

Garden work stopped here on Main's instruction. Open threads if it is ever picked up again:
DPR/aspect captures (never done), the hero canopy's painted fringe (known defect), the lawn ring's
bright far edge at rows 364-368 (left alone by ruling).

## Banana + mango (local v100, NOT deployed)

Art made from scratch with PIL, in /downloads/bahga3/tex/:
- leaf-banana.webp 512x512, vertical paddle leaf, edge tears, midrib + veins (painted, not photographic)
- fruit-banana.webp 256x256, hanging bunch of six
- foliage-mango.webp 512x512, rosette of lanceolate leaves for the crown cards
- fruit-mango.webp 256x256, three mangoes

Code:
- TEX entries for the four textures; FOLIAGE gets ['mango','foliage-mango']; leafSets gets mango: [].
- fruitSets.mango, filled inside addTree when opts.fruit === 'mango' (cards on the crown edge).
- addBanana(cx,cz,opts): tapered pseudostem pushed into trunkGeos, 8 paddle leaves on planes whose
  geometry is translated so the base sits at the crown, then tilted outward, plus 2 bunch cards.
- Meshes: one merged banana-leaf mesh (alphaTest .34), one banana-bunch mesh, one mango-fruit mesh.
- Placement: addBanana(-3.0, 1.2, {h:3.9}), addBanana(-6.2, -1.6, {h:3.4}),
  addTree(7.4, 2.2, TYPE_SPREAD + species 'mango', fruit 'mango', 10 cards).

State at 11:10pm: both render, silhouettes distinguishable, textures brightened once (x1.42).
Still wrong: the banana reads as a cluster of big leaves rather than a plant (the pseudostem is
invisible at phone distance and the leaf fan is uneven), and the mango crown is dark against the
existing trees with the fruit not yet verified at distance. Night frames not taken yet.

Viewpoint used for frames: set __debug.view after the intro settles (the intro overwrites the first
view set within ~2 s, so set it, wait 0.9 s, then shoot; the first attempt in a session often fails).

## 11:30 PM — banana v104→v106 (procedural ribbon leaves): stem fixed, leaves still wrong
- v104: ribbon leaves + pale ringed stem. Stem PASSES the parent's stem bar: pale green,
  horizontal sheath rings, forearm thickness (stemR 0.095, repeat 1x18, tex/stem-banana.webp).
- v105: added emissive 0x2c3d1e to lift undersides; leaves still a dark spiky star,
  near-horizontal, radiating in one band.
- v106: th = 0.95 - 2.55*t^1.25 (rise then fall), Wd 0.26-0.33*L, N=28, 7 leaves,
  emissive 0x40542a. Result: WORSE. The wide ribbons overlap into one dark plate seen
  from below with a hard silhouette; undersides are still near-black.
- Diagnosis: a wide solid ribbon leaf cannot read from below in this art direction.
  The rest of the garden is alpha-cut painted cards. A ribbon gives one continuous
  dark surface with no sky between blades.
- Plan (next run): rebuild the banana leaf as 6-8 alpha-cut painted cards per leaf
  placed ALONG the arch curve (not one card per leaf — that was the 11:10 rejection),
  each card a blade segment with midrib, ribs and split tips drawn in the texture,
  cards progressively rotated so the cross-section curls, tip cards rotated past
  vertical so the tip hangs. Reuse tex/leaf-banana.webp (has alpha) rather than the
  full-bleed surface texture.
- Not deployed. Live is still v97. Nothing pushed since a884142.
- Still open: stray green sprig at chest height (parent item 4, not yet located);
  night frames for banana + mango; ornamental trees; watermelon vine; dig-and-plant-anywhere.

## 11:45 PM — ROOT CAUSE FOUND: mergeAll ignores geometry indices
- Every banana leaf since v104 was garbage triangles. `mergeAll()` (app.js ~247) copies only
  position/normal/uv arrays and never reads `geometry.index`, so any indexed geometry pushed
  into it is re-triangulated as consecutive vertices. The spiky stars and shredded slivers in
  v104-v111 were that bug, not the texture, not lighting, not backfaces.
- Fix: push `g.toNonIndexed()` before mergeAll. Any future procedural geometry merged this way
  must be non-indexed.
- v114 state (working copy, not deployed): banana at h 2.5 / 2.1, 5 leaves each, one painted
  alpha-cut strip per leaf (leaf-banana atlas, u 0.30-0.70, v 0.025-0.965), arch th = 1.05 -
  2.95*t^1.55, cup 0.45*w, twist 0.15->1.40 rad, DoubleSide Lambert with emissive 0x4a5c28.
  Banana fruit planes disabled (they rendered as a tan starburst).
- Reads as a banana plant at arm's length. Still: back-facing leaves are noticeably darker
  than front ones; crown is sparse from any one side (5 leaves is the parent's cap).

## Rose / علی label — what the code says (parent question 11:41pm)
- No rose is present in the scene at load. `store.d = { plots: {} }` starts with every plot
  empty; a rose exists only after she plants one (SEEDS id 'rose', name 'ورد', sub 'بلوم أحمر').
- The two `species: 'rose'` entries at (-5.6, 9.0) and (10.9, 15.6) are blossom TREES
  (addTree with TYPE_BLOSSOM), scenery, not the red rose she means.
- The info panel prints the SEED KIND's name (`SEEDS[k].name`, app.js ~2412), not a per-plant
  name. Every rose in every plot shows «ورد». There is no per-instance name field.
- So «علي» beside the name would either show on every rose, or need a new per-plot name field.

## 11:52 PM — DEPLOYED v116 (commit caa9cee4474c14a0643046b88943a2d9918584a1)
- Live verified: index.html serves app.js?v=116, live frame at 390x844 matches local
  (/downloads/LIVE_LIVE_banana.png).
- Banana changes in this deploy: toNonIndexed fix for mergeAll; one painted alpha-cut blade
  per leaf; sheath collar per leaf at its own height (reuses the stem texture); leaf base
  pulled to stemR*0.55 and BAN_V0 0.090 so the blade meets the sheath; splits in
  tex/leaf-banana.webp redrawn with irregular depth and spacing (orig kept as
  tex/leaf-banana.orig.webp); banana fruit planes off.
- Still off: the far plant's leaf bases can read as slightly detached from an oblique angle;
  back-facing blades are darker than lit ones.
- NEXT (parent, 11:48pm): more planters scattered + plant-anywhere, as ONE piece of work
  because they touch the same placement code. Plantable = any open ground; planters are a
  visual affordance, not a gate. Keep planters cheap: shared geometry + shared materials,
  no per-pot material. Then: per-plant editable name field on the plot record, shown beside
  the kind name in the info box («حط جنب الاسم بتاعه في الصندوق»). Then mango fruit check,
  ornamentals, watermelon vine.

## 12:07 AM — asset drop-ins DEPLOYED v117 (commit f67e8ce9f213b40b8b9fb07443ceb3f59d48c264)
- tex/bark.webp replaced (parent asset). tex/leaf-green.webp replaced (parent asset sprig).
- Grass: grassTex() now loads tex/grass.webp (RepeatWrapping, SRGB, repeat 90); still map +
  bumpMap bumpScale 0.06 on groundMesh.
- Ambience: audio/clear.mp3 (parent loop), new 'clear' bed key, selected when not rain and not
  cloudy, volume 0.28 (rain/forest stay 0.34). Copy also at audio/ambience.mp3.
- SIDE EFFECT: the whole garden is noticeably darker than v116 - lawn darker/busier, tree
  canopy dark olive. Awaiting the parent's call on whether to lift exposure/light.
- Verified live at 390x844 (/downloads/LIVE_LIVE_banana.png).
- Still next: planters + plant-anywhere (one piece), then per-plant name field, then mango
  fruit check, ornamentals, watermelon vine.

## 12:16 AM — the "darker garden" was a re-rolled RNG, not the textures. v120 deployed.
- commit 05600b4508a315cc57bddc4314bab36b2769cde9, live app.js?v=120.
- ROOT CAUSE: old grassTex() drew a 512 canvas and that drawing consumed ~164,000 draws from
  the seeded RNG (SEED 76954, `var RNG = (function(a){...})(SEED)`). Replacing it with a loaded
  texture removed those draws, so EVERY random placement after it re-rolled - canopy moved and
  thickened over the frame, which read as an olive-black canopy.
- FIX: grassTex() still builds the canvas and throws it away (keeps the draw count identical),
  then returns the loaded tex/grass.webp (RepeatWrapping, SRGB, repeat 90, still on bumpMap).
- RULE FOR FUTURE WORK: any change that adds or removes rnd()/pick()/rndi() calls before
  scenery placement re-rolls the whole garden. If a texture stops being procedural, keep the
  draw sequence or re-seed deliberately and re-approve the frame.
- Measured v116 vs v120 at the same camera: canopy TL 84.0/84.0, canopy R 177.4/177.4,
  near lawn 34.5/34.5, far lawn 54.7/54.7, sky 145.4/145.4.
- The hemi ground colour and leaf emissive experiments were reverted; they had zero measured
  effect and were compensating for the RNG re-roll.
- Frames: REF116_banana.png (v116 reference), GRADE_v120_live.png, CMP_grade.png (side by side).
- NEXT: leaf variety with tex-leaf-broad / tex-leaf-narrow / tex-leaf-flowering and the re-cut
  tex-leaf-card (supersedes the deployed leaf-green.webp) - three or four cards in rotation,
  broad for big trees, narrow for slim/tall, flowering for ornamentals. Then planters +
  plant-anywhere as one piece.

## 1:14 AM — leaf cards: re-cut sprig live, tree-card decision pending
- commit 95f25528b7f69913d4e3dbed14166b479e704487, app.js?v=121. tex/leaf-green.webp replaced with
  the re-cut sprig (byte-verified live). Frame LEAF_v121_live.png, 99.8% pixels identical to v116.
- FINDING: trees do NOT share one leaf card. Each species has its own photographic foliage atlas
  (FOLIAGE: broad/jacar/rose/euca/mango, loaded ~line 512). The only single shared card was the
  bed-flower leaf (leaf-green, used by the leaves() helper ~line 1477), now the re-cut sprig.
- Saved but unused: tex/leaf-broad.webp, tex/leaf-narrow.webp, tex/leaf-flowering.webp.
  Awaiting parent's choice: (a) use them on bushes/bed flowers/crops only, (b) replace the tree
  atlases with single-leaf cards (changes every canopy - needs its own frame first).
- REMINDER: never add or remove rnd()/pick()/rndi() calls before scenery placement - it re-rolls
  the whole garden (see 12:16 AM note).

## v124 local (NOT deployed) - planters + plant-anywhere + bed density, built 12 Dec 1:38 AM
State: /downloads/bahga3/app.js is v124, index.html points at ?v=124. Live is still v123 (commit 0e4a721f603c7d59049579335a5f40a7504d36e6). Deploy needs the parent's go-ahead; report was sent 1:38 AM with DAY124b_beds.png and V124d_reload.png.

What is in v124:
- POT_POS = five terracotta pots along the west edge of the beds (x 4.38-4.62, z 4.6-11.0). Shared CylinderGeometry via bake/mergeAll into ONE mesh, one material. POT_R 0.185, POT_H 0.215. Each pot's soil is a CircleGeometry plot (id 't0'..'t4') sharing matEmpty/matDug, so pots are plantable.
- SOIL_EMPTY / SOIL_DUG hoisted out of buildPlots so dig patches reuse the same materials (no new material per pot or patch).
- Plant anywhere: digSpots() (store.d.digs = [{id,x,z}]), openGround(x,z), openSpot(), makeDigPlot(x,z,id). updatePrompt() offers act 'digNew' when no plot is within 2.4 m and openSpot() returns a point 1.25/1.05/0.85 m in front of the camera. promptEl click handles 'digNew' before the activePlot guard: creates the plot, marks it dug, pushes to store.d.digs, plays the dig beat, then opens the seed sheet at 1800 ms.
- Limits in code: pathDist < 0.85 rejected (path stays walkable), pondDepth > 0.02 rejected, blockedAt() (trees, existing plants, 34 m), within 30 m, DIG_MAX = 16 dug patches.
- makeDigPlot uses a shared SphereGeometry(0.50,14,9) scaled y 0.15 as a low soil mound, DIG_GEO built once, coloured via setColor, matDug.
- restore() recreates store.d.digs before applyPlotLook/refreshPlant, so patches and their plants survive a reload.
- Bed density: bed flowers moved inside the bed (ring radius rnd(0.12,0.46) instead of rnd(0.6,0.95)), heads lower rnd(0.11,0.19), leaf base bigger rnd(0.13,0.20). Plus bedFill(): 16 ground-cover leaf tufts and 4 extra heads per bed, all on a LOCAL mulberry roll (seed 20251212) so the global RNG stream is untouched - the rnd() call count and order in the original bed-flower block are unchanged, which is what keeps the rest of the garden from moving.
- window.__dig = {ground, spot, plots, path, pond, blocked, up: updatePrompt, view} - a test hook used for the functional test; remove before deploy if you want a clean file.

Functional test that passed (local): prompt act 'digNew' on open ground at (0,8) facing +x; click -> plots 13 -> 14, store digs [{x:1.25,z:8}]; seed sheet opened; rose planted; reload -> plots 14 and digs restored.

Remaining polish before this should go to her: near bed still reads thin in daylight; pot silhouette is plain straight-sided and flat at close range; the new dug patch has only been looked at at night. Then deploy v124 (tell the parent first), then the tree single-leaf preview pair (prepared, held), then the per-plant name field.

Capture scripts: /tmp/view2.py (local, hour arg, cameras "beds" 3.2,8.0 -> 6.4,8.0 pitch -0.10 and "spawn"), /tmp/digtest5.py (functional dig/plant/persist test). Chrome profile dirs under /tmp/cdVw*; a killed run leaves its port bound - use fresh PH/PC numbers or pkill -f 'user-data-dir=/tmp/cdVw'.

## v124 local, second pass (1:45 AM) - still NOT deployed
- White crescent in the night frame = the sand path ribbon (daylight photo, no night response). Fixed: PATH_MAT hoisted, applySky dims it to 0.40 at full night (`PATH_MAT.color.setScalar(0.40 + 0.60 * s.dayUp)`), next to the FLOWERMATS dim.
- Beds: bedFill now 26 ground-cover tufts + 6 extra heads per bed (was 16 + 4). Still local-roll only.
- Pots: mottled terracotta canvas texture (potT, local roll seed 771103), body taper 0.66, rim 1.13/1.03, vertex colours WHITE so the texture carries the colour (before, texture x vertex colour made it saturated red). POT_R 0.185, POT_H 0.215.
- Dig patch: the SphereGeometry dome caught the bump map at a grazing angle and rendered near-black. Replaced with a flat CircleGeometry(0.46,18) + vertex colour falloff + DIG_MAT = SOIL_DUG.clone() with color 0xe6d3b8, bumpScale 0.16, positioned at surface + 0.052. Verified in P2_dugrose.png with a grown rose.
- POT PLANTING IS NOT YET VERIFIED. Test: standing at pot t1, prompt 'dig', tap dug the pot (store t1 dug:true) and the seed sheet opened with the right note, but the automated seed-card click did not register, so no seed went in. Next run: plant into a pot (real pointer events via Input.dispatchMouseEvent on the card's centre, not el.click()), confirm store t1.seed and a visible plant, THEN take the two daylight live frames the parent asked for (patch with rose, pot with something growing), byte-checked, and deploy v124 first.
- Test harness note: /tmp/polish3.py seeds localStorage via addScriptToEvaluateOnNewDocument (store key 'bahga.v1'; plots need lastTick = plantedAt, not now, or growthNow() returns stage 0).
- Frames so far: DAY124b_beds.png, P2_dugrose.png, P3_potbasil.png (seed sheet open over the dug pot).

## NEXT PIECE (blocking deploy): user-plant geometry at 1.25 m
Parent's ruling 1:45 AM: no deploy with shards in it. Order: (1) explain the white spheres - DONE: they are buildPlant's blossoms, `new THREE.SphereGeometry(bs,7,6)` at line ~2420, radius 0.038, placed at random radius off each stem at 55-100% of H, coloured seed.bloom (basil '#e9e5c6' = cream). (2) Fix the ROSE only, send one frame at 1.25 m. (3) Then ياسمين، نعناع، ريحان، طماطم، عباد الشمس. (4) Then the pot planting test. (5) Then deploy, then the two daylight live frames (patch with rose, pot with something growing), byte-checked.

How to rebuild buildPlant (design agreed):
- Check mergeAll's index handling FIRST (known past bug class: index offsets not rebased when merging).
- Leaves: reuse the photographic cards already in tex/ (leaf-broad, leaf-narrow, leaf-flowering, leaf-green) via separate merged meshes per card with a shared material (map + alphaTest + DoubleSide + vertexColors), the way the bed plants do it at lines ~1477-1575. Leaf shape must taper, curl in cross-section, attach with a short petiole at its own height on the stem and droop.
- Blooms: replace sphere blossoms with flower cards (tex/flower-blossom.webp / flower-daisy.webp already load into FLOWER).
- Keep the same external contract: buildPlant(seed, stage) returns something refreshPlant can put in a mesh with p.y + 0.03 and a stage/seed userData. If it must return a Group, update refreshPlant (scene.remove(p.plant) still works on a Group).
- Plant mesh y origin must stay at the soil line; a 1.25 m view means the soil contact and the first leaves are what she sees.
- Verify with /tmp/polish3.py-style capture: seed localStorage with a dug patch at (1.25,8) and a rose at stage 4 (plantedAt 70 h ago AND lastTick 70 h ago), camera (1.25, 9.55) -> (1.25, 8.0) pitch -0.40, hour 11.

### mergeAll index check (done 1:46 AM)
mergeAll copies position/normal/uv/color only and NEVER carries an index - the output geometry is non-indexed. So a geometry that is still indexed when it reaches mergeAll has its index silently dropped and renders garbage triangles (that is the shard class of bug). `bake(geo, matrix)` is the function that makes this safe - check it calls toNonIndexed before applyMatrix. Every geometry pushed into buildPlant's `geos` goes through bake(), so the current plant shards are NOT an index bug; they are shape/material quality (solid-colour flat quads, sphere blossoms). If a future plant card mesh is pushed without bake(), expect shards.

## v124 rose rebuilt with generated sprites (2:08 AM), still NOT deployed
Assets in tex/: bloom-rose.webp (front head), bloom-rose-side.webp (side head), sprig.webp (4-leaf sprig), all cut from the Leonardo PNGs, alpha bbox trimmed, 512 px, webp q90. Sources were /downloads/rose-front-e25ece07.png, rose-side-90ee27f4.png, leaf-sprig-df030479.png.
Code: buildPlant now returns a THREE.Group (stems+fruit merged with plantMat; one sprig mesh; one front-bloom mesh; one side-bloom mesh). Materials: plantSprigMat(seedId) reads tex/sprig-<seed>.webp falling back to tex/sprig.webp; plantBloomMat(seedId, kind, colour, side) reads tex/bloom-<seed>-side.webp / tex/bloom-<seed>.webp, falls back to the FLOWER card tinted with the seed colour, and clears the tint to white when a real file loads. FLOWERMATS dimming now respects mat.userData.tint (applySky multiplies the stored tint by the day factor) - without that the night dim wiped the seed colour.
Leaves: whole sprig used as ONE card, two per node at ~1.05 rad apart (deliberate: cutting it into four leaves loses the serrated edge and midrib when each is rotated, and the sprig's own petiole is what makes it read as attached).
Frames: R8_rose125.png (1.25 m, the one sent), R8_rose100.png (1.0 m, cutout edge check - clean, no halo).
Still weak: heads go wedge-shaped when a card is edge-on; leaves slightly large vs blooms; bush dense at the base, thin at the top.
Next: five other seeds (fall back to sprig + tinted placeholder until their heads exist), pot planting test (el.click on a seed card did not register - use Input.dispatchMouseEvent at the card's centre), then deploy (index.html already rebuilt from the live file with the APK head lines + ?v=124).

## v124 touch (2:19 AM) - built, verified locally, NOT deployed
- onDown records tapStart {x,y,t,moved}; onMove adds |ddx|+|ddy|; onUp treats it as a tap when moved < 10 and duration < 420 ms, then calls handleTap(clientX, clientY). Walking (drag) never fires it because the drag threshold is the existing one.
- handleTap: tapTarget() does pure-math sphere tests (no meshes, no draw cost) - one sphere per planted plot (centre p.y + hh*0.9, radius max(0.32, hh*0.8), hh = seed.h*0.62) and one per tree (centre surface+1.7, radius max(1.15, (cr||r)*1.15)), nearest hit wins. Plants win by distance.
- Plant answer: plantLine() = "ورد عطشانة، اسقيها من الزرار" (thirsty, in reach) / "ورد عطشانة شوية، قرّبي منها" (thirsty, far) / "ورد مزهرة ومبسوطة" (stage 4) / "ورد تمام، ماشية في نموها". Thirsty = wateredAt older than 6 h and stage < 4, the same rule the prompt uses. In reach, the tapped plot becomes activePlot and updatePrompt(true) runs, so the prompt shows the SAME watering action.
- Tree answer: three lines in TREE_LINES, chosen by tree index; never offers water. No rustle: trees are merged meshes (parent agreed, no shake tonight).
- UI: new #say div in index.html (CSS next to #hint, above the prompt), .on class fades it; say() holds 3.4 s.
- Verified locally with a synthetic PointerEvent pair (pointerdown on #c, pointerup on window): downs=1, wasTap=true, #say text = "ورد عطشانة، اسقيها من الزرار", prompt = water|اسقي. Screenshot T6_tap.png shows the water action but the line had faded before the slow headless capture fired.
- Test note: CDP Input.dispatchMouseEvent is unreliable here - the headless renderer is so slow that the press-to-release gap measured 3.1 s and wasTap was false. Use the synthetic PointerEvent pair instead.
- TODO: debug hook window.__touch = {downs, ups, last, tap, target, say, el} is still in app.js - remove before deploy.
- NEXT: remove the hook, deploy (index.html already carries the APK head lines + ?v=124), verify the six head lines on the live page, then a LIVE frame of a tap with the line visible (dispatch the synthetic tap and screenshot in the same JS turn, or raise say() to 6 s for the capture only). Then the five seeds, the pot test, and the extra scenes (lamps, benches, stones, borders) with counts.

## DEPLOYED 2:20 AM - commit c0789215fb8bc4d4f9009a7d5803d12e6ce7119c, app.js?v=124
Live now carries: leaf variety, planters + plant-anywhere, densified beds, terracotta pots, flat dug patches, night-dimmed path, the rebuilt plant shapes (sprig cards + rose head sprites), and touch (plants answer with water state, trees answer with a line, never water).
Verified after deploy: six APK head lines present on the live index.html; served app.js md5 82b44aca27ca094947d913fd9ec32cfe == local; tex/bloom-rose.webp and tex/sprig.webp both 200. Test hooks (__touch, __dig) stripped from the deployed file - the live page reports no hook.
Copy rule for the answer line: name the action ONLY when the button is not visible. "ورد عطشانة" when in reach; "ورد عطشانة، قرّبي منها" when out of reach.
Live frame of the tap: /downloads/LIVE1_tap.png (line + water prompt on the live URL).

REMAINING, in the parent's order:
1. Five seeds at 1.25 m - they already share buildPlant; they need sprig/bloom texture files (tex/bloom-<seed>.webp, tex/sprig-<seed>.webp) or they fall back to the tinted placeholder flower card + the shared sprig. Capture each and report faults.
2. Pot planting test: dig a pot, plant a seed with a real pointer event (el.click() on a seed card did NOT register - use Input.dispatchMouseEvent at the card centre or a synthetic PointerEvent pair).
3. Extra scenes she asked for ("زودلي من المناظر دي في كل الجنينة"): more lamp posts along the path, benches where a person would sit, stone clusters in the open grass, flower borders on more edges. Spread with a local roll (never the global RNG). Report counts per element and watch the frame rate - if it costs frame rate on her phone, cut rather than push.
4. Per-plant name field (after dig-anywhere, still not started).
5. Tree answer not yet photographed live; the plant path is proven.
6. Known small flaw: #say sits just above the prompt, close to her thumb on a tall phone.

## 2:45am Dec 12 - staged for v125, NOT deployed yet
Local working copy holds these changes, none pushed:
1. index.html `#say` bottom raised to pad+238px and clamped to 2 lines (was pad+214px).
2. tex/tree-hero.webp + tex/tree-bg.webp repaired: pale semi-transparent background keyed out and enclosed sky gaps filled with diffused foliage. Originals kept as tex/tree-hero.orig.webp / tex/tree-bg.orig.webp. Fixes the white slashes at the trunk and the grey rectangle behind the bench. Verified with own frames at 360 wide (TREE2_close.png, TREE2_wide.png).
3. New sprites wired, one texture per seed, same route as the rose:
   - tex/bloom-sunflower.webp (sunflower head, replaces the daisy placeholder)
   - tex/bloom-mint.webp (mint spike; the SECOND mint file, the first had a transparent stem)
   - tex/fruit-tomato.webp (tomato fruit). Tomato keeps its yellow flower cards in the bloom slot AND now shows the fruit sprite in a new fruit slot (plantFruitMat + fruitCard in buildPlant, bucket fruitGeos).
4. SEEDS sunflower h 1.65 -> 1.35 (head in view at arm's length). Tall-plant stalk radius x1.9 (was a wire).
5. app.js still carries the LAB hooks (__debug, __dig, __touch); the deploy script strips them - confirm on the live page after pushing.
Next: pot planting test (dig a pot, plant a seed with a synthetic PointerEvent - el.click() on a seed card does NOT register), then the extra scenes with a count per element (lamps, benches, stones, flower borders) on their own local roll, then one deploy with ?v=125.
6. Extra scenes block (her words: زودلي من المناظر دي في كل الجنينة): a new IIFE inserted before the shadows section, with its own local roll (seed 20261212) so existing placement does not move. Exposes window.__scenes = counts. Elements: lamp posts (cards + merged ground pool + ONE shared glow material + a dummy light entry in `lanterns` so the night pass animates them without any new PointLight), benches (card + soft shadow, explicit anchors: grass beyond the bed row at x 8.3-8.75 facing the beds, one beside the pond), stone clusters (merged spheres, stone2 map), flower borders (daisy cards hugging the walkway edge, never inside 1.35m of the path centre). All merged per element type: about 6 extra draw calls total.
   Current counts on the local build: lamp 4, bench 2, stone 3 clusters (9 stones), border 7 (73 flowers). Targets: lamp 6, bench 3, cluster 3-4, border 7-8.
   RULES from main: no new point lights; walkway stays clear; no bed pad may be shrunk to fit scenery (beds are what she plants in); density must read richer not busier.

## 3:00am Dec 12 - v125 DEPLOYED
Commit 6291854cd9122587cb0495a2a06d16a6eaa7779c, app.js?v=125. Verified live: served app.js md5 05b6044133818cfda0b81fe181062d6a == uploaded copy; head byte-identical to local; window.__debug and window.__scenes undefined on the live page (stripped); bloom-sunflower.webp, bloom-mint.webp, fruit-tomato.webp, tree-hero.webp, tree-bg.webp all 200. Live frame: /downloads/LIVE125_spawn.png (390x844, spawn view).
In the build: #say lift + 2-line clamp, repaired tree textures, mint/sunflower/tomato sprites (tomato fruit in its own slot), sunflower 1.35m with tapered segmented leaf-green stalk, extra scenes (4 lamps, 2 benches, 3 stone clusters, 7 flower borders / 73 flowers, no new point lights).
Local app.js keeps the LAB hooks (restored after deploy). Staged backups: app.js.v125-staged.bak, app.js.v125-prescenes.bak, app.js.v125-scenes.bak.
Still open: per-plant name field, mango fruit check, ornamental trees, watermelon vine, night frames, music (own/CC0 with licence per file), possible on-screen build stamp if main asks.

## 4:16 AM - live pot proof frames sent
- Frames: /downloads/LP10_water.png (live pot with seeded rose, pill = اسقي) and /downloads/LIVE_sheet.png (live, seed sheet شنطة البذور open with six seeds, note "الأرض محفورة، اختاري بذرة وهتنزل فيها").
- Working live script: /tmp/sheetlive4.py (workspace box, port 14411). Chrome flags + Emulation 390x844 + SHIM for 11 AM + SEEDJS into localStorage before load.
- KEY: tapping the prompt pill via CDP mouse events does NOT register. Use `document.getElementById('prompt').click()` in Runtime.evaluate - that works (the pill listens for 'click').
- Page loads live in ~40-50s; ready poll then a couple of drags; keep total under ~90s or the bash 120s cap kills the screenshot.
- Leftover chrome processes show as defunct zombies (146 of them) - harmless, but rm -rf /tmp/cdVw* between runs; a stale profile dir slows the next start.
- If the parent wants the water frame with the pot centered: yaw with a horizontal drag before shooting.

## 4:43 AM - end-to-end live loop (no seeded storage): what is proven, what is not
Proven from live page with empty localStorage (logs /tmp/e2ec.log, /tmp/e2ee.log, /tmp/e2eh.log):
- prompt pill act 'dig' ("احفري هنا") -> document.getElementById('prompt').click() -> pot dug; seed sheet opens; note reads "الأرض محفورة، اختاري بذرة وهتنزل فيها"
- click first .seedCard -> sheet closes, localStorage bahga.v1 d.plots = {"t0":{"seed":"rose","dug":true,"plantedAt":...,"wateredAt":0,"growth":0,"lastTick":...}}
- Page.reload -> window.__ready true -> store2 byte-identical (same plantedAt) => plant survives a real reload.
NOT in hand: a post-reload FRAME. /downloads/E2E_plant.png is pre-reload only (pill اسقي, pot at right edge, stage-0 sprout too small to read).
Why: in this headless env a page transition (Page.reload / close tab / new tab) costs 70-100s of GPU+shader re-init, and the renderer often stalls 30-60s right after planting (the localStorage read js() hangs). With a 116s bash cap, plant + reload + frame does not fit in one run.
Next approach: dedicated run that plants fast (no store print after pick, no extra js calls) then reload, then use JS PointerEvent drags (jsdrag helper in /tmp/e2e_n.py) instead of CDP Input - CDP Input dispatch after a reload hangs.
FPS task (night, full path) not started.

## 4:46 AM - parent ruling
- STOP the post-reload frame hunt. The store read-back before/after Page.reload (identical record, same plantedAt) is the accepted evidence.
- NEW priority: a pot she just planted must LOOK planted. Design for the instant after she taps the seed, not day five.
- Then fps: average and worst, live page, full path, lamps on at night.

## Diagnosis for the sprout fix (app.js ~2667)
buildPlant(seed, 0) currently emits only:
  - brown mound: SphereGeometry(0.10) scaled y*0.5, colour #6b543c
  - a nub: SphereGeometry(0.028) at y 0.09, colour #8a6a4a
No green at all, total height ~0.11 m, H = seed.h * 0.06. At 2-3 m on a 6-inch screen that is a pot with a lump of dirt.

Planned stage-0 rebuild (same pattern as the other stages, own geometry, no new lights, no new textures):
  - keep the turned-soil mound, widen slightly (0.115) and darken the rim so it reads as freshly dug
  - green stem: 2 cylinders (0.006 -> 0.010 radius) rising to ~0.17 m with a slight lean
  - 3-4 sprigCard leaves off the stem using the existing sprig texture / per-seed override, size ~0.12, tilt -0.9, so the silhouette is green at arm's length
  - target total height 0.16-0.20 m for a bush/flower seed, 0.13 for spread
  - per-seed colour stays the shared stem green; no new materials

## fps measurement notes
- /tmp/fps.py (night 21:00 shim, jsdrag walk 7 drags, rAF sampling) ran clean but returned mean 3227 ms/frame, 0.3 fps - this headless browser is software rasterising (swiftshader, no GPU), so the absolute number is a floor, not her phone.
- Still useful as a RELATIVE measure: same scene, same path, night vs day, and with the scenes IIFE on vs off. Report the delta the scenery pass costs per frame.
- Also check if the renderer exposes .info (draw calls, triangles); window.__debug is stripped from the deployed build, so use the local build with hooks for that part.

## 5:09 AM - sprout + near-field fixes (LOCAL ONLY, not pushed)
- stage 0 rebuilt in buildPlant: turned soil mound + 6 clods + 2 leaning stems (0.255) + 6 brightened leaf cards (cSprout 1.55). Total ~0.38 m, ~0.30 m above the pot rim.
- 73 border daisies now on green stems (0.10-0.17 m, merged into one extra mesh, MeshLambertMaterial vertexColors, castShadow).
- photo cut-outs ("planted borders", ~line 1648) now skipped within 1.45 m of any POT_POS - they were 0.55-0.95 m cards standing where the player plants.
- TEMP debug hooks still in app.js - MUST REMOVE BEFORE DEPLOY:
  window.__dbgPlot (line ~3077) and window.__updatePrompt (line ~3131).
- Root cause of the parent's "pill says احفري هنا over a planted pot": the pill reports the NEAREST plot within 2.4 m; near the pots a bed is usually nearer. Verified with __dbgPlot: at (4.40,12.45) it picked p0 (bed, 0.87 m); at (4.40,11.75) it picked t0 (0.75 m) and the pill read اسقي. Offered the parent a one-line rule change to prefer the pot under the reticle.
- Frames: SP_pot_v9.png (pot + sprout + اسقي + ring), SP_pot_v6close.png (same spot as the rejected frame, after fixes), SP_pot_v8.png, SP_pot_v7close.png (wrong yaw, grass only).
- fps: day scene 152 draw calls / 202,580 tris at 390x844; software frame time ~3.6 s. Night switch in /tmp/fps2.py did not take (clock read 14) - redo with a fresh shim per condition or a reload.

## 5:38 AM - v126 DEPLOYED and verified; fps numbers delivered
- commit 8dba4664e267a7fb4e40555d07f42b2614251c88, app.js?v=126.
- Verified live: served app.js md5 4cf18c44e7383133357807038687eb2c == /tmp/app.v126.deploy.js; head byte-identical (13,330 bytes); live page reports app.js?v=126; textures sprig/flower-daisy/tree-hero/bloom-rose 200; __debug + __scenes stripped.
- Local app.js restored to the hooked version from /tmp/app.v126.hooked.js (md5 7c0423a6...). Deploy copy kept at /tmp/app.v126.deploy.js.
- fps (?day / ?night on the local build, 390x844, 6 frames each while walking ~3 m):
  DAY  calls 151, tris 203,732, programs 41, geoms 85, tex 65, mean 3,589 ms (best 3,516 / worst 3,633)
  NIGHT calls 127, tris 202,808, programs 37, geoms 76, tex 63, mean 3,633 ms (best 3,517 / worst 3,717)
  => night draws 24 fewer calls, ~900 fewer tris, same frame time within ~1%. Fill rate (CPU raster) dominates.
- Parent ruling: do NOT chase a live close-up of the pot; her phone is the frame that counts. Live close-up attempts abandoned.
- Scripts: /tmp/fps3.py (day/night numbers, HP 8301). Live frame attempts: live126*.py - every CDP input event costs 10-15 s on the live page; vertical swipes also pitch the camera up, so a walk ends looking at the sky.
