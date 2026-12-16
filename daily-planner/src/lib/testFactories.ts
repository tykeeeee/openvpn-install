import type { Goal, Task, Zone } from '../data/types'

let n = 0
const id = () => `id-${++n}`
const ts = '2026-12-01T00:00:00.000Z'

export function mkTask(p: Partial<Task> = {}): Task {
  return {
    id: id(), owner_id: 'u', author_id: 'u', zone_id: null, goal_id: null, stage_id: null, parent_id: null,
    title: 'Задача', note: null, date: null, start_time: null, duration_min: null, priority: 2, recurrence: null,
    remind_before_min: null, status: 'todo', completed_at: null, sort_order: 0, created_at: ts, updated_at: ts,
    deleted_at: null, ...p,
  }
}
export function mkGoal(p: Partial<Goal> = {}): Goal {
  return {
    id: id(), user_id: 'u', zone_id: null, title: 'Цель', why: null, success_criteria: null, start_date: '2026-12-01',
    due_date: null, status: 'active', sort_order: 0, created_at: ts, updated_at: ts, deleted_at: null, ...p,
  }
}
export function mkZone(p: Partial<Zone> = {}): Zone {
  return {
    id: id(), user_id: 'u', name: 'Зона', color: '#F6B48F', sort_order: 0, is_hidden: false, target_hours_week: null,
    created_at: ts, updated_at: ts, deleted_at: null, ...p,
  }
}
