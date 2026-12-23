import { cookies, headers } from 'next/headers'
import { SIDEBAR_COOKIE, THEME_COOKIE } from '@/lib/theme'
import { ResetTeamSelection } from '@/components/ResetTeamSelection'
import './globals.css'
import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import { getTeams, getSelectedTeamId } from '@/lib/team'
import { teamLabel } from '@/lib/labels'
import { TeamSwitcher } from '@/components/TeamSwitcher'
import { MobileNav, AreaStripe } from '@/components/MainNav'
import { SideNav } from '@/components/SideNav'
import { CommandPalette } from '@/components/CommandPalette'
import { PushSetup } from '@/components/PushSetup'
import { BirthdayBanner } from '@/components/BirthdayBanner'
import { PLAYER_AREA_HEADER } from '@/lib/auth'
import { getSession, isAdmin } from '@/lib/session'
import { hiddenNavHrefs } from '@/lib/permissions'

export const metadata: Metadata = {
  title: 'Hockey Performance Hub',
  description: 'Leistungs-, Athletik- und Scouting-Datenbank für Feldhockey-Teams',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Hockey Hub',
  },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#1B1A18' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Fragebogen-Link eines Spielers: Seite ohne Menü, auch wenn jemand angemeldet ist
  const playerArea = headers().get(PLAYER_AREA_HEADER) === '1'
  const session = playerArea ? null : getSession()
  const t = cookies().get(THEME_COOKIE)?.value
  const theme = t === 'dark' || t === 'system' ? t : 'light'
  const pinned = !!session && cookies().get(SIDEBAR_COOKIE)?.value === 'pinned'
  const hiddenHrefs = await hiddenNavHrefs()
  const allTeams = await getTeams()
  const teams = allTeams.filter((t) => !t.archived)
  const selectedId = getSelectedTeamId()
  const selected = teams.find((t) => t.id === selectedId)
  const subtitle = selected
    ? teamLabel(selected, { withName: true })
    : `Alle Mannschaften · ${teams.filter((t) => t.kind === 'PLAYERS').length}`

  return (
    <html lang="de" data-theme={theme} data-sidebar={pinned ? 'pinned' : undefined}>
      <body className={session ? 'with-sidebar' : undefined}>
        {session && (
          <SideNav isAdmin={isAdmin(session)} userName={session.name} hiddenHrefs={hiddenHrefs} initialPinned={pinned} />
        )}
        {session && selectedId && !selected && <ResetTeamSelection />}
        <header className="no-print sticky top-0 z-40 border-b border-border-tertiary bg-bg-primary/85 backdrop-blur-lg">
          <div className="max-w-7xl mx-auto px-4 h-14 md:h-16 flex items-center gap-3">
            {playerArea ? <span className="text-sm font-semibold">Hockey Hub</span> : (
            <Link href="/dashboard" className={`flex items-center gap-2.5 min-w-0 shrink-0 ${session ? 'lg:hidden' : ''}`}>
              <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-accent to-[#9C4A31] text-white flex items-center justify-center font-semibold shadow-sm">
                H
              </div>
              <div className="min-w-0 hidden sm:block">
                <div className="text-sm font-semibold leading-tight truncate">Hockey Hub</div>
                <div className="text-[11px] text-ink-tertiary truncate max-w-[220px]">{subtitle}</div>
              </div>
            </Link>
            )}
            {session && (
              <>
                <div className="min-w-0 flex-1 lg:max-w-64">
                  <TeamSwitcher teams={teams} current={selectedId ?? 'ALL'} />
                </div>
                <div className="shrink-0 ml-auto">
                  <CommandPalette isAdmin={isAdmin(session)} hiddenHrefs={hiddenHrefs} />
                </div>
              </>
            )}
          </div>
          {session && <AreaStripe isAdmin={isAdmin(session)} />}
        </header>
        <main className="max-w-7xl mx-auto px-4 pt-5 md:pt-8 pb-28 lg:pb-12">
          {!playerArea && (
            <>
              <BirthdayBanner />
              <PushSetup />
            </>
          )}
          {children}
        </main>
        {session && <MobileNav isAdmin={isAdmin(session)} userName={session?.name ?? null} hiddenHrefs={hiddenHrefs} />}
      </body>
    </html>
  )
}
