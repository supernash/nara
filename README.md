# NARA — Tablet reading comfort update

This update builds on the existing NARA reader, using ReadEra as a reference for quick reading settings and easy access to reading position and bookmarks. It keeps NARA's PDF, EPUB, and TXT import flow, IndexedDB library, bookmarks, progress, and text narration.

## Reading updates

- Reading-first layout with serif book typography and preserved paragraph breaks.
- An Aa reading-settings drawer for font size, typeface, line spacing, margins, themes, and landscape columns.
- A bottom reading-position slider alongside previous/next controls and bookmarks.
- Focus mode and light, sepia, and dark themes.
- Audio controls open only when requested. Sentence highlighting follows playback and clears when paused or stopped.
- Imported PDFs can be shown in original layout in the browser. Starting narration returns to the text view.

## Use

Replace only `index.html`, `style.css`, and `app.js` in the existing NARA site; keep other repository files. This remains a static website. PDF/EPUB imports use pinned CDN packages and require internet access. Books stay in browser IndexedDB. Original PDF display depends on the browser's PDF support.

JavaScript syntax, page element references, and paragraph chunking were checked. Physical Android tablet and iPad testing was not performed.