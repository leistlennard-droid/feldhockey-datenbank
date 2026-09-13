# 02 — Domänenmodell und Persistenz

## 2.1 Zeit wird als Frame-Index gespeichert

Der Brief fordert in §6: intern immer `CMTime`, niemals `Double`-Sekunden. Das
ist richtig und hier wird es eine Stufe schärfer gefasst.

`CMTime` ist ein Paar aus `value: Int64` und `timescale: Int32`. Zwei `CMTime`
mit unterschiedlicher Timescale können denselben Zeitpunkt meinen. Sobald
irgendwo im Code eine Umrechnung zwischen Timescales passiert — und das passiert,
sobald Import, Export oder eine Composition ins Spiel kommen — ist die Frage
"sind diese beiden Zeitpunkte gleich" nicht mehr trivial beantwortbar. `CMTime`
löst das Double-Problem, aber es ersetzt es durch ein kleineres.

**Festlegung:** Persistiert wird ein `Int`-Frame-Index relativ zum Start des
zugehörigen Videos. Die Umrechnung in `CMTime` passiert ausschließlich über die
`FrameClock` der `VideoSource` (siehe [03](03-video-engine.md)).

Damit gilt:

- Gleichheit von Zeitpunkten ist `Int`-Vergleich. Keine Toleranz, keine
  Epsilon-Fragen.
- Ein getrimmter Instance-Start ist exakt der Frame, den die Nutzerin gesehen
  hat, nicht ein auf 1/600 gerundeter Nachbar.
- Der `anchorFrame` einer `Drawing` relativ zum Instance-Start ist konsistent
  mit allem anderen — im Brief war das ohnehin schon so vorgesehen.
- Die einzige Stelle mit Sekunden ist der XML-Rand. Dort wird an genau einer
  Stelle gerundet, dokumentiert in [05](05-xml-interop.md).

`CMTime` bleibt die Laufzeitrepräsentation für alles, was AVFoundation anfasst.
Es wird nur nicht gespeichert.

## 2.2 Schema

SwiftData, versioniert über `VersionedSchema`. Entwurf der Typen:

```swift
@Model final class Project {
    var id: UUID
    var name: String
    var createdAt: Date
    var modifiedAt: Date
    var sport: String            // "Feldhockey"
    var notes: String
    var schemaNote: String       // Freitext für Formatmigrationen

    @Relationship(deleteRule: .cascade) var videos: [VideoSource]
    @Relationship(deleteRule: .cascade) var panels: [TagPanel]
    @Relationship(deleteRule: .cascade) var instances: [Instance]
    @Relationship(deleteRule: .cascade) var playlists: [Playlist]
    @Relationship(deleteRule: .cascade) var tombstones: [Tombstone]
}

@Model final class VideoSource {
    var id: UUID
    var order: Int
    var label: String            // "1. HZ"
    var bookmark: Data?          // URL.bookmarkData(), NICHT security-scoped
    var lastKnownPath: String    // für die Relink-Meldung
    var fileSize: Int64          // Teil des Fingerabdrucks
    var contentModifiedAt: Date

    // FrameClock, zerlegt in speicherbare Primitive
    var frameDurationValue: Int64
    var frameDurationTimescale: Int32
    var durationValue: Int64
    var durationTimescale: Int32
    var frameCount: Int

    var width: Int
    var height: Int
    var isVariableFrameRate: Bool
    var nominalFrameRate: Double   // nur zur Anzeige, nie zum Rechnen

    var project: Project?
    @Relationship(deleteRule: .cascade, inverse: \Instance.video)
    var instances: [Instance]

    var clock: FrameClock { /* aus den Primitiven zusammengesetzt */ }
}

@Model final class Instance {
    var id: UUID
    var createdAt: Date
    var modifiedAt: Date
    var startFrame: Int
    var endFrame: Int             // exklusiv
    var code: String
    var colorHex: String
    var note: String
    var sortOrder: Int

    // Herkunft, fuer das Zusammenfuehren zweier Staende. Siehe 2.9.
    var authorID: UUID
    var authorName: String

    var video: VideoSource?
    @Relationship(deleteRule: .cascade) var labels: [InstanceLabel]
    @Relationship(deleteRule: .cascade) var drawings: [Drawing]   // Phase 3
}

@Model final class InstanceLabel {
    var id: UUID
    var group: String            // "Spielerin", "Zone", "Ergebnis"
    var text: String             // "Nr. 7", "Kreis", "Tor"
    var instance: Instance?
}

/// Merkt sich, dass ein Objekt geloescht wurde. Ohne das taucht beim
/// Zusammenfuehren wieder auf, was jemand bewusst entfernt hat. Siehe 2.9.
@Model final class Tombstone {
    var objectID: UUID
    var deletedAt: Date
    var authorID: UUID
    var project: Project?
}
```

