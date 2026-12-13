# Verification

## Release 2026.12.13

Validated with Node.js 24.21.0 on macOS arm64: lint, TypeScript, 80 unit tests, 35 browser tests and a production build. The Electron smoke test also passes with a disposable profile, including Mac size selection, committed saves and clean shutdown.

Mac coverage checks all four accepted sizes, the single Output entry and nested size picker, independent canvases, preservation of imported projects, image upload, saved-project reload, Turkish controls, grouped multi-size ZIP export and PNG headers. Full-resolution pixel checks verify frameless localized images at every corner with opaque alpha for all four sizes.

## Release 2026.12.2

Local validation covers 76 unit tests and 32 browser tests, plus the actual macOS application package. New coverage checks independent page backgrounds and exported pixels, native text clipboard handling, layer insertion and undo, language-layout resets, deduplicated assets, version-2 library upgrades, 200-operation atomic batches, and responsive reads while the write queue is full. Packaged MCP checks also exercise reusable images, bounded image responses, one-step batch undo/redo, and all export formats.

The local verification environment is macOS with the installed Node.js runtime; packaged application tests run on macOS arm64. CI uses the version in `.nvmrc`. Verification is reproducible with the commands in the root README.

Coverage includes project validation and legacy migration; serialized IndexedDB saves; localized copy and geometry; Android portrait/landscape output; screen masks and cropped device pixels; selection, layer ordering and screenshot reordering; alignment and equal-gap geometry; independent panels and remembered settings; opaque PNG and ZIP exports; and cancellation.

MCP verification uses the official client for initialization, tool discovery, resources, prompts, schema validation, authenticated calls, Host/Origin rejection, and disabling the local listener. Configuration tests exercise JSONC/TOML preservation, name conflicts, backups, idempotency, and symbolic-file rejection.

The packaged desktop smoke tests exercise sandboxed startup, the secure local origin, frame decoding, save/relaunch, real renderer-driven MCP editing, translated layout, PNG/ZIP/project exports, the generated stdio configuration, and persisted MCP state. These tests use temporary profiles and fake client homes. They do not edit personal project libraries or agent settings.

Clean public builds use the original SVG artwork. Optional photographic local artwork is tested separately when used in a private local build. Corner tests account for visible vector bezels while still checking that screen content does not leak.

Documentation captures use only the fictional Daylight demo, drawn in `src/demoProject.ts`, in a new browser profile. The connection screenshot is explicitly illustrative. No personal app screenshots or project data are used.

The release workflow builds Windows and Linux packages on native GitHub Actions runners. Publishing depends on successful builds for all supported platforms. Packaged smoke tests can be run separately. All installers remain unsigned and macOS builds are not notarized.
