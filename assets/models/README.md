# Optional rigged fairy model

The 3D fairy journey (`js/fairy3d.js`) ships with a fully procedural
3D fairy, so the site works with no binary assets at all.

If you want to upgrade her to a rigged, animated character, drop a
`fairy.glb` file into this folder (exactly this name):

    assets/models/fairy.glb

## What the site does with it

- It is auto-detected at page load (no code changes needed).
- The model is auto-scaled to the fairy's on-page size.
- If the GLB contains animation clips, they are matched by name:
  - `idle` / `hover` / `float`  -> hovering beside photographs
  - `fly` / `glide` / `move`    -> travelling between chapters
  - `wave` / `interact` / `cast` -> the magic gesture
  Clips crossfade automatically as the flight state machine
  (`INTRO → TRAVEL → APPROACH → HOVER → INTERACT → FINALE → REST`)
  changes state.
- If the rig has bones whose names contain `wing`, the procedural
  wings are hidden and your skinned wings are used instead.
- If no clips are found, the model is shown statically and the
  status (`window.__FAIRY3D.clips`) honestly reports an empty list.

## Recommended rig

- Format: glTF binary (`.glb`), Y-up, facing +Z, under ~3 MB.
- Skeleton parts: hips, spine, head, neck, upper/lower arms x2,
  hands x2, upper/lower legs x2, feet x2, hair, dress, wing L/R.
- Keep material textures embedded; keep it mobile-friendly.
