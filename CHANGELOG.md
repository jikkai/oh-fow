# Changelog

## [1.2.0](https://github.com/jikkai/oh-fow/compare/v1.1.0...v1.2.0) (2026-12-30)

### Features

* **harmony:** expand map controls and group recording haptics ([0a13482](https://github.com/jikkai/oh-fow/commit/0a134829971409258977648a4cd820684a13a6d7))

## 1.1.0 (2026-12-29)

### Bug Fixes

* **harmony:** include root npm dependencies in the compiled HAP ([efe086a](https://github.com/jikkai/oh-fow/commit/efe086a4be24984286ffb0cecc32e5fa7fa4edb4))
* **harmony:** improve basemap contrast under fog in light and dark modes ([ed73a32](https://github.com/jikkai/oh-fow/commit/ed73a32463fcd08ed06971d2514f709fcb354dfe))
* **harmony:** distinguish highways and railways on standard and satellite maps ([b5a5fc7](https://github.com/jikkai/oh-fow/commit/b5a5fc7c84687f7952e0521114b0af271dfaf315))
* **harmony:** restore the world dot map and precise coverage on Explore ([ebfc0cc](https://github.com/jikkai/oh-fow/commit/ebfc0cc25e31ac22b9484d468c171bbaa994c3cf))
* **harmony:** share updated runtime dependencies with OHPM ([9bee9fa](https://github.com/jikkai/oh-fow/commit/9bee9fad3b25c8f218400774614ffd4640f3c1a9))
* **harmony:** correct the OH FOW bundle name to me.asaki.ohfow ([06c740b](https://github.com/jikkai/oh-fow/commit/06c740b34d4ce45a1b21ccd219f19660209bf803))
* **harmony:** use me.jikkai.ohfow as the default bundle name ([bd4cc57](https://github.com/jikkai/oh-fow/commit/bd4cc572eea61b8dbca8c91245aee13175b3f349))
* **harmony:** match the location indicator to the positioning mode ([7082253](https://github.com/jikkai/oh-fow/commit/7082253775e49bbb579c2ba0fd9aa95db70afcbe))
* **harmony:** coalesce map view saves and retry temporary write failures ([82af89e](https://github.com/jikkai/oh-fow/commit/82af89ee2501f925db8eb7fed04a4f1178445c69))

### Features

* **harmony:** add recording alerts, home screen widgets and local session maps ([d5e72e0](https://github.com/jikkai/oh-fow/commit/d5e72e00199f9a39e86dbd272d019c9fdb95d6c7))
* **harmony:** group settings by task and expose dock and recording preferences ([ca9363b](https://github.com/jikkai/oh-fow/commit/ca9363b8a28cc7caf6e80548a099cab0203e4ed2))
* **harmony:** extend map controls, route planning and tablet support ([c517556](https://github.com/jikkai/oh-fow/commit/c51755608952cfc79ae106c831d56744d3ba4659))
* **harmony:** add German, localized numbers and record button haptics ([53a59c6](https://github.com/jikkai/oh-fow/commit/53a59c6ff36150d852f577c81a2477578d730406))
* **harmony:** add independent road and rail map enhancements ([d96e3f6](https://github.com/jikkai/oh-fow/commit/d96e3f61bd05b221b8eb3035806b717e92c11b63))
* **harmony:** show explored cell counts and navigate to footprint extremes ([6a71fea](https://github.com/jikkai/oh-fow/commit/6a71feaa2d171c90546c4ca9df2bd9511f4e462e))
* **harmony:** control road, rail and traffic layers on hybrid maps ([a03066b](https://github.com/jikkai/oh-fow/commit/a03066bfb36c2cefb568e3ed095f1d2f44490e05))
* **harmony:** keep recording controls visible during guidance ([ec24677](https://github.com/jikkai/oh-fow/commit/ec24677a466849b239da5d7b166744af0a3da8c6))
* **harmony:** support English and both Chinese scripts ([389161c](https://github.com/jikkai/oh-fow/commit/389161cf39d01e3ff90119ee86e7517e56bff755))
* **harmony:** plan bus trips without subway legs and show transfers ([5ae697a](https://github.com/jikkai/oh-fow/commit/5ae697a99f7824cb9c6bdc49f060ae55834f6624))
* **harmony:** follow planned routes and remove straight-line planning ([d4ca02f](https://github.com/jikkai/oh-fow/commit/d4ca02ff34a2d420e03e17af82cd57f03f342f57))
* **harmony:** group location readings and add a satellite plot and licenses ([316160f](https://github.com/jikkai/oh-fow/commit/316160fd5890122ec10986bfb939ec772b700f80))
* **harmony:** scale exploration rings by level and distinguish fix sources ([da407fe](https://github.com/jikkai/oh-fow/commit/da407fef4b0f71f1b3b359f1e112e20448afbd8d))
* **harmony:** show fix source, fog clearing status and satellite signal strength ([b1f1045](https://github.com/jikkai/oh-fow/commit/b1f10457e4432256eff02fc1979778443b2bf783))
* **harmony:** add the OH FOW app for HarmonyOS ([7f6d467](https://github.com/jikkai/oh-fow/commit/7f6d467fd354306fe3f39d268bc7f1b231323b72))

### Performance Improvements

* **harmony:** avoid a second bitmap scan when opening Explore ([eb8f630](https://github.com/jikkai/oh-fow/commit/eb8f630293aac75b7985c596fe3c205f6b43fc85))

### Other Changes (chore)

* update lock file ([e24d284](https://github.com/jikkai/oh-fow/commit/e24d284eb55880c95b943f3807021a37e9d6884d))

### Other Changes (ci)

* release the OH FOW monorepo from the repository root ([fe650bd](https://github.com/jikkai/oh-fow/commit/fe650bd76c43f6641763694c2b0f4ad9cb06121e))
* **harmony:** publish unsigned HAPs and Verso release notes on version tags ([dc7d806](https://github.com/jikkai/oh-fow/commit/dc7d806e0cc7c03bded993b95c1b9bed151c67b1))
