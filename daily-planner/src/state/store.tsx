import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Backend } from '../data/backend'
import { applyOps, inverseOps } from '../data/ops'
import type { Goal, Op, Profile, Snapshot, Task, Zone } from '../data/types'
import { newId } from '../data/defaults'
import { t } from '../i18n'
import { platform } from '../platform'
import { todayISO } from '../lib/dates'

export interface Toast {
  id: number
  message: string
  undo?: boolean
  kind?: 'info' | 'error'
}

interface UndoEntry {
  label: string
  ops: Op[]
}

interface Store {
  backend: Backend
  data: Snapshot
  profile: Profile | null
  ready: boolean
  loadError: string | null
  reload(): Promise<void>
  run(ops: Op[], label: string): void
  undo(): void
  canUndo: boolean
  toasts: Toast[]
  toast(message: string, kind?: Toast['kind']): void
  dismissToast(id: number): void
  setTheme(theme: Profile['theme']): void
  // фабрики
  newTask(p: Partial<Task>): Task
  newGoal(p: Partial<Goal>): Goal
  newZone(p: Partial<Zone>): Zone
}

const Ctx = createContext<Store | null>(null)

export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('StoreProvider missing')
  return s
}

const EMPTY: Snapshot = { zones: [], goals: [], tasks: [] }
const UNDO_LIMIT = 50

export function StoreProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  const [data, setData] = useState<Snapshot>(EMPTY)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const undoStack = useRef<UndoEntry[]>([])
  const [undoCount, setUndoCount] = useState(0)
  const dataRef = useRef(data)
  dataRef.current = data
  const queue = useRef<Promise<void>>(Promise.resolve())
  const toastId = useRef(0)

  const toast = useCallback((message: string, kind: Toast['kind'] = 'info', undo = false) => {
    const id = ++toastId.current
    setToasts([{ id, message, kind, undo }])
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), undo ? 6000 : 3500)
  }, [])

  const reload = useCallback(async () => {
    try {
      const [snap, prof] = await Promise.all([backend.loadAll(), backend.loadProfile()])
      setData(snap)
      setProfile(prof)
      setLoadError(null)
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setReady(true)
    }
  }, [backend])

  useEffect(() => {
    void reload()
  }, [reload])

  const send = useCallback(
    (ops: Op[]) => {
      queue.current = queue.current.then(async () => {
        try {
          for (const op of ops) await backend.apply(op)
        } catch (e) {
          console.error(e)
          toast(t('common.saveError'), 'error')
          await reload()
        }
      })
    },
    [backend, reload, toast],
  )

  const run = useCallback(
    (ops: Op[], label: string) => {
      if (!ops.length) return
      const inv = inverseOps(dataRef.current, ops)
      const next = applyOps(dataRef.current, ops)
      dataRef.current = next
      setData(next)
      undoStack.current = [...undoStack.current.slice(-UNDO_LIMIT + 1), { label, ops: inv }]
      setUndoCount(undoStack.current.length)
      send(ops)
      platform.haptics.tap()
      toast(label, 'info', true)
    },
    [send, toast],
  )

  const undo = useCallback(() => {
    const last = undoStack.current.pop()
    setUndoCount(undoStack.current.length)
    if (!last) return
    const next = applyOps(dataRef.current, last.ops)
    dataRef.current = next
    setData(next)
    send(last.ops)
    setToasts((ts) => ts.filter((x) => !x.undo))
    toast(t('undo.undone'))
  }, [send, toast])

  // Ctrl/Cmd+Z на компьютере
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo])

  const setTheme = useCallback(
    (theme: Profile['theme']) => {
      setProfile((p) => (p ? { ...p, theme } : p))
      platform.storage.set('planner.theme', theme)
      backend.updateProfile({ theme }).catch(() => toast(t('common.saveError'), 'error'))
    },
    [backend, toast],
  )

  const value = useMemo<Store>(() => {
    const now = () => new Date().toISOString()
    return {
      backend,
      data,
      profile,
      ready,
      loadError,
      reload,
      run,
      undo,
      canUndo: undoCount > 0,
      toasts,
      toast: (m, k) => toast(m, k),
      dismissToast: (id) => setToasts((ts) => ts.filter((x) => x.id !== id)),
      setTheme,
      newTask: (p) => ({
        id: newId(), owner_id: backend.userId, author_id: backend.userId, zone_id: null, goal_id: null, stage_id: null,
        parent_id: null, title: '', note: null, date: null, start_time: null, duration_min: null, priority: 2,
        recurrence: null, remind_before_min: null, status: 'todo', completed_at: null, sort_order: 0,
        created_at: now(), updated_at: now(), deleted_at: null, ...p,
      }),
      newGoal: (p) => ({
        id: newId(), user_id: backend.userId, zone_id: null, title: '', why: null, success_criteria: null,
        start_date: todayISO(), due_date: null, status: 'active', sort_order: 0, created_at: now(),
        updated_at: now(), deleted_at: null, ...p,
      }),
      newZone: (p) => ({
        id: newId(), user_id: backend.userId, name: '', color: '#BDB6AA', sort_order: 0, is_hidden: false,
        target_hours_week: null, created_at: now(), updated_at: now(), deleted_at: null, ...p,
      }),
    }
  }, [backend, data, profile, ready, loadError, reload, run, undo, undoCount, toasts, toast, setTheme])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** Удобные действия над задачами */
export function taskActions(store: Store) {
  const upd = (id: string, patch: Partial<Task>, label: string) =>
    store.run([{ kind: 'update', table: 'tasks', id, patch: patch as Record<string, unknown> }], label)
  return {
    create: (task: Task) => store.run([{ kind: 'insert', table: 'tasks', row: task }], t('undo.created')),
    update: (id: string, patch: Partial<Task>) => upd(id, patch, t('undo.updated')),
    toggleDone: (task: Task) =>
      task.status === 'done'
        ? upd(task.id, { status: 'todo', completed_at: null }, t('undo.updated'))
        : upd(task.id, { status: 'done', completed_at: new Date().toISOString() }, t('undo.done')),
    remove: (id: string) => upd(id, { deleted_at: new Date().toISOString() }, t('undo.deleted')),
    move: (id: string, patch: Partial<Task>) => upd(id, patch, t('undo.moved')),
  }
}
