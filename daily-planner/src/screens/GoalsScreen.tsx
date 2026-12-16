import { Link, useNavigate, useParams } from 'react-router-dom'
import { Page } from '../components/Shell'
import { Button, Card, IconButton, ProgressBar, ScreenHeader, Section, ZoneDot, cx } from '../components/ui'
import { TaskList } from '../components/TaskRow'
import { IconLeft, IconPlus } from '../components/icons'
import { t } from '../i18n'
import { useStore } from '../state/store'
import { useUI } from '../state/ui'
import { diffDays, formatDayShort, todayISO } from '../lib/dates'
import { distributeDates, goalProgress, goalTasks, goalTimeElapsed, live } from '../lib/planning'
import type { Goal } from '../data/types'

function dueLabel(g: Goal, today: string) {
  if (!g.due_date) return t('goals.noDue')
  const left = diffDays(today, g.due_date)
  return left < 0 ? `${formatDayShort(g.due_date)} · ${t('goals.overdue')}` : `${formatDayShort(g.due_date)} · ${t('goals.daysLeft', { days: left })}`
}

export function GoalCard({ goal }: { goal: Goal }) {
  const store = useStore()
  const today = todayISO()
  const zone = store.data.zones.find((z) => z.id === goal.zone_id)
  const p = goalProgress(goal, store.data.tasks)
  const count = goalTasks(goal, store.data.tasks).length
  return (
    <Link to={`/goals/${goal.id}`} className="block" data-testid="goal-card">
      <Card className="p-4">
        <div className="flex items-start gap-2">
          <span className="mt-1.5"><ZoneDot color={zone?.color} /></span>
          <div className="flex-1 min-w-0">
            <div className="font-semibold leading-snug">{goal.title}</div>
            <div className="text-xs text-muted mt-0.5">{zone?.name}{zone ? ' · ' : ''}{dueLabel(goal, today)}</div>
          </div>
          <div className="text-lg font-semibold tabular" data-testid="goal-progress">{p}%</div>
        </div>
        <div className="mt-3"><ProgressBar value={p} color={zone?.color} marker={goalTimeElapsed(goal, today)} label={goal.title} /></div>
        <div className="flex justify-between text-[11px] text-muted mt-1.5 tabular">
          <span>{formatDayShort(goal.start_date)}</span>
          <span>{t('goals.tasks')}: {count}</span>
          <span>{goal.due_date ? formatDayShort(goal.due_date) : '—'}</span>
        </div>
      </Card>
    </Link>
  )
}

export function GoalsScreen() {
  const store = useStore()
  const ui = useUI()
  const goals = live(store.data.goals)
  const active = goals.filter((g) => g.status === 'active')
  const done = goals.filter((g) => g.status === 'done')
  return (
    <Page>
      <ScreenHeader
        title={t('goals.title')}
        right={<Button variant="primary" onClick={() => ui.openGoal()} data-testid="new-goal"><IconPlus size={20} /> {t('goals.new')}</Button>}
      />
      <div className="mt-4 space-y-3">
        {active.length === 0 && <p className="text-muted text-sm px-4 py-8 text-center">{t('goals.empty')}</p>}
        {active.map((g) => <GoalCard key={g.id} goal={g} />)}
      </div>
      {done.length > 0 && (
        <Section title={t('goals.status.done')}>
          <div className="space-y-3 opacity-80">{done.map((g) => <GoalCard key={g.id} goal={g} />)}</div>
        </Section>
      )}
    </Page>
  )
}

