import { Link } from 'react-router-dom'
import { Page } from '../components/Shell'
import { Banner, Card, ProgressBar, ScreenHeader, Section, ZoneDot, cx } from '../components/ui'
import { TaskList, TaskRow } from '../components/TaskRow'
import { IconAlert, IconCalendarMove, IconInbox, IconTrash } from '../components/icons'
import { t } from '../i18n'
import { taskActions, useStore } from '../state/store'
import { formatDayLong, todayISO } from '../lib/dates'
import {
  focusTasks, goalProgress, goalTimeElapsed, isOverloaded, live, overdueTasks, overlapCount, plannedMinutes, tasksOnDate, weekZoneHours,
} from '../lib/planning'

export function TodayScreen() {
  const store = useStore()
  const act = taskActions(store)
  const today = todayISO()
  const { tasks, goals, zones } = store.data
  const day = tasksOnDate(tasks, today)
  const focus = focusTasks(day)
  const overdue = overdueTasks(tasks, today)
  const activeGoals = live(goals).filter((g) => g.status === 'active')
  const week = weekZoneHours(zones, tasks, today)
  const maxWeek = Math.max(60, ...week.map((w) => w.plannedMin))
  const overlaps = overlapCount(day)

  const moveAllToday = () =>
    store.run(overdue.map((x) => ({ kind: 'update' as const, table: 'tasks' as const, id: x.id, patch: { date: today, start_time: null } })), t('undo.moved'))

  return (
    <Page>
      <ScreenHeader title={t('today.title')} subtitle={formatDayLong(today)} />

      {(isOverloaded(day) || overlaps > 0) && (
        <div className="mt-4 space-y-2">
          {isOverloaded(day) && (
            <Banner icon={<IconAlert size={18} />}>{t('overload.warning', { hours: Math.round(plannedMinutes(day) / 6) / 10 })}</Banner>
          )}
          {overlaps > 0 && (
            <Banner icon={<IconAlert size={18} />}>
              <Link to="/timeline" className="underline">{t('overload.overlap', { count: overlaps })}</Link>
            </Banner>
          )}
        </div>
      )}

      {overdue.length > 0 && (
        <Section
          title={`${t('today.overdue')} · ${overdue.length}`}
          hint={t('today.overdueHint')}
          action={overdue.length > 1 ? <button className="text-accent text-sm min-h-11 px-1" onClick={moveAllToday}>{t('today.moveToday')} {t('today.allSuffix')}</button> : undefined}
        >
          <div className="bg-surface rounded-2xl border border-line divide-y divide-line" data-testid="overdue">
            {overdue.map((task) => (
              <div key={task.id}>
                <TaskRow task={task} showDate showStar={false} />
                <div className="flex gap-1 pl-12 pb-2 -mt-1 flex-wrap">
                  <button className="min-h-11 px-3 rounded-full bg-surface-2 text-sm inline-flex items-center gap-1.5" onClick={() => act.move(task.id, { date: today, start_time: null })}>
                    <IconCalendarMove size={16} /> {t('today.moveToday')}
                  </button>
                  <button className="min-h-11 px-3 rounded-full bg-surface-2 text-sm inline-flex items-center gap-1.5" onClick={() => act.move(task.id, { date: null, start_time: null })}>
                    <IconInbox size={16} /> {t('today.toInbox')}
                  </button>
                  <button className="min-h-11 px-3 rounded-full bg-surface-2 text-sm text-danger inline-flex items-center gap-1.5" onClick={() => act.remove(task.id)}>
                    <IconTrash size={16} /> {t('common.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title={t('today.focus')} hint={focus.length ? undefined : t('today.focusHint')}>
        {focus.length > 0 && <TaskList tasks={focus} />}
      </Section>

      <Section title={t('today.feed')}>
        <TaskList tasks={day.filter((x) => x.priority !== 1 || !focus.includes(x))} empty={day.length ? undefined : t('today.empty')} />
      </Section>

      {activeGoals.length > 0 && (
        <Section title={t('today.goals')}>
          <Card className="divide-y divide-line">
            {activeGoals.map((g) => {
              const zone = zones.find((z) => z.id === g.zone_id)
              const p = goalProgress(g, tasks)
              return (
                <Link key={g.id} to={`/goals/${g.id}`} className="block px-4 py-3 min-h-11">
                  <div className="flex items-center gap-2 mb-2">
                    <ZoneDot color={zone?.color} />
                    <span className="flex-1 truncate">{g.title}</span>
                    <span className="text-sm text-muted tabular">{p}%</span>
                  </div>
                  <ProgressBar value={p} color={zone?.color} marker={goalTimeElapsed(g, today)} label={g.title} />
                </Link>
              )
            })}
          </Card>
        </Section>
      )}

      <Section title={t('today.weekZones')}>
        <Card className="px-4 py-3 space-y-3">
          {week.map(({ zone, plannedMin, doneMin }) => (
            <div key={zone.id}>
              <div className="flex justify-between text-sm mb-1">
                <span className="flex items-center gap-2"><ZoneDot color={zone.color} /> {zone.name}</span>
                <span className="text-muted tabular">
                  {fmtH(doneMin)} / {fmtH(plannedMin)} {t('common.hoursShort')}
                </span>
              </div>
              <div className="relative h-2.5 rounded-full bg-surface-2 overflow-hidden" aria-label={`${zone.name}: ${t('today.planned')} ${fmtH(plannedMin)}, ${t('today.doneLabel')} ${fmtH(doneMin)}`}>
                <div className="absolute inset-y-0 left-0 rounded-full opacity-40" style={{ width: `${(plannedMin / maxWeek) * 100}%`, background: zone.color }} />
                <div className={cx('absolute inset-y-0 left-0 rounded-full')} style={{ width: `${(doneMin / maxWeek) * 100}%`, background: zone.color }} />
              </div>
            </div>
          ))}
          <p className="text-xs text-muted">{t('today.doneLabel')} / {t('today.planned')}</p>
        </Card>
      </Section>
    </Page>
  )
}

const fmtH = (min: number) => (Math.round(min / 6) / 10).toString().replace('.', ',')
