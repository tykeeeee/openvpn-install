import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Sheet } from './Sheet'
import { Button, Field, TextArea, cx } from './ui'
import { IconStar } from './icons'
import { useStore } from '../state/store'
import { useUI } from '../state/ui'
import { t } from '../i18n'
import { platform } from '../platform'

const MAX = 5 * 1024 * 1024

export function FeedbackSheet() {
  const ui = useUI()
  return ui.feedbackOpen ? <Inner /> : null
}

function Inner() {
  const store = useStore()
  const ui = useUI()
  const location = useLocation()
  const [screen] = useState(() => (location.state as { from?: string } | null)?.from ?? location.pathname)
  const [rating, setRating] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = async () => {
    if (!rating && !text.trim()) {
      setError(t('feedback.needSomething'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      await store.backend.sendFeedback(
        { rating, text: text.trim(), screen, screenshot: file },
        {
          appVersion: __APP_VERSION__,
          platform: `${platform.name}${platform.isStandalone() ? '-pwa' : ''}`,
          userAgent: navigator.userAgent,
        },
      )
      store.toast(t('feedback.thanks'))
      ui.closeFeedback()
    } catch (e) {
      setError(t('login.error', { message: (e as Error).message }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open
      onClose={ui.closeFeedback}
      title={t('feedback.title')}
      footer={<Button variant="primary" full onClick={send} disabled={busy} data-testid="feedback-send">{t('feedback.send')}</Button>}
    >
      <div className="space-y-4 pt-1">
        <Field label={t('feedback.rating')}>
          <div className="flex gap-1" role="radiogroup" aria-label={t('feedback.rating')}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={String(n)}
                onClick={() => setRating(n)}
                className={cx('min-w-11 min-h-11 flex items-center justify-center', rating && n <= rating ? 'text-amber-500' : 'text-muted/50')}
              >
                <IconStar size={30} filled={Boolean(rating && n <= rating)} />
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('feedback.text')}>
          <TextArea value={text} onChange={(e) => setText(e.target.value)} rows={5} data-testid="feedback-text" />
        </Field>
        <Field label={t('feedback.screenshot')}>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              const fl = e.target.files?.[0] ?? null
              if (fl && fl.size > MAX) {
                setError(t('feedback.tooBig'))
                e.target.value = ''
                return
              }
              setFile(fl)
            }}
            className="block w-full text-sm file:mr-3 file:min-h-11 file:px-4 file:rounded-xl file:border-0 file:bg-surface-2 file:text-ink"
          />
        </Field>
        <p className="text-xs text-muted">{t('feedback.autoInfo')}: {__APP_VERSION__}, {screen}</p>
        {error && <p className="text-danger text-sm">{error}</p>}
      </div>
    </Sheet>
  )
}
