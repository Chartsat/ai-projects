#!/bin/bash
# Φτιάχνει το APK. Χρειάζεται (Ubuntu/Debian): aapt apksigner dalvik-exchange zipalign libandroid-23-java, JDK
set -euo pipefail; cd "$(dirname "$0")"
SDK=/usr/lib/android-sdk/platforms/android-23/android.jar; B=out/build; rm -rf $B; mkdir -p $B/gen $B/cls
mkdir -p android/assets; cp out/index.html android/assets/index.html
aapt package -f -m -J $B/gen -M android/AndroidManifest.xml -S android/res -A android/assets -I $SDK -F $B/base.apk
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $SDK -d $B/cls $(find android/src $B/gen -name '*.java') 2>&1 | grep -v -E 'warning|Picked up|^$' || true
dalvik-exchange --dex --min-sdk-version=23 --output=$B/classes.dex $B/cls 2>&1 | grep -v 'Picked up' || true
(cd $B && aapt add base.apk classes.dex >/dev/null)
zipalign -f 4 $B/base.apk $B/aligned.apk
if [ ! -f signing/key.p12 ]; then
  # Χωρίς το αρχικό κλειδί το APK δεν μπαίνει πάνω από την εφαρμογή που έχεις ήδη.
  [ "${1:-}" = "--new-key" ] || { echo "Λείπει το signing/key.p12. Βάλ' το στη θέση του, ή τρέξε ./build_apk.sh --new-key για δικό σου κλειδί."; exit 1; }
  mkdir -p signing; P=$(python3 -c "import secrets;print(secrets.token_hex(16))"); echo "$P" > signing/password.txt; keytool -genkeypair -keystore signing/key.p12 -storetype PKCS12 -storepass "$P" -alias timenei -keyalg RSA -keysize 3072 -validity 36500 -dname "CN=Ti menei" 2>/dev/null
fi
apksigner sign --ks signing/key.p12 --ks-pass file:signing/password.txt --ks-key-alias timenei --out out/ti-menei.apk $B/aligned.apk 2>&1 | grep -v 'Picked up' || true
ls -l out/ti-menei.apk
