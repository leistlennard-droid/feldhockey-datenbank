# Hockey Performance Hub — Projekthandbuch für Claude Code

Dieses Dokument hilft Claude Code, das Projekt schnell zu verstehen und konsistent weiterzuentwickeln. Lies es zu Beginn jeder Session.

## Was ist das?

Eine interne Datenbank-Webapp für ein Feldhockey-Team. Sie aggregiert:
- **Hockey-Spielanalyse** (Spiele, Trainings, Coach-Bewertungen)
- **Athletik-Testbatterien** (Sprint, Sprung, Ausdauer, Kraft, Schussgeschwindigkeit)
- **Anthropometrie** (Größe, Gewicht, KFA – mit Zeitverlauf)
- **Gesprächsprotokolle** (Coach-Spielerin-Talks, mit Stimmungs- und Themen-Tags, vertraulich-Flag)
- **Charakter-Bewertungen** (Führung, Coachability, Resilienz etc., 1–10)
- **Scouting** (externe Spielerinnen, Reports, Pipeline-Status)

Vorbilder: NBA/NHL/NFL Front Office Tools, aber auf Feldhockey-Logik angepasst.

## Tech-Stack

- **Next.js 14** (App Router, Server Components default)
- **TypeScript**
- **Prisma** (ORM) + **PostgreSQL** (über Supabase gehostet)
- **Tailwind CSS** für Styling
- **Recharts** für Charts
- **Zod** für API-Validierung

## Projektstruktur

```
prisma/
  schema.prisma        # Datenmodell, single source of truth
  seed.ts              # Seed-Daten (Beispielmannschaft Damen 1)

src/
  app/
    layout.tsx         # Root-Layout mit Top-Navigation
    page.tsx           # Kader-Übersicht (Startseite)
    globals.css        # Tailwind + custom utility classes
    players/new/page.tsx      # Neue Spielerin anlegen
    players/[id]/page.tsx     # Spielerprofil (inkl. subjektiver Coach-Eingaben)
    players/[id]/edit/page.tsx # Stammdaten + Status bearbeiten
    athletic/page.tsx         # Testbatterie-Übersicht (6 Tests, sortierbar)
    conversations/page.tsx    # Alle Gespräche (Team-gefiltert)
    compare/page.tsx          # Spielerinnen vergleichen
    scouting/page.tsx         # Watchlist + Reports + Hinzufügen
    teams/page.tsx            # Mannschaften verwalten
    api/
      players/route.ts            # GET, POST (inkl. statusUntil/statusNote)
      players/[id]/route.ts       # GET, PATCH (Zod), DELETE
      teams/route.ts              # GET, POST
      teams/[id]/route.ts         # PATCH, DELETE
      athletic-tests/route.ts     # GET, POST
      game-stats/route.ts         # GET, POST (Coach-Score / Spielbewertung)
      conversations/route.ts      # GET, POST
      anthropometry/route.ts      # POST
      character-ratings/route.ts  # POST
      scouting/route.ts           # GET, POST

  components/          # Client Components ('use client')
    PlayerTrendChart.tsx
    CharacterBars.tsx
    NewTestForm.tsx           # nur die 6 kanonischen Athletik-Tests
    NewConversationForm.tsx
    NewGameRatingForm.tsx     # subjektiver Coach-Score pro Spiel/Training
    NewCharacterRatingForm.tsx
    NewScoutingTargetForm.tsx
    PlayerForm.tsx            # Anlegen + Bearbeiten (eine Komponente)
    TeamManager.tsx
    TeamSwitcher.tsx          # Team-Umschalter im Header (Cookie)
    SortableTable.tsx         # generische sortierbare Tabelle
    KaderTable.tsx / AthleticTables.tsx / ScoutingTable.tsx
    CompareView.tsx

  lib/
    prisma.ts          # Prisma Client Singleton
    labels.ts          # Labels + ATHLETIC_TESTS (Single Source) + Status-Helfer
    team.ts            # Team-Auswahl via Cookie + Prisma-where-Helfer
```

## Multi-Team

- Beliebig viele `Team`s anlegbar unter `/teams`.
- Auswahl über `TeamSwitcher` im Header → Cookie `selectedTeamId` ("ALL" = alle).
- Server-Helfer in `lib/team.ts`: `getSelectedTeamId()`, `playerTeamWhere()`
  (direkte Player-Queries), `viaPlayerTeamWhere()` (über player-Relation).
