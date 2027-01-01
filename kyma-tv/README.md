# Kyma TV

An IPTV player for Samsung TVs (Tizen). You give it an M3U playlist or an Xtream login, and it gives you channels, a proper TV guide, movies and series in an interface made for the remote.

[Ελληνικά](README.el.md)

There is also a [version for Android TV boxes](../kyma-tv-android).

> **Made with AI.** The code, design and tests were written by Claude (Anthropic), with ideas and direction from [Chartsat](https://github.com/Chartsat).

![Home, TV guide, movies and the Organize screen, with invented channels and titles](docs/screens.png)

**It comes with no channels, movies or logins.** It is only the player and shows what your own provider offers. Use it with services that have the right to broadcast their content.

**Status:** runs on a Samsung S90D (2024). Version 1.5 is confirmed on the TV itself with an Xtream login. M3U playlists and languages other than Greek have only been tested on a computer, with mock providers and a simulation of Tizen 8 and 9. Other models are untested, so reports are welcome.

## What it does

- **Connects** with an M3U playlist (plus your own XMLTV guide, if you have one) or with an Xtream host, username and password
- **Organize:** hide whole categories or single channels, keep only the categories that contain the words you type, and put the rest in your own order
- **TV guide** in a grid, with replay where the provider offers it, reminders and time correction. It is stored on the TV, and you choose how often it is downloaded, from every time the app opens to once a week
- **Search** as you type across channels, programs, movies and series. It forgives typos and understands Greek typed in Latin letters
- **Plays** through Samsung's own AVPlay player, reconnects by itself, and continues from where you stopped
- **Lets you choose** resolution, audio language and subtitles when the stream offers them. In MKV and MP4 movies the language names are read from the file itself, because the TV often leaves them out
- **Speaks** English, Greek, German, Spanish, French, Italian, Portuguese and Turkish, and follows the TV's language

There are no ads, accounts or tracking. Your login stays on the TV and is sent only to your provider.

## Install on the TV

1. Download `KymaTV.wgt` from [Releases](https://github.com/Chartsat/ai-projects/releases), or build it as shown below.
2. On the TV open Apps, type 12345 on the remote, turn on Developer Mode and enter the IP address of your computer or phone. Restart the TV.
3. In [Apps2Samsung](https://apps2samsung.com) find the TV, choose "Custom WGT/TPK" and give it the file. Apps2Samsung signs it with your own Samsung certificate.

A new version installs over the old one and keeps your settings.

## Build it yourself

You need Node and the `zip` tool:

```sh
npm ci
npm test
npm run package
```

The result is `dist/KymaTV.wgt`. `npm run preview` also makes `dist/preview.html`, a sample with invented channels that opens in any browser.

### Translations

The messages are in `lang/`, one file per language. The key is the English text. To add a language, copy a file, translate the values and add the language to `LANGS` in `src/i18n.js`. `npm test` tells you if anything is missing. The translations were written by AI, so corrections from native speakers are welcome.

### All the tests

These also need Google Chrome, Python 3 with Playwright, and a two-minute video:

```sh
pip install playwright
ffmpeg -f lavfi -i "testsrc2=s=1280x720:r=25:d=120" -f lavfi -i "sine=f=220:d=120" -c:v libvpx -b:v 400k -c:a libvorbis mock/clip.webm
python3 test/m3u.py
```

| File | What it checks |
|---|---|
| `test/m3u.py`, `test/xtream.py`, `test/flow.py` | Both ways to connect and everyday use, with a mock provider |
| `test/tidy.py`, `test/choice.py` | Organize, resolutions, search |
| `test/langs.py`, `test/switch.py` | Every screen in every language, switching language, upgrading from 1.2 |
| `test/player.py`, `test/tizen.py` | Drops, freezes, audio tracks and start-up in a Tizen simulation |
| `test/epg.py` | The stored guide across simulated days |
| `test/tracks.py` | Audio and subtitle languages from real MKV and MP4 files (needs ffmpeg) |
| `test/perf.py`, `test/big.py` | Smoothness on a slow processor and with 15,000 channels |
| `test/monkey.py 1 6` | Random key presses on every screen |

## Where things are

| Folder | Contents |
|---|---|
| `src/xtream.js`, `src/playlist.js` | The two ways to connect |
| `src/shared/` | Playlist reader, movie file reader, search index, name matching |
| `src/epg.js` | TV guide and reminders |
| `src/library.js` | Channels, categories, order, favorites |
| `src/play.js`, `src/player.js` | Playback |
| `src/screens/` | The screens |
| `service/` | A small service inside the TV that downloads and reads large lists. It answers only the TV itself |
| `mock/` | The mock provider for the tests |

Comments in the code are in Greek.

## Third parties

The [Commissioner](https://github.com/kosbarts/Commissioner) typeface, with its license in `app/fonts/LICENSE-Commissioner.txt`. The documentation of [TV-Store](https://github.com/Apps2Samsung/TV-Store) helped with starting a service on Tizen 9.

Not affiliated with Samsung or any provider.
