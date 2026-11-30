#!/usr/bin/env bash
#
# Deploy des Kodini Texteditors auf den VPS.
#
# Holt den aktuellen Stand von main, baut ihn und legt das Ergebnis nach
# /var/www/kodinitools.com/texteditor/ ab. Reine Client-App: kein Node-Prozess,
# kein PM2, kein Nginx-Reload noetig.
#
# Einmalige Einrichtung auf dem Server:
#   git clone https://github.com/KodiniTools/Text-Editor.git /opt/kodini-build/texteditor
#   chmod +x /opt/kodini-build/texteditor/deploy/deploy.sh
#
# Aufruf:
#   /opt/kodini-build/texteditor/deploy/deploy.sh          # deployen
#   /opt/kodini-build/texteditor/deploy/deploy.sh -n       # Probelauf, aendert nichts
#
# Konfigurierbar per Environment-Variable:
#   BRANCH=claude/mein-feature ./deploy/deploy.sh          # anderen Branch deployen
#   TARGET=/var/www/staging/texteditor ./deploy/deploy.sh  # anderes Zielverzeichnis
#
# Private KI-Installation unter eigenem Pfad (siehe deploy/nginx-texteditor-ki.conf):
#   BASE_PATH=/texteditor-ki/ VITE_AI_ENABLED=true ./deploy/deploy.sh
#   (TARGET und URL folgen dann automatisch dem Pfad, sofern nicht gesetzt)
#
# Alles steckt in main(), damit ein "git reset" auf das Script selbst den
# laufenden Durchgang nicht zerreisst (bash liest Scripts sonst haeppchenweise).

set -euo pipefail

main() {
  local BRANCH="${BRANCH:-main}"
  # Basispfad der Auslieferung; geht als VITE_BASE_PATH in den Build (vite.config.ts)
  # und wird nach dem Build gegen dist/index.html geprueft.
  local BASE_PATH="${BASE_PATH:-/texteditor/}"
  case "$BASE_PATH" in
    /*/) ;;
    *)
      err "BASE_PATH '$BASE_PATH' muss mit / beginnen und enden (z. B. /texteditor-ki/)."
      return 2
      ;;
  esac
  local SUBDIR="${BASE_PATH#/}"
  SUBDIR="${SUBDIR%/}"
  local TARGET="${TARGET:-/var/www/kodinitools.com/${SUBDIR}}"
  local OWNER="${OWNER:-www-data:www-data}"
  local URL="${URL:-https://kodinitools.com${BASE_PATH}}"
  # Ordner mit den eigenen Schriften; sein Inhalt landet in fonts.json.
  local FONTS_DIR="${FONTS_DIR:-/var/www/kodinitools.com/public/fonts}"

  local dry_run=0
  case "${1:-}" in
    -n | --dry-run) dry_run=1 ;;
    -h | --help)
      sed -n '3,22p' "${BASH_SOURCE[0]}" | sed 's/^# \?//'
      return 0
      ;;
    '') ;;
    *)
      err "Unbekannte Option: $1 (siehe --help)"
      return 2
      ;;
  esac

  local script_dir repo_dir
  # readlink -f loest Symlinks auf, damit der Aufruf ueber einen Kurzbefehl in
  # /usr/local/bin trotzdem im echten Checkout landet.
  script_dir="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
  repo_dir="$(dirname "$script_dir")"

  # --- Sicherheitsnetz: rsync --delete raeumt das Ziel leer. Ein Tippfehler
  # --- in TARGET darf nicht /var/www oder / treffen.
  case "$TARGET" in
    /var/www/*/*) ;;
    *)
      err "TARGET '$TARGET' sieht nicht nach einem Tool-Verzeichnis aus."
      err "Erwartet wird ein Pfad der Form /var/www/<site>/<tool>."
      return 1
      ;;
  esac

  require_cmd git
  require_cmd node
  require_cmd npm

  local node_major
  node_major="$(node -p 'process.versions.node.split(".")[0]')"
  if [[ "$node_major" -lt 18 ]]; then
    err "Node $(node -v) ist zu alt, Vite 5 braucht mindestens v18."
    return 1
  fi

  if [[ ! -d "$repo_dir/.git" ]]; then
    err "$repo_dir ist kein Git-Checkout."
    err "Einmalig: git clone https://github.com/KodiniTools/Text-Editor.git $repo_dir"
    return 1
  fi

  cd "$repo_dir"

  # --- 1. Quellstand holen -------------------------------------------------
  log "Hole $BRANCH von origin ..."
  git fetch --prune origin "$BRANCH"
  git checkout -q -B "$BRANCH" "origin/$BRANCH"
  # Nur getrackte Dateien zuruecksetzen; node_modules/ und dist/ sind ignoriert
  # und bleiben stehen (macht npm ci und den Build schneller).
  git reset -q --hard "origin/$BRANCH"
  git clean -qfd
  log "Stand: $(git log -1 --format='%h %s')"

  # --- 2. Bauen ------------------------------------------------------------
  log "Installiere Abhaengigkeiten (npm ci) ..."
  npm ci --no-audit --no-fund

  log "Baue (Typecheck + Vite, Basispfad ${BASE_PATH}, KI: ${VITE_AI_ENABLED:-false}) ..."
  VITE_BASE_PATH="$BASE_PATH" npm run build

  # --- 3. Build pruefen, BEVOR das Live-Verzeichnis angefasst wird ----------
  if [[ ! -f dist/index.html ]]; then
    err "dist/index.html fehlt -- der Build hat nichts erzeugt."
    return 1
  fi
  if ! grep -q "${BASE_PATH}assets/" dist/index.html; then
    err "dist/index.html verweist nicht auf ${BASE_PATH}assets/."
    err "VITE_BASE_PATH=${BASE_PATH} kam nicht im Build an -- so gebaut bliebe"
    err "die Seite unter $URL weiss (alle Assets 404)."
    err "Live-Verzeichnis wurde nicht angefasst."
    return 1
  fi
  log "Build ok: $(find dist -type f | wc -l) Dateien, Asset-Praefix ${BASE_PATH} stimmt."

  # --- 3b. Schriftenliste erzeugen -----------------------------------------
  # Die App liest fonts.json und baut daraus die Schrift-Auswahl. Damit muss
  # niemand Dateinamen im Quelltext pflegen: Datei in den Ordner legen, neu
  # deployen, fertig.
  write_font_manifest "$FONTS_DIR" dist/fonts.json

  # --- 4. Ausliefern -------------------------------------------------------
  # Erst vollstaendig in ein Staging-Verzeichnis daneben kopieren, dann per mv
  # umschwenken. Dadurch gibt es keinen Moment, in dem die neue index.html schon
  # da ist, die zugehoerigen Assets aber noch fehlen. Staging liegt bewusst im
  # selben Verzeichnis wie das Ziel -- nur dann ist mv ein atomares rename.
  local parent staging previous
  parent="$(dirname "$TARGET")"
  staging="$parent/.$(basename "$TARGET").new"
  previous="$parent/.$(basename "$TARGET").old"

  if [[ $dry_run -eq 1 ]]; then
    log "PROBELAUF -- es wird nichts geschrieben. Es wuerde nach $TARGET/ gehen:"
    (cd dist && find . -type f | sed 's|^\./|    |')
    log "Probelauf beendet."
    return 0
  fi

  local sudo_cmd=()
  [[ $EUID -ne 0 ]] && sudo_cmd=(sudo)

  log "Baue neue Version in $staging ..."
  "${sudo_cmd[@]}" rm -rf "$staging" "$previous"
  "${sudo_cmd[@]}" mkdir -p "$staging"
  "${sudo_cmd[@]}" cp -a dist/. "$staging"/

  log "Setze Besitzer/Rechte ($OWNER) ..."
  "${sudo_cmd[@]}" chown -R "$OWNER" "$staging"
  "${sudo_cmd[@]}" chmod -R u=rwX,go=rX "$staging"

  log "Schwenke um -> $TARGET"
  if [[ -d "$TARGET" ]]; then
    "${sudo_cmd[@]}" mv "$TARGET" "$previous"
  fi
  "${sudo_cmd[@]}" mv "$staging" "$TARGET"
  # Alte Version inkl. veralteter Assets erst nach dem Schwenk wegraeumen.
  "${sudo_cmd[@]}" rm -rf "$previous"

  # --- 5. Gegenprobe -------------------------------------------------------
  if command -v curl >/dev/null 2>&1; then
    local code
    code="$(curl -s -o /dev/null -w '%{http_code}' "$URL" || true)"
    if [[ "$code" == "200" ]]; then
      log "$URL antwortet mit 200. Fertig."
    elif [[ "$code" == "401" ]]; then
      # Passwortgeschuetzte Installation (z. B. /texteditor-ki/ mit auth_basic):
      # 401 heisst, nginx liefert den Pfad aus und verlangt das Passwort.
      log "$URL antwortet mit 401 (Passwortschutz aktiv). Fertig."
    else
      err "$URL antwortet mit HTTP $code (erwartet 200)."
      err "Pruefe: tail -5 /var/log/nginx/kodinitools.com.error.log"
      return 1
    fi
  else
    log "Fertig. (curl nicht vorhanden, keine Gegenprobe)"
  fi
}

log() { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
err() { printf '\033[1;31m!!!\033[0m %s\n' "$*" >&2; }

# Schreibt die Dateinamen aus $1 als JSON-Array nach $2.
#
# Bewusst ohne jq (nicht ueberall installiert). Dateinamen mit Zeichen, die in
# JSON oder URLs maskiert werden muessten, werden uebersprungen statt kaputt
# geschrieben -- und dann auch benannt, damit niemand raetselt, warum eine
# Schrift fehlt.
write_font_manifest() {
  local dir="$1" out="$2"
  local -a names=() skipped=()

  if [[ -d "$dir" ]]; then
    local path base
    for path in "$dir"/*; do
      [[ -f "$path" ]] || continue
      base="$(basename "$path")"
      case "${base,,}" in
        *.woff2 | *.woff | *.ttf | *.otf) ;;
        *) continue ;;
      esac
      if [[ "$base" =~ ^[A-Za-z0-9._,-]+$ ]]; then
        names+=("$base")
      else
        skipped+=("$base")
      fi
    done
  fi

  {
    printf '['
    local i
    for i in "${!names[@]}"; do
      [[ $i -gt 0 ]] && printf ','
      printf '"%s"' "${names[$i]}"
    done
    printf ']\n'
  } >"$out"

  if [[ ${#names[@]} -gt 0 ]]; then
    log "Schriften gefunden (${#names[@]}): ${names[*]}"
  elif [[ -d "$dir" ]]; then
    log "Keine Schriftdateien in $dir -- nur Systemschriften in der Auswahl."
  else
    log "$dir existiert nicht -- nur Systemschriften in der Auswahl."
  fi

  if [[ ${#skipped[@]} -gt 0 ]]; then
    err "Uebersprungen wegen Sonderzeichen im Namen: ${skipped[*]}"
    err "Bitte umbenennen (nur Buchstaben, Ziffern, . _ - ,)."
  fi
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || {
    err "'$1' ist nicht installiert."
    exit 1
  }
}

main "$@"
