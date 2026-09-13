# 01 — Architektur

## 1.1 Zielplattform

| Punkt | Festlegung | Anmerkung |
|---|---|---|
| Deployment Target | macOS 26.0 | gebaut gegen das jeweils neueste SDK |
| Architektur | `arm64` only | `ARCHS = arm64`, kein Universal Binary |
| Sprache | Swift 6, `SWIFT_STRICT_CONCURRENCY = complete` | |
| UI | SwiftUI, AppKit-Interop wo nötig | Timeline, Video-Overlay, Tastatur |
| Video | AVFoundation | |
| Persistenz | SwiftData über SQLite | |
| Distribution | Developer ID, notarisiert, DMG | kein App Store, keine Sandbox |
| Abhängigkeiten | keine | siehe 1.6 |

Zu macOS 27 ("Golden Gate", 14.09.2026): Eine gegen macOS 26 gebaute App läuft
dort. Die Anforderung "keine deprecated APIs" lässt sich nur auf einem Mac gegen
das echte SDK prüfen — `SWIFT_TREAT_WARNINGS_AS_ERRORS = YES` im Release-Build
macht das zur Bauzeit sichtbar, statt es auf ein Audit zu verschieben.

## 1.2 Modulschnitt

Sieben Schichten, Abhängigkeiten laufen strikt nach unten. Kein Modul unterhalb
von `UI` kennt SwiftUI, kein Modul unterhalb von `Video` kennt AVFoundation.

```
UI          SwiftUI-Views, Fenster, Menüs, String-Catalog
Timeline    NSView + CALayer, spricht nur Frame-Indizes
Tagging     Panel-Logik, Hotkey-Router, Instance-Erzeugung
Interop     XML-Import/-Export, CSV, JSON
Persistence ProjectStore, .hva-Paket-IO, Bookmarks, Relink
Video       PlayerEngine, VFRProbe, Thumbnails   → AVFoundation
Model       @Model-Typen, FrameClock, Wertetypen → nur Foundation + CoreMedia
```

`Model` hängt an Foundation, SwiftData und CoreMedia — sonst nichts. Das ist der
Grund, warum `FrameClock` (siehe [03](03-video-engine.md)) dort und nicht in
`Video` liegt: Die gesamte Frame-Arithmetik wird damit ohne Videodatei und ohne
laufenden Player testbar.

**Warum diese Grenze wichtig ist:** Die Timeline rendert bei 500 Instances und
laufender Wiedergabe. Wenn sie für die Positionsberechnung CMTime-Umrechnungen
oder gar Player-Zugriffe braucht, ist das Frame-Budget weg. Sie bekommt
Frame-Indizes als `Int` und eine Skala in Pixel pro Frame, mehr nicht.

## 1.3 Nebenläufigkeit

Swift 6 strict concurrency erzwingt eine Entscheidung pro Typ. Festlegung:

- **`@MainActor`**: alles in `UI` und `Timeline`, der `ProjectStore`, sämtliche
  `@Model`-Instanzen im Vordergrund-Kontext.
- **`actor PlayerEngine`** — nein, bewusst nicht. `AVPlayer` ist an den Main
  Thread gebunden, sobald ein `AVPlayerLayer` daran hängt. `PlayerEngine` ist
  `@MainActor` und stellt `async`-Methoden bereit, die intern auf AVFoundations
  eigene Queues warten.
- **`@ModelActor`**: Import, Export und Thumbnail-Generierung. Diese laufen auf
  einem eigenen `ModelContext` und dürfen keine `@Model`-Objekte über die
  Aktorgrenze reichen — `@Model`-Klassen sind nicht `Sendable`. Übergeben werden
  `PersistentIdentifier` oder DTO-`struct`s.
- **`Sendable` Wertetypen**: `FrameClock`, alle DTOs, die Panel-Definition.

Der Punkt, an dem strict concurrency in solchen Projekten regelmäßig zubeißt:
AVFoundation-Callbacks (`addPeriodicTimeObserver`, KVO auf `status`) kommen auf
fremden Queues an. Sie müssen über `MainActor.assumeIsolated` oder einen
expliziten Hop in den Main Actor, sonst ist das Programm zwar übersetzbar, aber
falsch. Das wird in [03](03-video-engine.md) konkret.

## 1.4 Xcode-Projektstruktur

