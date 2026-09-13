# 06 — Umsetzungsplan Phase 1

Ziel von Phase 1 laut Brief: Projekt anlegen, Video laden, Tag-Panel
konfigurieren, per Tastatur taggen, Timeline mit Trimmen, Instance-Liste,
XML-Import/-Export, Speichern und Laden. Kein Zeichnen, keine Playlists. Ab
diesem Stand ist die App für ein echtes Spiel benutzbar.

Zwei Abweichungen vom Brief, entschieden am 13.09.2026 und in
[07](07-offene-entscheidungen.md) begründet: Das Zusammenführen zweier
Tagging-Stände wird aus Phase 6 vorgezogen (S11), und eine Kaderverwaltung
entfällt ersatzlos.

Regel aus §10, die durchgehend gilt: **nach jedem Schritt ein lauffähiger
Build.** Keine zwei halbfertigen Schritte parallel.

Die Reihenfolge folgt dem Brief, mit einer Umstellung: `FrameClock` kommt vor
dem Domänenmodell, nicht danach. Begründung in S1.

---

## S0 — Projektskelett

> **Vorbereitet.** `App/HockeyVideoAnalyserApp.swift`, `App/ContentView.swift`
> und `App/Shared.xcconfig` liegen bereit. Es fehlt nur das Anlegen des
> `.xcodeproj` in Xcode — Anleitung in [SETUP.md](../SETUP.md), Schritt 3.

