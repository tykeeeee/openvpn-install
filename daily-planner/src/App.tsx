import { useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { StoreProvider, useStore } from './state/store'
import { UIProvider } from './state/ui'
import { BottomNav, Fab, Toasts } from './components/Shell'
import { TaskEditor } from './components/TaskEditor'
import { GoalEditor } from './components/GoalEditor'
import { FeedbackSheet } from './components/FeedbackSheet'
import { Banner, Button } from './components/ui'
import { TodayScreen } from './screens/TodayScreen'
import { TimelineScreen } from './screens/TimelineScreen'
import { GoalDetailScreen, GoalsScreen } from './screens/GoalsScreen'
import { InboxScreen } from './screens/InboxScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { LoginScreen } from './screens/LoginScreen'
import { createLocalBackend } from './data/localBackend'
import { createSupabaseBackend, isServerConfigured, supabase } from './data/supabase'
import { compareVersions, type Backend } from './data/backend'
import { t } from './i18n'
import { platform } from './platform'

function Shell() {
  const store = useStore()
  const [outdated, setOutdated] = useState(false)

  useEffect(() => {
    store.backend
      .minClientVersion()
      .then((min) => setOutdated(Boolean(min && compareVersions(__APP_VERSION__, min) < 0)))
      .catch(() => {})
  }, [store.backend])

  // тема из профиля
  useEffect(() => {
    const th = store.profile?.theme
    if (!th) return
    platform.storage.set('planner.theme', th)
    const dark = th === 'dark' || (th === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  }, [store.profile?.theme])

  if (!store.ready) return <p className="p-8 text-center text-muted">{t('common.loading')}</p>

  return (
    <>
      {store.backend.kind === 'local' && (
        <div className="bg-warn text-warn-ink text-xs text-center px-4 py-1.5 pt-[max(0.375rem,env(safe-area-inset-top))]" data-testid="demo-banner">{t('demo.banner')}</div>
      )}
      {outdated && (
        <div className="p-3"><Banner>{t('update.required')} <Button onClick={() => location.reload()}>{t('update.reload')}</Button></Banner></div>
      )}
      {store.loadError && (
        <div className="p-3"><Banner>{t('login.error', { message: store.loadError })} <Button onClick={() => store.reload()}>{t('update.reload')}</Button></Banner></div>
      )}
      <Routes>
        <Route path="/" element={<TodayScreen />} />
        <Route path="/timeline" element={<TimelineScreen />} />
        <Route path="/goals" element={<GoalsScreen />} />
        <Route path="/goals/:id" element={<GoalDetailScreen />} />
        <Route path="/inbox" element={<InboxScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Fab />
      <BottomNav />
      <Toasts />
      <TaskEditor />
      <GoalEditor />
      <FeedbackSheet />
    </>
  )
}

function WithBackend({ backend }: { backend: Backend }) {
  return (
    <StoreProvider backend={backend} key={backend.userId}>
      <UIProvider>
        <Shell />
      </UIProvider>
    </StoreProvider>
  )
}

function ServerApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    const sb = supabase()
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  const userId = session?.user.id
  const email = session?.user.email ?? null
  const backend = useMemo(() => (userId ? createSupabaseBackend(userId, email) : null), [userId, email])
  if (session === undefined) return <p className="p-8 text-center text-muted">{t('common.loading')}</p>
  if (!backend) return <LoginScreen />
  return <WithBackend backend={backend} />
}

function DemoApp() {
  const backend = useMemo(() => createLocalBackend(), [])
  return <WithBackend backend={backend} />
}

export default function App() {
  return <BrowserRouter>{isServerConfigured ? <ServerApp /> : <DemoApp />}</BrowserRouter>
}