- Gefiltert: Kader, Athletik, Gespräche, Vergleich, Scouting.
- `Team.season` ist optional (Mannschaft ohne Saison möglich). Anzeigenamen immer über
  `teamLabel()` aus `lib/labels.ts` bauen (hängt die Saison nur an, wenn gesetzt).
- Scouting: `ScoutingTarget.teamId` = Mannschaft, für die gescoutet wird. Pflicht bei neuen
  Einträgen (API + Formular), in der DB nullable für Alt-Einträge. Filter über
  `scoutingTeamWhere()`; Alt-Einträge ohne Mannschaft zeigt `/scouting` als Hinweis.

## Athletik-Testbatterie (verbindlich)

`lib/labels.ts` → `ATHLETIC_TESTS` ist die einzige Quelle: **30-15 IFT, 10 m Sprint,
30 m Sprint, Richtungswechsel, Rotationswurf re., Rotationswurf li., Standweitsprung.**
Formular, Athletik-Seite, Bulk-Testtag, Vergleich und CSV-Export leiten sich daraus
ab. Weitere Enum-Werte existieren in der DB, werden in der UI aber nicht angeboten.
Neuen Test ergänzen = eine Zeile in `ATHLETIC_TESTS` (Enum-Wert muss in
`schema.prisma` `TestType` existieren, sonst dort ergänzen + `db push`).

## Änderungsverlauf (Audit)

- `PlayerAudit` (Stammdaten) und `ScoutingAudit` (Scouting-Targets): ein Eintrag
  pro geändertem Feld (alt → neu, Zeitpunkt). `changedBy` ist für späteres Auth
  vorbereitet.
- Diff + Audit-Schreiben passieren in den PATCH-Routes (`/api/players/[id]`,
  `/api/scouting/[id]`) atomar via `prisma.$transaction`. Nur tatsächlich
  geänderte Felder werden protokolliert; Array-Felder werden zum Vergleich/zur
  Anzeige per `join(', ')` normalisiert.
- Anzeige: Profil bzw. `/scouting/[id]` unten als Tabelle. Helfer in
  `lib/labels.ts`: `auditFieldLabel`/`auditValueDisplay` (Player),
  `scoutingAuditFieldLabel`/`scoutingAuditValueDisplay` (Scouting).
- Scouting-Targets sind über `/scouting/[id]` editierbar (`ScoutingTargetForm`,
  Prop `initial` = Edit-Modus; `NewScoutingTargetForm` ist der Add-Wrapper).

## Status / Verletzung

`Player.status` + `Player.statusUntil` (vsl. Rückkehr) + `Player.statusNote`
(Diagnose). Pflege über „Stammdaten bearbeiten“. `statusUntilLabel()` rendert
„zurück ab … · noch X Tage“ in Kader & Profil.

## Konventionen

**Server-by-default:** Seiten holen Daten direkt via `prisma`. Nur Komponenten, die Interaktivität brauchen, sind Client Components mit `'use client'` ganz oben.

**Datenzugriff:**
- In Pages: direkt `prisma.player.findMany(...)` etc.
- In Client Components: über `fetch('/api/...')`.

**Validierung:** Jede POST-Route validiert mit Zod (siehe vorhandene Routes als Muster).

**Deutsche UI:** Alle UI-Strings sind deutsch. Enums bleiben englisch im Code, werden via `lib/labels.ts` übersetzt.

**Styling:**
- Nutze Tailwind und die Custom-Klassen aus `globals.css`: `.card`, `.btn`, `.btn-primary`, `.input`, `.select`, `.textarea`, `.label`, `.pill`, `.pill-success`, `.pill-warn`, `.pill-danger`, `.pill-info`, `.section-title`, `.table-list`.
- Farben: `bg-bg-primary`, `text-ink-primary`, `text-ink-secondary`, `border-border-tertiary`, `bg-accent-bg text-accent`.
- Keine fett bunten Farben — gedeckte, leserliche Palette.

**Fehlerverhalten:** API-Routes geben Fehler als `{ error: string }` mit Status 400/404/500 zurück. Server-Pages dürfen mit `notFound()` arbeiten.

## Datenmodell-Hinweise

