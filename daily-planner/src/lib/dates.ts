// Даты храним как 'YYYY-MM-DD' в часовом поясе пользователя, время как 'HH:MM'.
import { locale, t } from '../i18n'

export type ISODate = string

const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayISO(now = new Date()): ISODate {
  return toISO(now)
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = fromISO(s)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

export function diffDays(a: ISODate, b: ISODate): number {
  // b - a в днях, устойчиво к переходу на летнее время
  const ua = Date.UTC(...(a.split('-').map(Number) as [number, number, number]))
  const ub = Date.UTC(...(b.split('-').map(Number) as [number, number, number]))
  return Math.round((ub - ua) / 86400000)
}

/** Понедельник недели, в которую входит дата */
export function weekStart(s: ISODate): ISODate {
  const d = fromISO(s)
  const dow = (d.getDay() + 6) % 7 // 0 = понедельник
  return addDays(s, -dow)
}

export function timeToMin(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function minToTime(min: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)))
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`
}

/** '07:30:00' → '07:30' */
export function shortTime(t: string | null | undefined): string {
  return t ? t.slice(0, 5) : ''
}

export function formatDayLong(s: ISODate): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(fromISO(s))
}

export function formatDayShort(s: ISODate): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(fromISO(s))
}

export function relativeDayLabel(s: ISODate, today = todayISO()): string {
  const d = diffDays(today, s)
  if (d === 0) return t('dates.today')
  if (d === 1) return t('dates.tomorrow')
  if (d === -1) return t('dates.yesterday')
  return formatDayShort(s)
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  const hs = t('common.hoursShort')
  const ms = t('common.minutesShort')
  if (h && m) return `${h} ${hs} ${m} ${ms}`
  if (h) return `${h} ${hs}`
  return `${m} ${ms}`
}

export function nowMinutes(now = new Date()): number {
  return now.getHours() * 60 + now.getMinutes()
}

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow'
  } catch {
    return 'Europe/Moscow'
  }
}
