#!/usr/bin/env bash
# Παίζει την εφαρμογή σε εξομοιωτή Android TV με το τηλεχειριστήριο, όπως θα έκανε ένας άνθρωπος. Χρήση: test/tv.sh <apk> <φάκελος εικόνων>
set -u; ADB=$(which adb); adb() { timeout "${T:-25}" "$ADB" "$@"; }; APK="$1"; OUT="$2"; mkdir -p "$OUT"; PKG=gr.kyma.tv; BAD=0
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep "${GAP:-0.35}"; done; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
log() { adb logcat -d -s Kyma:I 2>/dev/null; }
# Περιμένει μια γραμμή στο ημερολόγιο της εφαρμογής.
see() { local n=0; while [ $n -lt "${3:-30}" ]; do if log | tail -n +"${MARK:-1}" | grep -qE "$2"; then echo "ok    $1 (${SECONDS}s)"; return 0; fi; sleep 1; n=$((n + 1)); done; echo "FAIL  $1 ($2)"; log | tail -8; BAD=$((BAD + 1)); shot "fail-$BAD"; return 1; }
mark() { MARK=$(($(log | wc -l) + 1)); }
type_() { adb shell input text "$1"; sleep 0.6; }
adb wait-for-device; adb shell settings put global window_animation_scale 0; adb shell settings put secure show_ime_with_hard_keyboard 1 || true; T=240 adb install -r -g "$APK" || exit 1; adb logcat -c
adb shell am start -W -n $PKG/tv.kyma.android.Main | grep -E "TotalTime|Status"; sleep 4; shot 01-setup; see "ξεκινά" "boot"
# σύνδεση με πληκτρολόγιο
key DPAD_CENTER; sleep 2; shot 02-keyboard; key MOVE_END; GAP=0.02 key $(printf 'DEL %.0s' $(seq 8)); type_ "http://10.0.2.2:9921"; key ENTER; sleep 1; shot 03-typed; key DPAD_CENTER; sleep 1; key DPAD_CENTER; sleep 2; type_ "nikos"; key ENTER; sleep 0.8; key DPAD_CENTER; sleep 1; key DPAD_CENTER; sleep 2; type_ "'Te\$t/12+3'"; key ENTER; sleep 0.8; key DPAD_CENTER; sleep 1; shot 04-filled; key DPAD_CENTER
see "συνδέθηκε" "enter [0-9]+ channels" 40; see "πρόγραμμα" "guide ok" 60; sleep 9; shot 05-home
# κανάλια
key BACK; sleep 0.5; shot 06-menu; key DPAD_DOWN DPAD_CENTER; sleep 2; shot 07-channels; mark; key DPAD_CENTER; see "TS 50 fps παίζει" "picture .*1280x720" 30; sleep 6; shot 08-live; see "μέτρησε τα καρέ" "rate (49\.|50)" 25; sleep 4; key INFO; shot 09-osd
mark; key DPAD_DOWN; see "επόμενο κανάλι" "playing" 25; mark; GAP=0.15 key DPAD_DOWN DPAD_DOWN DPAD_DOWN; see "γρήγορη αλλαγή" "playing" 30; sleep 2; shot 10-hls; key DPAD_CENTER; sleep 1; shot 11-list; key BACK; sleep 1; key DPAD_RIGHT; sleep 1; shot 12-options; key BACK
mark; key 1 0; see "ένα που δεν παίζει" "state error" 60; sleep 14; shot 13-error; mark; key 6; see "παλιά μορφή MPEG-2" "playing" 40; sleep 5; shot 14-mpeg2; key BACK; sleep 2; shot 15-behind
# πρόγραμμα
key GUIDE; sleep 2; shot 16-guide; key DPAD_RIGHT DPAD_RIGHT DPAD_DOWN; sleep 1; shot 17-guide2; key BACK; sleep 1; key BACK; sleep 1
# ταινίες: από την αρχική, τρίτο κουμπί
adb shell am start -n $PKG/tv.kyma.android.Main >/dev/null; sleep 1; key BACK; sleep 1; key BACK; sleep 2; shot 18-home; key DPAD_DOWN DPAD_DOWN DPAD_RIGHT DPAD_RIGHT DPAD_CENTER; sleep 5; shot 19-movies; key DPAD_DOWN DPAD_RIGHT; sleep 1; key DPAD_CENTER; sleep 3; shot 20-title; mark; key DPAD_CENTER; see "ταινία MKV" "picture .*1280x536" 40; see "υπότιτλοι μόνοι τους" "subs (el|ell|gre)" 15; sleep 5; shot 21-film; key DPAD_DOWN; sleep 1; shot 22-film-options; key DPAD_CENTER; sleep 1; shot 23-audio; mark; key DPAD_DOWN DPAD_CENTER; see "ήχος DTS με FFmpeg" "sound .*(ffmpeg|Ffmpeg)" 20; sleep 2; shot 24-dts; key DPAD_RIGHT DPAD_RIGHT; sleep 3; shot 25-seek; key BACK; sleep 2; shot 26-title; key BACK BACK; sleep 1
# κουμπί Home και επιστροφή
adb logcat -d -s Kyma:I > /dev/null; key BACK; sleep 1; mark; adb shell am force-stop $PKG; adb shell am start -W -n $PKG/tv.kyma.android.Main | grep TotalTime; see "ανοίγει ξανά αμέσως" "enter [0-9]+ channels" 15; sleep 3; shot 27-again; key HOME; sleep 2; adb shell am start -W -n $PKG/tv.kyma.android.Main | grep TotalTime; sleep 2; shot 28-back
echo "--- ρυθμός"; adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky|50th|90th|95th|99th" ; adb shell dumpsys meminfo $PKG | grep -E "TOTAL|Java Heap|Native Heap|Graphics" | head -6
adb logcat -d > "$OUT/logcat.txt"; log > "$OUT/kyma.txt"; grep -E "FATAL EXCEPTION|ANR in gr.kyma" -A12 "$OUT/logcat.txt" && BAD=$((BAD + 1)); echo "--- $BAD προβλήματα"; exit $([ $BAD -eq 0 ] && echo 0 || echo 1)
