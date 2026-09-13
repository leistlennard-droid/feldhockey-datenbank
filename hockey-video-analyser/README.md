# Hockey Video Analyser

Native macOS-Anwendung zur Videoanalyse im Feldhockey (DSC99).

**Stand: Architektur- und Planungsphase. Es existiert noch kein Code.**

> Diese Unterlagen sollten in ein eigenes Repository. Die Anlage eines neuen
> Repositories ist der GitHub-Integration dieser Sitzung nicht erlaubt (HTTP 403),
> deshalb liegen sie vorerst als Unterordner in `feldhockey-datenbank`. Der Ordner
> ist so geschnitten, dass er sich unverändert in ein eigenes Repository heben
> lässt. **Hinweis:** `feldhockey-datenbank` ist öffentlich.

Dieser Ordner enthält zunächst ausschließlich die Architekturentscheidungen
und den Umsetzungsplan für Phase 1. Der Grund: Die Umgebung, in der diese
Dokumente entstanden sind, ist ein Linux-Container ohne Xcode, ohne
Swift-Toolchain und ohne macOS-SDKs. Swift-Code, der dort geschrieben wird,
kann weder kompiliert noch gestartet und damit auch nicht gegen die tatsächliche
API-Lage von macOS 26/27 geprüft werden. Die Vorgabe aus dem Build-Brief — nach
jedem Schritt ein lauffähiger Build — ist unter diesen Bedingungen nicht
einlösbar. Deshalb zuerst der Plan, der Code danach auf einem Mac.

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
   `nominalFrameRate` ist ein `Float` und für 29,97 bzw. 59,94 fps
   verlustbehaftet. `minFrameDuration` ist ein exaktes `CMTime`.
   → [03](docs/03-video-engine.md#32-die-frameclock)
3. **CFR-Remux braucht eine `AVMutableVideoComposition`.** Eine
   `AVAssetExportSession` allein hat keinen Einfluss auf die Ausgabe-Framerate.
   → [03](docs/03-video-engine.md#35-variable-framerate)
4. **Kein `NSDocument`, kein `DocumentGroup`.** SwiftData schreibt bereits
   inkrementell in SQLite; das Save-Modell von `NSDocument` arbeitet dagegen.
   Crash-Recovery kommt stattdessen aus dem SQLite-WAL.
   → [02](docs/02-domaenenmodell.md#26-persistenzarchitektur-kein-nsdocument)

## Nicht geprüft

- Das XML-Interop-Format ist gegen die Schnittmenge aus dem Brief entworfen,
  **nicht** gegen einen echten Nacsport-Export. Der Parser ist deshalb bewusst
  tolerant ausgelegt. Siehe [05](docs/05-xml-interop.md).
- Sämtliche API-Signaturen in diesen Dokumenten sind Entwurf und müssen beim
  ersten Build gegen das echte SDK verifiziert werden.