`TagPanel`, `ButtonGroup`, `TagButton`, `Playlist`, `PlaylistEntry`, `Drawing`
und `Shape` folgen demselben Muster. Für Phase 1 werden `Playlist`, `Drawing`
und `Shape` als leere Typen angelegt und im Schema geführt, aber nicht befüllt —
das erspart eine Schemamigration zwischen Phase 1 und 2.

**Keine Kaderverwaltung.** Entschieden am 13.09.2026: Spielerinnen werden als
freier Label-Text erfasst (`InstanceLabel` mit `group == "Spielerin"`), es gibt
keinen `Athlete`-Typ. Der Preis sind Tippfehler, die beim Auswerten zu
getrennten Kategorien führen — `Nr. 7` und `Nr.7` sind zwei verschiedene Labels.
Gegenmittel ohne Kaderverwaltung: Die Label-Eingabe schlägt bereits im Projekt
vorhandene Texte derselben Gruppe vor und übernimmt sie auf Tastendruck. Das
kostet einen Tag und fängt den Großteil ab.

### Warum `String` statt Relation für `code`

`Instance.code` ist ein `String`, keine Relation auf `TagButton`. Absicht: Ein
importiertes XML bringt Codes mit, für die es keinen Button gibt. Ein Panel darf
geändert werden, ohne dass bestehende Instances ihre Kategorie verlieren. Der
Preis ist, dass Umbenennen eines Codes eine explizite Migrationsaktion über alle
Instances wird statt eines Feldes. Das ist der richtige Preis: Der eine Fall
tritt bei jedem Import auf, der andere selten und bewusst.

`colorHex` wird beim Anlegen aus dem Button kopiert, nicht nachgeschlagen — aus
demselben Grund, und damit die Timeline ohne Panel-Lookup rendern kann.

### Stabile IDs und `modifiedAt`

Jeder Typ trägt eine `UUID` und die zeitlich veränderlichen Typen ein
`modifiedAt`. Für Phase 1 wird beides nicht gebraucht. Es kostet fast nichts und
ist die Voraussetzung dafür, dass Phase 6 (Merge von zwei Tagging-Sitzungen)
später überhaupt implementierbar ist, ohne das Format zu brechen. Nachträglich
eingeführte IDs lösen das Problem nicht mehr, weil die Altdaten keine haben.

### Warum `endFrame` exklusiv ist

Ein Clip von Frame 100 bis 150 exklusiv hat exakt 50 Frames. Bei inklusiver
Zählung sind es 51 und jede Längenberechnung braucht ein `+1`, das
irgendwann irgendwo fehlt. Die Konvention muss an genau einer Stelle stehen und
überall gelten; sie steht hier.

## 2.3 Das `.hva`-Paket

Registriert als exportierter UTI `de.dsc99.hva`, konform zu `com.apple.package`.
Der Finder zeigt es als eine Datei, es ist aber ein Verzeichnis.

```
Spiel-2026-09-20-DSC99-vs-Club.hva/
├─ Info.plist              Formatversion, App-Version, Erstellungsdatum
├─ projekt.store           SQLite (SwiftData)
├─ projekt.store-wal       Write-Ahead-Log
├─ projekt.store-shm
├─ panels/                 exportierte Panel-JSONs, nur Kopien zum Teilen
├─ thumbnails/             Poster je Instance, jederzeit regenerierbar
└─ .lock                   PID + Hostname der schreibenden Instanz
```

`Info.plist` enthält eine `HVAFormatVersion` als `Int`. Sie wird beim Öffnen
gelesen, bevor SwiftData den Store anfasst. Ist sie höher als die der laufenden
App, wird das Projekt nicht geöffnet, sondern es erscheint eine klare Meldung.
Ohne diese Prüfung öffnet eine ältere App-Version ein neueres Projekt und
beschädigt es.

