# 05 — XML-Interop

## 5.1 Ausgangslage

Der Brief verlangt Import und Export des De-facto-Standardformats, das Nacsport,
SportsCode und Hudl lesen und schreiben, und fordert ausdrücklich, vorher an
einem echten Nacsport-Export zu verifizieren.

**Eine solche Referenzdatei liegt nicht vor.** Das hier beschriebene Format ist
die im Brief genannte Schnittmenge, nichts weiter. Der Parser wird deshalb
bewusst tolerant ausgelegt und die Stellen, an denen Herstellerabweichungen zu
erwarten sind, sind unten einzeln benannt. Sobald ein echter Export vorliegt,
wird er als Fixture in `Tests/Fixtures/` aufgenommen und der Parser dagegen
geprüft — das ist Schritt S10b im [Umsetzungsplan](06-umsetzungsplan.md).

## 5.2 Erwartete Struktur

```xml
<file>
  <ALL_INSTANCES>
    <instance>
      <ID>1</ID>
      <start>124.5</start>
      <end>136.5</end>
      <code>Strafecke</code>
      <label><group>Ergebnis</group><text>Tor</text></label>
      <label><group>Spielerin</group><text>Nr. 7</text></label>
    </instance>
  </ALL_INSTANCES>
  <ROWS>
    <row>
      <code>Strafecke</code>
      <R>217</R><G>79</G><B>61</B>
    </row>
  </ROWS>
</file>
```

## 5.3 Import

`XMLParser` aus Foundation, ereignisbasiert. Kein `XMLDocument` beim Lesen: Bei
einer Saisondatei mit mehreren tausend Instances ist der DOM-Aufbau teuer, und
tolerantes Verhalten lässt sich ereignisbasiert leichter ausdrücken.

### Toleranzregeln

Jede dieser Regeln existiert, weil die entsprechende Abweichung bei mindestens
einem Hersteller real vorkommt oder plausibel ist:

| Fall | Verhalten |
|---|---|
| Unbekanntes Element auf beliebiger Ebene | ignorieren, nicht abbrechen |
| `<end>` fehlt | `end = start + 10 s`, Instance markieren |
| `<end>` < `<start>` | tauschen, Instance markieren |
| `<code>` fehlt oder leer | Code `"Ohne Kategorie"` |
| `<ID>` fehlt oder doppelt | eigene fortlaufende Nummer, Original in `note` |
| `<label>` ohne `<group>` | Gruppe `"Allgemein"` |
| `<label>` ohne `<text>` | überspringen |
| Zahl mit Komma statt Punkt | beide akzeptieren |
| `<ROWS>` fehlt | Farben aus der App-Palette nach Code-Name vergeben |
| Farbwerte außerhalb 0–255 | klemmen |
| Kodierung ohne Deklaration | UTF-8 annehmen, bei Fehlschlag Latin-1 |
| Führendes BOM | überspringen |

"Instance markieren" heißt: Ein Vermerk im `note`-Feld und eine Sammelmeldung am
Ende des Imports mit der Anzahl betroffener Instances. Nicht ein Dialog pro
Instance — bei einem kaputten Export wären das hunderte.

### Der eine Rundungspunkt

Die Datei enthält Sekunden als Dezimalzahl, das Modell speichert Frame-Indizes.
Genau hier, an genau dieser Stelle, wird gerundet:

```swift
let startFrame = clock.frame(nearest: CMTime(seconds: s, preferredTimescale: 600))
```

`frame(nearest:)`, nicht `frame(containing:)` — eine exportierte `124.5` meint
den Frame, der dieser Zeit am nächsten liegt, nicht den davor.

Konsequenz, die dokumentiert und beim Import angezeigt wird: Ein Export-Import-
Zyklus über ein fremdes Werkzeug ist nicht verlustfrei. Bei 50 fps kann eine
Grenze um bis zu einen halben Frame wandern. Das ist dem Format inhärent und
nicht behebbar.

### Videozuordnung — die größte Lücke des Formats

Das Format enthält **keine** Referenz auf eine Videodatei. Ein Projekt mit zwei
Halbzeiten als getrennten Dateien lässt sich damit nicht eindeutig abbilden.

**Festlegung für den Import:** Der Import-Dialog fragt, auf welches Video sich
die Datei bezieht. Enthält das Projekt mehrere Videos, ist das eine Auswahl;
bei genau einem Video entfällt die Frage. Zusätzlich eine Option "Zeiten sind
durchgehend über alle Videos", die die Instances anhand der kumulierten Dauern
auf die Videos verteilt — das ist die Konvention, die Werkzeuge verwenden, die
beide Halbzeiten als eine Datei behandeln.

**Für den Export** entsprechend: je Video eine Datei, Dateiname mit dem
Video-Label als Suffix. Alternativ eine durchgehende Datei mit aufaddierten
Offsets, als Ankreuzoption. Standard ist getrennt, weil es verlustfrei ist.

## 5.4 Export

`XMLDocument` aus Foundation, eingerückt ausgegeben — die Dateien werden in der
Praxis gelesen und per Hand korrigiert.

- Sekunden mit **drei** Nachkommastellen. Zwei reichen bei 50 fps nicht: ein
  Frame ist 20 ms, auf zwei Stellen gerundet kollidieren benachbarte Frames.
- `<ID>` fortlaufend ab 1, nach `startFrame` sortiert.
- `<ROWS>` enthält jeden im Export vorkommenden Code genau einmal, mit der Farbe
  aus `Instance.colorHex`. Bei widersprüchlichen Farben für denselben Code
  gewinnt die häufigste.
- Ein `<free_text>`-Element für `Instance.note`, falls die Notiz nicht leer ist.
  Das Element ist nicht Teil der Schnittmenge; Fremdwerkzeuge, die es nicht
  kennen, überspringen es, und die Alternative wäre, die Notizen zu verlieren.
- Zeichenkodierung UTF-8 mit Deklaration. Umlaute in Codes und Spielerinnennamen
  sind der Normalfall, nicht die Ausnahme.

## 5.5 Tests

1. **Roundtrip innerhalb der App.** 500 Instances exportieren, importieren,
   vergleichen. Frame-Grenzen dürfen um höchstens einen Frame abweichen (siehe
   5.3), alles andere muss identisch sein.
2. **Jede Toleranzregel einzeln.** Für jede Zeile der Tabelle in 5.3 ein
   minimales XML-Fragment und die Prüfung, dass genau das beschriebene Verhalten
   eintritt. Das sind zwölf kleine Tests und sie sind das eigentliche Sicherheitsnetz,
   solange keine echte Referenzdatei existiert.
3. **Fehlerhaftes XML.** Abgeschnittene Datei, nicht geschlossene Tags, leere
   Datei, Binärdatei mit `.xml`-Endung. In allen Fällen eine verständliche
   Fehlermeldung, kein Absturz, kein halb importiertes Projekt — der Import läuft
   in einem eigenen `ModelContext` und wird erst nach vollständigem Erfolg
   übernommen.
4. **Kodierung.** Dieselbe Datei als UTF-8, UTF-8 mit BOM und Latin-1, jeweils
   mit Umlauten in Codes und Labels.
5. **Gegen die echte Referenzdatei** — offen, sobald eine vorliegt.
