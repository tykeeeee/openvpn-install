// Чистая логика планирования: прогресс, перегрузка, пересечения, свободное время.
import type { Goal, Task, Zone } from '../data/types'
import { addDays, diffDays, timeToMin, weekStart, type ISODate } from './dates'

export const OVERLOAD_MINUTES = 10 * 60
export const FOCUS_LIMIT = 3
export const DAY_START_MIN = 8 * 60
export const DAY_END_MIN = 22 * 60
export const DEFAULT_DURATION = 30

export const live = <T extends { deleted_at: string | null }>(rows: T[]) => rows.filter((r) => !r.deleted_at)

export function goalTasks(goal: Goal, tasks: Task[]): Task[] {
  return tasks.filter((t) => t.goal_id === goal.id && !t.deleted_at && !t.parent_id && t.status !== 'cancelled')
}

/** Прогресс цели в процентах: доля выполненных задач. Достигнутая цель — 100%. */
export function goalProgress(goal: Goal, tasks: Task[]): number {
  if (goal.status === 'done') return 100
  const list = goalTasks(goal, tasks)
  if (!list.length) return 0
  return Math.round((list.filter((t) => t.status === 'done').length / list.length) * 100)
}

/** Доля прошедшего времени от старта до срока, 0..100 */
export function goalTimeElapsed(goal: Goal, today: ISODate): number | null {
  if (!goal.due_date) return null
  const total = diffDays(goal.start_date, goal.due_date)
  if (total <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((diffDays(goal.start_date, today) / total) * 100)))
}

export function tasksOnDate(tasks: Task[], date: ISODate): Task[] {
  return tasks
    .filter((t) => !t.deleted_at && !t.parent_id && t.date === date && t.status !== 'cancelled')
    .sort(compareTasks)
}

export function compareTasks(a: Task, b: Task): number {
  if (a.start_time && b.start_time) return a.start_time.localeCompare(b.start_time)
  if (a.start_time) return -1
  if (b.start_time) return 1
  if (a.priority !== b.priority) return a.priority - b.priority
  return a.created_at.localeCompare(b.created_at)
}

export function overdueTasks(tasks: Task[], today: ISODate): Task[] {
  return tasks
    .filter((t) => !t.deleted_at && !t.parent_id && t.status === 'todo' && t.date !== null && t.date < today)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))
}

export function inboxTasks(tasks: Task[]): Task[] {
  return tasks
    .filter((t) => !t.deleted_at && !t.parent_id && t.date === null && t.status === 'todo')
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export function plannedMinutes(dayTasks: Task[]): number {
  return dayTasks.filter((t) => t.status !== 'cancelled').reduce((s, t) => s + (t.duration_min ?? 0), 0)
}

export function isOverloaded(dayTasks: Task[]): boolean {
  return plannedMinutes(dayTasks) > OVERLOAD_MINUTES
}

interface Interval {
  id: string
  start: number
  end: number
}

function intervals(dayTasks: Task[]): Interval[] {
  return dayTasks
    .filter((t) => t.start_time && t.status !== 'cancelled')
    .map((t) => {
      const start = timeToMin(t.start_time!)
      return { id: t.id, start, end: start + (t.duration_min ?? DEFAULT_DURATION) }
    })
    .sort((a, b) => a.start - b.start || a.end - b.end)
}

/** Раскладка блоков таймлайна: пересекающиеся дела встают в соседние колонки. */
export function layoutDay(dayTasks: Task[]): Map<string, { col: number; cols: number; overlaps: boolean }> {
  const res = new Map<string, { col: number; cols: number; overlaps: boolean }>()
  const items = intervals(dayTasks)
  let cluster: (Interval & { col: number })[] = []
  let clusterEnd = -1
  const flush = () => {
    const cols = Math.max(1, ...cluster.map((c) => c.col + 1))
    for (const c of cluster) res.set(c.id, { col: c.col, cols, overlaps: cluster.length > 1 })
    cluster = []
  }
  for (const it of items) {
    if (cluster.length && it.start >= clusterEnd) flush()
    const used = new Set(cluster.filter((c) => c.end > it.start).map((c) => c.col))
    let col = 0
    while (used.has(col)) col++
    cluster.push({ ...it, col })
    clusterEnd = Math.max(clusterEnd, it.end)
  }
  if (cluster.length) flush()
  return res
}

export function overlapCount(dayTasks: Task[]): number {
  let n = 0
  for (const v of layoutDay(dayTasks).values()) if (v.overlaps) n++
  return n
}

/** Первое свободное окно нужной длины (шаг 15 минут) в рабочих часах дня. */
export function findFreeSlot(
  dayTasks: Task[],
  duration: number,
  opts: { from?: number; dayStart?: number; dayEnd?: number; ignoreId?: string } = {},
): number | null {
  const dayStart = opts.dayStart ?? DAY_START_MIN
  const dayEnd = opts.dayEnd ?? DAY_END_MIN
  const busy = intervals(dayTasks.filter((t) => t.id !== opts.ignoreId && t.status !== 'done'))
  let cursor = Math.max(dayStart, Math.ceil((opts.from ?? dayStart) / 15) * 15)
  for (const b of busy) {
    if (b.end <= cursor) continue
    if (b.start - cursor >= duration) return cursor
    cursor = Math.max(cursor, Math.ceil(b.end / 15) * 15)
  }
  return cursor + duration <= dayEnd ? cursor : null
}

/** Распределяет задачи без даты равномерно от start до due (включительно). */
export function distributeDates(taskIds: string[], start: ISODate, due: ISODate): Map<string, ISODate> {
  const res = new Map<string, ISODate>()
  const days = Math.max(0, diffDays(start, due))
  const n = taskIds.length
  taskIds.forEach((id, i) => {
    const offset = n === 1 ? 0 : Math.round((i * days) / (n - 1))
    res.set(id, addDays(start, offset))
  })
  return res
}

export interface ZoneHours {
  zone: Zone
  plannedMin: number
  doneMin: number
}

export function weekZoneHours(zones: Zone[], tasks: Task[], anyDay: ISODate): ZoneHours[] {
  const from = weekStart(anyDay)
  const to = addDays(from, 6)
  return zones
    .filter((z) => !z.deleted_at && !z.is_hidden)
    .map((zone) => {
      const list = tasks.filter(
        (t) => !t.deleted_at && !t.parent_id && t.zone_id === zone.id && t.date && t.date >= from && t.date <= to && t.status !== 'cancelled',
      )
      return {
        zone,
        plannedMin: list.reduce((s, t) => s + (t.duration_min ?? 0), 0),
        doneMin: list.filter((t) => t.status === 'done').reduce((s, t) => s + (t.duration_min ?? 0), 0),
      }
    })
}

export function focusTasks(dayTasks: Task[]): Task[] {
  return dayTasks.filter((t) => t.priority === 1).slice(0, FOCUS_LIMIT)
}
