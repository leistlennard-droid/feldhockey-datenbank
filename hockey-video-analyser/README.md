# Hockey Video Analyser

Native macOS-Anwendung zur Videoanalyse im Feldhockey (DSC99).

**Stand: Planung abgeschlossen, Schritte S0 und S1 als Code vorbereitet.**

> Diese Unterlagen sollten in ein eigenes Repository. Die Anlage eines neuen
> Repositories ist der GitHub-Integration dieser Sitzung nicht erlaubt (HTTP 403),
> deshalb liegen sie vorerst als Unterordner in `feldhockey-datenbank`. Der Ordner
> ist so geschnitten, dass er sich unverändert in ein eigenes Repository heben
> lässt. **Hinweis:** `feldhockey-datenbank` ist öffentlich.

Dieser Ordner enthält die Architekturentscheidungen und den Umsetzungsplan für
Phase 1 sowie den Code für die ersten beiden Schritte. Die Umgebung, in der das
entstanden ist, ist ein Linux-Container ohne Xcode, ohne Swift-Toolchain und
ohne macOS-SDKs — nichts davon konnte dort kompiliert oder gegen die
tatsächliche API-Lage von macOS 26/27 geprüft werden. Die Vorgabe aus dem
Build-Brief, nach jedem Schritt ein lauffähiger Build, wird deshalb erst am Mac
eingelöst. Der erste Schritt in [SETUP.md](SETUP.md) ist genau das.

## Anfangen

**[SETUP.md](SETUP.md)** — von null auf ein laufendes Fenster plus grüne Tests,
in etwa 20 Minuten am Mac.

Es liegt bereits Code bei, nämlich der Teil, der sich ohne Xcode überprüfen
lässt:

| Ort | Inhalt |
|---|---|
| `HockeyCore/` | Lokales Swift-Package mit `FrameClock` und dessen Tests. Läuft mit `swift test` im Terminal — Schritt S1 des Umsetzungsplans, ohne Xcode-Projekt, ohne Videodatei. |
| `App/` | App-Einstiegspunkt, Platzhalter-Ansicht und `Shared.xcconfig` mit den Build-Einstellungen. |
| `Scripts/check-environment.sh` | Prüft die Mac-Umgebung und lässt die Tests laufen. |

**Dieser Code ist nie kompiliert worden** — er ist auf einem Linux-Container
ohne Swift-Toolchain entstanden. Schritt 2 in SETUP.md sagt in einer Minute, ob
er trägt.

## Dokumente

| Datei | Inhalt |
|---|---|
| [docs/01-architektur.md](docs/01-architektur.md) | Stack, Modulschnitt, Xcode-Projektstruktur, Build-Einstellungen, Distribution |
| [docs/02-domaenenmodell.md](docs/02-domaenenmodell.md) | SwiftData-Schema, Zeitrepräsentation, `.hva`-Paketformat, Autosave, Relink |
| [docs/03-video-engine.md](docs/03-video-engine.md) | Frame-Genauigkeit, `FrameClock`, Transport, VFR-Erkennung, Seek-Performance |
| [docs/04-ui.md](docs/04-ui.md) | Hauptfenster, Tag-Panel, Tastatur-Router, Timeline (AppKit/CALayer) |
| [docs/05-xml-interop.md](docs/05-xml-interop.md) | XML-Import/-Export, tolerantes Parsen, bekannte Abweichungen |
| [docs/06-umsetzungsplan.md](docs/06-umsetzungsplan.md) | Phase 1 in 12 Schritten, je mit Definition of Done |
| [docs/07-offene-entscheidungen.md](docs/07-offene-entscheidungen.md) | Was vor Phase 2 geklärt sein muss, mit Empfehlung je Punkt |

## Abweichungen vom Build-Brief

Vier Stellen, an denen der Plan bewusst vom Brief abweicht. Jede ist im
zugehörigen Dokument begründet.

1. **Zeit wird als Frame-Index gespeichert, nicht als `CMTime`.** `CMTime` bleibt
   die Laufzeitrepräsentation, aber persistiert wird ein `Int`-Frame-Index
   relativ zum Video. Das ist die schärfere Form derselben Anforderung aus §6
   und entfernt eine ganze Fehlerklasse. → [02](docs/02-domaenenmodell.md#21-zeit-wird-als-frame-index-gespeichert)
2. **Frame-Dauer kommt aus `minFrameDuration`, nicht aus `nominalFrameRate`.**
   `nominalFrameRate` ist ein `Float`; der Rückweg zu einem `CMTime` erzwingt
   das Raten einer Timescale, und die übliche Wahl 600 macht aus 29,97 fps
   glatte 30 — über drei Stunden zehn Sekunden Versatz. `minFrameDuration` ist
   ein exaktes `CMTime`.
   → [03](docs/03-video-engine.md#32-die-frameclock)
3. **CFR-Remux braucht eine `AVMutableVideoComposition`.** Eine
   `AVAssetExportSession` allein hat keinen Einfluss auf die Ausgabe-Framerate.
   → [03](docs/03-video-engine.md#35-variable-framerate)
4. **Kein `NSDocument`, kein `DocumentGroup`.** SwiftData schreibt bereits
   inkrementell in SQLite; das Save-Modell von `NSDocument` arbeitet dagegen.
   Crash-Recovery kommt stattdessen aus dem SQLite-WAL.
   → [02](docs/02-domaenenmodell.md#26-persistenzarchitektur-kein-nsdocument)
5. **Das Zusammenführen zweier Tagging-Stände rückt aus Phase 6 in Phase 1.**
   Mehrere Trainer taggen dasselbe Spiel. Die Grabsteine, ohne die gelöschte
   Instances bei jedem Merge zurückkehren, lassen sich nachträglich nicht mehr
   herstellen. → [02](docs/02-domaenenmodell.md#29-zusammenführen-zweier-tagging-stände)
6. **Keine Kaderverwaltung.** Spielerinnen werden als freier Label-Text
   erfasst, abgesichert durch eine Vorschlagsliste gegen Tippfehler-Dubletten.
   → [07](docs/07-offene-entscheidungen.md)

## Nicht geprüft

- Das XML-Interop-Format ist gegen die Schnittmenge aus dem Brief entworfen,
  **nicht** gegen einen echten Nacsport-Export. Der Parser ist deshalb bewusst
  tolerant ausgelegt. Siehe [05](docs/05-xml-interop.md).
- Sämtliche API-Signaturen in diesen Dokumenten sind Entwurf und müssen beim
  ersten Build gegen das echte SDK verifiziert werden.
