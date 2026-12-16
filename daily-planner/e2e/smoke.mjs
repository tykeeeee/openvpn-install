// Сквозной тест критерия готовности этапа 1 на эмуляции iPhone (демо-режим, без сервера).
// Запуск: npm run build && npm run test:e2e
import { createRequire } from 'node:module'
import { spawn, execSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
let pw
try {
  pw = require('playwright')
} catch {
  pw = require(resolve(execSync('npm root -g').toString().trim(), 'playwright'))
}
const { chromium, devices } = pw

const root = resolve(import.meta.dirname, '..')
const shots = resolve(root, 'e2e/screens')
mkdirSync(shots, { recursive: true })
const port = 4173 + Math.floor(Math.random() * 500)
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'pipe' })
const base = `http://localhost:${port}`

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base)
      if (r.ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('preview server did not start')
}

const step = (name) => console.log(`• ${name}`)
let browser
try {
  await waitForServer()
  browser = await chromium.launch()
  const iphone = devices['iPhone 13']
  const ctx = await browser.newContext({ ...iphone, locale: 'ru-RU', timezoneId: 'Europe/Moscow', deviceScaleFactor: 2 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())

  await page.goto(base)
  await page.getByTestId('demo-banner').waitFor()
  step('открылся экран «Сегодня» в демо-режиме')
  await page.screenshot({ path: `${shots}/01-today-empty.png` })

  // ---- цель
  await page.getByRole('link', { name: 'Цели' }).click()
  await page.getByTestId('new-goal').click()
  await page.getByTestId('goal-title').fill('Пробежать полумарафон')
  const due = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10)
  await page.getByTestId('goal-due').fill(due)
  await page.getByTestId('goal-save').click()
  await page.getByRole('heading', { name: 'Пробежать полумарафон' }).waitFor()
  step('цель создана')

  // ---- 5 задач (быстрый ввод, проверяем скорость)
  const titles = ['Купить кроссовки', 'Пробежка 5 км 40 мин', 'Интервалы 45 мин', 'Длинная пробежка 1,5ч', 'Записаться на забег']
  const t0 = Date.now()
  for (const title of titles) {
    await page.getByTestId('goal-add-task').click()
    await page.getByTestId('task-title').fill(title)
    await page.getByTestId('task-title').press('Enter')
    await page.getByTestId('task-title').waitFor({ state: 'detached' })
  }
  const perTask = (Date.now() - t0) / titles.length
  assert.equal(await page.getByTestId('task-row').count(), 5)
  step(`5 задач добавлены (в среднем ${Math.round(perTask)} мс на задачу в автотесте)`)

  // ---- разложить по дням
  await page.getByTestId('distribute').click()
  await page.getByText('Разложено задач: 5').waitFor()
  assert.equal(await page.getByTestId('distribute').count(), 0)
  step('задачи разложены по дням до срока')
  await page.screenshot({ path: `${shots}/02-goal.png`, fullPage: true })

  // ---- отметить 2 выполненными → 40%
  const rows = page.getByTestId('task-row')
  await rows.nth(0).getByRole('button', { name: 'Отметить выполненным' }).click()
  await rows.nth(1).getByRole('button', { name: 'Отметить выполненным' }).click()
  await page.getByTestId('goal-detail-progress').filter({ hasText: '40%' }).waitFor()
  step('прогресс цели 40%')

  // ---- отмена
  await page.getByTestId('undo').click()
  await page.getByTestId('goal-detail-progress').filter({ hasText: '20%' }).waitFor()
  await rows.nth(1).getByRole('button', { name: 'Отметить выполненным' }).click()
  await page.getByTestId('goal-detail-progress').filter({ hasText: '40%' }).waitFor()
  step('отмена действия работает')

  // ---- таймлайн: задача на сегодня без времени → ставим в свободное время → перетаскиваем
  await page.getByRole('link', { name: 'Таймлайн' }).click()
  const untimed = page.getByTestId('untimed')
  await untimed.waitFor()
  await untimed.getByRole('button', { name: 'Поставить в свободное время' }).first().click()
  const block = page.getByTestId('timeline-block').first()
  await block.waitFor()
  await block.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, 200))
  const before = await block.getAttribute('aria-label')
  const box = await block.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + 10 + 64, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(200)
  const after = await page.getByTestId('timeline-block').first().getAttribute('aria-label')
  assert.notEqual(before, after, 'block moved by drag')
  step(`таймлайн: перетаскивание ${before} → ${after}`)

  // нажатие на пустое место — быстрое добавление на это время
  const grid = page.getByTestId('timeline-grid')
  await page.evaluate(() => {
    const g = document.querySelector('[data-testid=timeline-grid]')
    window.scrollTo(0, g.getBoundingClientRect().top + window.scrollY + 20 * 64 - 300)
  })
  const gbox = await grid.boundingBox()
  await page.mouse.click(gbox.x + gbox.width - 20, gbox.y + 20 * 64 + 5)
  await page.getByTestId('task-title').fill('Ужин с семьёй')
  await page.getByTestId('task-save').click()
  await page.getByTestId('timeline-block').filter({ hasText: 'Ужин с семьёй' }).waitFor()
  step('добавление дела с таймлайна на 20:00')
  await page.screenshot({ path: `${shots}/03-timeline.png` })

  // ---- входящие
  await page.getByRole('link', { name: 'Входящие' }).click()
  await page.getByTestId('inbox-input').fill('Идея: семейный поход')
  await page.getByTestId('inbox-input').press('Enter')
  await page.getByText('Идея: семейный поход').waitFor()
  step('запись во входящие')

  // ---- просроченное: задача на вчера
  await page.getByTestId('fab').click()
  await page.getByTestId('task-title').fill('Позвонить врачу')
  const yesterday = new Date(Date.now() - 86400000)
  const y = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`
  await page.getByLabel('Дата').last().fill(y)
  await page.getByTestId('task-save').click()
  await page.getByRole('link', { name: 'Сегодня' }).click()
  const overdue = page.getByTestId('overdue')
  await overdue.getByText('Позвонить врачу').waitFor()
  await page.screenshot({ path: `${shots}/04-today.png`, fullPage: true })
  await overdue.getByRole('button', { name: 'На сегодня' }).click()
  await overdue.waitFor({ state: 'detached' })
  step('просроченное: предложено перенести, перенесено на сегодня')

  // ---- прогресс виден на «Сегодня»
  await page.getByText('Прогресс целей').waitFor()
  assert.ok(await page.getByText('40%').first().isVisible())

  // ---- отзыв
  await page.getByRole('link', { name: 'Ещё' }).click()
  await page.getByTestId('open-feedback').click()
  await page.getByRole('radio', { name: '5' }).click()
  await page.getByTestId('feedback-text').fill('Удобно!')
  await page.getByTestId('feedback-send').click()
  await page.getByText('Спасибо! Отзыв отправлен.').waitFor()
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('planner.demo.v1')).feedback)
  assert.equal(stored.length, 1)
  assert.equal(stored[0].app_version, '0.1.0')
  assert.equal(stored[0].screen, '/settings')
  step('отзыв отправлен с версией и экраном')

  // ---- данные сохраняются после перезагрузки
  await page.reload()
  await page.getByRole('link', { name: 'Цели' }).click()
  await page.getByTestId('goal-card').getByText('40%').waitFor()
  step('данные сохраняются после перезагрузки')

  // ---- кнопка «Назад» закрывает панель, а не уходит с экрана
  await page.getByTestId('fab').click()
  await page.getByTestId('task-title').waitFor()
  await page.goBack()
  await page.getByTestId('task-title').waitFor({ state: 'detached' })
  assert.ok(page.url().endsWith('/goals'))
  step('системная «Назад» закрывает панель')

  // ---- тёмная тема
  await page.getByRole('link', { name: 'Ещё' }).click()
  await page.getByRole('button', { name: 'Тёмная' }).click()
  await page.getByRole('link', { name: 'Сегодня' }).click()
  await page.screenshot({ path: `${shots}/05-today-dark.png`, fullPage: true })
  assert.ok(await page.evaluate(() => document.documentElement.classList.contains('dark')))
  step('тёмная тема')

  // ---- манифест PWA
  const manifest = await (await fetch(`${base}/manifest.webmanifest`)).json()
  assert.equal(manifest.display, 'standalone')
  step('PWA-манифест на месте')

  assert.deepEqual(errors, [], 'no page errors')
  console.log('✔ e2e: все шаги пройдены')
} finally {
  await browser?.close()
  server.kill()
}
