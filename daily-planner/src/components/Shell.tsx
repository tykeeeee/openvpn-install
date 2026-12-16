import { NavLink, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { IconInbox, IconMore, IconPlus, IconSun, IconTarget, IconTimeline } from './icons'
import { cx } from './ui'
import { t } from '../i18n'
import { useStore } from '../state/store'
import { useUI } from '../state/ui'
import { todayISO } from '../lib/dates'

const tabs = [
  { to: '/', label: 'nav.today', icon: IconSun, end: true },
  { to: '/timeline', label: 'nav.timeline', icon: IconTimeline },
  { to: '/goals', label: 'nav.goals', icon: IconTarget },
  { to: '/inbox', label: 'nav.inbox', icon: IconInbox },
  { to: '/settings', label: 'nav.settings', icon: IconMore },
]

export function BottomNav() {
  const store = useStore()
  const inboxCount = store.data.tasks.filter((x) => !x.deleted_at && !x.parent_id && x.date === null && x.status === 'todo').length
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur border-t border-line pb-safe" aria-label={t('app.mainNav')}>
      <ul className="max-w-2xl mx-auto grid grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) => cx('flex flex-col items-center justify-center gap-0.5 min-h-14 text-[11px] relative', isActive ? 'text-accent font-semibold' : 'text-muted')}
            >
              <Icon size={24} />
              <span>{t(label)}</span>
              {to === '/inbox' && inboxCount > 0 && (
                <span className="absolute top-1.5 left-1/2 ml-2 min-w-4 h-4 px-1 rounded-full bg-accent text-accent-ink text-[10px] leading-4 text-center tabular">{inboxCount}</span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function Fab() {
  const ui = useUI()
  const location = useLocation()
  if (location.pathname.startsWith('/settings')) return null
  const defaults = location.pathname.startsWith('/inbox') ? { date: null } : { date: todayISO() }
  return (
    <button
      type="button"
      onClick={() => ui.openTask({ defaults })}
      aria-label={t('task.new')}
      data-testid="fab"
      className="fixed z-30 right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] w-14 h-14 rounded-full bg-accent text-accent-ink shadow-lg flex items-center justify-center active:scale-95 transition-transform"
    >
      <IconPlus size={28} strokeWidth={2.2} />
    </button>
  )
}

export function Toasts() {
  const store = useStore()
  return (
    <div className="fixed z-40 inset-x-0 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
      {store.toasts.map((x) => (
        <div
          key={x.id}
          role="status"
          className={cx('pointer-events-auto max-w-md w-full flex items-center gap-3 rounded-2xl px-4 py-2 shadow-lg fade-in', x.kind === 'error' ? 'bg-danger text-white' : 'bg-ink text-bg')}
        >
          <span className="flex-1 text-sm py-1.5">{x.message}</span>
          {x.undo && store.canUndo && (
            <button type="button" onClick={store.undo} className="min-h-11 px-2 font-semibold text-accent" data-testid="undo">
              <span className="text-[color:var(--bg)] underline underline-offset-2">{t('common.undo')}</span>
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function Page({ children }: { children: ReactNode }) {
  return <main className="max-w-2xl mx-auto px-4 pt-safe pb-[calc(9rem+env(safe-area-inset-bottom))]">{children}</main>
}
