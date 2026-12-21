# Setup in 10 Minuten

So bekommst du das Projekt zum Laufen — Schritt für Schritt.

## 1) Node.js installieren (einmalig)

Falls noch nicht vorhanden: https://nodejs.org → LTS-Version. Im Terminal prüfen:
```bash
node -v   # sollte v18 oder höher zeigen
```

## 2) Supabase-Projekt anlegen

1. Auf https://supabase.com mit GitHub oder E-Mail einloggen
2. **New Project**
   - Name: `hockey-hub`
   - DB Password: dir was ausdenken und merken
   - Region: `Frankfurt (eu-central-1)`
3. Warten bis Status grün (ca. 2 Minuten)

## 3) Connection-Strings holen

Im Supabase-Dashboard:

1. Linke Seitenleiste → **Project Settings** (Zahnrad-Icon)
2. → **Database** → **Connection String**
3. Du siehst dort drei Modi: *Direct connection*, *Session Pooler*, *Transaction Pooler*
4. Kopiere die URIs:
   - **Transaction Pooler** (Port 6543) → wird `DATABASE_URL`
   - **Session Pooler** oder **Direct** (Port 5432) → wird `DIRECT_URL`
5. In beiden URIs `[YOUR-PASSWORD]` durch dein DB-Passwort von Schritt 2 ersetzen

## 4) Projekt entpacken & einrichten

```bash
# Im entpackten Ordner:
cd hockey-hub

# Dependencies installieren
npm install

# Env-Datei kopieren
cp .env.example .env
```

`.env` mit einem Editor öffnen und beide Strings aus Schritt 3 eintragen:

```
DATABASE_URL="postgresql://postgres.xxxxx:DEIN_PASSWORT@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.xxxxx:DEIN_PASSWORT@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
```

## 5) Datenbank befüllen

```bash
# Tabellen anlegen
npx prisma db push

# Beispieldaten einspielen
npm run db:seed
```

Bei Erfolg siehst du `✅ Seed abgeschlossen`.

## 6) Loslegen

```bash
npm run dev
```

Browser öffnen: http://localhost:3000

Du siehst die Beispielmannschaft mit Lena Mertens und 7 weiteren Spielerinnen.

## 7) Mit Claude Code weiterentwickeln

```bash
# Im Projektordner
claude
```

Claude Code liest automatisch `CLAUDE.md` und kennt damit Stack und Konventionen.

Erste sinnvolle Befehle:
- *„Lies CLAUDE.md und zeig mir, was noch fehlt."*
- *„Baue ein Formular auf /players/new um neue Spielerinnen anzulegen."*
- *„Implementiere Auth über Supabase Auth."*

## Daten direkt anschauen

```bash
npm run db:studio
```

Öffnet Prisma Studio auf http://localhost:5555 — dort kannst du alle Tabellen direkt durchstöbern und bearbeiten.

## Häufige Probleme

**"prisma db push" schlägt fehl mit `P1001: Can't reach database server"**
→ Connection-String falsch. Prüfe ob `[YOUR-PASSWORD]` wirklich ersetzt ist und die URL nicht in Anführungszeichen mit Zeilenumbruch zerfällt.

**`Error: Environment variable not found: DATABASE_URL`**
→ `.env` existiert nicht im Hauptordner, oder Variablen sind leer.

**Beim Seed: `Unknown argument 'role'`**
→ Schema wurde noch nicht angewendet. Erst `npx prisma db push` ausführen, dann seed.

**Port 3000 belegt**
→ `npm run dev -- -p 3001` für anderen Port.
