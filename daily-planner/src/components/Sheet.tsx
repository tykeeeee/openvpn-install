import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconClose } from './icons'
import { IconButton } from './ui'
import { t } from '../i18n'

/**
 * Нижняя панель. Открытие добавляет запись в историю браузера,
 * поэтому системная кнопка «Назад» (Android) и жест назад закрывают панель.
 */
export function Sheet({ open, onClose, title, children, footer }: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const marker = { sheet: Math.random() }
    history.pushState(marker, '')
    let closedByBack = false
    const onPop = () => {
      closedByBack = true
      onCloseRef.current()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCloseRef.current()
    window.addEventListener('popstate', onPop)
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      if (!closedByBack && history.state && (history.state as { sheet?: number }).sheet === marker.sheet) history.back()
    }
  }, [open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/40 fade-in" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative w-full sm:max-w-lg max-h-[92dvh] flex flex-col bg-surface rounded-t-3xl sm:rounded-3xl shadow-xl sheet-in"
      >
        <div className="flex items-center justify-between pl-5 pr-2 pt-2">
          <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
          <IconButton label={t('common.close')} onClick={onClose}><IconClose /></IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-4 flex-1">{children}</div>
        {footer && <div className="px-5 pt-2 pb-4 pb-safe border-t border-line">{footer}</div>}
      </div>
    </div>
  )
}
