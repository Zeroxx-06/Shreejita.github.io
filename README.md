# A Journey of 18 Years — Birthday Website

A responsive, cinematic birthday experience for Shreejita, published as a static GitHub Pages site.

## Live website

https://zeroxx-06.github.io/Shreejita.github.io/

## Included

- Cinematic envelope opening and starfield intro
- Programmatic particle bouquet with a small animated butterfly
- Scroll-revealed 18-year timeline
- Childhood and current portrait canvases with pixel/original toggle
- Three letter sections, college-day message and interactive digital gift reveal
- Final portrait scene and replay control
- Music play/pause, optional secret audio/video message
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
- `config.js` — central personalization defaults

## Notes

- Music does not autoplay before a visitor interacts.
- Gift unlock is manual unless a date/time is configured.
- No paid APIs or backend are required.
- Google Fonts are loaded externally with system fallbacks.

## Deploy

GitHub Pages serves the static files from the repository's configured publishing source. Allow a short time for Pages to publish each commit.
