# 07 — Entscheidungen und offene Punkte

Stand 13.09.2026. Der erste Teil ist entschieden und in die übrigen Dokumente
eingearbeitet; der zweite Teil ist offen, blockiert aber nichts.

---

# Entschieden

## 1. Videoquelle: gemischt

*(§11 des Briefs, vierter Spiegelstrich)*

Mal Handy, mal feste Kamera, mal Vereinssystem — je nach Spiel. Damit muss die
Video-Engine den ungünstigsten Fall annehmen. In S2 kommt deshalb alles:

- **VFR-Erkennung** in zwei Stufen und eine Warnung beim Import.
- **Remux-Angebot** auf konstante Framerate über eine `AVMutableVideoComposition`.
  Nicht automatisch, aber bequem erreichbar.
- **Rückwärts-Fallback** über getriebene Frame-Seeks, weil `canPlayReverse` bei
  H.264 in MP4 meist `false` ist.
- **Zweistufiger Seek** für das Scrubben: erst grob mit Toleranz, dann exakt
  nachziehen. Beim Trimmen bleibt es ausnahmslos bei Null-Toleranz.

Das kostet gegenüber gutmütigem Material etwa eine Woche. Der sichere Weg ist
er trotzdem, denn die Alternative wäre, die Engine beim ersten Handyvideo
nachzurüsten — mitten in der Saison.

**Was das nicht ersetzt:** eine echte Datei zum Messen. Das 150-ms-Seek-Budget
aus §9 hängt an der GOP-Länge der Quelle, und ob es gehalten wird, sagt erst der
Test in S2 mit echtem Material. Bei Bedarf kommt eine Proxy-Erzeugung dazu.

## 2. XML-Referenzdatei: nicht verfügbar

Kein Zugang zu Nacsport, MyVideoAnalyser, SportsCode oder Hudl. Damit entfällt
S9b vorerst. Der Parser bleibt tolerant gegen die Schnittmenge aus
[05](05-xml-interop.md) und ist durch die zwölf Regeltests abgesichert. Der
Austausch mit Fremdwerkzeugen ist damit **ungeprüft**, und das gehört so in die
Freigabemeldung an die Nutzerinnen, nicht ins Kleingedruckte.

Taucht später doch eine Datei auf, ist der Parser problemlos nachzuziehen.

## 3. Dashboard-Anbindung: generisches JSON

Kein Zugriff auf das Supabase-Schema. Der Export liefert Video, Start, Ende,
Code, Labels und Notiz in einer naheliegenden Struktur; das Dashboard bekommt
beim Import einen Anpassungsschritt.

Beibehalten wird trotzdem `VideoSource.externalID: String?`, leer. Eine Zeile,
und sie erspart eine Schemamigration, falls die Kopplung später doch kommt.

Direktes Schreiben gegen Supabase oder YouTube-Upload aus der App: **nein**.
Zugangsdaten in einer Desktop-App und eine harte Abhängigkeit vom
Dashboard-Schema wären ein schlechter Tausch gegen einen gesparten Klick.

## 4. Mehrbenutzer: ja, über Dateiaustausch

*(§11, erster Spiegelstrich — und die folgenreichste Änderung gegenüber dem Brief)*

Mehrere Trainer taggen dasselbe Spiel, jeder in seiner eigenen Kopie, und die
Stände werden über den Austausch der `.hva`-Dateien zusammengeführt. Kein
gemeinsames Netzlaufwerk: SQLite über SMB oder einen Cloud-Ordner ist eine
bekannte Quelle stiller Datenbankkorruption.

