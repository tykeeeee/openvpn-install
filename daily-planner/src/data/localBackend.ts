// Локальный источник данных: демо-режим (сервер не подключён) и автотесты.
import type { Backend, ClientMeta } from './backend'
import { DEFAULT_ZONES, newId } from './defaults'
import type { FeedbackInput, Op, Profile, Snapshot, Zone } from './types'
import { platform } from '../platform'
import { deviceTimezone } from '../lib/dates'

const KEY = 'planner.demo.v1'
const USER = '00000000-0000-4000-8000-000000000001'

interface Stored extends Snapshot {
  profile: Profile
  feedback: unknown[]
}

function read(): Stored {
  const raw = platform.storage.get(KEY)
  if (raw) {
    try {
      return JSON.parse(raw) as Stored
    } catch {
      /* повреждённые данные — начинаем заново */
    }
  }
  const now = new Date().toISOString()
  const zones: Zone[] = DEFAULT_ZONES.map((z, i) => ({
    id: newId(), user_id: USER, name: z.name, color: z.color, sort_order: i, is_hidden: false,
    target_hours_week: null, created_at: now, updated_at: now, deleted_at: null,
  }))
  const s: Stored = {
    zones, goals: [], tasks: [], feedback: [],
    profile: { id: USER, display_name: null, timezone: deviceTimezone(), locale: 'ru', theme: 'system' },
  }
  write(s)
  return s
}

function write(s: Stored) {
  platform.storage.set(KEY, JSON.stringify(s))
}

export function createLocalBackend(): Backend {
  return {
    kind: 'local',
    userId: USER,
    email: null,
    async loadAll() {
      const s = read()
      return { zones: s.zones, goals: s.goals, tasks: s.tasks }
    },
    async loadProfile() {
      return read().profile
    },
    async updateProfile(patch) {
      const s = read()
      s.profile = { ...s.profile, ...patch }
      write(s)
    },
    async apply(op: Op) {
      const s = read()
      const list = s[op.table] as { id: string }[]
      if (op.kind === 'insert') {
        if (!list.some((r) => r.id === op.row.id)) list.push(op.row)
      } else {
        const i = list.findIndex((r) => r.id === op.id)
        if (i >= 0) list[i] = { ...list[i], ...op.patch, updated_at: new Date().toISOString() } as typeof list[number]
      }
      write(s)
    },
    async sendFeedback(input: FeedbackInput, meta: ClientMeta) {
      const s = read()
      s.feedback.push({
        id: newId(), rating: input.rating, text: input.text || null, screen: input.screen, has_screenshot: Boolean(input.screenshot),
        app_version: meta.appVersion, platform: meta.platform, user_agent: meta.userAgent, created_at: new Date().toISOString(),
      })
      write(s)
    },
    async deleteAccount() {
      platform.storage.remove(KEY)
    },
    async signOut() {},
    async minClientVersion() {
      return null
    },
  }
}
