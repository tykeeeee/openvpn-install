import { tasksToCSV } from './export'
import { mkTask, mkZone } from './testFactories'

test('CSV экранирует кавычки, запятые и формулы', () => {
  const z = mkZone({ name: 'Работа' })
  const csv = tasksToCSV({ zones: [z], goals: [], tasks: [mkTask({ title: 'Отчёт, "срочно"', zone_id: z.id }), mkTask({ title: '=HYPERLINK()' }), mkTask({ deleted_at: 'x', title: 'скрыто' })] })
  const lines = csv.replace('\uFEFF', '').split('\n')
  expect(lines).toHaveLength(3)
  expect(lines[1].startsWith('"Отчёт, ""срочно""",Работа')).toBe(true)
  expect(lines[2].startsWith("'=HYPERLINK()")).toBe(true)
})