- `Player.position` ist ein Enum (`GK | DEF | MID | FWD`). Im UI über `positionLabel()` oder `positionShort()` übersetzen.
- `AthleticTest.value` ist generisch — die Bedeutung hängt vom `testType` ab (Sekunden, Meter, cm, kg, %). `unit` muss immer mitgespeichert werden.
- `Conversation.confidential = true` darf nur dem Trainerstab angezeigt werden, sobald Auth eingebaut ist (aktuell noch nicht).
- Zeitverläufe entstehen, indem man pro Player mehrere Einträge in `anthropometry`, `athleticTests`, `characterRatings` anlegt, alle nach Datum sortiert.

## Häufige Aufgaben

### Neuen Test-Typ hinzufügen
1. In `prisma/schema.prisma` enum `TestType` erweitern
2. `npm run db:push` ausführen
3. `lib/labels.ts` → `testTypeLabel()` ergänzen
4. `components/NewTestForm.tsx` → `TEST_TYPES` und `DEFAULT_UNITS` ergänzen

### Neue Spielerin per UI anlegen
- Erledigt: `/players/new` (Button „+ Spielerin“ im Kader). Bearbeiten: `/players/[id]/edit`.
- Beides nutzt die gemeinsame Komponente `PlayerForm` (Prop `initial` = Edit-Modus).

### Auth einbauen
- Empfehlung: Supabase Auth + Middleware. Dann `User`-Modell mit `supabaseUserId` verknüpfen.
- Confidential-Gespräche nur für `role IN (COACH, ADMIN)` sichtbar machen.

### Trainingsplan-Modul aufbauen
- Modell `TrainingPlan` existiert mit `contentJson` (frei strukturierbar).
- Empfehlung: JSON-Struktur `{ weeks: [{ days: [{ name, blocks: [...] }] }] }`.
- Eigene Page `/players/[id]/plans/[planId]` mit Editor.

### Export
- CSV/Excel-Export pro Spielerin oder ganzes Team — entweder serverseitig mit `papaparse` oder client-seitig.

## Setup-Befehle

```bash
npm install
cp .env.example .env       # dann Supabase-URLs eintragen
npx prisma db push          # Schema in DB anlegen
npm run db:seed             # Beispieldaten einspielen
npm run dev                 # http://localhost:3000
```

## Sicherheits-Hinweise

- Login ist eingebaut (`middleware.ts`, `lib/session.ts`). Ohne Login erreichbar sind nur die persönlichen Fragebogen-Links `/f/[token]`.
- Vertrauliche Gespräche enthalten sensible persönliche Daten. Bei produktivem Betrieb DSGVO beachten.
- `.env` nie committen (steht bereits in `.gitignore`).

## Was funktioniert bereits

- Mehrere Teams anlegen/verwalten, Team-Umschalter, Team-gefilterte Ansichten
- Kader anzeigen (sortierbar), Status inkl. Verletzungsdauer sichtbar
- Spielerin anlegen (`/players/new`) und Stammdaten/Status bearbeiten (`/edit`)
- Athletik-Tests (6er-Batterie) hinzufügen; Athletik-Seite sortierbar
- Subjektive Coach-Eingaben im Profil: Coach-Score/Spielbewertung, Charakter, Gespräche
- Vergleichen zwischen zwei Spielerinnen (6er-Batterie + Coach/Tore/Assists)
- Scouting-Liste sortierbar + neue Spielerinnen hinzufügen

## Was als nächstes sinnvoll wäre

1. Scouting-Detailseite (`/scouting/[id]`) mit „Report hinzufügen"
2. Auth via Supabase (Multi-User, vertrauliche Gespräche absichern)
3. Radar-Chart auf Spielerprofil (Perzentile innerhalb des Teams)
4. CSV-Export pro Spielerin / Team
5. Trainingsplan-Modul (siehe oben)
6. Anthropometrie-Eingabeformular im Profil

