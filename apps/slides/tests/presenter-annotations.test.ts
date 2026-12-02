import { EventEmitter } from 'node:events'
import { beforeAll, describe, expect, it, vi } from 'vitest'

const fake = vi.hoisted(() => ({
  handles: new Map<string, (...args: any[]) => any>(),
  events: new Map<string, (...args: any[]) => any>(),
  sessions: new Map<number, unknown>(),
  viewerWcIds: new Set<number>(),
  audience: null as any,
}))
vi.mock('@genoffice/electron-utils', () => ({ rendererUrl: () => 'genoffice://audience' }))
vi.mock('../src/main/session-state', () => ({
  runtime: { preloadPath: 'preload.js' },
  sessions: fake.sessions,
  viewerWcIds: fake.viewerWcIds,
  windowRefs: { shellWindow: null },
}))
vi.mock('electron', async () => {
  const { EventEmitter } = await import('node:events')
  class AudienceWindow extends EventEmitter {
    webContents = { id: 901, send: vi.fn(), isDestroyed: () => false }
    constructor() {
      super()
      fake.audience = this
    }
    isDestroyed() {
      return false
    }
    close() {
      this.emit('closed')
    }
    loadURL = vi.fn()
    show = vi.fn()
    isFullScreen = () => false
    setBounds = vi.fn()
    setFullScreen = vi.fn()
    static fromWebContents() {
      return { getBounds: () => ({ x: 0, y: 0, width: 1000, height: 700 }) }
    }
  }
  return {
    BrowserWindow: AudienceWindow,
    ipcMain: {
      handle: (name: string, handler: (...args: any[]) => any) => fake.handles.set(name, handler),
      on: (name: string, handler: (...args: any[]) => any) => fake.events.set(name, handler),
    },
    screen: {
      getDisplayMatching: () => ({ id: 1 }),
      getAllDisplays: () => [
        { id: 1, bounds: {} },
        { id: 2, bounds: {} },
      ],
    },
  }
})

beforeAll(async () => {
  const { registerPresenterIpc } = await import('../src/main/presenter-show')
  registerPresenterIpc()
})

describe('presenter annotation IPC', () => {
  it('hydrates late audiences and keeps per-slide overlays across page navigation', () => {
    const sender = Object.assign(new EventEmitter(), { id: 700 })
    fake.sessions.set(sender.id, {})
    const event = { sender }
    fake.handles.get('slides:presenter-start')!(event)
    const sync = { idx: 0, fresh: true, played: 0, playing: false, ended: false, black: false }
    fake.events.get('slides:presenter-sync')!(event, sync)
    const items = [
      {
        id: 'temporary',
        kind: 'text',
        text: 'Live 🟡',
        x: 0.2,
        y: 0.3,
        color: '#FFFF00',
        fontSize: 28,
      },
    ]
    fake.events.get('slides:presenter-ink')!(event, { type: 'annotations', slideIndex: 0, items })
    const ready = () => fake.handles.get('slides:audience-ready')!({ sender: { id: 901 } })
    expect(ready()).toMatchObject({ idx: 0, annotations: items })
    fake.events.get('slides:presenter-sync')!(event, { ...sync, idx: 1 })
    expect(ready()).toMatchObject({ idx: 1, annotations: [] })
    fake.events.get('slides:presenter-sync')!(event, sync)
    expect(ready()).toMatchObject({ idx: 0, annotations: items })
    expect(JSON.stringify(ready())).not.toContain('notes')
    fake.handles.get('slides:presenter-end')!(event)
    expect(ready()).toBeNull()
  })

  it('retains a new-slide snapshot that arrives before its navigation sync', () => {
    const sender = Object.assign(new EventEmitter(), { id: 701 })
    fake.sessions.set(sender.id, {})
    const event = { sender }
    fake.handles.get('slides:presenter-start')!(event)
    const items = [
      {
        id: 'first',
        kind: 'rectangle',
        color: '#00FF00',
        width: 4,
        start: { x: 0.1, y: 0.1 },
        end: { x: 0.4, y: 0.4 },
      },
    ]
    fake.events.get('slides:presenter-ink')!(event, { type: 'annotations', slideIndex: 2, items })
    fake.events.get('slides:presenter-sync')!(event, {
      idx: 2,
      fresh: true,
      played: 0,
      playing: false,
      ended: false,
      black: false,
    })
    expect(fake.handles.get('slides:audience-ready')!({ sender: { id: 901 } })).toMatchObject({
      idx: 2,
      annotations: items,
    })
    fake.handles.get('slides:presenter-end')!(event)
  })
})
