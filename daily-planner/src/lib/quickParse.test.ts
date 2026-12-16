import { parseQuick } from './quickParse'
const today = '2026-12-16'

test('дата, время и длительность из текста', () => {
  expect(parseQuick('Бег завтра 7:30 40 мин', today)).toEqual({ title: 'Бег', date: '2026-12-17', start: '07:30', duration: 40 })
})
test('часы с половиной', () => {
  expect(parseQuick('Отчёт 1,5ч', today)).toEqual({ title: 'Отчёт', duration: 90 })
})
test('время без даты означает сегодня', () => {
  expect(parseQuick('Позвонить маме в 19:00', today)).toEqual({ title: 'Позвонить маме', date: today, start: '19:00' })
})
test('обычный текст не трогаем', () => {
  expect(parseQuick('Купить 2 литра молока', today)).toEqual({ title: 'Купить 2 литра молока' })
  expect(parseQuick('Мастерская', today).title).toBe('Мастерская')
})
