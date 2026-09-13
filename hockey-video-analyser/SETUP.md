# Start am Mac

Alles, was du brauchst, um in etwa 20 Minuten von null auf ein laufendes
Fenster plus grüne Tests zu kommen.

> **Wichtig vorweg:** Der Swift-Code hier ist nie kompiliert worden. Er ist auf
> einem Linux-Container entstanden, auf dem es weder Swift noch Xcode gibt.
> Rechne mit Tippfehlern und mit API-Details, die im aktuellen SDK anders
> heißen. Schritt 2 unten ist genau deshalb der erste — er sagt dir in einer
> Minute, ob der Kern stimmt. Wenn etwas nicht übersetzt, schick mir die
> Fehlermeldung, das ist in der Regel in einem Durchgang erledigt.

## 0. Voraussetzungen

- Mac mit Apple Silicon (M1 oder neuer). Das Projekt ist `arm64`-only.
- macOS 26 oder neuer.
- Xcode 26 aus dem App Store. Danach einmal öffnen und die Komponenten
  nachinstallieren lassen.
- Im Terminal: `xcode-select --install`

## 1. Holen

```bash
cd ~/Developer            # oder wohin du magst
git clone https://github.com/leistlennard-droid/feldhockey-datenbank.git
cd feldhockey-datenbank
git checkout claude/hockey-video-analyser-ghsqzj
cd hockey-video-analyser
```

## 2. Den Kern prüfen — vor allem anderen

```bash
./Scripts/check-environment.sh
```

Das Skript zeigt deine Versionen und lässt die `HockeyCore`-Tests laufen. Das
ist Schritt **S1** aus [docs/06-umsetzungsplan.md](docs/06-umsetzungsplan.md):
die Frame-Arithmetik, an der die gesamte Frame-Genauigkeit hängt. Sie braucht
weder Xcode-Projekt noch Videodatei noch UI.

Im Debug-Modus laufen die Vollroundtrips über mehrere Millionen Frames und
brauchen einen Moment. Schneller:

```bash
./Scripts/check-environment.sh -c release
```

**Wenn das grün ist, ist der wichtigste Teil des Plans verifiziert.** Der Rest
ist Xcode-Klickarbeit.

## 3. Xcode-Projekt anlegen

Ein `.xcodeproj` von Hand zu schreiben ist fehleranfällig und du kämst vom Handy
nicht dagegen an. Deshalb legst du es einmal in Xcode an — acht Schritte:

1. Xcode → **File → New → Project…**
2. Reiter **macOS**, Vorlage **App**, *Next*
3. Ausfüllen:
   - Product Name: `HockeyVideoAnalyser`
   - Team: dein Team oder *None*
   - Organization Identifier: `de.dsc99`
   - Interface: **SwiftUI**
   - Language: **Swift**
   - Testing System: **Swift Testing with XCTest UI Tests**
   - Storage: **None** — die SwiftData-Vorlage von Xcode bringt Beispielcode
     mit, den wir nicht wollen. SwiftData kommt in S3 von Hand dazu.
4. Speichern **in den Ordner `hockey-video-analyser`**. Häkchen bei „Create Git
   repository" **weg** — wir sind schon in einem Repo.
5. Im Projektnavigator die von Xcode erzeugten `HockeyVideoAnalyserApp.swift`
   und `ContentView.swift` löschen (*Move to Trash*).
6. Die beiden Dateien aus `App/` per Drag-and-drop in das Target ziehen:
   `HockeyVideoAnalyserApp.swift` und `ContentView.swift`. Beim Dialog
   **„Copy items if needed" ausschalten** und das App-Target ankreuzen.
7. Lokales Paket einbinden: **File → Add Package Dependencies… → Add Local…**,
   den Ordner `HockeyCore` wählen. Danach beim App-Target unter *General →
   Frameworks, Libraries, and Embedded Content* prüfen, dass `HockeyCore`
   dort steht.
8. Build-Einstellungen: Projekt (nicht Target) auswählen → Reiter **Info** →
   Abschnitt **Configurations** → bei *Debug* und *Release* jeweils das Projekt
   auf `Shared` setzen. Die Datei `App/Shared.xcconfig` muss dafür vorher per
   Drag-and-drop im Projektnavigator liegen (ohne Target-Zugehörigkeit).

## 4. Starten

`⌘R`. Erwartet: ein Fenster mit dem Titel „Hockey Video Analyser" und einer
Tabelle von acht Frameraten mit ihrer exakten Frame-Dauer und der Frame-Anzahl
für drei Stunden Material.

Dass dort Zahlen stehen, beweist zweierlei: Das Target baut, und es ist korrekt
mit `HockeyCore` verbunden. Damit ist **S0** abgehakt.

## 5. Ins Repo zurück

```bash
git add -A
git commit -m "Xcode-Projekt angelegt (S0)"
git push
```

Das `.xcodeproj` gehört ins Repo, `DerivedData` und `.build` nicht — das regelt
die `.gitignore` bereits.

---

## Was danach kommt

[docs/06-umsetzungsplan.md](docs/06-umsetzungsplan.md) hat die volle Liste. Der
nächste inhaltliche Schritt ist **S2, die Video-Engine**, und dafür brauche ich
von dir eine Sache:

> **Eine echte Videodatei aus dem Verein.** Eine Halbzeit reicht, gern auch nur
> die ersten fünf Minuten. Daran lese ich in zehn Minuten ab, ob das
> Seek-Budget aus §9 überhaupt haltbar ist, ob die Datei variable Framerate hat
> und ob Rückwärtswiedergabe mit Bordmitteln funktioniert. Das sind die drei
> Punkte, die den Aufwand von S2 zwischen drei Tagen und zwei Wochen
> entscheiden — siehe [docs/07](docs/07-offene-entscheidungen.md), Punkt 1.

Das Zweite, was hilft, sobald du drankommst: ein **echter Nacsport-Export als
XML**, für S9b.

## Falls etwas klemmt

| Symptom | Ursache |
|---|---|
| `swift test` findet `Testing` nicht | Xcode zu alt. Swift Testing gibt es ab Swift 6. |
| `error: no such module 'HockeyCore'` | Schritt 3.7 fehlt oder das Paket ist nicht am Target. |
| Build klagt über `swiftLanguageMode` | `Package.swift` braucht `swift-tools-version: 6.0`, prüfen. |
| Nebenläufigkeitsfehler im App-Target | Erwartbar, `SWIFT_STRICT_CONCURRENCY = complete` ist scharf gestellt. Meldung schicken. |
| Tests laufen ewig | Debug-Build. `-c release` anhängen. |

Fehlermeldung hierher schicken, dann räume ich es auf.
