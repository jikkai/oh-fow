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
cd harmony
npm ci
npm test
```

Run `npm ci` in `harmony/` before opening it in DevEco Studio. Building a HAP requires HarmonyOS SDK 26. See [Building the HAP](harmony/README.md#building-the-hap) and [Publishing a Release](harmony/README.md#publishing-a-release).

Before submitting issues or code, remove any real coordinates, tracks, snapshots, server URLs, and signing materials. Use synthetic data when reproducing archive issues.

## License

This project is licensed under the [Apache License 2.0](LICENSE).
