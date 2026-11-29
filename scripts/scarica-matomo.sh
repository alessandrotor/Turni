#!/usr/bin/env bash
# Scarica Matomo dal sito ufficiale e ne VERIFICA LA FIRMA prima di usarlo:
#
#   bash scripts/scarica-matomo.sh <cartella>     → <cartella>/matomo/...
#
# Lo usano installa-matomo.yml (carica Matomo su IONOS) e
# pubblica-produzione.yml (copia matomo.js nel sito, così la CSP non ammette
# script esterni). Senza la verifica, chi controllasse builds.matomo.org o la
# strada fino a GitHub metterebbe il suo codice sul nostro server e, tramite
# matomo.js, nelle pagine che leggono i turni.
#
# La chiave si scarica da builds.matomo.org, ma vale solo se la sua impronta è
# quella scritta QUI, presa dalla FAQ di Matomo («How do I verify Matomo
# release builds using GPG», maggio 2026; chiave dalla 4.8.0 in poi). E la
# firma deve essere fatta proprio da quella chiave: non basta «Good signature»
# di una chiave qualunque. Se Matomo cambia chiave, questo script fallisce e
# l'impronta nuova si copia a mano dalla loro FAQ, non dal file scaricato.
set -euo pipefail

IMPRONTA=F529A27008477483777FC23D63BB30D0E5D2C749
DEST=${1:?Uso: bash scripts/scarica-matomo.sh <cartella>}
LAVORO=$(mktemp -d)
export GNUPGHOME="$LAVORO/gnupg"
mkdir -m 700 "$GNUPGHOME"

curl -fsSL -o "$LAVORO/matomo.zip"     https://builds.matomo.org/matomo.zip
curl -fsSL -o "$LAVORO/matomo.zip.asc" https://builds.matomo.org/matomo.zip.asc
curl -fsSL -o "$LAVORO/chiave.asc"     https://builds.matomo.org/signature.asc

gpg --batch --quiet --import "$LAVORO/chiave.asc"
gpg --batch --with-colons --fingerprint | grep -q "^fpr:::::::::$IMPRONTA:" || {
  echo "La chiave di builds.matomo.org non ha l'impronta attesa ($IMPRONTA): mi fermo." >&2
  exit 1
}
STATO=$(gpg --batch --status-fd 1 --verify "$LAVORO/matomo.zip.asc" "$LAVORO/matomo.zip" 2>/dev/null || true)
# VALIDSIG riporta l'impronta della chiave principale come ultimo campo.
echo "$STATO" | grep -qE "^\[GNUPG:\] VALIDSIG .* $IMPRONTA$" || {
  echo "Firma di matomo.zip NON valida o non della chiave di Matomo: mi fermo." >&2
  exit 1
}
echo "Firma di matomo.zip verificata (chiave $IMPRONTA)."

mkdir -p "$DEST"
unzip -q "$LAVORO/matomo.zip" -d "$DEST"
test -f "$DEST/matomo/index.php" && test -f "$DEST/matomo/matomo.js"
grep -m1 "VERSION = " "$DEST/matomo/core/Version.php"
rm -rf "$LAVORO"