`thumbnails/` ist ausdrücklich Wegwerf-Inhalt. Beim Öffnen eines Projekts ohne
Thumbnails werden sie im Hintergrund nachgezogen, die App ist währenddessen
bedienbar.

`.lock` verhindert, dass zwei Instanzen der App dasselbe Paket öffnen — ein Fall,
der auf einem Vereinsrechner mit einem geteilten Netzlaufwerk realistisch ist und
in SQLite ohne Vorwarnung zu Korruption führen kann.

## 2.4 Videodateien werden referenziert, nie kopiert

Ohne App Sandbox reicht `try url.bookmarkData()`. Kein
`.withSecurityScope`, kein `startAccessingSecurityScopedResource`.

Beim Auflösen (`URL(resolvingBookmarkData:...)`) gibt es drei Ausgänge:

1. **Aufgelöst, `isStale == false`** → normal weiter.
2. **Aufgelöst, `isStale == true`** → Datei wurde verschoben, Bookmark hat sie
   gefunden. Bookmark neu schreiben, weiter. Ohne Nutzerinteraktion.
3. **Nicht auflösbar** → Relink-Dialog.

## 2.5 Relink

Der Relink-Dialog ist kein Randfall, sondern der Normalfall, sobald ein Projekt
auf einen anderen Rechner wandert oder das Video auf einer externen Platte liegt,
die gerade nicht steckt. Er muss gut sein.

Ablauf:

1. Beim Öffnen werden **alle** Videos aufgelöst, bevor das Fenster erscheint.
   Fehlende werden gesammelt, nicht einzeln nacheinander abgefragt.
2. Ein Blatt listet die fehlenden Videos mit `lastKnownPath`, Label und Dauer.
3. Die Nutzerin wählt eine Ersatzdatei. Die App prüft gegen den Fingerabdruck:
   - `frameCount` und `frameDuration` identisch → stiller Austausch.
   - Dauer weicht um weniger als einen Frame ab, `fileSize` unterschiedlich →
     Hinweis, Austausch erlaubt. (Typisch nach einem Remux.)
   - Dauer weicht deutlich ab → deutliche Warnung mit der konkreten Differenz
     und dem Hinweis, dass alle Instances dieses Videos verschoben sein werden.
     Austausch nur nach ausdrücklicher Bestätigung.
4. Wird eine Datei in demselben Ordner gefunden, in dem eine andere fehlende
   Datei gerade neu verknüpft wurde, wird sie automatisch vorgeschlagen. Der
   häufigste Fall ist "der ganze Ordner ist umgezogen", und der darf nicht
   zweimal denselben Dialog kosten.
5. Das Projekt ist auch **ohne** Relink zu öffnen. Timeline, Instance-Liste und
   XML-Export funktionieren ohne Videodatei. Nur die Wiedergabe fehlt. Ein
   Projekt darf nie an einer fehlenden Videodatei scheitern.

## 2.6 Persistenzarchitektur: kein `NSDocument`

Der Brief spricht von einem Dokumentpaket, was naheliegend zu `NSDocument` oder
SwiftUIs `DocumentGroup` führt. Beides ist hier die falsche Wahl.

`NSDocument` und `DocumentGroup` bauen auf einem Modell auf, in dem ein Dokument
im Speicher gehalten und bei "Sichern" als Ganzes geschrieben wird. SwiftData
arbeitet gegensätzlich: Es schreibt inkrementell in SQLite, sobald `save()`
aufgerufen wird, und es gibt keinen sinnvollen Begriff von "das Dokument im
Speicher". "Sichern unter" müsste den Store kopieren, "Änderungen verwerfen"
wäre ohne einen zweiten Kontext gar nicht darstellbar. Die beiden Modelle
gegeneinander zu zwingen kostet viel Code für ein Verhalten, das niemand
gefordert hat.

**Festlegung:** Ein `@MainActor final class ProjectStore` besitzt den
`ModelContainer` und kennt den Paketpfad. Öffnen, Anlegen und Schließen laufen
über ihn. Die Menüpunkte lauten "Öffnen", "Neu", "Duplizieren" und "Im Finder
zeigen" — kein "Sichern", weil es nichts zu sichern gibt.

