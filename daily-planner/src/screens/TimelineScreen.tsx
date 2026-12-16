import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Page } from '../components/Shell'
import { Banner, IconButton, ScreenHeader, cx } from '../components/ui'
import { IconAlert, IconClock, IconLeft, IconRight } from '../components/icons'
import { t } from '../i18n'
import { taskActions, useStore } from '../state/store'
import { useUI } from '../state/ui'
import { addDays, formatDayLong, minToTime, nowMinutes, shortTime, timeToMin, todayISO } from '../lib/dates'
import { DEFAULT_DURATION, findFreeSlot, isOverloaded, layoutDay, overlapCount, plannedMinutes, tasksOnDate } from '../lib/planning'
import type { Task } from '../data/types'

const HOUR = 64 // px на час
const SNAP = 15 // минут
const pxToMin = (px: number) => (px / HOUR) * 60

interface Drag {
  id: string
  mode: 'move' | 'resize'
  startY: number
  origStart: number
  origDur: number
  start: number
  dur: number
  moved: boolean
}

export function TimelineScreen() {
  const store = useStore()
  const ui = useUI()
  const act = taskActions(store)
  const [params, setParams] = useSearchParams()
  const today = todayISO()
  const date = params.get('d') ?? today
  const setDate = (d: string) => setParams(d === today ? {} : { d }, { replace: true })
  const day = tasksOnDate(store.data.tasks, date)
  const timed = day.filter((x) => x.start_time)
  const untimed = day.filter((x) => !x.start_time)
  const layout = layoutDay(day)
  const overlaps = overlapCount(day)
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState(nowMinutes())

  useEffect(() => {
    const id = setInterval(() => setNow(nowMinutes()), 60_000)
    return () => clearInterval(id)
  }, [])

  // при открытии прокручиваем к текущему часу (или к 7 утра)
  useEffect(() => {
    const target = date === today ? Math.max(0, now - 90) : 7 * 60
    window.scrollTo({ top: (scroller.current?.offsetTop ?? 0) + (target / 60) * HOUR - 80 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const zoneColor = (task: Task) => store.data.zones.find((z) => z.id === task.zone_id)?.color ?? '#d9d4cc'

  const onPointerDown = (e: RPointerEvent, task: Task, mode: Drag['mode']) => {
    if (e.button !== 0) return
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const start = timeToMin(task.start_time!)
    const dur = task.duration_min ?? DEFAULT_DURATION
    const d: Drag = { id: task.id, mode, startY: e.clientY, origStart: start, origDur: dur, start, dur, moved: false }
    dragRef.current = d
    setDrag(d)
  }

  const onPointerMove = (e: RPointerEvent) => {
    const d = dragRef.current
    if (!d) return
    const dy = e.clientY - d.startY
    if (!d.moved && Math.abs(dy) < 6) return
    const delta = Math.round(pxToMin(dy) / SNAP) * SNAP
    const next: Drag =
      d.mode === 'move'
        ? { ...d, moved: true, start: Math.max(0, Math.min(24 * 60 - d.origDur, d.origStart + delta)) }
        : { ...d, moved: true, dur: Math.max(SNAP, Math.min(24 * 60 - d.origStart, d.origDur + delta)) }
    dragRef.current = next
    setDrag(next)
  }

  const onPointerUp = (task: Task) => {
    const d = dragRef.current
    dragRef.current = null
    setDrag(null)
    if (!d) return
    if (!d.moved) {
      ui.openTask({ task })
      return
    }
    if (d.mode === 'move' && d.start !== d.origStart) act.move(task.id, { start_time: minToTime(d.start) })
    if (d.mode === 'resize' && d.dur !== d.origDur) act.update(task.id, { duration_min: d.dur })
  }

  const onGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const rect = e.currentTarget.getBoundingClientRect()
    const min = Math.floor(pxToMin(e.clientY - rect.top) / 30) * 30
    ui.openTask({ defaults: { date, start_time: minToTime(min), duration_min: DEFAULT_DURATION } })
  }

  const place = (task: Task) => {
    const dur = task.duration_min ?? DEFAULT_DURATION
    const slot = findFreeSlot(day, dur, { from: date === today ? now : undefined, ignoreId: task.id })
    if (slot == null) return store.toast(t('timeline.noFree'))
    act.move(task.id, { start_time: minToTime(slot), duration_min: dur })
  }

  return (
    <Page>
      <ScreenHeader
        title={t('timeline.title')}
        subtitle={formatDayLong(date)}
        right={
          <div className="flex items-center">
            <IconButton label={t('timeline.prevDay')} onClick={() => setDate(addDays(date, -1))}><IconLeft /></IconButton>
            {date !== today && <button className="min-h-11 px-2 text-accent text-sm" onClick={() => setDate(today)}>{t('timeline.today')}</button>}
            <IconButton label={t('timeline.nextDay')} onClick={() => setDate(addDays(date, 1))}><IconRight /></IconButton>
          </div>
        }
      />

      {(isOverloaded(day) || overlaps > 0) && (
        <div className="mt-3 space-y-2">
          {isOverloaded(day) && <Banner icon={<IconAlert size={18} />}>{t('overload.warning', { hours: Math.round(plannedMinutes(day) / 6) / 10 })}</Banner>}
          {overlaps > 0 && <Banner icon={<IconAlert size={18} />}>{t('overload.overlap', { count: overlaps })}</Banner>}
        </div>
      )}

      {untimed.length > 0 && (
        <section className="mt-4">
          <h2 className="text-sm text-muted mb-2 px-1">{t('timeline.noTime')}</h2>
          <div className="flex flex-col gap-1.5" data-testid="untimed">
            {untimed.map((task) => (
              <div key={task.id} className="flex items-center gap-2 rounded-xl pl-3 pr-1 min-h-11 border border-line bg-surface" style={{ borderLeft: `4px solid ${zoneColor(task)}` }}>
                <button className={cx('flex-1 text-left py-2 truncate', task.status === 'done' && 'line-through text-muted')} onClick={() => ui.openTask({ task })}>{task.title}</button>
                <IconButton label={t('timeline.place')} onClick={() => place(task)} className="text-accent"><IconClock size={20} /></IconButton>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-muted mt-4 px-1">{t('timeline.tapHint')}</p>
      <div ref={scroller} className="relative mt-2 flex select-none" style={{ height: 24 * HOUR }}>
        <div className="w-12 shrink-0 relative" aria-hidden>
          {Array.from({ length: 24 }, (_, h) => (
            <div key={h} className="absolute right-2 text-[11px] text-muted tabular -translate-y-1/2" style={{ top: h * HOUR }}>
              {h > 0 ? `${String(h).padStart(2, '0')}:00` : ''}
            </div>
          ))}
        </div>
        <div className="relative flex-1 border-l border-line" onClick={onGridClick} data-testid="timeline-grid">
          {Array.from({ length: 24 }, (_, h) => (
            <div key={h} className="absolute inset-x-0 border-t border-line pointer-events-none" style={{ top: h * HOUR }} />
          ))}
          {date === today && (
            <div className="absolute inset-x-0 z-10 pointer-events-none" style={{ top: (now / 60) * HOUR }}>
              <div className="h-0.5 bg-danger" />
              <div className="absolute -left-1.5 -top-1 w-2.5 h-2.5 rounded-full bg-danger" />
            </div>
          )}
          {timed.map((task) => {
            const d = drag?.id === task.id ? drag : null
            const start = d ? d.start : timeToMin(task.start_time!)
            const dur = d ? d.dur : task.duration_min ?? DEFAULT_DURATION
            const l = layout.get(task.id) ?? { col: 0, cols: 1, overlaps: false }
            const done = task.status === 'done'
            return (
              <div
                key={task.id}
                data-testid="timeline-block"
                role="button"
                tabIndex={0}
                aria-label={`${task.title}, ${minToTime(start)}–${minToTime(start + dur)}`}
                onKeyDown={(e) => e.key === 'Enter' && ui.openTask({ task })}
                onPointerDown={(e) => onPointerDown(e, task, 'move')}
                onPointerMove={onPointerMove}
                onPointerUp={() => onPointerUp(task)}
                onPointerCancel={() => { dragRef.current = null; setDrag(null) }}
                className={cx(
                  'absolute rounded-lg px-2 py-1 overflow-hidden text-[#1f1d1a] cursor-grab touch-none shadow-sm',
                  d && 'z-20 shadow-lg cursor-grabbing ring-2 ring-accent',
                  l.overlaps && !d && 'ring-2 ring-danger',
                  done && 'opacity-55',
                )}
                style={{
                  top: (start / 60) * HOUR + 1,
                  height: Math.max(22, (dur / 60) * HOUR - 2),
                  left: `calc(${(l.col / l.cols) * 100}% + 4px)`,
                  width: `calc(${100 / l.cols}% - 8px)`,
                  background: zoneColor(task),
                }}
              >
                <div className={cx('text-sm font-medium leading-tight truncate', done && 'line-through')}>{task.title}</div>
                {dur >= 40 && <div className="text-xs tabular opacity-80">{minToTime(start)}–{minToTime(start + dur)}</div>}
                <div
                  aria-label={t('timeline.resize')}
                  onPointerDown={(e) => onPointerDown(e, task, 'resize')}
                  className="absolute inset-x-0 bottom-0 h-3 cursor-ns-resize flex justify-center items-end pb-0.5"
                >
                  <span className="w-8 h-1 rounded-full bg-black/25" />
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <span className="sr-only">{timed.map((x) => shortTime(x.start_time)).join(', ')}</span>
    </Page>
  )
}
