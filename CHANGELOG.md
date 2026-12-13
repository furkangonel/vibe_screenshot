# Changelog

## 2026.12.13

- Added one Mac entry in the Output picker with a separate size selector for 2880 × 1800, 2560 × 1600, 1440 × 900 and 1280 × 800 screenshots. The default is 2880 × 1800.
- Each Mac size keeps its own canvas, screenshots, localized images and layout. Canvases are created on demand in both existing and new projects without changing previous work.
- Mac canvases start without a device mockup. Drop or upload window screenshots directly, then export opaque PNGs at the exact selected size or include multiple sizes in a ZIP.

## 2026.12.12

- Added the remaining App Store languages, including Arabic and Odia, and a language picker for existing projects.
- Clarified smart guides with labeled alignment targets, reference outlines, and page-aware matching.
- Made new text boxes one line tall at their starting font size.

## 2026.12.2

- Updated the transitive `cross-spawn` dependency to the patched 7.1.2 release, resolving GHSA-ghv9-86vm-4v8m and restoring the release dependency audit.
- Refined the studio, project library, inspectors, dialogs and control spacing with a softer native visual language.
- Added drag-and-drop layer ordering with insertion guides, keyboard ordering, and layer copy/paste with translated text.
- Added a searchable typeface chooser with 50 font options and previews of locally installed fonts.
- Added independent color, gradient and image backgrounds for each screenshot, with shared styles and reset controls.
- Added editable HEX colors, aspect-ratio locks, image-frame fitting and consistent selection geometry.
- Improved precise file-drop feedback, finite alignment guides and repeated equal-gap snapping.
- Fixed disabling language-specific text size and position overrides.
- Added MCP asset registration, screenshot background editing and atomic batches of up to 200 operations with one undo/save and revision checks.
- Deduplicated images in IndexedDB and shared immutable image data during editing and duplication to reduce bulk-edit overhead.
- Bounded MCP queue and incoming payload memory while keeping lightweight reads responsive during writes and exports.
- Expanded browser, storage-upgrade, bulk-edit and packaged desktop/MCP regression coverage.

Existing version-2 libraries upgrade to version 3 without changing project IDs or embedded images. Portable project exports continue to include image data. Installers remain unsigned; macOS builds are not notarized.

The earlier `v2026.12.1` tag did not produce a published release because its dependency audit failed. This release includes the complete editor and MCP improvements prepared there.

## 2026.12.1

- Refined the studio, project library, inspectors, dialogs and control spacing with a softer native visual language.
- Added drag-and-drop layer ordering with insertion guides, keyboard ordering, and layer copy/paste with translated text.
- Added a searchable typeface chooser with 50 font options and previews of locally installed fonts.
- Added independent color, gradient and image backgrounds for each screenshot, with shared styles and reset controls.
- Added editable HEX colors, aspect-ratio locks, image-frame fitting and consistent selection geometry.
- Improved precise file-drop feedback, finite alignment guides and repeated equal-gap snapping.
- Fixed disabling language-specific text size and position overrides.
- Added MCP asset registration, screenshot background editing and atomic batches of up to 200 operations with one undo/save and revision checks.
- Deduplicated images in IndexedDB and shared immutable image data during editing and duplication to reduce bulk-edit overhead.
- Bounded MCP queue and incoming payload memory while keeping lightweight reads responsive during writes and exports.
- Expanded browser, storage-upgrade, bulk-edit and packaged desktop/MCP regression coverage.

Existing version-2 libraries upgrade to version 3 without changing project IDs or embedded images. Portable project exports continue to include image data. Installers remain unsigned; macOS builds are not notarized.

## 2026.11.1

- Added an explicit All projects button, native macOS titlebar, application menu navigation, and keyboard shortcuts.
- Added independent layers/inspector controls at opposite window edges, stable canvas layout when panes close, and remembered workspace preferences.
- Moved interface language to Settings, grouped project actions beside the title, and placed screenshot ordering below the canvas.
- Added Settings with precision controls, local MCP status, client configuration previews, and a searchable tool catalog.
- Added authenticated loopback MCP with 34 tools, one reference resource, and one composition prompt.
- Added local detection and configuration for Codex, Claude Code, Claude Desktop, Cursor, and VS Code, with backups and preservation of unrelated settings.
- Kept MCP edits responsive while the studio is in the background and made save acknowledgements reflect the local write result.
- Added equal-gap smart guides, adjustable snap distance, and optional cross-canvas alignment.
- Retained Android phone, 7-inch tablet, and 10-inch tablet presets and device frames, including landscape variants.
- Added original Daylight demo content, public documentation images, and tagged multi-platform release builds.

Installers in this release are unsigned; macOS packages are not notarized. Existing project storage, device IDs, and the desktop application identity are preserved.