### Autosave und Crash-Recovery

Der Brief fordert Autosave alle 30 Sekunden plus Crash-Recovery. Mit SQLite im
WAL-Modus ist die Crash-Recovery bereits gelöst, und zwar stärker als jedes
selbstgebaute Journal: Ein `save()` ist atomar, ein Absturz danach verliert
nichts, ein Absturz mittendrin rollt sauber zurück.

Konkret:

- `context.save()` **sofort** nach jeder strukturellen Änderung: Instance
  angelegt, gelöscht, getrimmt, Label gesetzt, Panel geändert. Das sind die
  teuren Verluste, und sie sind selten genug, dass sofortiges Schreiben
  bezahlbar ist.
- `context.save()` **nach 2 s Ruhe** bei Änderungen, die in Serie auftreten:
  ein Trim-Drag erzeugt Dutzende Zwischenzustände, davon soll nur der Endzustand
  geschrieben werden. Wird beim Loslassen der Maus ohnehin ausgelöst.
- **Alle 30 s** ein `save()` als Sicherheitsnetz, wie im Brief gefordert.
- `save()` bei Fensterverlust und beim Beenden.

Ein Absturz mitten im Tagging kostet damit höchstens die eine Instance, die
gerade offen ist — und die hat noch kein Ende.

**Was hier nicht ausreicht:** SwiftDatas Autosave-Verhalten des `mainContext`
allein. Es ist nicht dokumentiert genug, um sich auf seine Zeitpunkte zu
verlassen. Die Speicherpunkte oben werden explizit ausgelöst.

### Undo

`UndoManager`, an das Fenster gehängt, mit typisierten Operationen statt
SwiftDatas eingebautem Undo-Support. Grund: Die Timeline manipuliert während
eines Drags fortlaufend Werte; was als *eine* Undo-Einheit gilt, muss die
Interaktion bestimmen, nicht der Kontext. Ein Trim-Drag ist ein Undo-Schritt,
egal wie viele Zwischenwerte er erzeugt hat.

## 2.7 Schemamigration

`SchemaV1` als `VersionedSchema` von Anfang an, auch wenn es nur eine Version
gibt. Ein `SchemaMigrationPlan` mit leerer Stufenliste. Das kostet beim Anlegen
zwanzig Zeilen und ist der Unterschied zwischen einer geordneten Migration und
einem Datenverlust, wenn in Phase 3 `Drawing` echte Felder bekommt.

Die in 2.2 erwähnte Vorab-Anlage der Phase-2/3-Typen gehört zu derselben
Überlegung: Typen hinzuzufügen ist eine Migration, Felder zu bereits leeren
Typen hinzuzufügen ebenfalls — aber die zweite ist deutlich harmloser.

## 2.8 Tests

Ohne Mac nicht ausführbar, deshalb hier als Spezifikation:

1. **Roundtrip** — Projekt mit 3 Videos, 500 Instances, 1200 Labels anlegen,
   speichern, Container schließen, neu öffnen, alles vergleichen. Feld für Feld,
   nicht nur die Anzahl.
2. **Cascade** — Video löschen entfernt seine Instances und deren Labels, lässt
   aber Instances anderer Videos unberührt.
3. **`FrameClock`-Rekonstruktion** — die aus den Primitiven zusammengesetzte
   Clock ist identisch mit der ursprünglichen, für 24, 25, 30, 50, 59,94 und
   29,97 fps.
4. **Formatversion** — ein Paket mit `HVAFormatVersion` = aktuell + 1 wird
   abgelehnt, ohne den Store zu berühren.
5. **Relink-Fingerabdruck** — die drei Fälle aus 2.5 lösen die richtige
   Entscheidung aus.

## 2.9 Zusammenführen zweier Tagging-Stände

Entschieden am 13.09.2026: Mehrere Trainer taggen dasselbe Spiel, jeder in
seiner eigenen Kopie, und die Stände werden **über den Austausch der
Projektdateien** zusammengeführt. Kein gemeinsames Netzlaufwerk — SQLite über
SMB oder einen Cloud-Ordner ist eine bekannte Quelle stiller
Datenbankkorruption, und das Risiko steht in keinem Verhältnis zum Komfort.

