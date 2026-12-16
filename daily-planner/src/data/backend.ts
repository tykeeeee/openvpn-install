import type { FeedbackInput, Op, Profile, Snapshot } from './types'

export interface ClientMeta {
  appVersion: string
  platform: string
  userAgent: string
}

/** Источник данных. Реализации: Supabase (настоящий сервер) и локальная (демо, тесты). */
export interface Backend {
  readonly kind: 'supabase' | 'local'
  readonly userId: string
  readonly email: string | null
  loadAll(): Promise<Snapshot>
  loadProfile(): Promise<Profile | null>
  updateProfile(patch: Partial<Profile>): Promise<void>
  apply(op: Op): Promise<void>
  sendFeedback(input: FeedbackInput, meta: ClientMeta): Promise<void>
  deleteAccount(): Promise<void>
  signOut(): Promise<void>
  /** Минимальная поддерживаемая сервером версия приложения */
  minClientVersion(): Promise<string | null>
}

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d) return d > 0 ? 1 : -1
  }
  return 0
}
