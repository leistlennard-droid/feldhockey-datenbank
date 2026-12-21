# Hockey Performance Hub

Datenbank-Webapp für Feldhockey-Teams: Leistungsverläufe, Athletik, Anthropometrie, Charakterentwicklung, Gesprächsprotokolle und Scouting — orientiert an NBA/NHL/NFL Front-Office-Tools, angepasst auf Feldhockey.

## Quickstart

### 1. Voraussetzungen
- Node.js 18+ ([nodejs.org](https://nodejs.org))
- Ein kostenloses Supabase-Konto ([supabase.com](https://supabase.com))

### 2. Supabase-Projekt anlegen
1. Auf [supabase.com](https://supabase.com) anmelden, **New Project** erstellen
2. Region wählen (z.B. Frankfurt/EU)
3. Passwort merken
4. Warten bis Projekt bereit ist (~2 min)

### 3. Connection Strings holen
1. Im Supabase-Dashboard: **Project Settings → Database → Connection String**
2. Zwei URLs kopieren:
   - **DATABASE_URL**: "Transaction Pooler", Port 6543 (für Runtime)
   - **DIRECT_URL**: "Session Pooler" oder direkter String, Port 5432 (für Migrations)
3. `[YOUR-PASSWORD]` im String durch dein DB-Passwort ersetzen

### 4. Lokal einrichten

```bash
# Dependencies
npm install

# Env-Datei anlegen
cp .env.example .env
# .env öffnen und DATABASE_URL + DIRECT_URL eintragen

# Schema in DB anlegen
npx prisma db push

# Beispieldaten einspielen
npm run db:seed

# Dev-Server starten
npm run dev
```

Öffne http://localhost:3000 — du siehst die Damen-1-Beispielmannschaft.

### 5. Mit Claude Code weiterarbeiten

Im Projektordner: `claude` ausführen. Claude Code findet automatisch die `CLAUDE.md` und kennt damit Stack, Struktur und Konventionen.

Beispiel-Prompts:
- *„Baue die Seite /players/new mit einem Formular für neue Spielerinnen."*
- *„Füge einen Radar-Chart auf der Spielerprofil-Seite hinzu, der die athletischen Perzentile zeigt."*
- *„Implementiere Auth über Supabase. Vertrauliche Gespräche sollen nur für Coach und Admin sichtbar sein."*
- *„Erstelle eine Detailseite /scouting/[id] mit Möglichkeit, neue Reports hinzuzufügen."*

## Online stellen (optional)

```bash
# Vercel CLI installieren
npm i -g vercel

# Im Projektordner
vercel

# Im Vercel-Dashboard: Environment Variables eintragen
# DATABASE_URL und DIRECT_URL wie in .env
```

Nach `vercel --prod` ist die App online erreichbar.

## Funktionen

- **Kader** – Übersicht aller Spielerinnen, Filterung, Statusampel
- **Spielerprofil** – Stammdaten, Anthropometrie, Athletik-Tests, Charakter, Gespräche, Spielstatistiken
- **Athletik** – letzte Testbatterie + Verlauf
- **Gespräche** – teamweite Protokoll-Liste, mit Stimmungs- und Themen-Tags, vertraulich-Flag
- **Vergleich** – zwei Spielerinnen Seite an Seite
- **Scouting** – Watchlist mit Pipeline-Status, mehrere Reports pro Target, Fit-Score

## Datenbank-Tools

```bash
# GUI für die Datenbank öffnen
npm run db:studio

# Schema-Änderungen pushen
npm run db:push

# Migrationen erzeugen (statt push)
npm run db:migrate
```

## Sicherheit

> ⚠️ **Wichtig:** Diese Version hat noch keine Authentifizierung. Niemals ohne Auth produktiv online stellen, vor allem nicht mit echten Spielerinnen-Daten. Siehe `CLAUDE.md` für Hinweise zur Auth-Integration.

## Lizenz

Frei für Vereins-/Privatnutzung. Bei Weitergabe Quelle nennen.
