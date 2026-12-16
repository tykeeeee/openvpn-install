// Рендерит PNG-иконки из public/icons/favicon.svg (нужен Playwright с Chromium).
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const dir = resolve(import.meta.dirname, '../public/icons')
const svg = readFileSync(`${dir}/favicon.svg`, 'utf8')
const browser = await chromium.launch()
const page = await browser.newPage()
const render = async (size, file, { pad = 0, rounded = true } = {}) => {
  const inner = rounded ? svg : svg.replace('rx="112"', 'rx="0"')
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0;background:#faf8f5"><div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center">
    <div style="width:${size - pad * 2}px;height:${size - pad * 2}px">${inner.replace('<svg ', '<svg width="100%" height="100%" ')}</div></div></body></html>`)
  writeFileSync(`${dir}/${file}`, await page.screenshot({ type: 'png', omitBackground: false }))
}
await render(192, 'icon-192.png', { rounded: false })
await render(512, 'icon-512.png', { rounded: false })
await render(512, 'icon-maskable-512.png', { pad: 56, rounded: false })
await render(180, 'apple-touch-icon.png', { rounded: false })
await browser.close()
console.log('icons ready')
