import { ru } from './ru'

type Dict = { [k: string]: string | Dict | Record<string | number, string> }
const dict: Dict = ru as unknown as Dict

export const locale = 'ru-RU'

/** t('today.title') или t('login.codeSent', { email }) */
export function t(key: string, params?: Record<string, string | number>): string {
  let cur: unknown = dict
  for (const part of key.split('.')) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return key
    }
  }
  if (typeof cur !== 'string') return key
  if (!params) return cur
  return cur.replace(/\{(\w+)\}/g, (_, k: string) => (k in params ? String(params[k]) : `{${k}}`))
}

export { ru }
