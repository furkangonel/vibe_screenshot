# Releasing

The project uses calendar-style semantic versions such as `2026.12.2` and matching tags such as `v2026.12.2`.

## Prepare

1. Update `package.json`, the root package entry in `package-lock.json`, and `CHANGELOG.md` together.
2. Keep personal projects, `.local/`, credentials, and client configurations out of Git.

For local testing, see the commands in the [README](../README.md). Run packaged desktop and MCP smoke tests with a copied or disposable profile.

The `appId`, package name, `vibe://app` origin, IndexedDB name/version, and existing project/device IDs must remain stable unless an explicit compatible migration is provided.

## Publish

```sh
git tag -a v2026.12.2 -m "Vibe Screenshots 2026.12.2"
git push origin main
git push origin v2026.12.2
```

`.github/workflows/release.yml` validates the tag against `package.json` and builds installers on native macOS, Windows, and Linux runners. After all platform builds succeed, it generates `SHA256SUMS.txt` and publishes the installers, source archive, and matching changelog section. The separate Checks workflow runs on branch pushes and pull requests.

The workflow’s `GITHUB_TOKEN` receives `contents: write` only in the final publishing job. No personal access token is required in repository secrets. Manual workflow dispatch builds artifacts but does not publish an untagged release.

## Current distribution limits

Installers are unsigned and macOS packages are not notarized. The workflow explicitly disables automatic signing identity discovery; it never requests or embeds a developer’s local signing credentials. Add a documented signing/notarization workflow before advertising signed distribution. There is no automatic app updater.

Public builds must use the repository’s original vector artwork. Do not copy `.local/legacy-device-artwork` into a public build unless its distribution rights have been independently established. See the attribution document.
