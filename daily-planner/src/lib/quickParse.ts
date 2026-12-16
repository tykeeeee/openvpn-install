// Разбор быстрой записи: «Бег завтра 7:30 40 мин» → название, дата, время, длительность.
import { addDays, type ISODate } from './dates'

export interface Parsed {
  title: string
  date?: ISODate
  start?: string
  duration?: number
}

const pad = (n: number) => String(n).padStart(2, '0')

export function parseQuick(input: string, today: ISODate): Parsed {
  let text = ` ${input.trim()} `
  const out: Parsed = { title: '' }

  const dayWords: [RegExp, number][] = [
    [/\s(послезавтра)(?=\s)/i, 2],
    [/\s(завтра)(?=\s)/i, 1],
    [/\s(сегодня)(?=\s)/i, 0],
  ]
  for (const [re, add] of dayWords) {
    if (re.test(text)) {
      out.date = addDays(today, add)
      text = text.replace(re, ' ')
      break
    }
  }

  const time = text.match(/\s(?:в\s)?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s)/i)
  if (time) {
    out.start = `${pad(Number(time[1]))}:${time[2]}`
    text = text.replace(time[0], ' ')
  }

  const hours = text.match(/\s(\d+(?:[.,]5)?)\s?(?:ч|час|часа|часов)(?=\s)/i)
  const mins = text.match(/\s(\d{1,3})\s?(?:м|мин|минут|минуты)(?=\s)/i)
  let duration = 0
  if (hours) {
    duration += Math.round(parseFloat(hours[1].replace(',', '.')) * 60)
    text = text.replace(hours[0], ' ')
  }
  if (mins) {
    duration += Number(mins[1])
    text = text.replace(mins[0], ' ')
  }
  if (duration >= 5 && duration <= 1440) out.duration = duration

  if (out.start && !out.date) out.date = today
  out.title = text.replace(/\s+/g, ' ').trim()
  return out
}
