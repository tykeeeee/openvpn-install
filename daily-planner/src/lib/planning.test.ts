import { distributeDates, findFreeSlot, goalProgress, goalTimeElapsed, isOverloaded, layoutDay, overdueTasks, weekZoneHours } from './planning'
import { mkGoal, mkTask, mkZone } from './testFactories'

test('прогресс цели — доля выполненных задач', () => {
  const g = mkGoal()
  const tasks = [
    mkTask({ goal_id: g.id, status: 'done' }),
    mkTask({ goal_id: g.id }),
    mkTask({ goal_id: g.id, status: 'cancelled' }),
    mkTask({ goal_id: g.id, status: 'done', deleted_at: '2026-12-02' }),
    mkTask({ goal_id: 'other', status: 'done' }),
  ]
  expect(goalProgress(g, tasks)).toBe(50)
  expect(goalProgress(mkGoal(), [])).toBe(0)
  expect(goalProgress(mkGoal({ status: 'done' }), [])).toBe(100)
})

test('шкала времени цели', () => {
  const g = mkGoal({ start_date: '2026-12-01', due_date: '2026-12-11' })
  expect(goalTimeElapsed(g, '2026-12-06')).toBe(50)
  expect(goalTimeElapsed(g, '2027-01-01')).toBe(100)
  expect(goalTimeElapsed(mkGoal(), '2026-12-06')).toBeNull()
})

test('просроченные — только невыполненные с прошедшей датой', () => {
  const a = mkTask({ date: '2026-12-10' })
  const list = [a, mkTask({ date: '2026-12-10', status: 'done' }), mkTask({ date: '2026-12-16' }), mkTask()]
  expect(overdueTasks(list, '2026-12-16')).toEqual([a])
})

test('пересечения раскладываются по колонкам', () => {
  const a = mkTask({ date: 'd', start_time: '09:00', duration_min: 60 })
  const b = mkTask({ date: 'd', start_time: '09:30', duration_min: 60 })
  const c = mkTask({ date: 'd', start_time: '11:00', duration_min: 30 })
  const l = layoutDay([a, b, c])
  expect(l.get(a.id)).toEqual({ col: 0, cols: 2, overlaps: true })
  expect(l.get(b.id)).toEqual({ col: 1, cols: 2, overlaps: true })
  expect(l.get(c.id)).toEqual({ col: 0, cols: 1, overlaps: false })
})

test('поиск свободного окна', () => {
  const day = [
    mkTask({ start_time: '08:00', duration_min: 60 }),
    mkTask({ start_time: '09:15', duration_min: 45 }),
  ]
  expect(findFreeSlot(day, 15)).toBe(9 * 60)
  expect(findFreeSlot(day, 30)).toBe(10 * 60)
  expect(findFreeSlot(day, 30, { from: 13 * 60 + 5 })).toBe(13 * 60 + 15)
  expect(findFreeSlot([mkTask({ start_time: '08:00', duration_min: 14 * 60 })], 30)).toBeNull()
})

test('перегруженный день', () => {
  expect(isOverloaded([mkTask({ duration_min: 300 }), mkTask({ duration_min: 301 })])).toBe(true)
  expect(isOverloaded([mkTask({ duration_min: 600 })])).toBe(false)
})

test('раскладка по дням до срока', () => {
  const m = distributeDates(['a', 'b', 'c', 'd', 'e'], '2026-12-16', '2026-12-24')
  expect([...m.values()]).toEqual(['2026-12-16', '2026-12-18', '2026-12-20', '2026-12-22', '2026-12-24'])
  expect([...distributeDates(['a'], '2026-12-16', '2026-12-24').values()]).toEqual(['2026-12-16'])
})

test('часы по зонам за неделю с понедельника', () => {
  const z = mkZone()
  const tasks = [
    mkTask({ zone_id: z.id, date: '2026-12-14', duration_min: 60, status: 'done' }),
    mkTask({ zone_id: z.id, date: '2026-12-20', duration_min: 30 }),
    mkTask({ zone_id: z.id, date: '2026-12-21', duration_min: 30 }),
  ]
  expect(weekZoneHours([z], tasks, '2026-12-16')[0]).toMatchObject({ plannedMin: 90, doneMin: 60 })
})
