// @vitest-environment node
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

type Manifest = Record<string, unknown> & {
  icons: { src: string; sizes: string; purpose?: string }[]
}

let dist: string
let files: string[]
let manifest: Manifest
let worker: string
const read = (file: string) => readFile(path.join(dist, file), 'utf8')

// Checks a real production build, exactly as it is deployed.
beforeAll(async () => {
  dist = await mkdtemp(path.join(tmpdir(), 'reminder-build-'))
  await promisify(execFile)(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'build', '--outDir', dist, '--emptyOutDir'],
    { env: { ...process.env, NODE_ENV: 'production' } },
  )
  const entries = await readdir(dist, { recursive: true, withFileTypes: true })
  files = entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(dist, path.join(entry.parentPath, entry.name)).replaceAll('\\', '/'),
    )
  manifest = JSON.parse(await read('manifest.webmanifest'))
  worker = await read('sw.js')
}, 60_000)

afterAll(() => rm(dist, { recursive: true, force: true }))

describe('production build', () => {
  it('describes the installed app, within the published path', () => {
    expect(manifest).toMatchObject({
      id: '/Reminder/',
      start_url: '/Reminder/',
      scope: '/Reminder/',
      name: 'תזכורות',
      short_name: 'תזכורות',
      lang: 'he',
      dir: 'rtl',
      display: 'standalone',
      theme_color: '#1B5E20',
      background_color: '#FFF9EC',
    })
  })

  it('includes every icon in its declared size', async () => {
    const icons = manifest.icons.map(({ src, sizes }) => ({ src, sizes }))
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose ?? 'any'}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '192x192 maskable',
      '512x512 maskable',
    ])
    for (const { src, sizes } of [...icons, { src: 'apple-touch-icon.png', sizes: '180x180' }]) {
      const png = await readFile(path.join(dist, src))
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes)
    }
  })

  it('caches every file of the app exactly once', () => {
    const cached = [...worker.matchAll(/url:"([^"]+)"/g)].map(([, url]) => url)
    const expected = files.filter((file) => !/^(sw|workbox-[^/]+)\.js$/.test(file))
    expect(cached.sort()).toEqual(expected.sort())
    expect(cached.some((url) => url.endsWith('.woff2'))).toBe(true)
    expect(cached.some((url) => url.endsWith('.webp'))).toBe(true)
  })

  it('opens the app for any navigation, and waits for approval before updating', () => {
    expect(worker).toMatch(/NavigationRoute\([^;]*"index\.html"/)
    expect(worker).toContain('SKIP_WAITING')
    // Called only from the message listener.
    expect(worker.match(/skipWaiting\(\)/g)).toHaveLength(1)
  })

  it('handles notification presses in the worker, without scheduling there', async () => {
    expect(worker).toMatch(/importScripts\("notification-click\.js"\)/)
    const handler = await read('notification-click.js')
    expect(handler).toContain('notificationclick')
    expect(worker + handler).not.toMatch(/setInterval|showNotification/)
    expect(handler).not.toContain('setTimeout')
  })

  it('never uses the notification constructor, which fails on phones', async () => {
    for (const file of files.filter((name) => name.endsWith('.js'))) {
      expect(await read(file)).not.toMatch(/new (window\.)?Notification\b/)
    }
  })

  it('loads its files from the published path only', async () => {
    const html = await read('index.html')
    const links = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(([, url]) => url)
    expect(links).not.toHaveLength(0)
    for (const link of links) expect(link).toMatch(/^\/Reminder\//)
    for (const file of files.filter((name) => name.endsWith('.css'))) {
      expect(await read(file)).not.toMatch(/url\(["']?(https?:)?\/\/|@import/)
    }
  })
})
