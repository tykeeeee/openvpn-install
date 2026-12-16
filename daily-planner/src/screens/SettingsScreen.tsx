import { useState } from 'react'
import { Page } from '../components/Shell'
import { Button, Card, Chip, Input, ScreenHeader, Section, ZoneDot, cx } from '../components/ui'
import { IconMessage, IconPlus } from '../components/icons'
import { t, ru } from '../i18n'
import { useStore } from '../state/store'
import { useUI } from '../state/ui'
import { live } from '../lib/planning'
import { ZONE_COLORS } from '../data/defaults'
import type { Zone } from '../data/types'
import { platform } from '../platform'
import { tasksToCSV, toJSON } from '../lib/export'
import { todayISO } from '../lib/dates'

export function SettingsScreen() {
  const store = useStore()
  const ui = useUI()
  const zones = live(store.data.zones).sort((a, b) => a.sort_order - b.sort_order)
  const [editing, setEditing] = useState<string | null>(null)
  const theme = store.profile?.theme ?? (platform.storage.get('planner.theme') as 'system' | 'light' | 'dark' | null) ?? 'system'

  const updZone = (z: Zone, patch: Partial<Zone>) => store.run([{ kind: 'update', table: 'zones', id: z.id, patch }], t('undo.updated'))
  const addZone = () => {
    const color = ZONE_COLORS.find((c) => !zones.some((z) => z.color === c)) ?? ZONE_COLORS[zones.length % ZONE_COLORS.length]
    const zone = store.newZone({ name: t('settings.newZoneName'), color, sort_order: zones.length })
    store.run([{ kind: 'insert', table: 'zones', row: zone }], t('undo.created'))
    setEditing(zone.id)
  }

  const applyTheme = (th: 'system' | 'light' | 'dark') => {
    store.setTheme(th)
    const dark = th === 'dark' || (th === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  }

  const exportJson = () =>
    platform.files.save(`ежедневник-${todayISO()}.json`, toJSON(store.data, { app_version: __APP_VERSION__, profile: store.profile }), 'application/json')
  const exportCsv = () => platform.files.save(`задачи-${todayISO()}.csv`, tasksToCSV(store.data), 'text/csv;charset=utf-8')

  const deleteAccount = async () => {
    const answer = prompt(t('settings.deleteConfirm'))
    if (answer?.trim().toUpperCase() !== t('settings.deleteWord')) return
    try {
      await store.backend.deleteAccount()
      location.href = '/'
    } catch (e) {
      store.toast((e as Error).message, 'error')
    }
  }

  return (
    <Page>
      <ScreenHeader title={t('settings.title')} />

      <Section title={t('settings.zones')} action={<Button variant="ghost" onClick={addZone}><IconPlus size={18} /> {t('settings.addZone')}</Button>}>
        <Card className="divide-y divide-line">
          {zones.map((z) => (
            <div key={z.id} className="px-4 py-2">
              <div className="flex items-center gap-3 min-h-11">
                <ZoneDot color={z.color} size={14} />
                {editing === z.id ? (
                  <Input
                    autoFocus
                    defaultValue={z.name}
                    aria-label={t('settings.zoneName')}
                    maxLength={60}
                    onBlur={(e) => {
                      const name = e.target.value.trim()
                      if (name && name !== z.name) updZone(z, { name })
                      setEditing(null)
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  />
                ) : (
                  <button className={cx('flex-1 text-left min-h-11', z.is_hidden && 'text-muted')} onClick={() => setEditing(z.id)}>
                    {z.name} {z.is_hidden && <span className="text-xs">({t('settings.hidden')})</span>}
                  </button>
                )}
                <button className="text-sm text-accent min-h-11 px-2" onClick={() => updZone(z, { is_hidden: !z.is_hidden })}>
                  {z.is_hidden ? t('settings.show') : t('settings.hide')}
                </button>
              </div>
              {editing === z.id && (
                <div className="flex gap-2 flex-wrap pb-2 pl-7">
                  {ZONE_COLORS.map((c) => (
                    <button
                      key={c}
                      aria-label={c}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => updZone(z, { color: c })}
                      className={cx('w-11 h-11 rounded-full border-2', z.color === c ? 'border-ink' : 'border-transparent')}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </Card>
      </Section>

      <Section title={t('settings.theme')}>
        <div className="flex gap-2 flex-wrap">
          {(['system', 'light', 'dark'] as const).map((th) => (
            <Chip key={th} active={theme === th} onClick={() => applyTheme(th)}>{ru.settings.themes[th]}</Chip>
          ))}
        </div>
      </Section>

      <Section title={t('settings.feedback')}>
        <Button full variant="primary" onClick={() => ui.openFeedback()} data-testid="open-feedback">
          <IconMessage size={20} /> {t('settings.feedback')}
        </Button>
      </Section>

      {!platform.isStandalone() && (
        <Section title={t('settings.install')}>
          <p className="text-sm text-muted px-1">{t('settings.installHint')}</p>
        </Section>
      )}

      <Section title={t('settings.data')}>
        <div className="flex flex-col gap-2">
          <Button onClick={exportJson}>{t('settings.exportJson')}</Button>
          <Button onClick={exportCsv}>{t('settings.exportCsv')}</Button>
        </div>
      </Section>

      <Section title={t('settings.account')}>
        {store.backend.email && <p className="text-sm text-muted px-1 mb-2">{t('settings.signedInAs', { email: store.backend.email })}</p>}
        <div className="flex flex-col gap-2">
          {store.backend.kind === 'supabase' && <Button onClick={() => store.backend.signOut()}>{t('settings.signOut')}</Button>}
          <Button variant="danger" onClick={deleteAccount}>{t('settings.deleteAccount')}</Button>
        </div>
      </Section>

      <p className="text-xs text-muted text-center mt-8">{t('settings.version', { version: __APP_VERSION__ })}</p>
    </Page>
  )
}
