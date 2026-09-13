# 03 — Video-Engine und Frame-Genauigkeit

## 3.1 Grundsatz

Frame-Genauigkeit ist keine Eigenschaft, die man einer Player-Schicht nachträglich
anfügt. Sie entsteht daraus, dass es im gesamten Programm **genau eine** Stelle
gibt, die Zeit in Frames umrechnet, und dass diese Stelle ohne Videodatei
testbar ist. Das ist die `FrameClock`.

## 3.2 Die `FrameClock`

### Warum nicht `nominalFrameRate`

Der Brief sagt: beim Öffnen `nominalFrameRate` laden und die Frame-Dauer daraus
ableiten. Das ist der übliche Weg und er ist falsch für die beiden Frameraten,
die im Sportvideo am häufigsten auftreten.

`nominalFrameRate` ist ein `Float`. Für 29,97 fps liefert es `29.97`, was nicht
der tatsächlichen Rate entspricht — die ist exakt 30000/1001 = 29,970029970…

Der Schaden entsteht dabei nicht durch schleichende Drift der Fließkommazahl.
Die bliebe über drei Stunden unter einem Frame und wäre verschmerzbar. Er
entsteht auf dem Rückweg: Aus dem `Float` wieder ein `CMTime` zu machen erzwingt
die Wahl einer Timescale, und die naheliegende Wahl 600 kann 1001/30000 gar
nicht darstellen. `CMTime(seconds: 1.0/29.97, preferredTimescale: 600)` ergibt
20/600 — also glatte 30 fps. Über drei Stunden sind das mehr als zehn Sekunden
Versatz, mehrere hundert Frames. Das Ergebnis ist dann nicht ungenau, sondern
schlicht die falsche Rate.

Wer die richtige Timescale rät, kommt zum richtigen Ergebnis; mit 30000 klappt
es. Genau das ist der Punkt: Man müsste die rationale Form bereits kennen, um
sie aus dem `Float` zurückzugewinnen. `minFrameDuration` liefert sie direkt.

`AVAssetTrack.minFrameDuration` ist dagegen ein `CMTime` — für 29,97 fps
`CMTime(value: 1001, timescale: 30000)`, exakt und ohne jede Rundung. Der
zugehörige Test ist `nominalFrameRateCannotRepresentNTSC` in `HockeyCore`.

### Entwurf

```swift
struct FrameClock: Sendable, Hashable {
    let frameDuration: CMTime      // exakt, aus minFrameDuration
    let duration: CMTime
    let frameCount: Int

    /// Startzeitpunkt des Frames mit diesem Index.
    func time(forFrame index: Int) -> CMTime

    /// Der Frame, der zu diesem Zeitpunkt angezeigt wird (abrunden).
    func frame(containing time: CMTime) -> Int

    /// Der nächstgelegene Frame-Anfang (kaufmännisch runden).
    /// Für Import, Snapping und Trim-Grenzen.
    func frame(nearest time: CMTime) -> Int

    func clamped(_ index: Int) -> Int    // in [0, frameCount)
}
```

`time(forFrame:)` ist `CMTimeMultiply(frameDuration, multiplier: Int32(index))`,
solange `index` in `Int32` passt. Bei 3 h und 60 fps sind das 648 000 Frames —
passt. Für längeres Material muss über `CMTimeMultiplyByRatio` oder direkte
`Int64`-Arithmetik auf `value` gegangen werden; die Implementierung nimmt gleich
den `Int64`-Weg, weil er nichts kostet und die Grenze entfernt.

`frame(containing:)` rechnet die Eingabe zuerst in die Timescale der
`frameDuration` um (`CMTimeConvertScale`, Methode `.roundHalfAwayFromZero`) und
teilt dann ganzzahlig durch `frameDuration.value`. Ein Beispiel bei 29,97 fps:
Frame 3 liegt bei 3003/30000; 3003 / 1001 = 3. Exakt, kein Fließkomma beteiligt.

`frame(nearest:)` macht dasselbe mit Aufrundungsschwelle bei der halben
Frame-Dauer.

**Diese vier Funktionen sind die einzigen im Programm, die Zeit in Frames
umrechnen dürfen.** Jede Sekundenangabe irgendwo anders im Code ist ein Fehler,
außer am XML-Rand.

### Tests ohne Video

Die `FrameClock` hängt nur an CoreMedia. Das macht folgende Tests möglich, ohne
dass eine Videodatei oder ein Player existiert — sie laufen in Millisekunden und
decken die gesamte Fehlerklasse ab:

1. **Roundtrip über alle Frames.** Für jede Rate aus {24, 25, 30, 50, 60,
   30000/1001, 60000/1001, 24000/1001} und eine Dauer von 3 h:
   `frame(containing: time(forFrame: i)) == i` für **jedes** i. Das sind bei
   60 fps 648 000 Prüfungen pro Rate und läuft trotzdem schnell.