## UI- und Zugriffs-Bausteine (Dez. 2026)
- Zugriff: `src/lib/access.ts` (`denyTeam`, `denyPlayer`, `denyPlayerRecord`, `denyTeamRecord`, `allowedPlayerWhere`) in jeder API-Route nutzen, bevor gelesen/geschrieben wird.
- Zeilen-Aktionen: `RowMenu` („…“-Menü, Portal mit fester Position); Einträge als `<button className="menu-item">`.
- Einklappbare Formulare: `Disclosure`.
- Design-Klassen in `globals.css`: `page-title`, `card`, `stat-tile`, `btn`/`btn-primary`/`btn-ghost`/`btn-danger`, `icon-btn`, `chip-toggle`, `pill`, `menu-panel`. Modals: `fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm`.
- Navigation: Desktop `SideNav` (Symbolleiste links, klappt beim Drüberfahren über den Inhalt auf, feststellbar per Cookie `hub.sidebar`), Handy `MobileNav` (Tableiste unten + Bottom-Sheet). Einträge für beide in `groups()` (`MainNav.tsx`).

## Bedien-Bausteine (Paket B, Dez. 2026)
- Spielerprofil `/players/[id]` hat Reiter per `?tab=` (`uebersicht`, `gesundheit`, `leistung`, `gespraeche`, `verlauf`). `?neu=gespraech|abwesenheit|verletzung|test` öffnet das passende Formular direkt (Prop `defaultOpen`).
- Globale Suche `CommandPalette` (⌘K / Strg K, Handy: Lupe im Kopf) über `/api/search` (Spielerinnen + Scouting, nur erlaubte Mannschaften). Zuletzt geöffnete Profile liegen lokal im Browser (`RememberPlayer`).
- Status-Badge im Kader und Profil ist für Physio/Admin klickbar (`PlayerInjuryAction variant="badge"`): Ausfall anlegen, Verlauf, „wieder voll verfügbar“.
- Leere Seiten: `EmptyState` (Titel, Nutzen-Satz, erster Schritt).
- Mannschaft löschen nur ohne Spielerinnen; Verschieben über Kader-Auswahl „In Mannschaft verschieben“ (`/api/players/bulk` Aktion `setTeam`).

## Farben & Navigation (Paket C, Dez. 2026)
- Drei getrennte Farbsysteme: **Ampel** (success/warn/danger) nur für Status und Trends; **Bereichsfarben** `area-*` in `tailwind.config.js` nur für Orientierung (Punkt in der Navigation, Streifen unter dem Kopf via `AreaStripe`, Symbolfarbe auf dem Handy); **Mannschaftsfarbe** `Team.color` (Hex, Auswahl `TEAM_COLORS` in `lib/labels.ts`, `TeamDot`).
- Positions-Badges sind neutral (keine Ampelfarben).
- Navigation: Heute · Kader (Kader, Verletzungen, Abwesenheiten, Gespräche) · Training · Spieltag · Leistung (Athletik, Entwicklung, Vergleich) · Scouting · Benutzer-Menü. Desktop-Navigation ab `lg`, darunter die Tableiste unten (Scouting dort unter „Mehr“).
- Kader-Tabelle: Umschalter kompakt/komfortabel (`SortableTable` Prop `compact`, gemerkt in localStorage).

## Startseite & Spieltag (Paket D, Dez. 2026)
- `/dashboard` heißt „Heute“: Kennzahlen oben (Verfügbar, Eingeschränkt/fehlt, Nächster Termin, Offene Aufgaben), darunter Bausteine.
- Bausteine stehen in `src/lib/dashboard.ts` (`WIDGETS`, `roleTemplate`). Jede Person kann sie über „Dashboard anpassen“ (`DashboardGrid`) ein-/ausblenden und sortieren; gespeichert in `User.dashboardLayout` (JSON) über `/api/account/dashboard`, ohne Benutzerzeile im Cookie `hub.dashboard`.
- Neuen Baustein ergänzen = Eintrag in `WIDGETS` + Rendering in `dashboard/page.tsx`.
- Cron `/api/cron/daily` erinnert per Push an Rückkehrtermine (`expectedReturn` = heute).
- „Spiel abschließen“ auf `/lineups/[id]` (`GameWrapUp`) bewertet alle Aufgestellten auf einmal über `/api/game-stats/bulk`; Einträge mit gleichem Datum + Gegner werden übersprungen.

