export type ID = string

interface Row {
  id: ID
  created_at: string
  updated_at: string
}

export interface Zone extends Row {
  user_id: ID
  name: string
  color: string
  sort_order: number
  is_hidden: boolean
  target_hours_week: number | null
  deleted_at: string | null
}

export type GoalStatus = 'active' | 'done' | 'archived'

export interface Goal extends Row {
  user_id: ID
  zone_id: ID | null
  title: string
  why: string | null
  success_criteria: string | null
  start_date: string
  due_date: string | null
  status: GoalStatus
  sort_order: number
  deleted_at: string | null
}

export type TaskStatus = 'todo' | 'done' | 'cancelled'

export interface Task extends Row {
  owner_id: ID
  author_id: ID
  zone_id: ID | null
  goal_id: ID | null
  stage_id: ID | null
  parent_id: ID | null
  title: string
  note: string | null
  date: string | null
  start_time: string | null
  duration_min: number | null
  priority: 1 | 2 | 3
  recurrence: string | null
  remind_before_min: number | null
  status: TaskStatus
  completed_at: string | null
  sort_order: number
  deleted_at: string | null
}

export interface Profile {
  id: ID
  display_name: string | null
  timezone: string
  locale: string
  theme: 'system' | 'light' | 'dark'
}

export interface FeedbackInput {
  rating: number | null
  text: string
  screen: string
  screenshot?: File | null
}

export type TableName = 'zones' | 'goals' | 'tasks'
export type RowOf<T extends TableName> = T extends 'zones' ? Zone : T extends 'goals' ? Goal : Task

export interface Snapshot {
  zones: Zone[]
  goals: Goal[]
  tasks: Task[]
}

/** Одна операция над данными. Все изменения — это вставки и правки (удаление мягкое). */
export type Op =
  | { kind: 'insert'; table: TableName; row: Zone | Goal | Task }
  | { kind: 'update'; table: TableName; id: ID; patch: Record<string, unknown> }