Xcode-Projekt, ein Target, Einstellungen aus [01](01-architektur.md#15-build-einstellungen).
Leeres Fenster, das startet. Ordnerstruktur aus 1.4 angelegt, leer.
`Localizable.xcstrings` existiert. Ein Testtarget mit einem Test, der besteht.

Zusätzlich ein CI-Workflow auf einem macOS-Runner, der `xcodebuild build` und
`xcodebuild test` ausführt. Der kostet zwanzig Minuten Einrichtung und ist ab
S1 das, was jede Behauptung in diesem Dokument überprüfbar macht.

**Fertig, wenn:** App startet, zeigt ein leeres Fenster, CI ist grün.

---

## S1 — `FrameClock`

> **Vorbereitet, noch nicht verifiziert.** Implementierung und Tests liegen in
> `HockeyCore/`. `./Scripts/check-environment.sh` lässt sie laufen. Das ist der
> erste Punkt am Mac, an dem sich zeigt, ob der Entwurf trägt.

Nur `HockeyCore/Sources/HockeyCore/FrameClock.swift` und
`HockeyCore/Tests/HockeyCoreTests/FrameClockTests.swift`. Kein AVFoundation,
keine UI, kein SwiftData.

Der Schritt steht vor dem Domänenmodell, weil das Modell Frame-Indizes speichert
und die Umrechnung mitbringen muss. Umgekehrt hätte man ein Modell, dessen
Zeitsemantik erst später festgelegt wird — und das ist genau die Reihenfolge, in
der die Rundungsfehler entstehen, die §6 des Briefs verhindern will.

Tests wie in [03](03-video-engine.md#tests-ohne-video): Roundtrip über alle
Frames für acht Frameraten, Schrittsymmetrie, Grenzen, Halbframes.

**Fertig, wenn:** Alle `FrameClock`-Tests bestehen, insbesondere der
Vollroundtrip bei 30000/1001 über 3 Stunden.

---

## S2 — Video-Engine

`AssetProbe`, `PlayerEngine`, `VFRProbe`, `ThumbnailService`. Dazu der
Testvideo-Generator aus [03](03-video-engine.md#36-tests-der-engine).

Ein provisorisches Fenster mit Videofläche, Play/Pause und Frame-Schritt. Bewusst
hässlich — die Engine wird isoliert geprüft, bevor UI darum wächst, genau wie
§10 es vorgibt.

**Fertig, wenn:**
- Seek auf 200 zufällige Frames liefert nachweislich das richtige Bild.
- 1000 Schritte vorwärts und 1000 zurück enden exakt am Ausgangsframe.
- J/K/L und Pfeiltasten funktionieren.
- Der Rückwärts-Fallback greift, wenn `canPlayReverse == false`.
- Die Seek-Dauer ist gemessen und die Zahl steht im Testprotokoll.

---

## S3 — Domänenmodell

Schema aus [02](02-domaenenmodell.md#22-schema) als `SchemaV1`, inklusive der
für Phase 2/3 leer angelegten Typen. Serialisierungstests aus 2.8.

Noch keine UI, noch kein Paket — der Container läuft im Test gegen eine
temporäre Datei.

**Fertig, wenn:** Roundtrip mit 500 Instances und 1200 Labels ist feldweise
identisch, Cascade-Löschung stimmt, `FrameClock` überlebt die Persistenz für
alle acht Frameraten.

---

## S4 — Projekt-Paket und Persistenz

`ProjectStore`, `PackageLayout`, `VideoBookmark`, `RelinkCoordinator`. UTI
`de.dsc99.hva` registriert. Menü "Neu", "Öffnen", "Zuletzt benutzt". Autosave
nach den Regeln aus 2.6. `.lock`-Datei. Formatversionsprüfung.

Der Relink-Dialog gehört **in diesen Schritt**, nicht ans Ende. Er wird sonst
erst dann gebaut, wenn er das erste Mal weh tut, und das ist im Zweifel abends
vor der Videositzung.

**Fertig, wenn:**
- Projekt anlegen, Video hinzufügen, schließen, öffnen — Video spielt wieder.
- Video umbenennen und verschieben → Relink-Dialog, danach spielt es wieder.
- Video von Platte nehmen → Projekt öffnet trotzdem, Timeline ist bedienbar.
- Absturz mitten im Tagging (per `kill -9` im Test) verliert höchstens die
  gerade offene Instance.
- Zweites Öffnen desselben Pakets wird abgelehnt.

---

## S5 — Tag-Panel und Hotkey-Router

Panel-Modell, Panel-Editor, `HotkeyRouter`, `.hvapanel`-Import/-Export,
Standard-Panel Feldhockey. Noch keine Instance-Erzeugung.

**Fertig, wenn:**
- Panel anlegen, Buttons setzen, Kürzel vergeben, Konflikte werden gemeldet.
- Panel exportieren, in ein anderes Projekt importieren, identisch.
- Ein Kürzel, das in ein fokussiertes Textfeld getippt wird, landet dort und
  löst nichts aus.
- Gedrückt gehaltenes Kürzel löst genau einmal aus.

---

## S6 — Hauptfenster und Tagging

Layout aus [04](04-ui.md#41-fensteraufbau). `TaggingSession` mit Lead/Lag,
Toggle, der Label-Zuordnungsregel aus 4.3. Instances erscheinen in einer
schlichten Liste — die Timeline kommt erst in S7.

Dazu die Vorschlagsliste für Label-Texte: Da es keine Kaderverwaltung gibt und
Spielerinnen als freier Text erfasst werden, schlägt die Eingabe bereits im
Projekt vorhandene Texte derselben Gruppe vor und übernimmt sie auf Tastendruck.
Ohne das werden aus `Nr. 7` und `Nr.7` zwei Kategorien, und die Auswertung in
Phase 4 zerfällt.

**Fertig, wenn:** Ein Spiel lässt sich vollständig ohne Maus taggen. Überlappende
offene Codes funktionieren. Labels landen nach der festgelegten Regel.
`⎋` verwirft eine offene Instance. Die Vorschlagsliste verhindert Dubletten
durch Tippfehler.

---

## S7 — Timeline

`TimelineView` mit allem aus [04](04-ui.md#44-timeline): Spuren, Blöcke, Zoom,
Auswahl, Verschieben, Trimmen, Playhead, Ausrichten auf Playhead. Undo über
`UndoManager`.

**Fertig, wenn:**
- 500 Instances scrollen ohne sichtbares Ruckeln (mit Instruments belegt, nicht
  nach Gefühl).
- Trimmen ist frame-genau und der Player zeigt währenddessen den Grenzframe.
- Ein Trim-Drag ist genau ein Undo-Schritt.
- Zoom von Gesamtspiel bis Einzelframe, verankert an der Mausposition.
- Blockkanten sind auf Retina scharf.

---

## S8 — Instance-Liste

`Table`, sortierbar nach Zeit, Code, Dauer. Filter nach Code, Label-Gruppe,
Label-Text, Freitext. Auswahl ist mit der Timeline gekoppelt, in beide
Richtungen. Notizfeld. Mehrfachauswahl, Löschen, Label auf Auswahl anwenden.
Thumbnails.

**Fertig, wenn:** Auswahl springt in beiden Richtungen, Filter greifen
kombiniert, Löschen von 50 Instances ist ein Undo-Schritt.

---

## S9 — XML-Import und -Export

`SportsXMLParser`, `SportsXMLWriter`, die zwölf Toleranztests aus
[05](05-xml-interop.md#55-tests), Import-Dialog mit Videozuordnung.

**Fertig, wenn:** Roundtrip innerhalb der App verliert nichts außer der in 5.3
dokumentierten halben Frame-Grenze. Alle Toleranzregeln greifen. Kaputte Dateien
erzeugen eine Meldung und kein halb importiertes Projekt.

---

## S9b — Verifikation gegen einen echten Export

**Entfällt vorerst.** Am 13.09.2026 festgestellt: Es gibt keinen Zugang zu
Nacsport, MyVideoAnalyser, SportsCode oder Hudl, aus dem sich ein Export ziehen
ließe. Der XML-Teil bleibt damit gegen die Schnittmenge gebaut und durch die
zwölf Regeltests abgesichert, aber gegen kein Fremdwerkzeug verifiziert. Das
gehört so in die Freigabemeldung.

Sobald doch eine echte Nacsport-, SportsCode- oder Hudl-Datei auftaucht: als Fixture
aufnehmen, Parser dagegen laufen lassen, Abweichungen zur Schnittmenge in
[05](05-xml-interop.md) dokumentieren und den Parser anpassen. Zusätzlich eine
von dieser App erzeugte Datei im Fremdwerkzeug öffnen — der Rückweg ist der, der
in der Praxis zählt.

Bis dahin gilt Phase 1 als funktional vollständig, aber im XML-Teil unverifiziert.
Das gehört so in die Freigabemeldung an die Nutzerinnen.

---

## S11 — Zusammenführen zweier Stände

Entschieden am 13.09.2026 und damit aus Phase 6 nach vorn gezogen: Mehrere
Trainer taggen dasselbe Spiel und tauschen die Projektdateien aus. Regeln und
Begründung in [02, Abschnitt 2.9](02-domaenenmodell.md#29-zusammenführen-zweier-tagging-stände).

Menü „Projekt zusammenführen…", Vorschau vor dem Schreiben, Sicherungskopie des
Zielprojekts, Filter nach Autor in der Instance-Liste.

Das Schema trägt den Merge schon ab S3 — `authorID`, `modifiedAt` und
`Tombstone` sind dort angelegt. Dieser Schritt baut nur die Logik und die
Bedienoberfläche darauf.

**Fertig, wenn:**
- Zwei Stände desselben Spiels mit überlappenden und abweichenden Instances
  werden korrekt vereinigt.
- Eine in A gelöschte Instance kommt durch einen Merge mit B **nicht** zurück,
  auch nicht beim zweiten und dritten Merge.
- Labels beider Seiten an derselben Instance werden vereinigt, nicht ersetzt.
- Videos mit abweichender Länge lassen den Merge mit klarer Meldung abbrechen.
- Der Merge ist als Ganzes ein Undo-Schritt, und die Sicherungskopie liegt da.

---

## S10 — Härtung und Abschluss

- Vollständiger Durchlauf mit echtem Material: 3 h 1080p, 500 Instances.
  Leistungsbudget aus [01](01-architektur.md#17-leistungsbudget) messen und die
  Zahlen aufschreiben.
- Alle Strings im Katalog, keine fest verdrahteten Texte mehr.
- Fehlerwege durchgehen: fehlendes Video, kaputtes Paket, volle Platte, VFR-Datei,
  Video ohne Tonspur, hochkant aufgenommenes Handyvideo.
- Menüleiste aufräumen, Hilfe-Menü, Über-Fenster.
- Signieren, notarisieren, DMG bauen.

**Fertig, wenn:** Ein echtes Spiel ist damit von Anfang bis Ende getaggt worden
und die DMG läuft auf einem zweiten Mac, auf dem nie Xcode installiert war.

---

## Reihenfolge auf einen Blick

```
S0  Skelett + CI                    ── vorbereitet, .xcodeproj fehlt
S1  FrameClock                      ── vorbereitet, "swift test" steht aus
S2  Video-Engine                    ── testbar ohne UI
S3  Domänenmodell                   ── testbar ohne UI
S4  Paket, Autosave, Relink         ── erste echte App
S5  Tag-Panel + Hotkeys
S6  Tagging                         ── ab hier fachlich benutzbar
S7  Timeline
S8  Instance-Liste
S9  XML                             ── Phase 1 funktional vollständig
S9b Verifikation gegen Referenz     ── entfällt, keine Referenzdatei verfügbar
S11 Zusammenführen zweier Stände    ── aus Phase 6 vorgezogen
S10 Härtung + DMG                   ── Phase 1 abgeschlossen
```

S1 bis S3 sind vollständig testbar, ohne dass ein Mensch etwas anklickt. Das ist
der Teil, in dem die Frame-Genauigkeit entschieden wird, und es ist kein Zufall,
dass er ganz vorn steht.
