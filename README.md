# NARA — Tablet reading comfort update

This update builds on the existing NARA reader and keeps its PDF, EPUB, and TXT import flow, IndexedDB library, bookmarks, reading progress, and text narration.

## Reading updates

- Reading-first layout with serif book typography and paragraph spacing.
- Adjustable font size, typeface, line spacing, and reading margins.
- Light, sepia, and dark themes; focus mode; and optional two-column landscape reading.
- Audio settings and playback controls are tucked behind the Audio button. Sentence highlighting remains tied to speech playback.
- Imported PDFs can be reopened in their original layout in the browser PDF viewer. Text reading and narration remain available through Reading Mode; starting narration switches back to that mode.
- EPUB import now keeps paragraph and heading breaks. TXT import retains blank-line paragraph breaks.

## Use

Replace the existing `index.html`, `style.css`, and `app.js` in the NARA site with these files, preserving the repository's other files. The app is still a static website. PDF/EPUB imports use pinned CDN packages and need internet access. Book files stay in the browser's IndexedDB. PDF original-layout display depends on built-in PDF support in the browser.

JavaScript module syntax and the page's referenced element IDs were checked. Physical Android tablet and iPad testing was not performed.