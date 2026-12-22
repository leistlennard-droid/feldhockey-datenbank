import { PrismaClient, Position, PlayerStatus, Hand, TestType, Mood, ConversationTopic, ScoutingStatus } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Cleanup
  await prisma.scoutingReport.deleteMany()
  await prisma.scoutingTarget.deleteMany()
  await prisma.characterRating.deleteMany()
  await prisma.conversation.deleteMany()
  await prisma.gameStat.deleteMany()
  await prisma.athleticTest.deleteMany()
  await prisma.anthropometry.deleteMany()
  await prisma.note.deleteMany()
  await prisma.trainingPlan.deleteMany()
  await prisma.player.deleteMany()
  await prisma.team.deleteMany()
  await prisma.user.deleteMany()

  // Users
  const coach = await prisma.user.create({
    data: { email: 'coach@hcbeispiel.de', name: 'M. Krüger', role: 'COACH' },
  })
  const athletic = await prisma.user.create({
    data: { email: 'athletik@hcbeispiel.de', name: 'J. Bauer', role: 'ATHLETIC' },
  })
  await prisma.user.create({
    data: { email: 'physio@hcbeispiel.de', name: 'S. Linke', role: 'PHYSIO' },
  })

  // Teams (mehrere Mannschaften)
  const damen1 = await prisma.team.create({
    data: { name: 'HC Beispiel', season: '2025/26', category: 'Damen 1' },
  })
  const damen2 = await prisma.team.create({
    data: { name: 'HC Beispiel', season: '2025/26', category: 'Damen 2' },
  })

  // Spielerinnen
  const playerData = [
    { firstName: 'Lena', lastName: 'Mertens', birth: '2001-03-14', pos: 'MID', captain: true, jersey: 10, team: damen1.id },
    { firstName: 'Sophie', lastName: 'Hartmann', birth: '2003-07-22', pos: 'MID', jersey: 8, team: damen1.id },
    { firstName: 'Anna', lastName: 'Becker', birth: '1999-11-05', pos: 'MID', jersey: 14, team: damen1.id },
    { firstName: 'Marie', lastName: 'König', birth: '2006-02-18', pos: 'MS', jersey: 19, status: 'RETURNING', team: damen1.id, statusUntil: '2026-06-10', statusNote: 'Aufbau nach Sprunggelenk-OP' },
    { firstName: 'Julia', lastName: 'Weber', birth: '1998-08-30', pos: 'MS', jersey: 9, team: damen1.id },
    { firstName: 'Clara', lastName: 'Schmidt', birth: '2000-05-12', pos: 'IV', jersey: 3, team: damen1.id },
    { firstName: 'Nina', lastName: 'Albrecht', birth: '2002-09-08', pos: 'IV', jersey: 5, status: 'INJURED', team: damen1.id, statusUntil: '2026-07-01', statusNote: 'Innenbandanriss li. Knie' },
    { firstName: 'Ronja', lastName: 'Fischer', birth: '1997-04-25', pos: 'GK', jersey: 1, team: damen1.id },
    { firstName: 'Emma', lastName: 'Vogel', birth: '2007-01-20', pos: 'MID', jersey: 22, team: damen2.id },
    { firstName: 'Hanna', lastName: 'Roth', birth: '2008-03-11', pos: 'MS', jersey: 7, team: damen2.id },
    { firstName: 'Pia', lastName: 'Lang', birth: '2007-10-02', pos: 'IV', jersey: 4, team: damen2.id },
  ] as const

  const players: { [k: string]: string } = {}
  for (const p of playerData) {
    const created = await prisma.player.create({
      data: {
        firstName: p.firstName,
        lastName: p.lastName,
        birthDate: new Date(p.birth),
        position: p.pos as Position,
        jerseyNumber: p.jersey,
        isCaptain: 'captain' in p ? !!p.captain : false,
        status: ('status' in p ? p.status : 'AVAILABLE') as PlayerStatus,
        statusUntil: 'statusUntil' in p && p.statusUntil ? new Date(p.statusUntil) : null,
        statusNote: 'statusNote' in p ? (p.statusNote as string) : null,
        dominantHand: Hand.RIGHT,
        stickLength: 36.5,
        teamId: p.team,
      },
    })
    players[p.firstName] = created.id
  }

  // Anthropometrie für Lena (Zeitverlauf)
  const lenaId = players['Lena']
  const dates = ['2025-08-01', '2025-11-01', '2026-02-01', '2026-05-04']
  const weights = [60.0, 60.6, 61.0, 61.4]
  const bfs = [20.1, 19.6, 19.2, 18.9]
  for (let i = 0; i < dates.length; i++) {
    await prisma.anthropometry.create({
      data: {
        playerId: lenaId,
        measuredAt: new Date(dates[i]),
        height: 168,
        weight: weights[i],
        bodyFatPct: bfs[i],
        wingspan: 171,
      },
    })
  }

  // Athletik — kanonische Testbatterie (Lena Verlauf, IFT 30-15)
  const iftSeries = [
    { date: '2025-08-01', value: 19.5 },
    { date: '2025-11-01', value: 20.0 },
    { date: '2026-02-01', value: 20.5 },
    { date: '2026-05-04', value: 21.0 },
  ]
  for (const t of iftSeries) {
    await prisma.athleticTest.create({
      data: { playerId: lenaId, testedAt: new Date(t.date), testType: TestType.IFT_30_15, value: t.value, unit: 'km/h', condition: 'Halle' },
    })
  }
  const sprintSeries = [
    { date: '2025-08-01', value: 4.52 },
    { date: '2025-11-01', value: 4.46 },
    { date: '2026-02-01', value: 4.42 },
    { date: '2026-05-04', value: 4.38 },
  ]
  for (const t of sprintSeries) {
    await prisma.athleticTest.create({
      data: { playerId: lenaId, testedAt: new Date(t.date), testType: TestType.SPRINT_30M, value: t.value, unit: 's' },
    })
  }
  await prisma.athleticTest.create({
    data: { playerId: lenaId, testedAt: new Date('2026-05-04'), testType: TestType.SPRINT_10M, value: 1.91, unit: 's' },
  })
  await prisma.athleticTest.create({
    data: { playerId: lenaId, testedAt: new Date('2026-05-04'), testType: TestType.CHANGE_OF_DIRECTION, value: 2.42, unit: 's' },
  })
  await prisma.athleticTest.create({
    data: { playerId: lenaId, testedAt: new Date('2026-05-04'), testType: TestType.ROTATION_THROW_R, value: 11.8, unit: 'm' },
  })
  await prisma.athleticTest.create({
    data: { playerId: lenaId, testedAt: new Date('2026-05-04'), testType: TestType.ROTATION_THROW_L, value: 10.9, unit: 'm' },
  })

  // Team-Tests letzte Testbatterie (04.05.2026)
  const teamTests = [
    { name: 'Sophie', ift: 21.5, s10: 1.86, s30: 4.29, cod: 2.35, rr: 12.4, rl: 11.6 },
    { name: 'Anna',   ift: 19.5, s10: 1.94, s30: 4.51, cod: 2.49, rr: 10.8, rl: 10.2 },
    { name: 'Marie',  ift: 18.5, s10: 1.98, s30: 4.62, cod: 2.55, rr: 10.1, rl: 9.7 },
    { name: 'Julia',  ift: 20.5, s10: 1.88, s30: 4.33, cod: 2.40, rr: 12.0, rl: 11.3 },
    { name: 'Clara',  ift: 19.0, s10: 1.95, s30: 4.55, cod: 2.50, rr: 11.2, rl: 10.6 },
    { name: 'Ronja',  ift: 18.0, s10: 2.01, s30: 4.71, cod: 2.60, rr: 9.9,  rl: 9.4 },
    { name: 'Emma',   ift: 18.5, s10: 1.99, s30: 4.66, cod: 2.58, rr: 9.6,  rl: 9.1 },
    { name: 'Hanna',  ift: 17.5, s10: 2.03, s30: 4.78, cod: 2.66, rr: 9.2,  rl: 8.8 },
    { name: 'Pia',    ift: 18.0, s10: 2.00, s30: 4.70, cod: 2.62, rr: 9.4,  rl: 9.0 },
  ]
  for (const t of teamTests) {
    const pid = players[t.name]
    if (!pid) continue
    const d = new Date('2026-05-04')
    await prisma.athleticTest.create({ data: { playerId: pid, testedAt: d, testType: TestType.IFT_30_15, value: t.ift, unit: 'km/h' } })
    await prisma.athleticTest.create({ data: { playerId: pid, testedAt: d, testType: TestType.SPRINT_10M, value: t.s10, unit: 's' } })
    await prisma.athleticTest.create({ data: { playerId: pid, testedAt: d, testType: TestType.SPRINT_30M, value: t.s30, unit: 's' } })
    await prisma.athleticTest.create({ data: { playerId: pid, testedAt: d, testType: TestType.CHANGE_OF_DIRECTION, value: t.cod, unit: 's' } })
    await prisma.athleticTest.create({ data: { playerId: pid, testedAt: d, testType: TestType.ROTATION_THROW_R, value: t.rr, unit: 'm' } })
    await prisma.athleticTest.create({ data: { playerId: pid, testedAt: d, testType: TestType.ROTATION_THROW_L, value: t.rl, unit: 'm' } })
  }

  // Game Stats Lena letzte Saison
  await prisma.gameStat.create({
    data: {
      playerId: lenaId,
      date: new Date('2026-05-09'),
      opponent: 'SV West',
      homeAway: 'HOME',
      result: '3:2',
      minutesPlayed: 60,
      goals: 1, assists: 2,
      passesCompleted: 42, passesAttempted: 50, turnovers: 4,
      tackles: 6, interceptions: 4, oneVsOneWon: 7, oneVsOneAttempted: 12,
      coachRating: 8.0,
      notes: 'Sehr starke Leistung im Spielaufbau.',
    },
  })
  await prisma.gameStat.create({
    data: {
      playerId: lenaId,
      date: new Date('2026-04-18'),
      opponent: 'HTC München',
      homeAway: 'HOME',
      result: '2:2',
      minutesPlayed: 60,
      goals: 0, assists: 1,
      passesCompleted: 34, passesAttempted: 50, turnovers: 7,
      tackles: 5, interceptions: 3, oneVsOneWon: 4, oneVsOneAttempted: 9,
      coachRating: 6.5,
      notes: 'Pass-Quote im letzten Drittel zu niedrig (68%).',
    },
  })

  // Conversations Lena
  await prisma.conversation.create({
    data: {
      playerId: lenaId,
      date: new Date('2026-05-02'),
      topic: ConversationTopic.SEASON_REVIEW,
      mood: Mood.POSITIVE,
      tags: ['Führung', 'Karriere'],
      summary: 'Lena will Kapitänsrolle aktiver leben',
      notes: 'Plant Q-Trainer-Schein. Vereinbarung: monatliche Mentor-Sessions mit Trainerstab.',
      agreements: 'Monatliche Mentor-Session, erstmals 15.05.2026',
      ledById: coach.id,
    },
  })
  await prisma.conversation.create({
    data: {
      playerId: lenaId,
      date: new Date('2026-04-18'),
      topic: ConversationTopic.GAME_ANALYSIS,
      mood: Mood.NEUTRAL,
      tags: ['Technik', 'Spielanalyse'],
      summary: 'Pass-Genauigkeit im letzten Drittel zu niedrig (68%)',
      notes: 'Konkrete Spielsituationen besprochen. Lena erkennt das Problem klar.',
      agreements: '2× Wo. Spielform 4-gg-2 in Hälfte 16',
      ledById: athletic.id,
    },
  })
  await prisma.conversation.create({
    data: {
      playerId: players['Marie'],
      date: new Date('2026-04-28'),
      topic: ConversationTopic.PERSONAL,
      mood: Mood.TENSE,
      tags: ['Schule', 'Belastung'],
      summary: 'Doppelbelastung Studium + Training, Schlaf reduziert',
      notes: 'Schläft regelmäßig unter 6h. Lernphasen blockieren Trainingsabende.',
      agreements: '1 Trainingseinheit pro Woche tauschen, Physio-Check',
      confidential: true,
      ledById: coach.id,
    },
  })

  // Character Ratings Lena (zwei Zeitpunkte)
  await prisma.characterRating.create({
    data: {
      playerId: lenaId,
      ratedAt: new Date('2025-08-15'),
      leadership: 7.5, coachability: 8.8, resilience: 7.0,
      teamIntegration: 8.5, workEthic: 9.0,
    },
  })
  await prisma.characterRating.create({
    data: {
      playerId: lenaId,
      ratedAt: new Date('2026-05-01'),
      leadership: 8.5, coachability: 9.0, resilience: 7.5,
      teamIntegration: 8.8, workEthic: 9.2,
      notes: 'Deutliche Entwicklung im Leadership.',
    },
  })

  // Scouting Targets
  const charlotte = await prisma.scoutingTarget.create({
    data: {
      firstName: 'Charlotte',
      lastName: 'Lindner',
      birthDate: new Date('2003-06-12'),
      position: Position.MS,
      currentClub: 'HC Nord',
      teamId: damen1.id,
      status: ScoutingStatus.TALKING,
      fitScore: 87,
      strengths: ['Hohe Sprint-Geschwindigkeit (4,21 s / 30 m)', 'Stark im 1-gg-1', 'Pressing-Resistenz'],
      weaknesses: ['Defensives Arbeiten gegen den Ball', 'Strafecken-Variante als Schleifer'],
    },
  })
  await prisma.scoutingReport.create({
    data: {
      targetId: charlotte.id,
      date: new Date('2026-05-05'),
      context: 'HC Nord vs. SV West',
      rating: 8.0,
      notes: '2 Tore, hohe Laufleistung, sehr gute Antritte. Defensives Stellungsspiel ausbaufähig.',
      strengths: 'Abschluss, Antritt',
      weaknesses: 'Stellungsspiel ohne Ball',
      scoutId: coach.id,
    },
  })
  await prisma.scoutingReport.create({
    data: {
      targetId: charlotte.id,
      date: new Date('2026-04-21'),
      context: 'DM U21',
      rating: 7.0,
      notes: 'Im Turnier konstant, gegen physisch stärkere Gegner manchmal aus dem Spiel. Charakter sehr positiv.',
      scoutId: athletic.id,
    },
  })

  await prisma.scoutingTarget.create({
    data: {
      firstName: 'Mia',
      lastName: 'Schreiber',
      birthDate: new Date('2005-02-20'),
      position: Position.MID,
      currentClub: 'SV Düsseldorf',
      teamId: damen1.id,
      status: ScoutingStatus.CONTACT,
      fitScore: 78,
      strengths: ['Spielintelligenz', 'Pass-Genauigkeit'],
      weaknesses: ['Athletik unterdurchschnittlich'],
    },
  })
  await prisma.scoutingTarget.create({
    data: {
      firstName: 'Lina',
      lastName: 'Voss',
      birthDate: new Date('2006-09-03'),
      position: Position.MS,
      currentClub: 'UHC Hamburg',
      teamId: damen1.id,
      status: ScoutingStatus.OFFER_MADE,
      fitScore: 84,
      strengths: ['Torgefährlichkeit', 'Drag-Flick'],
      weaknesses: ['Defensivverhalten'],
    },
  })

  // Trainer-Scouting (Mannschaft mit kind = STAFF, nur Admins / zugewiesene Nutzer)
  const trainer = await prisma.team.create({
    data: { name: 'HC Beispiel', category: 'Trainer', kind: 'STAFF' },
  })
  await prisma.scoutingTarget.create({
    data: {
      firstName: 'Robin',
      lastName: 'Keller',
      birthDate: new Date('1986-04-17'),
      position: Position.UNKNOWN,
      currentClub: 'TSV Muster',
      teamId: trainer.id,
      status: ScoutingStatus.TALKING,
      coachRole: 'HEAD',
      license: 'A-Lizenz',
      targetTeam: 'Damen 1',
      availableFrom: new Date('2027-07-01'),
      experience: 'TSV Muster Damen (seit 2022), davor wU18',
      strengths: ['Klare Spielidee', 'Entwicklung junger Spielerinnen'],
      weaknesses: ['Wenig Erfahrung in der 1. Liga'],
      reports: {
        create: {
          date: new Date('2026-12-10'),
          occasion: 'TRAINING',
          context: 'Einheit Damen, Pressing',
          rating: 7.7,
          cTraining: 8,
          cTactics: 8,
          cCommunication: 7,
          recommendation: 'WATCH',
          strengths: 'Gut strukturiert, viel Spielzeit',
          weaknesses: 'Wie viel Zeit neben dem Beruf?',
          notes: 'Zweites Gespräch vereinbaren.',
        },
      },
    },
  })

  await prisma.scoutingTarget.create({
    data: {
      firstName: 'Alex',
      lastName: 'Brandt',
      position: Position.UNKNOWN,
      currentClub: 'HC Beispiel',
      teamId: trainer.id,
      status: ScoutingStatus.SIGNED,
      inClub: true,
      coachRole: 'ASSISTANT',
      license: 'B-Lizenz',
      targetTeam: 'Damen 1',
    },
  })

  console.log('✅ Seed abgeschlossen.')
  console.log(`   ${playerData.length} Spielerinnen in 2 Teams angelegt`)
  console.log('   Athletik-Batterie: IFT 30-15, 10/30 m, Richtungswechsel, Rotationswurf re./li.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
