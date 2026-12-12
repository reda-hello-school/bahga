# Licences and provenance

The app is intended to be sold, so every asset needs a provenance line. This file is the
record. If you add an asset, add a row here in the same commit.

## Audio

| File | Used for | Source | Licence |
| --- | --- | --- | --- |
| `audio/birds-day.mp3` | day birdsong bed | BigSoundBank recording 0935 (dawn, France), cut to a 36 s seamless loop, 64 kbps | CC0 (public domain dedication) |
| `audio/birds-night.mp3` | night birdsong bed | BigSoundBank recording 0315 (nightingale), cut to a 36 s seamless loop, 64 kbps | CC0 (public domain dedication) |
| `audio/rain.mp3` | rain ambience | generated for this project (synthesised), 20 s loop | ours |
| `audio/forest.mp3` | cloudy-day ambience | generated for this project (synthesised), 20 s loop | ours |
| `audio/breeze.mp3` | light-wind ambience | generated for this project (synthesised) | ours |
| `audio/clear.mp3` | clear-day ambience | generated for this project (synthesised) | ours |
| `audio/dig.mp3` | digging | generated for this project | ours |
| `audio/step.mp3` | footstep | generated for this project | ours |
| `audio/sfx-bag.mp3`, `sfx-pick.mp3`, `sfx-plant.mp3`, `sfx-save.mp3`, `sfx-water.mp3` | UI and planting sounds | generated for this project | ours |
| `audio/ambience.mp3`, `audio/birds.mp3` | earlier takes, no longer referenced by `app.js` | — | superseded; safe to delete |

**Music** is not a file: it is played from code as procedural WebAudio chords and bells
(`musicGain`, `bell()` in `app.js`). Nothing to license. If a real music track is ever added,
it must be original or CC0, and the licence must be recorded per file here before it ships.

## Imagery

| Asset group | Files | Source | Licence |
| --- | --- | --- | --- |
| Painted skies | `bg-day*`, `bg-night*` | painted/generated for this project | ours — generator terms to confirm before selling |
| Surfaces | `grass`, `lawn*`, `path*`, `soil`, `stone`, `bark*`, `wood*`, `metal*`, `pot` | generated textures, downscaled to 512 JPEG q82 → webp | ours — generator terms to confirm before selling |
| Trees and foliage cards | `tree-hero`, `tree-bg`, `tree-bg2`, `foliage-*`, `leafinner`, `leaf-*` | cut-outs generated with Leonardo, alpha trimmed, 512 px, webp q90 | ours — Leonardo commercial terms to confirm before selling |
| Props | bench, lamp, stones, cut-out plants (`plant-*`) | cut-outs generated with Leonardo | ours — Leonardo commercial terms to confirm before selling |
| Plant sprites | `bloom-*`, `sprig*`, `fruit-*` | cut-outs generated with Leonardo, alpha trimmed, 512 px, webp q90 | ours — Leonardo commercial terms to confirm before selling |
| Drawn sprites | `grassblade`, `leaf-green|pink|purple`, `flower-daisy`, `flower-blossom` | drawn with PIL for this project | ours |

There are **no stock photographs** anywhere in the build. Every surface is generated or
drawn, so there is no photo licence to clear.

### Open item before the app is sold

Two commercial terms still need confirming in writing:

1. The image generation tool used for the surfaces and skies — that its outputs may be used
   commercially and redistributed as part of a paid app.
2. Leonardo — same question, for the cut-out trees, props and plant sprites.

Until both are confirmed, treat the imagery as usable for the build and for showing her, not
as cleared for sale.

## Code and fonts

- three.js is vendored as `three.min.js` under the MIT licence.
- No web fonts are used. The page renders in system fonts only, so there is no font licence
  to clear.
- All other code in `app.js` and `index.html` was written for this project.
