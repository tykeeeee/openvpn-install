import { applyOps, inverseOps } from './ops'
import type { Op, Snapshot } from './types'
import { mkTask } from '../lib/testFactories'

const strip = (s: Snapshot) => s.tasks.filter((t) => !t.deleted_at).map(({ id, title, date, status }) => ({ id, title, date, status }))

test('любое изменение можно отменить', () => {
  const a = mkTask({ title: 'A', date: '2026-12-15' })
  const start: Snapshot = { zones: [], goals: [], tasks: [a] }
  const b = mkTask({ title: 'B' })
  const ops: Op[] = [
    { kind: 'insert', table: 'tasks', row: b },
    { kind: 'update', table: 'tasks', id: a.id, patch: { date: '2026-12-16', status: 'done' } },
    { kind: 'update', table: 'tasks', id: b.id, patch: { title: 'B2' } },
  ]
  const inv = inverseOps(start, ops)
  const after = applyOps(start, ops)
  expect(strip(after)).toHaveLength(2)
  const back = applyOps(after, inv)
  expect(strip(back)).toEqual(strip(start))
})

test('отмена удаления возвращает задачу', () => {
  const a = mkTask({ title: 'A' })
  const start: Snapshot = { zones: [], goals: [], tasks: [a] }
  const ops: Op[] = [{ kind: 'update', table: 'tasks', id: a.id, patch: { deleted_at: '2026-12-16T10:00:00Z' } }]
  const after = applyOps(start, ops)
  expect(strip(after)).toHaveLength(0)
  expect(strip(applyOps(after, inverseOps(start, ops)))).toEqual(strip(start))
})