2. **Schrittsymmetrie.** Der Testfall aus §10 des Briefs: von Frame 12 345 aus
   1000 Schritte vorwärts, dann 1000 rückwärts, Ergebnis muss exakt 12 345 sein.
   Auf `FrameClock`-Ebene ist das trivial wahr; der Wert des Tests liegt darin,
   dass derselbe Test in Schritt S2 gegen den echten Player wiederholt wird.
3. **Grenzen.** Frame 0, Frame `frameCount - 1`, Zeitpunkte vor 0 und nach
   `duration` werden korrekt geklemmt und lösen keinen Absturz aus.
4. **Halbe Frames.** `frame(nearest:)` bei exakt der halben Frame-Dauer rundet
   in eine definierte Richtung, und zwar immer dieselbe.

## 3.3 Transport

```swift
@MainActor final class PlayerEngine {
    private let player: AVPlayer
    let clock: FrameClock

    private(set) var currentFrame: Int
    private(set) var rate: Double

    func seek(toFrame index: Int) async
    func step(by frames: Int) async
    func play(rate: Double)
    func pause()
}
```

### Seek

```swift
let t = clock.time(forFrame: clock.clamped(index))
await player.seek(to: t, toleranceBefore: .zero, toleranceAfter: .zero)
```

Null-Toleranz ausnahmslos. Nicht "außer beim Scrubben" — beim Scrubben führt es
sonst dazu, dass das Loslassen an einer anderen Position endet als die Anzeige
während des Ziehens, was beim Trimmen unmittelbar schiefgeht.

Aufeinanderfolgende Seeks müssen zusammengefasst werden (Coalescing): Während
ein Seek läuft, wird ein eintreffender neuer nur als "Ziel" gemerkt; ist der
laufende fertig, wird auf das zuletzt gemerkte Ziel gesprungen. Ohne das staut
sich beim Scrubben eine Warteschlange von Seeks auf und die UI hängt Sekunden
hinterher.

### Framegenaues Schrittweiterschalten

`AVPlayerItem.step(byCount:)` existiert und ist verführerisch, aber sein
Verhalten ist bei nicht-Frame-genau indizierten Dateien nicht garantiert.
Stattdessen:

```swift
func step(by frames: Int) async {
    await seek(toFrame: currentFrame + frames)
}
```

Das ist langsamer, aber definiert. Pfeiltasten sind damit exakt ein Frame,
Umschalt+Pfeil ein konfigurierbares Vielfaches.

### J / K / L

- `L` einmal → Rate 1,0; zweimal → 2,0; dreimal → 4,0; viermal → 8,0.
- `K` → Pause, Rate-Zähler zurücksetzen.
- `J` → dasselbe rückwärts.
- Feste Raten 0,25 / 0,5 / 1 / 2 / 4 zusätzlich über eigene Kürzel.

`player.rate` akzeptiert Werte außerhalb von {0, 1}, aber nicht jede Datei
unterstützt jede Rate. Vor dem Setzen prüfen: `canPlayFastForward`,
`canPlaySlowForward`, `canPlayFastReverse`, `canPlayReverse`. Für Zeitlupe
zusätzlich `audioTimePitchAlgorithm = .spectral`, sonst klingt der Ton
unbrauchbar.

### Rückwärtswiedergabe — der wunde Punkt

`canPlayReverse` ist für H.264 in MP4 häufig `false`. Genau das ist das Format,
in dem Vereinsmitschnitte und Handyaufnahmen vorliegen. Damit funktioniert `J`
mit den Bordmitteln oft gar nicht.

Fallback, der implementiert werden muss und nicht optional ist: Rückwärts wird
über einen `CADisplayLink`-getriebenen Timer simuliert, der in der jeweiligen
Geschwindigkeit Frame-Seeks rückwärts ausführt. Bei 1× und langer GOP ist das
ruckelig — deshalb wird beim Rückwärtslauf die Schrittweite an die tatsächlich
erreichte Seek-Dauer angepasst, statt Frames aufzustauen. Lieber sichtbar
gröber als sichtbar hängend.

Ob dieser Fallback in der Praxis überhaupt nötig ist, hängt am Quellmaterial.
Siehe [07](07-offene-entscheidungen.md), Punkt 1.

### Positionsverfolgung

`addPeriodicTimeObserver` mit einem Intervall von einer halben Frame-Dauer.
Der Callback kommt **nicht** auf dem Main Actor an, auch wenn man `.main` als
Queue übergibt — unter Swift 6 strict concurrency muss das explizit überbrückt
werden:

```swift
player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { time in
    MainActor.assumeIsolated {
        self.currentFrame = self.clock.frame(containing: time)
    }
}
```

`assumeIsolated` ist hier korrekt, weil `.main` als Queue übergeben wurde. Wird
die Queue geändert, ist es ein Absturz — der Zusammenhang gehört als Kommentar
an die Stelle.

