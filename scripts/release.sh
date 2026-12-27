#!/usr/bin/env bash
# Compila os instaladores da versão atual (package.json), assina a atualização e publica a release no GitHub.
# Uso: scripts/release.sh "Texto curto do que mudou"
# Precisa da chave de assinatura em ~/.tauri/giro-atualizacao.key (fora do repositório; sem ela os apps instalados recusam a atualização).
set -euo pipefail
cd "$(dirname "$0")/.."
NOTES="${1:?Diga o que mudou nesta versão}"
V=$(node -p "require('./package.json').version")
REPO=brendo-garagem/giro
export PATH="$HOME/.cargo/bin:$PATH"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export NDK_HOME="${NDK_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* | tail -1)}"
export TAURI_SIGNING_PRIVATE_KEY="$(cat ~/.tauri/giro-atualizacao.key)" TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
# Chave definitiva do Android: se ela se perder, ninguém consegue atualizar o app do celular sem reinstalar.
KS="$HOME/.tauri/giro-android.jks"; KS_PASS="$HOME/.tauri/giro-android.senha"
[ -f "$KS" ] && [ -f "$KS_PASS" ] || { echo "Falta a chave do Android em ~/.tauri (giro-android.jks e giro-android.senha)"; exit 1; }
BT=$(ls -d "$ANDROID_HOME"/build-tools/* | tail -1)
OUT=instaladores; mkdir -p "$OUT"

npm run deb
cp "src-tauri/target/release/bundle/deb/Giro_${V}_amd64.deb" "$OUT/"
SIG=$(cat "src-tauri/target/release/bundle/deb/Giro_${V}_amd64.deb.sig")

bash scripts/android.sh
npx tauri android build --apk --target aarch64 --ci
"$BT/zipalign" -f -p 4 src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release-unsigned.apk "$OUT/Giro_${V}_arm64.apk"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias giro --ks-pass "file:$KS_PASS" "$OUT/Giro_${V}_arm64.apk"
"$BT/apksigner" verify "$OUT/Giro_${V}_arm64.apk"

# latest.json: é o que os apps instalados no computador consultam para se atualizar sozinhos.
URL="https://github.com/$REPO/releases/download/v$V/Giro_${V}_amd64.deb"
V="$V" SIG="$SIG" URL="$URL" NOTES="$NOTES" node -e '
const {V,SIG,URL,NOTES}=process.env, p={signature:SIG,url:URL}
require("fs").writeFileSync("instaladores/latest.json", JSON.stringify({version:V,notes:NOTES,pub_date:new Date().toISOString(),platforms:{"linux-x86_64-deb":p,"linux-x86_64":p}},null,2))'

gh release create "v$V" "$OUT/Giro_${V}_amd64.deb" "$OUT/Giro_${V}_arm64.apk" "$OUT/latest.json" --repo "$REPO" --title "Giro $V" --notes "$NOTES"