Damit rückt der Merge aus Phase 6 nach vorn. Das Schema trägt ihn ab S3, die
Bedienoberfläche kommt als S11 und verlängert Phase 1 um drei bis vier Tage.
Regeln in [02, Abschnitt 2.9](02-domaenenmodell.md#29-zusammenführen-zweier-tagging-stände).

Der Punkt, der die Vorverlegung erzwingt, sind die **Grabsteine**: Ohne sie
kommt eine gelöschte Instance bei jedem Merge zurück, und nachträglich lässt
sich das nicht mehr herstellen — für Objekte, die vor der Einführung gelöscht
wurden, gibt es keinen Beleg mehr.

## 5. Keine Kaderverwaltung

Spielerinnen werden als freier Label-Text erfasst. Kein `Athlete`-Typ, kein
Kaderfenster, kein CSV-Import.

Die Folge, die dabei mitgekauft wird: `Nr. 7` und `Nr.7` sind zwei Labels und
zerfallen in der Auswertung zu zwei Kategorien. Gegenmittel sind eine
Vorschlagsliste bei der Label-Eingabe und ein nachträgliches
„Labels zusammenführen…" in der Instance-Liste. Zusammen etwa ein Tag Arbeit,
siehe [04](04-ui.md#freitext-labels-und-die-vorschlagsliste).

## 6. Lead und Lag: 5/3 ausgeliefert, in der App einstellbar

Die Vorgabe aus dem Brief wird als Standard ausgeliefert, jeder Button bleibt
einzeln einstellbar. Feinjustierung beim ersten echten Spiel.

Standardverhalten des Code-Buttons bleibt **fester Lag**, nicht Toggle — ein
vergessener zweiter Tastendruck ließe die Instance sonst offen, und das fällt
beim Live-Tagging erst hinterher auf. Toggle ist pro Button zuschaltbar.

## 7. Arbeitsweise: erst S0 und S1 grün

Keine weiteren Schichten blind vorschreiben. Der nächste Code entsteht, wenn
`./Scripts/check-environment.sh` durchläuft und das Xcode-Projekt startet.
Compilerfehler bleiben so einzeln zuzuordnen, statt sich über drei ungeprüfte
Schichten zu stapeln.

## 8. App Store: bleibt ausgeschlossen

Developer ID plus DMG wie im Brief, keine Sandbox, gewöhnliche Bookmarks.
Bookmark-Erzeugung und -Auflösung liegen gekapselt in `VideoBookmark`, damit
eine spätere Umstellung auf security-scoped Bookmarks eine Datei betrifft und
nicht zwanzig.

---

# Offen

## 9. Apple Developer Account

Ungeklärt. Geplant wird wie „nicht vorhanden": Die App startet dann nur per
Rechtsklick → Öffnen, was auf dem eigenen Mac unerheblich ist, beim Verteilen an
Trainerinnen aber stört. Signier- und Notarisierungsskripte werden in S10
vorbereitet; sobald ein Zertifikat da ist, fehlt nur noch dessen Einbindung.

Kosten: 99 € im Jahr.

## 10. Standard-Panel: Inhalt bestätigen oder korrigieren

Wird als Vorschlag ausgeliefert und ist in der App vollständig änderbar — der
Aufwand einer Korrektur ist gering, anders als bei allem oben.

**Codes:** Strafecke, 7m, Torschuss, Tor, Ballverlust, Balleroberung, Pressing,
Einwurf, Freischlag, Auslöser.

**Label-Gruppen:**
- Spielerin — freier Text
- Zone — eigenes Drittel, Mittelfeld, gegnerisches Drittel, Kreis
- Ergebnis — Tor, Ecke, Ballverlust, neutral
- Standard — Strafecke, 7m, Einwurf, Freischlag

## 11. Verhältnis zu Nacsport

*(§11, zweiter Spiegelstrich)*

Faktisch beantwortet durch Punkt 2: Ohne Zugang zu einem der Fremdwerkzeuge ist
die App der Ersatz, nicht der Partner. Formal offen bleibt, ob dauerhaft Aufwand
in XML-Kompatibilität fließen soll. Kann bis Phase 2 warten.

## 12. Formalien

- **App-Name und Bundle-Identifier.** Angesetzt sind „Hockey Video Analyser",
  `de.dsc99.hockeyvideoanalyser` und UTI `de.dsc99.hva`. Stehen in
  `App/Shared.xcconfig` und sind bis zur ersten Auslieferung folgenlos änderbar.
- **Lizenz und Sichtbarkeit.** `feldhockey-datenbank` ist derzeit **öffentlich**,
  und die Planung liegt darin. Falls das nicht gewollt ist, ist jetzt der
  günstigste Zeitpunkt, das zu ändern.
- **Testframework.** Swift Testing, bereits in `HockeyCore` verwendet. XCTest
  nur dort, wo AVFoundation-Tests Erwartungen brauchen, die Swift Testing noch
  nicht abdeckt.
