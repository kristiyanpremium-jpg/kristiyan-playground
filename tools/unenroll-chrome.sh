#!/usr/bin/env bash
# unenroll-chrome.sh
# Retire la gestion d'entreprise de Chrome sur macOS ou Linux (navigateur seul).
# Ne touche ni au systeme ni aux applications : supprime uniquement les sources
# de politique lues par Chrome et son cache de politique.
#
# Usage :
#   bash unenroll-chrome.sh --dry-run   # liste ce qui serait supprime
#   sudo bash unenroll-chrome.sh        # supprime (macOS : profils + plists)

set -u
DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

say() { printf '%s\n' "$*"; }
act() {
  if [ "$DRY" = "1" ]; then
    say "serait supprime : $*"
  else
    rm -rf -- "$@" 2>/dev/null && say "supprime : $*"
  fi
}

OS="$(uname -s)"
say "=== $OS ==="

# Chrome doit etre ferme, sinon il reecrit son cache de politique en partant
if [ "$DRY" = "0" ]; then
  pkill -f "Google Chrome" 2>/dev/null || true
  pkill -f "google-chrome" 2>/dev/null || true
  sleep 2
fi

case "$OS" in
  Darwin)
    say ""
    say "--- profils de configuration contenant chrome ---"
    profiles list 2>/dev/null | grep -i -B2 -A4 chrome || say "aucun profil"

    say ""
    say "--- politique managed ---"
    if [ "$DRY" = "1" ]; then
      defaults read /Library/Managed Preferences/com.google.Chrome 2>/dev/null || say "aucune valeur managed"
    else
      sudo defaults delete /Library/Managed Preferences/com.google.Chrome 2>/dev/null || true
    fi
    act "/Library/Managed Preferences/com.google.Chrome.plist"
    act "/Library/Application Support/Google/Chrome/policy"
    act "/Library/Application Support/Google/Chrome/Policy"
    act "$HOME/Library/Application Support/Google/Chrome/Policy"
    act "$HOME/Library/Preferences/com.google.Chrome.plist"

    say ""
    say "Si un profil pousse encore com.google.Chrome :"
    say "  sudo profiles remove -identifier <identifiant vu plus haut>"
    ;;

  Linux)
    for f in /etc/opt/chrome/policies/managed/*.json /etc/opt/chrome/policies/recommended/*.json \
             /etc/chromium/policies/managed/*.json /etc/chromium-browser/policies/managed/*.json; do
      [ -e "$f" ] || continue
      if [ "$DRY" = "1" ]; then
        say "serait supprime : $f"
      else
        sudo rm -f -- "$f" && say "supprime : $f"
      fi
    done
    act "$HOME/.config/google-chrome/Policy"
    act "$HOME/.config/chromium/Policy"
    act "$HOME/.config/google-chrome-beta/Policy"
    ;;

  *)
    say "systeme non gere: $OS"
    exit 1
    ;;
esac

say ""
say "=== verification ==="
ls -la /etc/opt/chrome/policies/managed 2>/dev/null || true
ls -la "$HOME/.config/google-chrome/Policy" 2>/dev/null || true
say "Ouvre chrome://policy et clique 'Recharger les politiques'."
say "chrome://management doit dire non gere."