## Saisonwechsel Jugend & Scouting-Pipeline (Paket E, Dez. 2026)
- Assistent `/teams/neue-saison` (`SeasonWizard`, nur Admin): zeigt alle aktiven Jugendmannschaften unabhängig von Saison und Feld/Halle, nennt für fehlende den Grund, legt auch leere Altersklassen neu an und ordnet jede Spielerin per Jahrgang der neuen Altersklasse zu (`lib/season.ts`: `parseCategory`, `ageClassFor`, `birthYearsFor`; Regel per „Jahrgangsregel“ ±1 verschiebbar), je Altersklasse 1–3 Mannschaften (.1/.2/.3), Hochspielen und Wechsel in bestehende Mannschaften per Auswahl.
- `/api/seasons/rollover` legt alles in einer Transaktion an: neue Teams mit `Team.birthYearFrom/To`, Spielerinnen verschieben (Audit, `TeamMembership`, Rückennummer bei Konflikt entfernen), Trainer-Zugriff (`User.allowedTeamIds`) von den alten auf die neuen Teams übertragen, alte Teams archivieren. Daten (Tests, Gespräche, Verletzungen) hängen an der Spielerin und wandern mit; teambezogene Daten (Aufstellungen, Testtage) bleiben beim archivierten Team.
- Jugend erkennt der Assistent an Kategorien wie `wU12`, `mU14.2`. Erwachsenen-Teams nur, wenn angehakt.
- Scouting: Umschalter Liste/Pipeline (`ScoutingViews` in `ScoutingBoard.tsx`, gemerkt in localStorage `hub.scoutingView`). Karten per Ziehen oder ‹ › verschieben, PATCH `/api/scouting/[id]` mit `status` (Audit läuft mit).

## Mehrere Mannschaften pro Person (Dez. 2026)
- `Player.teamId` bleibt die Hauptmannschaft (Rückennummer eindeutig je Hauptmannschaft). `Player.extraTeamIds` hält weitere Mannschaften, nur Damen/Herren (`isAdultCategory`, geprüft in `lib/extraTeams.ts`).
- „Wer gehört zu Mannschaft X“ immer über `inTeams()` bzw. `playerTeamWhere()`, nie über `teamId` allein; Zugriff und Push über `playerTeamIds()` (`lib/playerTeams.ts`). Für Daten mit eigenem `teamId` (Einheiten, Aufstellungen) `scopedTeamWhere()`.
- Pflege: Stammdaten („Spielt zusätzlich in“) oder Kader-Auswahl (`/api/players/bulk` `addTeam`/`removeTeam`). Archivieren/Löschen betrifft immer die ganze Person. Historie über `membershipOps()`. Der Saisonwechsel ersetzt die alte durch die neue Mannschaft (`replacesTeamIds`).

## Geburtstagserinnerung (Dez. 2026)
- `lib/birthdays.ts` ist die Quelle für Push (`/api/cron/daily`), Banner und Liste: aktive Spielerinnen plus eigenes Trainerteam (`inClub`, mit Geburtsdatum, keine Kandidaten). Trainer-Geburtstage folgen der Vertraulichkeit des Trainer-Bereichs.
- Admins wählen unter „Mein Konto“ ihre Mannschaften (`BirthdayTeams`, `/api/account/birthdays`). Gespeichert sind die **abgewählten** in `User.birthdayMutedTeamIds`, neue Mannschaften sind also automatisch an; der Saisonwechsel übernimmt die Abwahl.

## Trainer-Bereich (Dez. 2026)
- `Team.kind` = `PLAYERS` (Standard) oder `STAFF`. `STAFF` ist der Trainer-Bereich: Trainerteam und Kandidaten, ohne Kader (anlegen unter `/teams`, nur Admin). Die Art ist nach dem Anlegen fest. Listen, in denen Spielerinnen zugeordnet werden, filtern auf `kind === 'PLAYERS'`.
- Kandidaten sind normale `ScoutingTarget`s mit `position = UNKNOWN` und eigenen Feldern (`coachRole`, `license`, `targetTeam`, `availableFrom`, `contact`, `experience`, `conditions`). Berichte nutzen `COACH_CATEGORIES` (`c…`-Spalten) und `COACH_OCCASIONS` statt des Spielerinnen-Rasters. Die Scouting-Komponenten schalten über die Prop `staff` um.
- Seiten: `/trainer` mit `?tab=kandidaten|vereinbarungen` (Standard: Trainerteam als Liste, `CoachTable`) und Profil `/trainer/[id]`. `ScoutingTarget.inClub` trennt eigenes Trainerteam und Kandidaten; „Ins Trainerteam übernehmen“ behält alle Gespräche und Berichte. `/scouting` zeigt nur Spielerinnen; beide nutzen `ScoutingOverview`.
- `ScoutingTarget.targetTeam` hält mehrere Mannschaften als Kommaliste von Namen (`splitSquads`/`joinSquads`, Auswahl `SquadPicker`).
- Gespräche `CoachTalk`, Vereinbarungen `CoachAgreement` (Zuständig, Frist, OPEN/DONE/DROPPED). APIs: `/api/scouting/[id]/talks|agreements`, `/api/coach-talks/[id]`, `/api/coach-agreements/[id]`, alle über `denyCoachEdit()`; Zod-Schemata in `lib/coach.ts`.
- **Vertraulich:** sichtbar nur für Admins und Nutzer, denen die Mannschaft ausdrücklich zugewiesen ist. „Alle Mannschaften“ (leere `allowedTeamIds`) reicht nicht. Für Scouting immer `scoutingTeamWhere()`/`scoutingAccessWhere()` (`lib/team.ts`) und `canAccessScoutingTarget()`/`denyStaffAwareTeam()` (`lib/access.ts`) nutzen, nicht `canAccessTeam()` allein.

