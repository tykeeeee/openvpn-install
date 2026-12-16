// Поднимает временный Postgres, применяет миграцию и запускает тесты RLS.
// Нужен установленный PostgreSQL (initdb, pg_ctl, psql).
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, existsSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const binCandidates = ['/usr/lib/postgresql/16/bin', '/usr/lib/postgresql/17/bin', '/usr/lib/postgresql/15/bin', '']
const bin = binCandidates.find((b) => b === '' || existsSync(join(b, 'initdb')))
const tool = (name) => (bin ? join(bin, name) : name)

const asRoot = process.getuid?.() === 0
const run = (cmd, args, opts = {}) => {
  const full = asRoot ? ['-u', 'postgres', '--', cmd, ...args] : args
  const exe = asRoot ? 'runuser' : cmd
  const r = spawnSync(exe, full, { encoding: 'utf8', ...opts })
  if (r.status !== 0) {
    process.stdout.write(r.stdout ?? '')
    process.stderr.write(r.stderr ?? '')
    throw new Error(`${cmd} failed with code ${r.status}`)
  }
  return r.stdout
}

const dir = mkdtempSync(join(tmpdir(), 'planner-pg-'))
chmodSync(dir, 0o777)
const data = join(dir, 'data')
const port = String(54000 + Math.floor(Math.random() * 1000))
try {
  run(tool('initdb'), ['-D', data, '-U', 'postgres', '--auth=trust', '-E', 'UTF8'])
  run(tool('pg_ctl'), ['-D', data, '-l', join(dir, 'pg.log'), '-o', `-p ${port} -k ${dir} -c listen_addresses=''`, '-w', 'start'])
  const psql = (file) =>
    run(tool('psql'), ['-h', dir, '-p', port, '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q', '-f', file])
  psql(join(root, 'supabase/tests/supabase_shim.sql'))
  psql(join(root, 'supabase/migrations/0001_init.sql'))
  const out = psql(join(root, 'supabase/tests/rls_test.sql'))
  process.stdout.write(out)
  if (!out.includes('RLS: all checks passed')) throw new Error('RLS test did not finish')
  console.log('✔ database tests passed')
} finally {
  try {
    run(tool('pg_ctl'), ['-D', data, '-m', 'immediate', 'stop'])
  } catch {}
  rmSync(dir, { recursive: true, force: true })
}
