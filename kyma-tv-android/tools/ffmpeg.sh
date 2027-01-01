#!/usr/bin/env bash
# Φτιάχνει τους αποκωδικοποιητές ήχου του FFmpeg (LGPL, χωρίς κομμάτια GPL) για το module :ffmpeg.
# Χρήση: tools/ffmpeg.sh <φάκελος του Android NDK>
set -euo pipefail
cd "$(dirname "$0")/.."; NDK="$1"; TAG=1.11.2; W=$(mktemp -d); M="$PWD/ffmpeg/src/main"
git clone -q --depth 1 -b "$TAG" --filter=blob:none --sparse https://github.com/androidx/media "$W/media"
git -C "$W/media" sparse-checkout set libraries/decoder_ffmpeg
rm -rf ffmpeg/src; mkdir -p ffmpeg/src; cp -r "$W/media/libraries/decoder_ffmpeg/src/main" ffmpeg/src/main; cp "$W/media/libraries/decoder_ffmpeg/proguard-rules.txt" ffmpeg/
git clone -q --depth 1 -b release/6.0 https://github.com/FFmpeg/FFmpeg "$M/jni/ffmpeg"
cd "$M/jni"; bash ./build_ffmpeg.sh "$M" "$NDK" linux-x86_64 23 aac aac_latm mp3 mp2 ac3 eac3 dca truehd mlp vorbis opus flac alac pcm_mulaw pcm_alaw amrnb amrwb
# Κρατά μόνο ό,τι χρειάζεται το χτίσιμο του APK.
find ffmpeg -mindepth 1 -maxdepth 1 ! -name android-libs ! -name 'lib*' ! -name '*.h' -exec rm -rf {} +