```
HockeyVideoAnalyser/
├─ HockeyVideoAnalyser.xcodeproj
├─ App/
│  ├─ HockeyVideoAnalyserApp.swift    SwiftUI-App-Entry
│  ├─ AppCommands.swift               Menüleiste, Tastaturkürzel der App-Ebene
│  └─ WindowScenes.swift              Hauptfenster, Instance-Liste, Kader
├─ Model/                              → liegt im Package HockeyCore
│  ├─ FrameClock.swift
│  ├─ Project.swift  VideoSource.swift  Instance.swift  Label.swift
│  ├─ TagPanel.swift  ButtonGroup.swift  TagButton.swift
│  ├─ Playlist.swift  Drawing.swift  Player.swift        (ab Phase 2/3 befüllt)
│  └─ Schema/SchemaV1.swift            VersionedSchema + MigrationPlan
├─ Persistence/
│  ├─ ProjectStore.swift               Öffnen, Anlegen, Autosave
│  ├─ PackageLayout.swift              .hva-Paketstruktur
│  ├─ VideoBookmark.swift              Bookmark-Auflösung
│  └─ RelinkCoordinator.swift          "Neu verknüpfen"-Dialog-Logik
├─ Video/
│  ├─ PlayerEngine.swift               Transport, Seek, Rate
│  ├─ AssetProbe.swift                 Laden von Dauer, Framerate, Auflösung
│  ├─ VFRProbe.swift                   Erkennung variabler Framerate
│  └─ ThumbnailService.swift           AVAssetImageGenerator, Cache
├─ Tagging/
│  ├─ TagPanelDocument.swift           JSON-Format für Panel-Austausch
│  ├─ HotkeyRouter.swift               NSEvent-Monitor, Konfliktprüfung
│  └─ TaggingSession.swift             offene Instances, Lead/Lag, Toggle
├─ Timeline/
│  ├─ TimelineView.swift               NSView-Subklasse
│  ├─ TimelineLayerPool.swift          CALayer-Recycling
│  ├─ TimelineGeometry.swift           Frame ↔ Pixel, Zoom, Sichtfenster
│  └─ TimelineInteraction.swift        Trim, Drag, Hit-Testing
├─ Interop/
│  ├─ SportsXMLParser.swift  SportsXMLWriter.swift
│  ├─ CSVExporter.swift  DashboardJSONExporter.swift    (Phase 2)
├─ UI/
│  ├─ MainWindowView.swift  VideoSurfaceView.swift  TransportBar.swift
│  ├─ TagPanelView.swift  InstanceListView.swift  RelinkSheet.swift
├─ Resources/
│  ├─ Localizable.xcstrings            von Beginn an, deutsch als Quellsprache
│  ├─ Assets.xcassets
│  └─ DefaultPanels/Feldhockey.hvapanel.json
└─ Tests/
   ├─ FrameClockTests.swift            reine Arithmetik, kein Video nötig
   ├─ SchemaSerializationTests.swift
   ├─ PlayerEngineTests.swift          gegen generiertes Testvideo
   ├─ SportsXMLTests.swift
   └─ Fixtures/                        Testvideo-Generator, XML-Beispiele
```

Ein App-Target plus **ein lokales Swift-Package `HockeyCore`**, das die
Schicht `Model` enthält. Alles andere liegt als Ordner im App-Target; der
Modulschnitt aus 1.2 wird dort durch Zugriffsmodifikatoren durchgesetzt, nicht
durch Target-Grenzen. Mehrere Targets kosten bei diesem Umfang mehr Build- und
Konfigurationsaufwand, als sie an Disziplin einbringen.

Die eine Ausnahme ist begründet: `HockeyCore` hängt nur an Foundation und
CoreMedia. Als eigenständiges Package läuft `swift test` im Terminal, ohne
Xcode-Projekt, ohne UI, ohne Videodatei. Damit ist die Frame-Arithmetik — der
Teil, an dem die gesamte Frame-Genauigkeit aus §6 entschieden wird — vom ersten
Tag an überprüfbar und bleibt es auch in einer CI ohne UI-Test-Infrastruktur.
Eine externe Abhängigkeit ist das nicht; das Package liegt im Repository.

```
hockey-video-analyser/
├─ HockeyCore/                       lokales Package, "swift test"-fähig
│  ├─ Package.swift
│  ├─ Sources/HockeyCore/            FrameClock, später die @Model-Typen
│  └─ Tests/HockeyCoreTests/
├─ App/                              Quellen des App-Targets + Shared.xcconfig
├─ Scripts/check-environment.sh
└─ HockeyVideoAnalyser.xcodeproj     wird lokal in Xcode angelegt, siehe SETUP.md
```

