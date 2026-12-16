import { useState } from 'react'
import { Button, Field, Input } from '../components/ui'
import { t } from '../i18n'
import { supabase } from '../data/supabase'
import { deviceTimezone } from '../lib/dates'

export function LoginScreen() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    const value = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return setError(t('login.invalidEmail'))
    setBusy(true)
    setError(null)
    const { error: err } = await supabase().auth.signInWithOtp({
      email: value,
      options: { shouldCreateUser: true, emailRedirectTo: location.origin, data: { timezone: deviceTimezone() } },
    })
    setBusy(false)
    if (err) return setError(t('login.error', { message: err.message }))
    setEmail(value)
    setStep('code')
  }

  const verify = async () => {
    const token = code.replace(/\D/g, '')
    if (token.length < 6) return
    setBusy(true)
    setError(null)
    const { error: err } = await supabase().auth.verifyOtp({ email, token, type: 'email' })
    setBusy(false)
    if (err) setError(t('login.error', { message: err.message }))
  }

  return (
    <main className="min-h-full flex items-center justify-center px-5 pt-safe pb-safe">
      <div className="w-full max-w-sm">
        <div className="w-16 h-16 rounded-2xl mb-6 flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#F6B48F,#B9DC6A 55%,#8CC4EE)' }} aria-hidden>
          <span className="text-3xl">✓</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight">{t('login.title')}</h1>
        <p className="text-muted mt-2 mb-8">{t('login.subtitle')}</p>

        {step === 'email' ? (
          <form onSubmit={(e) => { e.preventDefault(); void send() }} className="space-y-4">
            <Field label={t('login.email')}>
              <Input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </Field>
            <Button type="submit" variant="primary" full disabled={busy}>{t('login.sendCode')}</Button>
          </form>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void verify() }} className="space-y-4">
            <p className="text-sm">{t('login.codeSent', { email })}</p>
            <Field label={t('login.code')}>
              <Input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} autoFocus maxLength={12} className="text-2xl tracking-[0.3em] tabular" />
            </Field>
            <Button type="submit" variant="primary" full disabled={busy}>{t('login.verify')}</Button>
            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => { setStep('email'); setCode('') }}>{t('login.changeEmail')}</Button>
              <Button variant="ghost" onClick={() => void send()} disabled={busy}>{t('login.resend')}</Button>
            </div>
          </form>
        )}
        {error && <p className="text-danger text-sm mt-4" role="alert">{error}</p>}
      </div>
    </main>
  )
}
