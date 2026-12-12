# Sprite pipeline

Every plant, prop and surface in the garden is either a painted texture or a cut-out
sprite on a card. Nothing in the build is a photograph, and nothing is loaded from the
network at runtime.

## Where textures live and how they are named

All textures are `tex/<name>.webp`. `app.js` resolves a name through one helper:

    function tx(name) { return 'tex/' + (TEX[name] || name) + '.webp'; }

so `tx('grass')` is `tex/grass.webp` unless `TEX` remaps the name. A name that has no file
fails softly: `texTry(name, ok, fail)` calls `fail` and the caller falls back (a tinted
card, a hidden mesh, a shared default). That is deliberate: a missing sprite must never
break the page.

## The card model

Plants are built from three kinds of card, all merged into a handful of meshes:

- **`sprigCard`** — a square card of the shared sprig texture (a stem with four leaves).
  One texture for all plants, with a per-seed override.
- **`leafCard`** — a tapered, curled leaf generated as geometry and tinted per seed.
- **`bloomCard` / `fruitCard`** — square cards of a flower or fruit texture, tinted with
  the seed's own colour until a real sprite exists.

Cards are always double-sided, alpha-tested (`alphaTest` 0.24–0.4) and merged with
`mergeAll` into one geometry per material, so a plant costs a handful of draw calls no
matter how many leaves it has.

## Dropping in a real sprite — no code change

Put the file in `tex/` with the right name and the plant picks it up:

| File | Used by |
| --- | --- |
| `tex/bloom-<seed>.webp` | the front flower head of that seed |
| `tex/bloom-<seed>-side.webp` | the side head of that seed |
| `tex/fruit-<seed>.webp` | the fruit slot (tomato); hidden if absent |
| `tex/sprig-<seed>.webp` | replaces the shared sprig texture for that seed |

`<seed>` is the id from `SEEDS`: `rose`, `jasmine`, `basil`, `mint`, `tomato`, `sunflower`.
A real head carries its own colour, so the code drops the tint when the file loads. Until
the file exists the placeholder is used and tinted with the seed's `bloom` colour.

## How the source art becomes a webp

The working recipe, used for every Leonardo cut-out in the build:

1. Generate the plant part on plain background (Leonardo, one subject per image).
2. Trim to the alpha bounding box so the sprite has no dead margin.
3. Downscale to 512 px on the long edge.
4. Save as webp, quality ~90, alpha preserved.
5. Check it in the browser at 390×844 before wiring it: a cut-out with a dark cast shadow,
   a semi-transparent stem, or a pale rectangle behind the subject is rejected and
   regenerated rather than retouched.

Surfaces (lawn, soil, path, stone, bark) are generated textures, downscaled to 512 JPEG q82
and converted to webp. Skies are painted. Grass blades and the small leaf/flower sprigs
(`grassblade`, `leaf-green|pink|purple`, `flower-daisy`, `flower-blossom`) are drawn with
PIL, not photographed.

## Painting out baked-in backgrounds

The worst defect class in a painted garden is a hard straight edge or a pale rectangle.
When a card texture arrives with a bright or pale background, key it out and diffuse-fill
the enclosed gaps rather than moving or resizing the geometry. The tree fix in the build
log is the reference case: bright sky was baked into the gaps between branches and a pale
semi-transparent background read as a grey panel behind the bench. Originals were kept as
`tex/<name>.orig.webp`; the keyed versions replaced the live files.

## Stage 0

A just-planted seed is stage 0 and is built separately in `buildPlant`: a turned-soil mound
with clods, two short leaning stems and six brightened leaf cards, about 30 cm above the pot
rim. It exists so that the moment she taps a seed the pot looks planted. Do not shrink it
back to a mound; that was a real defect.

## Adding a seed

1. Add an entry to `SEEDS` in `app.js`: `id`, Arabic `name` and `sub`, `bloom` and `leaf`
   colours, `h` (mature height in metres), `type` (`bush` / `climber` / `spread` / `vine` /
   `tall`), `card` (which leaf texture) and `flower` (`blossom` or `daisy`).
2. Optionally drop `tex/bloom-<id>.webp`, `tex/bloom-<id>-side.webp`, `tex/fruit-<id>.webp`,
   `tex/sprig-<id>.webp`.
3. It appears in the seed sheet automatically, in `SEEDS` order.
