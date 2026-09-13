# 07 — Offene Entscheidungen

Reihenfolge nach Dringlichkeit, nicht nach der Nummerierung im Brief. Zu jedem
Punkt steht, was passiert, wenn er unbeantwortet bleibt — die Arbeit hängt an
keinem davon fest, aber einige machen später Umbau nötig.

---

## 1. Videoquelle im Verein — technisch der folgenreichste Punkt

*(§11 des Briefs, vierter Spiegelstrich)*

Woher kommt das Material? Handy, feste Kamera, oder ein Vereinssystem wie Veo,
Spiideo oder Staige?

Daran hängt mehr als der Brief vermuten lässt:

- **Variable Framerate.** Bei Handyaufnahmen der Normalfall, bei
  Kamerasystemen selten. Ist es der Normalfall, muss der Remux-Weg aus
  [03](03-video-engine.md#remux-auf-konstante-framerate) bequem und schnell sein
  statt ein Warnhinweis mit Notausgang.
- **GOP-Länge und damit die Seek-Dauer.** Das 150-ms-Budget aus §9 ist bei langer
  GOP nicht einzuhalten, egal wie gut der Code ist. Bei einem Vereinssystem, das
  für Streaming kodiert, sind GOPs von 250 Frames üblich. Dann braucht Phase 1
  entweder den zweistufigen Seek oder eine Proxy-Erzeugung — beides Arbeit, die
  jetzt eingeplant werden kann oder später eingeschoben werden muss.
- **Rückwärtswiedergabe.** `canPlayReverse` ist bei H.264 in MP4 meist `false`.
  Bei ProRes oder DNx wäre es kein Thema.

**Ohne Antwort:** Es wird defensiv gebaut — VFR-Erkennung, Remux-Angebot,
Rückwärts-Fallback, zweistufiger Seek. Das ist der sichere Weg und kostet
schätzungsweise eine Woche, die bei gutmütigem Material nicht nötig gewesen wäre.

Hilfreich wäre schlicht eine echte Videodatei aus dem Verein. Daraus lässt sich
alles oben genannte in zehn Minuten ablesen.

---

## 2. Referenzdatei für XML

Ein echter Export aus Nacsport, SportsCode oder Hudl. Ohne den bleibt S9b im
[Umsetzungsplan](06-umsetzungsplan.md) blockiert und der XML-Teil von Phase 1
unverifiziert.

**Ohne Antwort:** Parser tolerant gegen die Schnittmenge, zwölf Regeltests, und
ein ehrlicher Hinweis in der Freigabemeldung, dass der Austausch mit
Fremdwerkzeugen nicht geprüft ist.

---

## 3. Verhältnis zum DSC99-Dashboard

*(§11, dritter Spiegelstrich)*

Der Brief nennt einen JSON-Export "genau das Schema, das dort schon in Supabase
liegt". Dieses Schema liegt hier nicht vor.

Für Phase 2 ist das eine reine Exportfrage. Für **Phase 1** ist es keine reine
Exportfrage, und deshalb steht der Punkt hier: Wenn die Video-IDs des Dashboards
später mit den Videos der App zusammenpassen sollen, braucht `VideoSource` ein
Feld für die externe ID. Nachträglich ist das eine Schemamigration plus ein
manueller Zuordnungsschritt für alle bestehenden Projekte.

**Empfehlung:** `VideoSource.externalID: String?` jetzt mit anlegen, leer lassen.
Kosten: eine Zeile. Ersparnis, falls es gebraucht wird: eine Migration und viel
Handarbeit.

Zweite Frage, die davon abhängt: Exportiert die App nur JSON, oder schreibt sie
direkt gegen Supabase und lädt Clips nach YouTube? Direktes Schreiben bedeutet
Zugangsdaten in einer Desktop-App, Netzwerk-Fehlerbehandlung und eine
Abhängigkeit vom Dashboard-Schema. **Empfehlung: JSON-Export.** Das Dashboard
importiert. Die Trennung hält beide Seiten unabhängig änderbar.

---

## 4. App Store später?

Der Brief legt Developer ID plus DMG fest und begründet es mit dem Dateizugriff.
Das ist richtig und der Plan folgt dem. Die Frage ist nur, ob der App Store
dauerhaft ausgeschlossen ist.

Falls nicht, sollte der Videozugriff von Beginn an über *security-scoped*
Bookmarks laufen. Das ist etwas umständlicher (`startAccessingSecurityScopedResource`
/ `stopAccessing…` sauber paaren, sonst leckt das Prozess-Handles), aber es
nachträglich einzuziehen bedeutet, dass jedes bestehende Projekt seine
Videoverknüpfungen verliert und neu verknüpft werden muss.

**Empfehlung:** Bei der Entscheidung des Briefs bleiben, gewöhnliche Bookmarks.
Aber die Bookmark-Erzeugung und -Auflösung an genau einer Stelle kapseln
(`VideoBookmark`), damit die Umstellung eine Datei betrifft und nicht zwanzig.

---

## 5. Mehrbenutzer

*(§11, erster Spiegelstrich)*

Bleibt es bei einem Analysten pro Projekt, oder sollen mehrere Trainer dasselbe
Spiel taggen und zusammenführen?

Für Phase 1 ändert die Antwort nichts am Funktionsumfang. Sie ändert aber, ob
Phase 6 überhaupt implementierbar ist: Ein Merge braucht stabile IDs und
Änderungszeitstempel auf jedem Objekt. Werden die erst später eingeführt, haben
alle bis dahin entstandenen Projekte keine, und der Merge kann sie nicht
nachträglich erfinden.

**Umgesetzt, ohne auf die Antwort zu warten:** `UUID` und `modifiedAt` auf allen
veränderlichen Typen, siehe [02](02-domaenenmodell.md#stabile-ids-und-modifiedat).
Kosten praktisch null.

---

## 6. Fachliche Vorgaben fürs Standard-Panel

Für `Resources/DefaultPanels/Feldhockey.hvapanel.json`:

- Welche Codes? Vorschlag: Strafecke, 7m, Torschuss, Tor, Ballverlust,
  Balleroberung, Pressing, Einwurf, Freischlag, Auslöser.
- Welche Label-Gruppen? Vorschlag: Spielerin, Zone (Viertel / Kreis /
  Mittelfeld / eigenes Drittel), Ergebnis (Tor / Ecke / Ballverlust / neutral),
  Standard (Strafecke / 7m / Einwurf / Freischlag).
- Welche Lead/Lag-Werte werden heute in der Praxis benutzt? Der Brief nennt 5/3
  als Beispiel. Für eine Strafecke ist ein Lag von 3 s zu kurz — der Vorschlag
  oben setzt dort 5/8.
- Toggle oder fester Lag als Standard? **Empfehlung:** fester Lag als Standard,
  pro Button umschaltbar. Toggle ist beim Live-Tagging fehleranfälliger, weil ein
  vergessener zweiter Druck die Instance offen lässt.

**Ohne Antwort:** Das Panel oben wird als Vorschlag ausgeliefert und ist ohnehin
in der App vollständig änderbar. Der Aufwand, es anzupassen, ist gering — anders
als bei den Punkten 1 bis 5.

---

## 7. Kaderdaten

Sollen Spielerinnen aus dem bestehenden Bestand im Repository
`feldhockey-datenbank` importierbar sein, oder werden sie in der App erfasst?

**Ohne Antwort:** Erfassung in der App plus CSV-Import (Name, Rückennummer,
Position). Der CSV-Import kostet kaum etwas und deckt jeden denkbaren Vorbestand
ab.

---

## 8. Verhältnis zu Nacsport

*(§11, zweiter Spiegelstrich)*

Vollständiger Ersatz, oder läuft die App parallel und der XML-Austausch bleibt
dauerhaft die Brücke?

Beeinflusst, wie viel Aufwand dauerhaft in XML-Kompatibilität fließt. Bei
"dauerhafte Brücke" lohnt sich eine automatisierte Prüfung gegen
Referenzdateien mehrerer Hersteller. Bei "Ersatz" ist XML eine einmalige
Migrationshilfe, und Abweichungen im Detail sind hinnehmbar.

**Ohne Antwort:** XML wird als Migrationshilfe gebaut, aber sauber genug für den
Dauerbetrieb. Die Entscheidung kann bis Phase 2 warten.

---

## 9. Formalien

- **App-Name und Bundle-Identifier.** Vorschlag: "Hockey Video Analyser",
  `de.dsc99.hockeyvideoanalyser`, UTI `de.dsc99.hva`.
- **Apple Developer Account.** Für Signierung und Notarisierung erforderlich
  (99 €/Jahr). Ohne das startet die App nur per Rechtsklick → Öffnen. Die
  `notarytool`-Aufrufe lassen sich vorbereiten, das Zertifikat nicht.
- **Testframework.** Vorschlag: Swift Testing für neue Tests. XCTest nur dort,
  wo Swift Testing es noch nicht abdeckt (`XCTestExpectation` in
  AVFoundation-Tests).
- **Lizenz und Sichtbarkeit des Repositories.**
