import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Backend, ClientMeta } from './backend'
import type { FeedbackInput, Goal, Op, Profile, Task, Zone } from './types'
import { newId } from './defaults'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isServerConfigured = Boolean(url && key)

let client: SupabaseClient | null = null
export function supabase(): SupabaseClient {
  if (!client) {
    if (!url || !key) throw new Error('Supabase is not configured')
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    })
  }
  return client
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

export function createSupabaseBackend(userId: string, email: string | null): Backend {
  const db = supabase()
  return {
    kind: 'supabase',
    userId,
    email,
    async loadAll() {
      const [zones, goals, tasks] = await Promise.all([
        db.from('zones').select('*').is('deleted_at', null).order('sort_order'),
        db.from('goals').select('*').is('deleted_at', null).order('created_at'),
        db.from('tasks').select('*').is('deleted_at', null).order('created_at'),
      ])
      return {
        zones: check(zones) as Zone[],
        goals: check(goals) as Goal[],
        tasks: check(tasks) as Task[],
      }
    },
    async loadProfile() {
      const res = await db.from('profiles').select('id, display_name, timezone, locale, theme').eq('id', userId).maybeSingle()
      return check(res) as Profile | null
    },
    async updateProfile(patch) {
      check(await db.from('profiles').update(patch).eq('id', userId))
    },
    async apply(op: Op) {
      if (op.kind === 'insert') {
        // upsert: повторная отправка той же операции безопасна
        check(await db.from(op.table).upsert(op.row as unknown as Record<string, unknown>, { onConflict: 'id' }))
      } else {
        check(await db.from(op.table).update(op.patch).eq('id', op.id))
      }
    },
    async sendFeedback(input: FeedbackInput, meta: ClientMeta) {
      const id = newId()
      let screenshot_path: string | null = null
      if (input.screenshot) {
        const ext = (input.screenshot.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
        const path = `${userId}/${id}.${ext}`
        const up = await db.storage.from('feedback').upload(path, input.screenshot, { contentType: input.screenshot.type })
        if (up.error) throw new Error(up.error.message)
        screenshot_path = path
      }
      check(
        await db.from('feedback').insert({
          id,
          rating: input.rating,
          text: input.text || null,
          screen: input.screen,
          screenshot_path,
          app_version: meta.appVersion,
          platform: meta.platform,
          user_agent: meta.userAgent.slice(0, 500),
        }),
      )
    },
    async deleteAccount() {
      // сначала снимки экрана из хранилища, затем аккаунт со всеми данными
      const files = await db.storage.from('feedback').list(userId)
      if (files.data?.length) await db.storage.from('feedback').remove(files.data.map((f) => `${userId}/${f.name}`))
      check(await db.rpc('delete_my_account'))
      await db.auth.signOut()
    },
    async signOut() {
      await db.auth.signOut()
    },
    async minClientVersion() {
      const res = await db.from('app_config').select('value').eq('key', 'min_client_version').maybeSingle()
      return res.data?.value ?? null
    },
  }
}