## Fragebögen: Befinden & Belastung (Dez. 2026)
- Spieler haben kein Konto, sondern einen persönlichen Link `/f/[token]` (`SurveyAccess`, API `/api/f/[token]`, in der Middleware vom Login ausgenommen, Layout ohne Menü über `PLAYER_AREA_HEADER`). Trainerstab: `/befinden` (Übersicht, Termine, Spieler & Links, Einstellungen), APIs unter `/api/surveys/*`, Rechte-Bereich `FRAGEBOGEN`.
- `lib/survey.ts` = Skalen, Fristen, Hinweise (ohne DB, auch im Client). `lib/surveyData.ts` = Termine, wer gefragt wird (`expectedAt`), Löschen, Auswertung.
- **Fragen je Mannschaft** (`Team.surveyQuestions`, null = Standard): `lib/surveyQuestions.ts` (Standardfragen, Prüfung, Zustimmung), Editor `SurveyQuestionsEditor` unter `/befinden?tab=fragen`. Standardfragen haben eigene Spalten und lassen sich umformulieren oder ausschalten, nicht löschen (nicht gestellt = null). Eigene Fragen (`c-…`) stehen mit Wortlaut in `extra` und zählen nicht zu Gesamtwert und Hinweisen. `medicalOnly`-Antworten wie Schmerzdetails behandeln.
- Eigene und umformulierte Fragen stellt `questionsFor()` erst nach Zustimmung (`agreedQuestions`, unter 18 auch `guardianQuestions`); vorher entfallen sie bzw. erscheinen im Standardwortlaut.
- Schalter je Mannschaft: `wellnessEnabled` + `wellnessDays`, `sessionFeedbackEnabled` (Training und Spiel). Einzeltermin: `TrainingUnit.feedback`/`Lineup.feedback` (null = wie Mannschaft). Neue Mannschaften aus dem Saisonwechsel starten ausgeschaltet.
- Feste Trainingszeiten (`Team.trainingTimes`) legen über `lib/trainingTimes.ts` Einheiten für 14 Tage an (`autoKey`); täglicher Cron und beim Speichern. Löschen eines solchen Termins setzt `cancelled`.
- **Gesundheitsdaten:** Teilnahme nur mit Einwilligung (`participation()`), unter 18 zusätzlich `guardianConsentAt`. Text in `lib/consent.ts`; bei inhaltlicher Änderung `CONSENT_VERSION` erhöhen. `painRegion`/`painNote` nur mit `MEDICAL.view` zeigen und nie an die Spielerseite schicken. Widerruf löscht alles (`withdrawOps`), Cron löscht nach 12 Monaten bzw. 30 Tage nach Austritt. Heruntergeladene Backups enthalten keine Antworten.
- Erinnerungen `/api/cron/reminders` um 8:00 und 22:15 deutscher Zeit; ausgelöst von pg_cron in Supabase, nicht von Vercel (dort im kostenlosen Tarif nur auf die Stunde genau). Einrichten: `prisma/scripts/erinnerungen-zeitplan.mjs` (eigener Schlüssel, nur im Supabase Vault). Je Uhrzeit zwei Einträge (Sommer-/Winterzeit), verschickt wird nur in der passenden Stunde.
