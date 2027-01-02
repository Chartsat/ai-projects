#!/usr/bin/env bash
# Παίζει την εφαρμογή σε εξομοιωτή Android TV με το τηλεχειριστήριο, όπως θα έκανε ένας άνθρωπος. Χρήση: test/tv.sh <apk> <φάκελος εικόνων>
set -u; ADB=$(which adb); adb() { timeout "${T:-25}" "$ADB" "$@"; }; APK="$1"; OUT="$2"; mkdir -p "$OUT"; PKG=gr.kyma.tv; BAD=0; MARK=1
key() { local k; for k in "$@"; do adb shell input keyevent "KEYCODE_$k"; sleep "${GAP:-0.25}"; done; }
fast() { adb shell "for k in $*; do input keyevent KEYCODE_\$k; done"; }
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
# Δύο λήψεις με διαφορά: η εικόνα του βίντεο πρέπει να έχει κινηθεί.
moving() { shot "$1"; sleep 1; shot "$1-b"; }
log() { adb logcat -d -s Kyma:I 2>/dev/null | grep "Kyma  "; }
# Περιμένει μια γραμμή στο ημερολόγιο της εφαρμογής, από το τελευταίο mark και μετά.
see() { local n=0 l; while [ $n -lt "${3:-30}" ]; do l=$(log | tail -n +"$MARK" | grep -E "$2" | head -1); if [ -n "$l" ]; then echo "ok    $1 (${SECONDS}s)  ${l#*: }"; return 0; fi; sleep 1; n=$((n + 1)); done; echo "FAIL  $1 ($2)"; log | tail -n +"$MARK" | tail -8 | cut -c34-; BAD=$((BAD + 1)); shot "fail-$BAD"; return 1; }
mark() { MARK=$(($(log | wc -l) + 1)); }
text() { adb shell input text "$1"; sleep 0.6; }
# Από οποιαδήποτε κύρια οθόνη στο μενού, και στην επιλογή με αυτόν τον αριθμό.
menu() { key BACK; sleep 0.5; fast DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_UP $(printf 'DPAD_DOWN %.0s' $(seq 1 "$1")) DPAD_CENTER; sleep 2; }
start() { adb shell am start -W -n $PKG/tv.kyma.android.Main | grep -E "TotalTime" ; }
adb wait-for-device; adb shell getprop ro.build.version.release; adb shell wm size; adb shell settings put secure show_ime_with_hard_keyboard 1; T=240 adb install -r -g "$APK" || exit 1; adb logcat -c; adb logcat -b crash -c
start; sleep 4; shot 01-setup; see "ξεκινά" "boot"
# σύνδεση με πληκτρολόγιο
field() { key DPAD_CENTER; sleep 1.5; [ -n "${2:-}" ] && shot "$2"; text "$1"; key ENTER; sleep 0.6; key DPAD_CENTER; sleep 0.8; }
key DPAD_CENTER; sleep 1.5; key MOVE_END; fast DEL DEL DEL DEL DEL DEL DEL; shot 02-keyboard; text "http://10.0.2.2:9921"; key ENTER; sleep 0.6; key DPAD_CENTER; sleep 0.8; field nikos; field "'Te\$t/12+3'"; shot 03-filled; key DPAD_CENTER
see "συνδέθηκε" "enter [0-9]+ channels" 40; see "πρόγραμμα" "guide ok" 60; sleep 9; shot 04-home
# κανάλια
menu 1; shot 05-channels; mark; key DPAD_CENTER; see "TS παίζει" "picture .*1280x720" 30; see "μέτρησε τα καρέ" "rate (49\.|50)" 25; sleep 3; moving 06-live; key INFO; shot 07-osd
mark; key DPAD_DOWN; see "μόνο HLS: αλλάζει μόνο του τρόπο" "picture .*1280x720" 30; sleep 2; moving 08-hls; mark; fast DPAD_DOWN DPAD_DOWN DPAD_DOWN; see "γρήγορη αλλαγή, τρία κανάλια" "picture" 30; sleep 1; log | tail -n +"$MARK" | grep -c "playing live" | sed 's/^/      άνοιξαν: /'; key DPAD_CENTER; sleep 1; shot 09-list; key BACK; sleep 1; key DPAD_RIGHT; sleep 1; shot 10-options; key BACK
mark; fast 4; see "παλιά μορφή MPEG-2" "playing" 45; sleep 4; moving 11-mpeg2; mark; fast 1 0; see "κανάλι που δεν παίζει" "state error" 60; sleep 14; shot 12-error; mark; fast 1; see "γυρίζει στο πρώτο" "picture" 30; key BACK; sleep 2; shot 13-behind
# πρόγραμμα
menu 2; shot 14-guide; fast DPAD_RIGHT DPAD_RIGHT DPAD_DOWN; sleep 1; shot 15-guide2
# ταινίες
menu 3; sleep 3; shot 16-movies; fast DPAD_DOWN DPAD_RIGHT; sleep 1; key DPAD_CENTER; sleep 3; shot 17-title; mark; key DPAD_CENTER; see "ταινία MKV" "picture .*1280x536" 40; see "μόνο οι αναγκαστικοί υπότιτλοι, αφού ο ήχος είναι στη γλώσσα της συσκευής" "subs en" 15; see "24 καρέ" "rate 23.97" 20; sleep 4; moving 18-film; key DPAD_DOWN; sleep 1; shot 19-film-options; key DPAD_CENTER; sleep 1; shot 20-audio; mark; fast DPAD_DOWN DPAD_CENTER; see "ήχος DTS με FFmpeg" "sound .*(ffmpeg|Ffmpeg)" 20; sleep 2; fast DPAD_RIGHT DPAD_RIGHT; sleep 3; shot 21-seek; key BACK; sleep 2; shot 22-title; key BACK; sleep 1
# σειρές, τακτοποίηση, ρυθμίσεις
menu 4; sleep 3; key DPAD_CENTER; sleep 3; shot 23-series; mark; key DPAD_CENTER; see "επεισόδιο MP4" "picture .*960x540" 40; key BACK; sleep 1; key BACK; sleep 1; menu 5; sleep 2; text "orizo"; sleep 3; shot 24-search; key BACK; sleep 1; menu 6; shot 25-tidy; menu 7; fast DPAD_DOWN DPAD_DOWN DPAD_DOWN DPAD_DOWN; sleep 1; shot 26-diagnostics
# κλείσιμο, ξανά άνοιγμα, κουμπί Home
mark; adb shell am force-stop $PKG; sleep 1; start; see "ανοίγει ξανά αμέσως" "enter [0-9]+ channels" 15; sleep 3; menu 1; mark; key DPAD_CENTER; see "παίζει" "picture" 30; key HOME; sleep 3; mark; start; see "συνεχίζει μετά το Home" "picture" 30; sleep 1; shot 27-back
echo "--- σχεδίαση"; log | grep drawing | cut -c34-; echo "--- καρέ στον εξομοιωτή (γραφικά με λογισμικό)"; adb shell dumpsys gfxinfo $PKG | grep -E "Total frames|Janky|50th|90th|95th|99th" | head -6; echo "--- μνήμη"; adb shell dumpsys meminfo $PKG | grep -E "TOTAL|Java Heap|Native Heap|Graphics" | head -5
adb logcat -d > "$OUT/logcat.txt"; log > "$OUT/kyma.txt"; adb logcat -b crash -d > "$OUT/crash.txt"; if grep -q "$PKG" "$OUT/crash.txt"; then echo "--- έκλεισε απότομα"; grep -A14 -B3 "$PKG" "$OUT/crash.txt" | head -40; BAD=$((BAD + 1)); fi; grep "ANR in $PKG" "$OUT/logcat.txt" && BAD=$((BAD + 1))
echo "--- $BAD προβλήματα"; [ $BAD -eq 0 ]
