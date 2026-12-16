import type { Snapshot, Task } from '../data/types'

export function toJSON(s: Snapshot, meta: Record<string, unknown>): string {
  return JSON.stringify({ exported_at: new Date().toISOString(), ...meta, ...s }, null, 2)
}

const esc = (v: unknown) => {
  const str = v == null ? '' : String(v)
  // защита от формул в Excel/Numbers
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function tasksToCSV(s: Snapshot): string {
  const zone = (id: string | null) => s.zones.find((z) => z.id === id)?.name ?? ''
  const goal = (id: string | null) => s.goals.find((g) => g.id === id)?.title ?? ''
  const cols: [string, (t: Task) => unknown][] = [
    ['Название', (t) => t.title], ['Зона', (t) => zone(t.zone_id)], ['Цель', (t) => goal(t.goal_id)],
    ['Дата', (t) => t.date], ['Начало', (t) => t.start_time?.slice(0, 5)], ['Длительность, мин', (t) => t.duration_min],
    ['Приоритет', (t) => t.priority], ['Статус', (t) => t.status], ['Заметка', (t) => t.note], ['Создано', (t) => t.created_at],
  ]
  const rows = s.tasks.filter((t) => !t.deleted_at).map((t) => cols.map(([, f]) => esc(f(t))).join(','))
  return '\uFEFF' + [cols.map(([h]) => h).join(','), ...rows].join('\n')
}
