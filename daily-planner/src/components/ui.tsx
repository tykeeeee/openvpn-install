import { forwardRef } from 'react'
import { t } from '../i18n'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; full?: boolean }

export function Button({ variant = 'secondary', full, className, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'min-h-11 px-4 rounded-xl font-medium transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2',
        variant === 'primary' && 'bg-accent text-accent-ink active:opacity-85',
        variant === 'secondary' && 'bg-surface-2 text-ink active:opacity-80',
        variant === 'ghost' && 'text-accent active:bg-surface-2',
        variant === 'danger' && 'bg-surface-2 text-danger active:opacity-80',
        full && 'w-full',
        className,
      )}
    />
  )
}

export function IconButton({ label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx('min-h-11 min-w-11 inline-flex items-center justify-center rounded-full text-muted active:bg-surface-2', className)}
    />
  )
}

export function Chip({ active, className, color, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; color?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...rest}
      style={active && color ? { background: color, borderColor: color, color: '#1f1d1a' } : undefined}
      className={cx(
        'min-h-11 px-3.5 rounded-full border text-sm whitespace-nowrap inline-flex items-center gap-1.5',
        active ? 'bg-accent text-accent-ink border-accent' : 'border-line text-ink',
        className,
      )}
    />
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-sm text-muted mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted mt-1">{hint}</span>}
    </label>
  )
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(props, ref) {
  return <input ref={ref} {...props} className={cx('w-full min-h-11 px-3 rounded-xl bg-surface-2 border border-transparent focus:border-accent outline-none', props.className)} />
})

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx('w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-transparent focus:border-accent outline-none resize-y', props.className)} />
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('bg-surface rounded-2xl border border-line', className)}>{children}</div>
}

export function Section({ title, children, action, hint }: { title: string; children: ReactNode; action?: ReactNode; hint?: string }) {
  return (
    <section className="mt-6">
      <div className="flex items-end justify-between px-1 mb-2">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted mt-0.5">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ProgressBar({ value, color, marker, label }: { value: number; color?: string; marker?: number | null; label?: string }) {
  return (
    <div className="relative h-2.5 rounded-full bg-surface-2 overflow-visible" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color ?? 'var(--accent)' }} />
      {marker != null && (
        <div className="absolute -top-1 -bottom-1 w-0.5 bg-ink/70 rounded" style={{ left: `calc(${marker}% - 1px)` }} title={t('goals.todayMarker')} />
      )}
    </div>
  )
}

export function ZoneDot({ color, size = 10 }: { color?: string | null; size?: number }) {
  return <span aria-hidden className="inline-block rounded-full shrink-0" style={{ width: size, height: size, background: color ?? 'var(--border)' }} />
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted text-sm px-4 py-6 text-center">{children}</p>
}

export function Banner({ children, tone = 'warn', icon }: { children: ReactNode; tone?: 'warn' | 'info'; icon?: ReactNode }) {
  return (
    <div className={cx('flex gap-2 items-start rounded-xl px-3 py-2.5 text-sm', tone === 'warn' ? 'bg-warn text-warn-ink' : 'bg-surface-2 text-ink')}>
      {icon}
      <div className="flex-1">{children}</div>
    </div>
  )
}

export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-2 pt-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-muted mt-0.5 first-letter:uppercase">{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}
