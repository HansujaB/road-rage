# Brine Bay art register

All geometry in `public/art/*.glb` and `src/world/` was made for this project by procedural construction; no third-party model or texture is included. The original models may be used, modified, and redistributed as part of this project. `generate_assets.py` reproduces the four GLBs without Blender or external downloads.

| File | Bytes | Source / usage | License |
|---|---:|---|---|
| booth.glb | 2,740 | Original geometric radio booth; loaded before control | Original project asset |
| taxi.glb | 3,184 | Original geometric taxi; loaded once and cloned | Original project asset |
| avatar.glb | 2,912 | Original static avatar study; current game uses procedural segmented Kit for animation | Original project asset |
| ferry.glb | 2,884 | Original geometric ferry; loaded by `loadPier` after silhouette | Original project asset |

No imported Kenney assets are shipped. The scene makes its signs at runtime with browser canvas and has no external font or texture requests. The avatar study is not currently requested by the game; Kit's animation is procedural and the GLB does not contain animation clips. The ferry detail remains optional if loading fails.

## Capture and review status

S01–S04 are implemented as live perspective scenery, but greybox/final capture comparison and human visual approval are pending an integrated build. A physical-phone check, draw-call measurement and cold-load waterfall are also pending. Source references and reference-tracing overlays remain pending; no third-party reference imagery is embedded in the build.
