import { prisma } from '@/lib/prisma'

// Vollständiger Daten-Export (alle fachlichen Tabellen).
// Bewusst NICHT enthalten: LoginThrottle, PushSubscription (transient/Geräte-Keys).
// Antworten der Fragebögen (Gesundheitsdaten) nur im automatischen Tages-Backup, das nach
// 14 Tagen überschrieben wird. Ein heruntergeladenes Backup enthält sie nicht, sonst
// könnten gelöschte Antworten dort unbegrenzt liegen bleiben.
export async function buildBackup({ surveyAnswers = false }: { surveyAnswers?: boolean } = {}) {
  const [
    teams,
    players,
    teamMemberships,
    users,
    lineups,
    absences,
    absenceUpdates,
    playerAudits,
    anthropometry,
    athleticTests,
    testSessions,
    gameStats,
    conversations,
    characterRatings,
    skillAssessments,
    trainingPlans,
    notes,
    scoutingTargets,
    scoutingAudits,
    scoutingReports,
    coachTalks,
    coachAgreements,
    cornerJobs,
    playerCornerRoles,
    substitutionPlans,
    surveyAccess,
    wellnessEntries,
    sessionFeedbacks,
  ] = await Promise.all([
    prisma.team.findMany(),
    prisma.player.findMany(),
    prisma.teamMembership.findMany(),
    prisma.user.findMany(),
    prisma.lineup.findMany(),
    prisma.absence.findMany(),
    prisma.absenceUpdate.findMany(),
    prisma.playerAudit.findMany(),
    prisma.anthropometry.findMany(),
    prisma.athleticTest.findMany(),
    prisma.testSession.findMany(),
    prisma.gameStat.findMany(),
    prisma.conversation.findMany(),
    prisma.characterRating.findMany(),
    prisma.skillAssessment.findMany(),
    prisma.trainingPlan.findMany(),
    prisma.note.findMany(),
    prisma.scoutingTarget.findMany(),
    prisma.scoutingAudit.findMany(),
    prisma.scoutingReport.findMany(),
    prisma.coachTalk.findMany(),
    prisma.coachAgreement.findMany(),
    prisma.cornerJob.findMany(),
    prisma.playerCornerRole.findMany(),
    prisma.substitutionPlan.findMany(),
    // ohne Token: wer das Backup liest, soll keine Fragebogen-Links öffnen können
    prisma.surveyAccess.findMany().then((rows) => rows.map(({ token: _token, ...r }) => r)),
    surveyAnswers ? prisma.wellnessEntry.findMany() : [],
    surveyAnswers ? prisma.sessionFeedback.findMany() : [],
  ])

  const data = {
    teams,
    players,
    teamMemberships,
    users,
    lineups,
    absences,
    absenceUpdates,
    playerAudits,
    anthropometry,
    athleticTests,
    testSessions,
    gameStats,
    conversations,
    characterRatings,
    skillAssessments,
    trainingPlans,
    notes,
    scoutingTargets,
    scoutingAudits,
    scoutingReports,
    coachTalks,
    coachAgreements,
    cornerJobs,
    playerCornerRoles,
    substitutionPlans,
    surveyAccess,
    wellnessEntries,
    sessionFeedbacks,
  }

  const counts = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [k, (v as unknown[]).length]),
  )

  return {
    meta: {
      app: 'hockey-performance-hub',
      version: 1,
      generatedAt: new Date().toISOString(),
      counts,
    },
    data,
  }
}