Beobachter müssen beim Wechsel des `AVPlayerItem` entfernt werden. Ein
vergessener Observer auf einem alten Item hält das Asset am Leben; bei 3-Stunden-
Videos ist das in Minuten sichtbarer Speicherverbrauch.

## 3.4 Standbilder

`AVAssetImageGenerator` mit:

```swift
generator.requestedTimeToleranceBefore = .zero
generator.requestedTimeToleranceAfter  = .zero
generator.appliesPreferredTrackTransform = true
```

Ohne `appliesPreferredTrackTransform` liegen Handyaufnahmen im Ergebnis auf der
Seite, weil die Rotation nur in den Metadaten steht.

Thumbnails für die Instance-Liste werden gestapelt über
`images(for:)` (die `AsyncSequence`-Variante) erzeugt, nicht einzeln — der
Generator kann dann sequenziell dekodieren statt für jedes Bild neu zu suchen.
Ergebnisse landen in `thumbnails/` im Paket und werden dort wiedergefunden.

## 3.5 Variable Framerate

### Erkennung

Zwei Stufen, weil die billige Prüfung die meisten Fälle schon fängt:

1. **Billig, beim Öffnen.** `frameCount` aus `duration / minFrameDuration`
   berechnen und gegen `nominalFrameRate * duration` halten. Weichen die um mehr
   als 0,5 % ab, ist die Datei verdächtig.
2. **Genau, im Hintergrund.** Ein `AVAssetReader` mit
   `AVAssetReaderTrackOutput` liest die ersten 30 Sekunden, sammelt die
   Präsentationszeitstempel und prüft, ob die Abstände konstant sind. Läuft
   nebenher, blockiert nichts.

Ist die Datei VFR, wird beim Import gewarnt — deutlich, mit der konkreten
Aussage, was das bedeutet: Frame-Indizes sind dann keine gleichmäßigen
Zeitschritte mehr, Trimmen bleibt zwar exakt, aber "20 Frames zurück" ist nicht
mehr zuverlässig "0,4 Sekunden zurück".

### Remux auf konstante Framerate

**Korrektur zum Brief:** Eine `AVAssetExportSession` allein hat keinen Parameter
für die Ausgabe-Framerate. Der Weg, der tatsächlich funktioniert, ist eine
`AVMutableVideoComposition`, deren `frameDuration` auf die Zielrate gesetzt
wird; die Export-Session bekommt sie über `videoComposition` mitgegeben. Erst
dadurch werden die Frames neu getaktet.

```swift
let composition = AVMutableVideoComposition(propertiesOf: asset)
composition.frameDuration = CMTime(value: 1, timescale: 50)
export.videoComposition = composition
```

Das ist eine Neukodierung, kein Remux im engeren Sinne — Rechenzeit und ein
Generationsverlust. Deshalb nur als Angebot, nie automatisch, und mit einer
ehrlichen Angabe der zu erwartenden Dauer.

Als Zielrate wird die gerundete `nominalFrameRate` vorgeschlagen, mindestens
aber 50 fps, wenn das Material schneller war — Hockey ist schnell genug, dass
25 fps beim Einzelbildschritt spürbar grob wird.

Derselbe Mechanismus löst nebenbei das Seek-Problem aus
[01](01-architektur.md#17-leistungsbudget), wenn beim Export eine kurze GOP
erzwungen wird.

## 3.6 Tests der Engine

Diese brauchen ein Video. Das Video wird im Test **erzeugt**, nicht mitgeliefert:
Ein `AVAssetWriter` schreibt 600 Frames bei 50 fps, in jedes Frame ist seine
eigene Nummer als großer Block einfarbiger Pixel kodiert (binär, nicht als Text —
dann braucht es keine Texterkennung zum Auslesen).

Damit wird prüfbar, was sonst nur behauptet werden kann:

1. **Seek trifft.** Für 200 zufällige Indizes: `seek(toFrame: i)`, Bild über den
   `AVAssetImageGenerator` holen, kodierte Nummer auslesen, muss `i` sein.
2. **Schrittsymmetrie am echten Player.** Der Testfall aus §10: 1000 Schritte
   vorwärts, 1000 zurück, Endposition und angezeigtes Bild müssen exakt
   dem Ausgangsframe entsprechen.
3. **Grenzen.** Seek auf Frame 0 und `frameCount - 1` liefern das erste bzw.
   letzte Bild und nicht etwa einen Fehler.
4. **Seek-Dauer.** Messung über 50 Seeks, Median gegen das 150-ms-Budget aus §9.
   Der Test schlägt nicht fehl, wenn er überschritten wird, sondern gibt die
   Zahl aus — das Budget hängt an der Quelldatei, nicht am Code, und ein rot
   blinkender Test, den niemand beheben kann, wird ignoriert statt gelesen.
5. **VFR-Erkennung.** Ein zweites Testvideo mit absichtlich unregelmäßigen
   Zeitstempeln wird als VFR erkannt, das reguläre nicht.
