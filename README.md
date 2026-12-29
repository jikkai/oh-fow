# OH FOW

OH FOW is an open-source, Fog of World-like personal exploration map app. Once you start recording, the areas you travel through are gradually revealed on the map. Revisiting the same location does not double-count your explored area. You can also import GPX tracks or manually draw and erase explored paths.

Open **Explore** to see how many cells you’ve visited and what share of the world map you’ve covered. You can view all your travels on the map or jump to the northernmost, southernmost, westernmost, or easternmost cell you’ve visited.

Add a [home screen widget](harmony/README.md#home-screen-widgets) to see today's gains and recording status. When you finish recording, the [session summary](harmony/README.md#recording-alerts-and-session-summary) zooms in on the streets you explored for the first time.

The [HarmonyOS client](harmony/README.md) runs on phones and tablets with API 26 or later. Each tagged [release](https://github.com/jikkai/oh-fow/releases) includes an **unsigned HAP**. Sign it for your device before installing. Local recording works without Map Kit. For online basemaps and route planning, [build with your own Map Kit configuration](harmony/README.md#map-kit-and-device-signing).

## Data and Migration

- Multiple databases independently store explored regions, level progress, and local snapshots. You can also inspect added and removed areas between two WebDAV snapshots directly on the map.
- To migrate from another installation, export FWSS or VRSS archives per database from the original app, select the target database in OH FOW under **Settings → Archives & backups**, import the archive, and verify the preview. By default, imports merge only newly explored areas. Keep your original files until you have confirmed your data is complete.
- Exploration data is stored locally by default. The app does not automatically read databases, accounts, or backup configurations from other installations. Online basemaps and route planning use Huawei Map Kit; WebDAV is used only when configured by you.

## Development

On macOS or Linux, you can run the host tests directly with Node.js 24, a C++17 compiler, and zlib development headers:

```sh
npm ci
npm test
```

Run `npm ci` at the repository root before opening `harmony/` in DevEco Studio. [Building the HAP](harmony/README.md#building-the-hap) requires HarmonyOS SDK 26.

Before submitting issues or code, remove any real coordinates, tracks, snapshots, server URLs, and signing materials. Use synthetic data when reproducing archive issues.

## Publishing a Release

To check the build without publishing, run [CI and release](https://github.com/jikkai/oh-fow/actions/workflows/ci.yml) manually from the Actions tab. Download the `oh-fow-hap` artifact to inspect the unsigned HAP, its gzip copy, SHA-256 checksums, and release notes. CI uses [Command Line Tools 26.0.0.851](https://github.com/chen-linkai/hmos-cli/releases/tag/v26.0.0.851) from a community mirror and checks the archive against the SHA-256 pinned in the workflow.

The monorepo shares one version and one `vMAJOR.MINOR.PATCH` tag. Start from a clean, up-to-date `main` with tags fetched. From the repository root, preview the release with your target version in place of `1.0.1`.

```sh
npm ci
npm run release -- doctor
npm run release -- --dry-run --version 1.0.1
```

After reviewing the diff, run `npm run release -- --version 1.0.1 --yes` to publish. Verso updates the root `package.json`, the HarmonyOS app and its entry module together. It increments `versionCode`, writes the root `CHANGELOG.md` from Conventional Commits across the repository, and pushes the release commit and annotated tag together.

The tag triggers tests and a release build. CI checks the tag against the root version, app, entry module, and packaged HAP before creating a GitHub Release. The notes include the matching changelog section, signing instructions, and checksums. Download the `.hap` directly or decompress the `.hap.gz` file before signing.

## License

This project is licensed under the [Apache License 2.0](LICENSE).
