import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import clsx from 'clsx'
import { isSupabaseConfigured } from '../lib/supabase'

const links = [
  { to: '/', label: 'Map', end: true },
  { to: '/debt-clock', label: 'Debt Clock' },
  { to: '/trends', label: 'Trends' },
  { to: '/submit', label: 'Submit' },
  { to: '/about', label: 'About' },
]

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="z-40 flex shrink-0 items-center justify-between gap-4 border-b border-shell-dim/80 bg-shell/90 px-4 py-3 backdrop-blur-md md:px-6">
        <NavLink to="/" className="group flex items-center gap-2 no-underline">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-yolk text-lg shadow-sm transition group-hover:scale-105">
            🥚
          </span>
          <div className="leading-tight">
            <div className="font-display text-xl font-bold tracking-tight text-ink">EggDex</div>
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">
              unit cost or bust
            </div>
          </div>
        </NavLink>

        <nav className="flex flex-wrap items-center justify-end gap-1 md:gap-2">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                clsx(
                  'rounded-full px-3 py-1.5 text-sm font-medium transition no-underline',
                  isActive
                    ? 'bg-ink text-shell'
                    : 'text-ink-muted hover:bg-shell-dim hover:text-ink',
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>

      {!isSupabaseConfigured && (
        <div className="shrink-0 bg-yolk/30 px-4 py-1.5 text-center text-xs text-ink-muted">
          Demo mode — add <code className="font-mono">VITE_SUPABASE_URL</code> &amp;{' '}
          <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to connect live data.
        </div>
      )}

      <main className="min-h-0 flex-1">{children}</main>
    </div>
  )
}
