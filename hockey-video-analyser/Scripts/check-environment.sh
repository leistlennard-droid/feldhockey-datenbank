#!/bin/bash
# Prueft die Mac-Umgebung und laesst die HockeyCore-Tests laufen.
# Aufruf aus dem Ordner hockey-video-analyser:  ./Scripts/check-environment.sh

set -u
cd "$(dirname "$0")/.." || exit 1

echo "=== Umgebung ==="
echo -n "Architektur:   "; uname -m
echo -n "macOS:         "; sw_vers -productVersion 2>/dev/null || echo "unbekannt"
echo -n "Swift:         "; swift --version 2>/dev/null | head -1 || echo "nicht gefunden"
echo -n "Xcode:         "; xcodebuild -version 2>/dev/null | head -1 || echo "nicht gefunden"
echo

fail=0
[ "$(uname -m)" = "arm64" ] || { echo "WARNUNG: kein Apple Silicon. Das Projekt ist arm64-only."; fail=1; }
command -v swift >/dev/null || { echo "FEHLER: Swift fehlt. Xcode aus dem App Store installieren, dann 'xcode-select --install'."; exit 1; }

echo "=== HockeyCore-Tests (Schritt S1) ==="
echo "Hinweis: im Debug-Modus laufen die Vollroundtrips ueber mehrere Millionen"
echo "Frames. Das dauert einen Moment. Mit '-c release' geht es deutlich schneller."
echo
cd HockeyCore || exit 1
swift test "$@"
result=$?

echo
if [ $result -eq 0 ]; then
    echo "S1 ist gruen. Weiter mit SETUP.md, Schritt 3 (Xcode-Projekt)."
else
    echo "S1 ist rot. Die Ausgabe oben zeigt, welcher Test scheitert."
fi
exit $(( result + fail * 0 ))
