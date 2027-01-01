# Kyma TV for Android

The Android version of [Kyma TV](../kyma-tv): an IPTV player for Android TV and Google TV boxes, made for the remote. You give it an M3U playlist or an Xtream login, and it gives you channels, a proper TV guide, movies and series.

[Ελληνικά](README.el.md)

> **Made with AI.** The code, design and tests were written by Claude (Anthropic), with ideas and direction from [Chartsat](https://github.com/Chartsat).

![Home, TV guide, movies and the Organize screen, with invented channels and titles](docs/screens.png)

**It comes with no channels, movies or logins.** It is only the player and shows what your own provider offers. Use it with services that have the right to broadcast their content.

**Status:** version 1.0. It has been tested in Android TV 9 and 11 emulators, the versions of the two generations of the Xiaomi TV Box S, with mock providers. It has not been confirmed on a real box yet, so reports are welcome.

## Why a separate app

It is not a web page in a frame. It is written in Kotlin and draws its screens directly on the box's graphics chip, so it stays light on boxes with 2 GB of memory.

- **The box's own decoders play the video.** The picture goes from the hardware decoder straight to the screen, so 4K, HDR and the box's upscaling work as they do in its own apps. The player on top is Google's [Media3](https://github.com/androidx/media)
- **Sound that the box does not know,** such as DTS on many models, is decoded by FFmpeg inside the app. If your TV or receiver accepts Dolby or DTS, it is sent there untouched
- **The TV follows the video.** It switches to 50 Hz for European channels, 24 Hz for movies and 60 Hz for American ones, so motion does not stutter. You can turn this off in Settings
- **If something does not play,** the app tries the other stream format, then the device's basic player, and remembers what worked for each channel

Everything else is the same as on Samsung: organizing channels in your own order, a stored TV guide with replay and reminders, search that forgives typos, resolution, audio and subtitle choice, and eight languages.

## Install on the box

It needs Android 6 or newer.

1. Download the `.apk` from [Releases](https://github.com/Chartsat/ai-projects/releases), or build it as shown below.
2. On the box, install the app "Downloader" from Google Play and give it the address of the `.apk`. You can also copy the file to a USB stick and open it with a file manager.
3. The first time, Android asks you to allow that app to install unknown apps. Allow it and go back.

A new version installs over the old one and keeps your settings.

## The remote

| Button | What it does |
|---|---|
| OK | Opens. While a channel plays, shows the channel list |
| Hold OK | Options: favorite, move, hide |
| Up, Down | While a channel plays, previous and next channel |
| Right | While a channel plays, audio, subtitles, resolution and picture |
| Back | Returns to the previous screen. The channel keeps playing behind Channels and Guide |

Remotes with number, channel, guide or play buttons can use them too.

## Build it yourself

You need JDK 17 or newer, Gradle 8.14 and the Android SDK:

```sh
gradle :app:assembleRelease
```

The result is unsigned. To sign it, set `KYMA_KEYSTORE` and `KYMA_PASSWORD` to a keystore that has a key named `kyma`. For the extra audio decoders run `tools/ffmpeg.sh <NDK folder>` once before building.

## Where things are

| Folder | Contents |
|---|---|
| `core/tv/kyma/` | The whole app, without any Android in it: connections, guide, search, library and all the screens |
| `app/` | What only Android has: drawing, pictures, player, remote, keyboard |
| `desk/` | Runs the same screens on a computer, for tests and pictures |
| `test/` | A mock provider with real streams, and a script that plays with the app in an emulator |
| `tools/` | Fonts, audio decoders, translation check |

Translations shared with the Samsung version are in `../kyma-tv/lang`, the few extra ones in `core/assets/more`. `python3 tools/texts.py` tells you if anything is missing.

### Tests

GitHub runs all of them on every change: the core with a mock provider, then the finished app in Android TV 9 and 11, driven by the remote.

```sh
kotlinc core/tv/kyma/*.kt desk/*.kt -d desk.jar
PORT=9921 node ../kyma-tv/mock/xtream.mjs &
java -cp desk.jar:kotlin-stdlib.jar desk.TestKt 9921
```

`desk.MonkeyKt` presses random keys on every screen and `desk.BigKt` measures speed with huge catalogues.

## Third-party parts

[Media3](https://github.com/androidx/media) (Apache 2.0), [FFmpeg](https://ffmpeg.org) 6.0 built with LGPL 2.1 parts only (see `tools/ffmpeg.sh`), and the [Commissioner](https://github.com/kosbarts/Commissioner) font (SIL Open Font License).