## 1.5 Build-Einstellungen

Kern dessen, was in der `.xcconfig` stehen muss:

```
ARCHS                          = arm64
ONLY_ACTIVE_ARCH               = YES        // nur Debug
MACOSX_DEPLOYMENT_TARGET       = 26.0
SWIFT_VERSION                  = 6.0
SWIFT_STRICT_CONCURRENCY       = complete
SWIFT_TREAT_WARNINGS_AS_ERRORS = YES        // nur Release
ENABLE_HARDENED_RUNTIME        = YES
CODE_SIGN_STYLE                = Manual
ENABLE_APP_SANDBOX             = NO
DEAD_CODE_STRIPPING            = YES
```

`ENABLE_APP_SANDBOX = NO` ist die Konsequenz aus der Distributionsentscheidung.
Sie hat eine erfreuliche Nebenwirkung: Ohne Sandbox sind *security-scoped*
Bookmarks nicht nötig, gewöhnliche `URL.bookmarkData()` reichen. Das vereinfacht
den Videozugriff erheblich. Der Preis: Ein späterer Wechsel in den App Store
erfordert eine Umstellung. Siehe [07](07-offene-entscheidungen.md), Punkt 4.

Zur Signierung: Notarisierung braucht ein Developer-ID-Zertifikat aus einem
kostenpflichtigen Apple-Developer-Account. Ohne das startet die App nur per
Rechtsklick → Öffnen. Die `notarytool`-Skripte lassen sich vorbereiten, das
Zertifikat muss der Verein stellen.

## 1.6 Abhängigkeiten

Keine. Die Stellen, an denen die Versuchung am größten ist, und warum es ohne
geht:

- **XML-Parsing** → `XMLParser` aus Foundation. Ereignisbasiert, unschön, aber
  ausreichend für ein Format dieser Größe und tolerant gegen Unbekanntes, was
  hier ausdrücklich erwünscht ist.
- **XML-Schreiben** → `XMLDocument` aus Foundation, auf macOS vorhanden.
- **CSV** → 40 Zeilen eigener Code. Die einzige echte Fallgrube ist das Quoting
  von Feldern mit Semikolon oder Zeilenumbruch (Freitext-Notizen!).
- **SQLite** → indirekt über SwiftData, nie direkt.

## 1.7 Leistungsbudget

Aus §9 des Briefs, hier als überprüfbare Zahlen. Zielszenario: 3 h 1080p,
500 Instances, 12 Codes.

| Größe | Budget | Messpunkt |
|---|---|---|
| Timeline-Scroll | 120 fps, keine Drops | `CATransaction` ohne implizite Animationen |
| Seek mit Null-Toleranz | < 150 ms | siehe Warnung unten |
| Projekt öffnen bis bedienbar | < 2 s | ohne Thumbnail-Generierung |
| Instance anlegen per Hotkey bis sichtbar | < 50 ms | |
| Autosave | < 100 ms, blockiert die UI nicht | |

**Warnung zum Seek-Budget.** Ein Seek mit `toleranceBefore: .zero,
toleranceAfter: .zero` muss vom vorhergehenden Keyframe bis zum Zielframe
dekodieren. Die Kosten skalieren mit der GOP-Länge der Quelldatei. Bei einem
typischen Vereinsmitschnitt mit 250-Frame-GOP sind 150 ms auf 1080p nicht
haltbar — eher 400 bis 800 ms. Das ist keine Frage der Implementierung, sondern
der Quelldatei. Gegenmittel, falls es auftritt:

1. Zweistufiger Seek: erst grob mit Toleranz (schnell, Vorschau aktualisiert
   sich sofort), dann im Hintergrund exakt nachziehen. Fühlt sich flüssig an,
   ist aber währenddessen nicht frame-genau — beim Trimmen also nicht zulässig.
2. Proxy-Datei anbieten: Remux auf ProRes Proxy oder H.264 mit kurzer GOP. Löst
   das Problem vollständig, kostet Plattenplatz und einmalige Rechenzeit.

Welcher Weg nötig ist, hängt davon ab, woher die Videos kommen. Das ist eine der
offenen Fragen in [07](07-offene-entscheidungen.md), Punkt 1, und sie ist
technisch die folgenreichste von allen.
