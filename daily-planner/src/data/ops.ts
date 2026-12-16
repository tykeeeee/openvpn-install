// Применение операций к локальному снимку и построение обратных операций (для «Отменить»).
import type { Op, Snapshot } from './types'

export function applyOp(s: Snapshot, op: Op): Snapshot {
  const list = s[op.table] as { id: string }[]
  let next: { id: string }[]
  if (op.kind === 'insert') {
    next = list.some((r) => r.id === op.row.id) ? list.map((r) => (r.id === op.row.id ? op.row : r)) : [...list, op.row]
  } else {
    next = list.map((r) => (r.id === op.id ? { ...r, ...op.patch } : r))
  }
  return { ...s, [op.table]: next }
}

export function applyOps(s: Snapshot, ops: Op[]): Snapshot {
  return ops.reduce(applyOp, s)
}

/** Обратные операции. Вставка отменяется мягким удалением, правка — возвратом старых значений. */
export function inverseOps(s: Snapshot, ops: Op[]): Op[] {
  const inv: Op[] = []
  let cur = s
  for (const op of ops) {
    if (op.kind === 'insert') {
      const existing = (cur[op.table] as { id: string }[]).find((r) => r.id === op.row.id)
      inv.unshift(
        existing
          ? { kind: 'update', table: op.table, id: op.row.id, patch: { ...existing } }
          : { kind: 'update', table: op.table, id: op.row.id, patch: { deleted_at: new Date().toISOString() } },
      )
    } else {
      const row = (cur[op.table] as unknown as Record<string, unknown>[]).find((r) => r.id === op.id)
      if (row) {
        const prev: Record<string, unknown> = {}
        for (const k of Object.keys(op.patch)) prev[k] = row[k] ?? null
        inv.unshift({ kind: 'update', table: op.table, id: op.id, patch: prev })
      }
    }
    cur = applyOp(cur, op)
  }
  return inv
}