export function GoalDetailScreen() {
  const { id } = useParams()
  const store = useStore()
  const ui = useUI()
  const navigate = useNavigate()
  const today = todayISO()
  const goal = store.data.goals.find((g) => g.id === id && !g.deleted_at)
  if (!goal) {
    return (
      <Page>
        <ScreenHeader title={t('goals.title')} />
        <p className="text-muted mt-6">{store.ready ? t('goals.notFound') : t('common.loading')}</p>
        <Link to="/goals" className="text-accent">{t('common.back')}</Link>
      </Page>
    )
  }
  const zone = store.data.zones.find((z) => z.id === goal.zone_id)
  const tasks = goalTasks(goal, store.data.tasks)
  const sorted = [...tasks].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || (a.start_time ?? '').localeCompare(b.start_time ?? '') || a.created_at.localeCompare(b.created_at))
  const undated = sorted.filter((x) => !x.date && x.status === 'todo')
  const p = goalProgress(goal, store.data.tasks)

  const distribute = () => {
    if (!goal.due_date) return store.toast(t('goals.distributeNeedsDue'))
    if (!undated.length) return store.toast(t('goals.nothingToDistribute'))
    const from = goal.start_date > today ? goal.start_date : today
    const to = goal.due_date < from ? from : goal.due_date
    const map = distributeDates(undated.map((x) => x.id), from, to)
    store.run(
      [...map.entries()].map(([taskId, date]) => ({ kind: 'update' as const, table: 'tasks' as const, id: taskId, patch: { date } })),
      t('goals.distributed', { count: map.size }),
    )
  }

  const remove = () => {
    if (!confirm(t('goals.deleteConfirm'))) return
    const now = new Date().toISOString()
    store.run(
      [
        ...tasks.map((x) => ({ kind: 'update' as const, table: 'tasks' as const, id: x.id, patch: { goal_id: null } })),
        { kind: 'update', table: 'goals', id: goal.id, patch: { deleted_at: now } },
      ],
      t('undo.deleted'),
    )
    navigate('/goals')
  }

  const setStatus = (status: Goal['status']) => store.run([{ kind: 'update', table: 'goals', id: goal.id, patch: { status } }], t('undo.updated'))

  return (
    <Page>
      <div className="pt-2 -ml-2">
        <IconButton label={t('common.back')} onClick={() => navigate('/goals')}><IconLeft /></IconButton>
      </div>
      <div className="flex items-start gap-2">
        <span className="mt-3"><ZoneDot color={zone?.color} size={12} /></span>
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight leading-tight">{goal.title}</h1>
          <p className="text-muted text-sm mt-1">{zone?.name}{zone ? ' · ' : ''}{dueLabel(goal, today)}</p>
        </div>
        <Button variant="ghost" onClick={() => ui.openGoal({ goal })}>{t('common.edit')}</Button>
      </div>

      <Card className="p-4 mt-4">
        <div className="flex justify-between mb-2">
          <span className="text-sm text-muted">{t('goals.progress')}</span>
          <span className="font-semibold tabular" data-testid="goal-detail-progress">{p}%</span>
        </div>
        <ProgressBar value={p} color={zone?.color} marker={goalTimeElapsed(goal, today)} label={t('goals.progress')} />
        <div className="flex justify-between text-[11px] text-muted mt-1.5 tabular">
          <span>{t('goals.start')}: {formatDayShort(goal.start_date)}</span>
          <span>{t('goals.due')}: {goal.due_date ? formatDayShort(goal.due_date) : '—'}</span>
        </div>
        {goal.why && <p className="mt-4 text-sm"><span className="text-muted">{t('goals.why')}:</span> {goal.why}</p>}
        {goal.success_criteria && <p className="mt-2 text-sm"><span className="text-muted">{t('goals.criteria')}:</span> {goal.success_criteria}</p>}
      </Card>

      <Section
        title={`${t('goals.tasks')} · ${tasks.length}`}
        action={<Button variant="ghost" onClick={() => ui.openTask({ defaults: { goal_id: goal.id, zone_id: goal.zone_id, date: null } })} data-testid="goal-add-task"><IconPlus size={18} /> {t('goals.addTask')}</Button>}
      >
        <TaskList tasks={sorted} showDate empty={t('goals.tasksEmpty')} />
        {undated.length > 0 && (
          <div className="mt-3">
            <Button full onClick={distribute} data-testid="distribute">{t('goals.distribute')}</Button>
            <p className={cx('text-xs text-muted mt-1.5 px-1')}>{goal.due_date ? t('goals.distributeHint') : t('goals.distributeNeedsDue')}</p>
          </div>
        )}
      </Section>

      <div className="mt-8 flex flex-col gap-2">
        {goal.status === 'active'
          ? <Button onClick={() => setStatus('done')}>{t('goals.markDone')}</Button>
          : <Button onClick={() => setStatus('active')}>{t('goals.reopen')}</Button>}
        <Button variant="danger" onClick={remove}>{t('common.delete')}</Button>
      </div>
    </Page>
  )
}
