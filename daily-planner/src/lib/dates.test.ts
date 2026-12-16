import { addDays, diffDays, minToTime, timeToMin, weekStart } from './dates'

test('неделя начинается с понедельника', () => {
  expect(weekStart('2026-12-16')).toBe('2026-12-14') // среда → понедельник
  expect(weekStart('2026-12-20')).toBe('2026-12-14') // воскресенье → понедельник
  expect(weekStart('2026-12-14')).toBe('2026-12-14')
})
test('сложение дней через границу месяца и года', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  expect(diffDays('2026-03-28', '2026-03-30')).toBe(2) // переход на летнее время в Европе
})
test('время в минуты и обратно, 24 часа', () => {
  expect(timeToMin('07:30')).toBe(450)
  expect(timeToMin('23:45:00')).toBe(1425)
  expect(minToTime(1425)).toBe('23:45')
  expect(minToTime(5000)).toBe('23:59')
})
