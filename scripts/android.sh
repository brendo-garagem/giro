#!/usr/bin/env bash
# Põe no projeto Android (src-tauri/gen/android, fora do Git) o que é do Giro: ícone e tela principal.
# Também tira bibliotecas de outras arquiteturas, que sobram de compilações de teste e dobram o tamanho do APK.
set -euo pipefail
cd "$(dirname "$0")/../src-tauri"
APP=gen/android/app/src/main
cp -r icons/android/. "$APP/res/"
cp android/MainActivity.kt "$APP/java/app/giro/vendas/MainActivity.kt"
find "$APP/jniLibs" -name 'libapp_lib.so' -type l -delete 2>/dev/null || true
# Sem isto o Android 11+ esconde o aplicativo de câmera e "Tirar foto" abre a galeria.
grep -q IMAGE_CAPTURE "$APP/AndroidManifest.xml" || sed -i 's|^</manifest>|    <queries><intent><action android:name="android.media.action.IMAGE_CAPTURE" /></intent></queries>\n</manifest>|' "$APP/AndroidManifest.xml"
