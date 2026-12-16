import { useEffect, useMemo, useRef, useState } from 'react'
import { Sheet } from './Sheet'
import { Button, Chip, Field, Input, TextArea, ZoneDot, cx } from './ui'
import { IconCheck, IconTrash } from './icons'
import { t, ru } from '../i18n'
import { taskActions, useStore } from '../state/store'
import { useUI } from '../state/ui'
import { addDays, formatDayShort, formatDuration, minToTime, nowMinutes, shortTime, todayISO, timeToMin } from '../lib/dates'
import { parseQuick } from '../lib/quickParse'
import { DEFAULT_DURATION, FOCUS_LIMIT, findFreeSlot, live, tasksOnDate } from '../lib/planning'
import type { Task } from '../data/types'
import { platform } from '../platform'

const DURATIONS = [15, 30, 45, 60, 90, 120]
const LAST_ZONE = 'planner.lastZone'

type Form = Pick<Task, 'title' | 'zone_id' | 'goal_id' | 'date' | 'start_time' | 'duration_min' | 'priority' | 'note' | 'status'>

export function TaskEditor() {
  const ui = useUI()
  const req = ui.taskEditor
  return req ? <TaskEditorInner key={req.task?.id ?? 'new'} /> : null
}

function TaskEditorInner() {
  const store = useStore()
  const ui = useUI()
  const actions = taskActions(store)
  const req = ui.taskEditor!
  const editing = req.task
  const today = todayISO()
  const zones = live(store.data.zones).filter((z) => !z.is_hidden || z.id === editing?.zone_id)
  const goals = live(store.data.goals).filter((g) => g.status === 'active' || g.id === editing?.goal_id)

  const initial: Form = useMemo(() => {
    if (editing) {
      const { title, zone_id, goal_id, date, start_time, duration_min, priority, note, status } = editing
      return { title, zone_id, goal_id, date, start_time: shortTime(start_time) || null, duration_min, priority, note, status }
    }
    const d = req.defaults ?? {}
    const lastZone = platform.storage.get(LAST_ZONE)
    const zoneFromGoal = d.goal_id ? store.data.goals.find((g) => g.id === d.goal_id)?.zone_id : null
    return {
      title: d.title ?? '',
      zone_id: d.zone_id ?? zoneFromGoal ?? (zones.some((z) => z.id === lastZone) ? lastZone : zones[0]?.id ?? null),
      goal_id: d.goal_id ?? null,
      date: d.date === undefined ? today : d.date,
      start_time: d.start_time ?? null,
      duration_min: d.duration_min ?? (d.start_time ? DEFAULT_DURATION : null),
      priority: d.priority ?? 2,
      note: d.note ?? null,
      status: 'todo',
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [f, setF] = useState<Form>(initial)
  const [touched, setTouched] = useState<Set<keyof Form>>(new Set())
  const [more, setMore] = useState(Boolean(editing))
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!editing) setTimeout(() => titleRef.current?.focus(), 50)
  }, [editing])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((p) => ({ ...p, [k]: v }))
    setTouched((s) => new Set(s).add(k))
  }

  const parsed = !editing ? parseQuick(f.title, today) : null
  const hints: string[] = []
  if (parsed) {
    if (parsed.date && !touched.has('date')) hints.push(parsed.date === today ? t('dates.todayLower') : parsed.date === addDays(today, 1) ? t('dates.tomorrowLower') : formatDayShort(parsed.date))
    if (parsed.start && !touched.has('start_time')) hints.push(parsed.start)
    if (parsed.duration && !touched.has('duration_min')) hints.push(formatDuration(parsed.duration))
  }

  const resolve = (): Form => {
    if (!parsed) return f
    const r = { ...f, title: parsed.title || f.title }
    if (parsed.date && !touched.has('date')) r.date = parsed.date
    if (parsed.start && !touched.has('start_time')) r.start_time = parsed.start
    if (parsed.duration && !touched.has('duration_min')) r.duration_min = parsed.duration
    if (r.start_time && !r.duration_min) r.duration_min = DEFAULT_DURATION
    return r
  }

  const sameDay = (date: string | null) => (date ? tasksOnDate(store.data.tasks, date).filter((x) => x.id !== editing?.id) : [])

  const findFree = () => {
    const date = f.date ?? today
    const dur = f.duration_min ?? DEFAULT_DURATION
    const from = date === today ? nowMinutes() : undefined
    const slot = findFreeSlot(sameDay(date), dur, { from, ignoreId: editing?.id })
    if (slot == null) {
      store.toast(t('timeline.noFree'))
      return
    }
    setF((p) => ({ ...p, date, start_time: minToTime(slot), duration_min: dur }))
    setTouched((s) => new Set(s).add('date').add('start_time').add('duration_min'))
  }

  const save = () => {
    const r = resolve()
    const title = r.title.trim()
    if (!title) {
      titleRef.current?.focus()
      return
    }
    if (r.priority === 1 && r.date && (!editing || editing.priority !== 1 || editing.date !== r.date)) {
      const focus = sameDay(r.date).filter((x) => x.priority === 1)
      if (focus.length >= FOCUS_LIMIT) {
        store.toast(t('task.focusLimit'))
        return
      }
    }
    const patch: Partial<Task> = {
      title,
      zone_id: r.zone_id,
      goal_id: r.goal_id,
      date: r.date,
      start_time: r.date ? r.start_time : null,
      duration_min: r.duration_min,
      priority: r.priority,
      note: r.note?.trim() || null,
    }
    if (r.zone_id) platform.storage.set(LAST_ZONE, r.zone_id)
    if (editing) {
      if (r.status !== editing.status) {
        patch.status = r.status
        patch.completed_at = r.status === 'done' ? new Date().toISOString() : null
      }
      const changed = Object.entries(patch).some(([k, v]) => (editing as unknown as Record<string, unknown>)[k] !== v && !(k === 'start_time' && shortTime(editing.start_time) === v))
      if (changed) actions.update(editing.id, patch)
    } else {
      actions.create(store.newTask({ ...patch, sort_order: Date.now() % 1_000_000 }))
    }
    ui.closeTask()
  }

  const onGoal = (goalId: string | null) => {
    set('goal_id', goalId)
    const g = store.data.goals.find((x) => x.id === goalId)
    if (g?.zone_id && !touched.has('zone_id')) setF((p) => ({ ...p, goal_id: goalId, zone_id: g.zone_id }))
  }

  const tomorrow = addDays(today, 1)
  const dayLoad = f.date ? sameDay(f.date).reduce((s, x) => s + (x.duration_min ?? 0), 0) + (f.duration_min ?? 0) : 0

  return (
    <Sheet
      open
      onClose={ui.closeTask}
      title={editing ? t('task.edit') : t('task.new')}
      footer={
        <div className="flex gap-2">
          {editing && (
            <Button variant="danger" aria-label={t('common.delete')} onClick={() => { actions.remove(editing.id); ui.closeTask() }}>
              <IconTrash size={20} />
            </Button>
          )}
          {editing && (
            <Button onClick={() => set('status', f.status === 'done' ? 'todo' : 'done')} aria-pressed={f.status === 'done'}>
              <IconCheck size={20} /> {f.status === 'done' ? t('task.markTodo') : t('task.doneShort')}
            </Button>
          )}
          <Button variant="primary" full onClick={save} data-testid="task-save">{t('common.save')}</Button>
        </div>
      }
    >
      <form onSubmit={(e) => { e.preventDefault(); save() }} className="space-y-4 pt-1">
        <div>
          <Input
            ref={titleRef}
            value={f.title}
            onChange={(e) => setF((p) => ({ ...p, title: e.target.value }))}
            placeholder={t('task.titlePlaceholder')}
            aria-label={t('goals.titleField')}
            enterKeyHint="done"
            className="text-lg"
            data-testid="task-title"
          />
          {hints.length > 0 && <p className="text-xs text-accent mt-1.5">{t('task.recognized', { items: hints.join(' · ') })}</p>}
        </div>

        <Field label={t('task.zone')}>
          <div className="flex gap-2 flex-wrap">
            {zones.map((z) => (
              <Chip key={z.id} active={f.zone_id === z.id} color={z.color} onClick={() => set('zone_id', z.id)}>
                <ZoneDot color={z.color} /> {z.name}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label={t('task.date')}>
          <div className="flex gap-2 flex-wrap items-center">
            <Chip active={f.date === today} onClick={() => set('date', today)}>{t('task.todayChip')}</Chip>
            <Chip active={f.date === tomorrow} onClick={() => set('date', tomorrow)}>{t('task.tomorrowChip')}</Chip>
            <Chip active={f.date === null} onClick={() => { set('date', null); set('start_time', null) }}>{t('task.noDate')}</Chip>
            <input
              type="date"
              aria-label={t('task.date')}
              value={f.date ?? ''}
              onChange={(e) => set('date', e.target.value || null)}
              className="min-h-11 px-3 rounded-xl bg-surface-2"
            />
          </div>
        </Field>

        {f.date && (
          <Field label={t('task.time')}>
            <div className="flex gap-2 flex-wrap items-center">
              <input
                type="time"
                step={300}
                aria-label={t('task.time')}
                value={f.start_time ?? ''}
                onChange={(e) => {
                  set('start_time', e.target.value || null)
                  if (e.target.value && !f.duration_min) set('duration_min', DEFAULT_DURATION)
                }}
                className="min-h-11 px-3 rounded-xl bg-surface-2 tabular"
                data-testid="task-time"
              />
              <Chip active={!f.start_time} onClick={() => set('start_time', null)}>{t('task.noTimeChip')}</Chip>
              <Chip onClick={findFree}>{t('task.findFree')}</Chip>
            </div>
          </Field>
        )}

        <Field label={t('task.duration')}>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1">
            {DURATIONS.map((d) => (
              <Chip key={d} active={f.duration_min === d} onClick={() => set('duration_min', f.duration_min === d ? null : d)}>
                {formatDuration(d)}
              </Chip>
            ))}
          </div>
        </Field>

        {dayLoad > 600 && <p className="text-sm text-warn-ink bg-warn rounded-xl px-3 py-2">{t('overload.warning', { hours: Math.round(dayLoad / 6) / 10 })}</p>}

        {!more ? (
          <button type="button" className="text-accent min-h-11" onClick={() => setMore(true)}>{t('task.more')}</button>
        ) : (
          <>
            <Field label={t('task.goal')}>
              <select
                value={f.goal_id ?? ''}
                onChange={(e) => onGoal(e.target.value || null)}
                className="w-full min-h-11 px-3 rounded-xl bg-surface-2"
                data-testid="task-goal"
              >
                <option value="">{t('task.noGoal')}</option>
                {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </Field>
            <Field label={t('task.priority')}>
              <div className="flex gap-2">
                {[1, 2, 3].map((p) => (
                  <Chip key={p} active={f.priority === p} onClick={() => set('priority', p as 1 | 2 | 3)}>{ru.task.priorities[p]}</Chip>
                ))}
              </div>
            </Field>
            <Field label={t('task.note')}>
              <TextArea value={f.note ?? ''} onChange={(e) => set('note', e.target.value)} />
            </Field>
            {editing && (
              <p className="text-xs text-muted">
                {t('task.author')}: {editing.author_id === store.backend.userId ? t('task.you') : editing.author_id} · {t('task.status')}: {ru.task.statuses[f.status]}
                {editing.start_time ? ` · ${shortTime(editing.start_time)}–${minToTime(timeToMin(editing.start_time) + (editing.duration_min ?? DEFAULT_DURATION))}` : ''}
              </p>
            )}
          </>
        )}
        <button type="submit" hidden />
      </form>
      <div className={cx('h-2')} />
    </Sheet>
  )
}
