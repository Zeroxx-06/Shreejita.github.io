# A Journey of 18 Years — Birthday Website

A responsive, cinematic birthday experience for Shreejita, published as a static GitHub Pages site.

## Live website

https://zeroxx-06.github.io/Shreejita.github.io/

## Included

- Cinematic birthday video introduction with its own sound control
- Procedural touch-interactive bouquet (blow a flower away, watch a new one grow back in ~1 second)
- Scroll-revealed 18-year timeline with photos at ages 1, 5, 10, 12, 14 and 18
- **3D fairy journey (Three.js):** a genuine 3D fairy with independently
  animated wings, hair and dress secondary motion, banking flight physics
  and a full state machine (intro → travel → hover → magic gesture) guides
  visitors chapter by chapter. Her destinations are computed live from the
  real DOM positions of the photographs. At every chapter, real 3D hearts
  (ExtrudeGeometry, InstancedMesh) emerge from *behind* the photograph and
  blow outward in six directions. The journey ends with an orbit around the
  age-18 photo and the "18 years of beautiful memories" message.
  See `assets/models/README.md` to optionally upgrade her to a rigged GLB.
- Childhood and current portrait canvases with pixel/original toggle
- Three letter sections, college-day message and interactive digital gift reveal
- Final portrait scene and replay control
- Music play/pause, optional secret audio/video message
- Site-wide touch sparkle magic and cinematic scroll-text animations
- Responsive layout, reduced-motion support and personalization panel
- Central `config.js` defaults

## Personalize

1. Open the live website.
2. Select the settings/asterisk control in the top navigation.
3. Add her name, birthday date, gift message and (optionally) a gift unlock time.
4. Upload the childhood photo, current photo, background music and secret audio/video.
5. Save. Uploaded media is stored in that browser's IndexedDB and is not sent to a third-party service.

For default text, edit `config.js` and commit the changes. Do not commit private photographs or private voice/video messages to this public repository. Browser-local uploads do not automatically sync to another device.

## Files

- `index.html` — page structure
- `style.css` — visual system, responsive layout and motion
- `script.js` — interactions, timeline, canvas effects and media handling
- `bouquet.js` / `bouquet.css` — the touch-interactive flower bouquet
- `js/fairy3d.js` — the 3D fairy journey controller (Three.js, ES module)
- `js/hearts3d.js` — the photo-relative 3D heart emission system
- `assets/models/` — optional drop-in rigged `fairy.glb` (see its README)
- `config.js` — central personalization defaults

## Notes

- Music does not autoplay before a visitor interacts.
- Gift unlock is manual unless a date/time is configured.
- No paid APIs or backend are required.
- Google Fonts and Three.js (jsDelivr CDN) are loaded externally with graceful fallbacks.

## Deploy

GitHub Pages serves the static files from the repository's configured publishing source. Allow a short time for Pages to publish each commit.
