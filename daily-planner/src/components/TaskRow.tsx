import type { ReactNode } from 'react'
import type { Task } from '../data/types'
import { taskActions, useStore } from '../state/store'
import { useUI } from '../state/ui'
import { formatDuration, relativeDayLabel, shortTime } from '../lib/dates'
import { FOCUS_LIMIT, tasksOnDate } from '../lib/planning'
import { IconCheck, IconStar } from './icons'
import { ZoneDot, cx } from './ui'
import { t } from '../i18n'

export function TaskRow({ task, showDate, actions: extra, showStar = true }: {
  task: Task
  showDate?: boolean
  actions?: ReactNode
  showStar?: boolean
}) {
  const store = useStore()
  const ui = useUI()
  const act = taskActions(store)
  const zone = store.data.zones.find((z) => z.id === task.zone_id)
  const goal = store.data.goals.find((g) => g.id === task.goal_id && !g.deleted_at)
  const done = task.status === 'done'

  const toggleStar = () => {
    if (task.priority !== 1 && task.date) {
      const focus = tasksOnDate(store.data.tasks, task.date).filter((x) => x.priority === 1)
      if (focus.length >= FOCUS_LIMIT) {
        store.toast(t('task.focusLimit'))
        return
      }
    }
    act.update(task.id, { priority: task.priority === 1 ? 2 : 1 })
  }

  const meta = [
    showDate && task.date ? relativeDayLabel(task.date) : null,
    task.start_time ? shortTime(task.start_time) : null,
    task.duration_min ? formatDuration(task.duration_min) : null,
    goal ? `◎ ${goal.title}` : null,
  ].filter(Boolean)

  return (
    <div className="flex items-center gap-1 pl-1 pr-1 py-1 min-h-14" data-testid="task-row">
      <button
        type="button"
        onClick={() => act.toggleDone(task)}
        aria-label={done ? t('task.markTodo') : t('task.markDone')}
        aria-pressed={done}
        className="min-w-11 min-h-11 flex items-center justify-center"
      >
        <span
          className={cx('w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors', done ? 'border-transparent' : 'border-muted/60')}
          style={done ? { background: zone?.color ?? 'var(--accent)' } : { borderColor: zone?.color }}
        >
          {done && <IconCheck size={16} strokeWidth={2.6} color="#1f1d1a" />}
        </span>
      </button>
      <button type="button" onClick={() => ui.openTask({ task })} className="flex-1 text-left min-h-11 py-1 min-w-0">
        <div className={cx('leading-snug break-words', done && 'line-through text-muted')}>{task.title}</div>
        {meta.length > 0 && (
          <div className="text-xs text-muted flex items-center gap-1.5 mt-0.5 tabular truncate">
            {zone && <ZoneDot color={zone.color} size={8} />}
            <span className="truncate">{meta.join(' · ')}</span>
          </div>
        )}
      </button>
      {extra}
      {showStar && task.date && (
        <button
          type="button"
          onClick={toggleStar}
          aria-label={t('today.focus')}
          aria-pressed={task.priority === 1}
          className={cx('min-w-11 min-h-11 flex items-center justify-center', task.priority === 1 ? 'text-amber-500' : 'text-muted/50')}
        >
          <IconStar size={20} filled={task.priority === 1} />
        </button>
      )}
    </div>
  )
}

export function TaskList({ tasks, showDate, empty }: { tasks: Task[]; showDate?: boolean; empty?: string }) {
  if (!tasks.length) return empty ? <p className="text-muted text-sm px-4 py-5 text-center">{empty}</p> : null
  return (
    <div className="bg-surface rounded-2xl border border-line divide-y divide-line">
      {tasks.map((task) => <TaskRow key={task.id} task={task} showDate={showDate} />)}
    </div>
  )
}