Damit rückt der Merge aus Phase 6 des Briefs nach vorn. Das Schema muss ihn ab
sofort tragen, weil sich drei der vier Voraussetzungen nachträglich nicht mehr
herstellen lassen.

### Die vier Voraussetzungen

1. **Stabile IDs.** `UUID` auf jedem Objekt, vergeben beim Anlegen, nie
   verändert. War ohnehin vorgesehen.
2. **Änderungszeitstempel.** `modifiedAt`, gesetzt bei jeder Änderung. War
   ebenfalls vorgesehen.
3. **Herkunft.** `authorID` und `authorName` auf jeder `Instance`. Die
   `authorID` ist eine UUID pro Installation, einmalig erzeugt und in den
   Voreinstellungen abgelegt; der Name ist frei wählbar und dient nur der
   Anzeige. Damit lässt sich nach dem Zusammenführen filtern, wer was getaggt
   hat — was mindestens so nützlich ist wie der Merge selbst.
4. **Grabsteine.** Der Punkt, der nachträglich nicht zu retten ist. Löscht
   Trainer A eine Fehl-Instance und führt danach den Stand von Trainer B ein,
   der sie noch hat, kommt sie ohne Grabstein zurück. Und zwar jedes Mal
   aufs Neue, bei jedem weiteren Merge. `Tombstone` hält `objectID`,
   `deletedAt` und `authorID`.

Ein eigener Typ statt eines `deletedAt` auf `Instance`: Gelöschte Instances sind
dann wirklich gelöscht, und keine Abfrage im Rest des Programms muss daran
denken, sie auszufiltern. Nur der Merge liest die Grabsteine.

### Zusammenführungsregeln

Der Merge läuft über eine `Instance`-Liste, verglichen nach `UUID`:

| Fall | Regel |
|---|---|
| Nur in A | übernehmen |
| Nur in B | übernehmen |
| In beiden, gleiches `modifiedAt` | nichts zu tun |
| In beiden, unterschiedlich | der jüngere `modifiedAt` gewinnt, vollständig |
| In A, Grabstein in B (jünger) | löschen |
| In A, Grabstein in B (älter als `modifiedAt`) | behalten — A hat sie nach der Löschung bearbeitet |
| Labels derselben Instance | **Vereinigung**, nicht letzter Schreiber |

Die Ausnahme bei den Labels ist Absicht. Labels sind Deskriptoren, keine
Zustände: Wenn A „Nr. 7" und B „Tor" an dieselbe Instance gehängt hat, sind
beide richtig und die Instance gehört zu beidem. Ein letzter-Schreiber-gewinnt
würde hier Arbeit vernichten statt Konflikte zu lösen. Doppelte Labels
derselben Gruppe und desselben Textes werden dabei entfaltet.

**Panels werden nicht zusammengeführt.** Das Zielprojekt behält seine eigenen.
Ein Merge von Button-Matrizen wäre schwer nachvollziehbar und der Nutzen gering
— Panels werden ohnehin über `.hvapanel` ausgetauscht.

**Videos werden nicht zusammengeführt.** Stimmen die Videos beider Projekte
nicht in `frameCount` und `frameDuration` überein, bricht der Merge mit einer
klaren Meldung ab. Zwei unterschiedlich lange Fassungen desselben Spiels
zusammenzuführen ergibt Instances an falschen Stellen, und das wäre stiller
Schaden.

### Bedienung

Menü „Projekt zusammenführen…", Auswahl der fremden `.hva`-Datei, dann eine
Vorschau: wie viele Instances kommen dazu, wie viele werden ersetzt, wie viele
gelöscht, aufgeschlüsselt nach Autor. Erst danach wird geschrieben. Vorher legt
die App eine Sicherungskopie des Zielprojekts neben das Original — der Merge ist
die einzige Operation im Programm, die viel Arbeit auf einmal verändern kann,
und ein Rückweg ohne Zeitmaschine ist es wert.

Das Ganze ist Schritt **S11** im [Umsetzungsplan](06-umsetzungsplan.md) und
verlängert Phase 1 um schätzungsweise drei bis vier Tage.
