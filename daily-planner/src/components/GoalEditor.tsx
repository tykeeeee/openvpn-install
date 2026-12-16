import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sheet } from './Sheet'
import { Button, Chip, Field, Input, TextArea, ZoneDot } from './ui'
import { useStore } from '../state/store'
import { useUI } from '../state/ui'
import { t } from '../i18n'
import { live } from '../lib/planning'
import { todayISO } from '../lib/dates'
import type { Goal } from '../data/types'

export function GoalEditor() {
  const ui = useUI()
  return ui.goalEditor ? <Inner key={ui.goalEditor.goal?.id ?? 'new'} /> : null
}

function Inner() {
  const store = useStore()
  const ui = useUI()
  const navigate = useNavigate()
  const editing = ui.goalEditor!.goal
  const zones = live(store.data.zones).filter((z) => !z.is_hidden || z.id === editing?.zone_id)
  const [f, setF] = useState({
    title: editing?.title ?? '',
    why: editing?.why ?? '',
    success_criteria: editing?.success_criteria ?? '',
    start_date: editing?.start_date ?? todayISO(),
    due_date: editing?.due_date ?? '',
    zone_id: editing?.zone_id ?? zones[0]?.id ?? null,
  })
  const [error, setError] = useState<string | null>(null)

  const save = () => {
    if (!f.title.trim()) {
      setError(t('goals.titleField'))
      return
    }
    if (f.due_date && f.due_date < f.start_date) {
      setError(`${t('goals.due')} < ${t('goals.start')}`)
      return
    }
    const patch: Partial<Goal> = {
      title: f.title.trim(),
      why: f.why.trim() || null,
      success_criteria: f.success_criteria.trim() || null,
      start_date: f.start_date,
      due_date: f.due_date || null,
      zone_id: f.zone_id,
    }
    if (editing) {
      store.run([{ kind: 'update', table: 'goals', id: editing.id, patch }], t('undo.updated'))
      ui.closeGoal()
    } else {
      const goal = store.newGoal(patch)
      store.run([{ kind: 'insert', table: 'goals', row: goal }], t('undo.created'))
      ui.closeGoal()
      setTimeout(() => navigate(`/goals/${goal.id}`), 0)
    }
  }

  return (
    <Sheet
      open
      onClose={ui.closeGoal}
      title={editing ? editing.title : t('goals.new')}
      footer={<Button variant="primary" full onClick={save} data-testid="goal-save">{t('common.save')}</Button>}
    >
      <form className="space-y-4 pt-1" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Field label={t('goals.titleField')}>
          <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus={!editing} data-testid="goal-title" placeholder={t('goals.titlePlaceholder')} />
        </Field>
        <Field label={t('goals.zone')}>
          <div className="flex gap-2 flex-wrap">
            {zones.map((z) => (
              <Chip key={z.id} active={f.zone_id === z.id} color={z.color} onClick={() => setF({ ...f, zone_id: z.id })}>
                <ZoneDot color={z.color} /> {z.name}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label={t('goals.why')}>
          <TextArea value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} rows={2} />
        </Field>
        <Field label={t('goals.criteria')}>
          <TextArea value={f.success_criteria} onChange={(e) => setF({ ...f, success_criteria: e.target.value })} rows={2} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('goals.start')}>
            <Input type="date" value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value || todayISO() })} />
          </Field>
          <Field label={t('goals.due')}>
            <Input type="date" value={f.due_date} min={f.start_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} data-testid="goal-due" />
          </Field>
        </div>
        {error && <p className="text-danger text-sm">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
