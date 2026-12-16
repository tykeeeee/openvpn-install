import { useState } from 'react'
import { Page } from '../components/Shell'
import { Input, ScreenHeader } from '../components/ui'
import { TaskRow } from '../components/TaskRow'
import { IconCalendarMove, IconPlus } from '../components/icons'
import { t } from '../i18n'
import { taskActions, useStore } from '../state/store'
import { useUI } from '../state/ui'
import { inboxTasks, live } from '../lib/planning'
import { platform } from '../platform'
import { todayISO } from '../lib/dates'

export function InboxScreen() {
  const store = useStore()
  const ui = useUI()
  const act = taskActions(store)
  const [text, setText] = useState('')
  const items = inboxTasks(store.data.tasks)

  const add = () => {
    const title = text.trim()
    if (!title) return
    const lastZone = platform.storage.get('planner.lastZone')
    const zone = live(store.data.zones).find((z) => z.id === lastZone) ?? null
    act.create(store.newTask({ title, date: null, zone_id: zone?.id ?? null }))
    setText('')
  }

  return (
    <Page>
      <ScreenHeader title={t('inbox.title')} />
      <form className="flex gap-2 mt-4" onSubmit={(e) => { e.preventDefault(); add() }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('inbox.placeholder')} aria-label={t('inbox.placeholder')} enterKeyHint="done" data-testid="inbox-input" />
        <button type="submit" aria-label={t('common.add')} className="min-w-11 min-h-11 rounded-xl bg-accent text-accent-ink flex items-center justify-center">
          <IconPlus />
        </button>
      </form>
      <div className="mt-4">
        {items.length === 0 ? (
          <p className="text-muted text-sm px-4 py-8 text-center">{t('inbox.empty')}</p>
        ) : (
          <div className="bg-surface rounded-2xl border border-line divide-y divide-line">
            {items.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                showStar={false}
                actions={
                  <button
                    type="button"
                    className="min-w-11 min-h-11 flex items-center justify-center text-accent"
                    aria-label={t('inbox.plan')}
                    title={t('inbox.plan')}
                    onClick={() => ui.openTask({ task: { ...task, date: todayISO() } })}
                  >
                    <IconCalendarMove size={20} />
                  </button>
                }
              />
            ))}
          </div>
        )}
      </div>
    </Page>
  )
}
