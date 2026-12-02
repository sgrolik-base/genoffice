import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PresenterView } from '../src/renderer/components/PresenterView'
import { SlideShowView } from '../src/renderer/components/SlideShowView'
import { AudienceView } from '../src/renderer/components/AudienceView'
import type { RenderSlide } from '@genoffice/pptx-render'
import type { ShowInkEvent, ShowSyncState } from '../src/shared/ipc'

vi.mock('../src/renderer/i18n/locale', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('../src/renderer/components/AnimatedSlide', () => {
  const load = vi.fn(),
    advance = () => false,
    seek = vi.fn()
  return {
    AnimatedSlideStage: ({ slide }: { slide: RenderSlide }) =>
      createElement('div', { 'data-slide': slides.indexOf(slide) }),
    useAnimPlayer: () => ({
      load,
      advance,
      seek,
      states: [],
      played: 0,
      playing: false,
      epoch: 0,
      mediaCmds: [],
    }),
  }
})
vi.mock('../src/renderer/components/ShowMediaLayer', () => ({ ShowMediaLayer: () => null }))
vi.mock('../src/renderer/components/ShowInk', () => ({ InkLayer: () => null }))
vi.mock('../src/renderer/components/MorphStage', () => ({ MorphStage: () => null }))
vi.mock('../src/renderer/SlideThumb', () => ({ SlideThumb: () => null }))
vi.mock('../src/renderer/narration/RecordingBar', () => ({ RecordingBar: () => null }))
vi.mock('../src/renderer/narration/use-recording', () => ({ useNarrationRecording: () => ({}) }))
vi.mock('../src/renderer/components/ContextMenu', () => ({ ContextMenu: () => null }))
vi.mock('../src/renderer/show-actions', () => ({ liftShowCurtain: () => {} }))

const slides = [0, 1].map((index) => ({
  index,
  widthPx: 960,
  heightPx: 540,
  nodes: [],
})) as unknown as RenderSlide[]
const overlay = {
  id: 'a',
  kind: 'text' as const,
  x: 0.2,
  y: 0.3,
  color: '#FFFF00',
  fontSize: 24,
  text: 'Veřejný text 🟡',
}
let host: HTMLDivElement, root: Root
let syncListener: (s: ShowSyncState) => void
let inkListener: (s: ShowInkEvent) => void
const sync = (idx: number): ShowSyncState => ({
  idx,
  fresh: false,
  played: 0,
  playing: false,
  ended: false,
  black: false,
  annotations: [],
})
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0)
    return 1
  })
  window.HTMLElement.prototype.scrollIntoView = vi.fn()
  const api = {
    getTransition: vi.fn(async () => 'none'),
    getShowTiming: vi.fn(async () => ({})),
    getAnimations: vi.fn(async () => []),
    getShapeKeys: vi.fn(async () => []),
    getSlideLinks: vi.fn(async () => []),
    getRunLinks: vi.fn(async () => []),
    getNotes: vi.fn(async () => 'Soukromé poznámky'),
    getNotesFormatting: vi.fn(async () => ({
      text: 'Soukromé poznámky',
      runs: [{ start: 0, end: 18, bold: false, italic: false }],
    })),
    formatNotesRange: vi.fn(async () => null),
    setShowFullScreen: vi.fn(async () => {}),
    presenterStart: vi.fn(async () => ({ audience: true })),
    presenterEnd: vi.fn(),
    presenterSync: vi.fn(),
    presenterInk: vi.fn(),
    onAudienceNav: vi.fn(() => () => {}),
    getRenderSlides: vi.fn(async () => slides),
    onShowSync: vi.fn((cb) => {
      syncListener = cb
      return () => {}
    }),
    onShowInk: vi.fn((cb) => {
      inkListener = cb
      return () => {}
    }),
    audienceReady: vi.fn(async () => ({ ...sync(0), annotations: [overlay] })),
    audienceNav: vi.fn(),
  }
  window.slidesApi = api as unknown as typeof window.slidesApi
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
})
async function mount(Component: typeof PresenterView | typeof SlideShowView) {
  await act(async () =>
    root.render(
      createElement(Component, { slides, images: new Map(), startAt: 0, onExit: vi.fn() }),
    ),
  )
}
function paste(text: string) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  act(() => window.dispatchEvent(event))
}
describe('mounted presentation views', () => {
  for (const Component of [SlideShowView, PresenterView]) {
    it(`${Component.name} guards focused inputs and keeps pasted overlays per slide`, async () => {
      await mount(Component)
      const input = document.createElement('textarea')
      host.appendChild(input)
      for (const key of ['b', ' ', '2', 'Enter', 'Escape']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        act(() => input.dispatchEvent(event))
        expect(event.defaultPrevented).toBe(false)
      }
      input.remove()
      expect(host.querySelector('[data-slide="0"]')).not.toBeNull()
      paste('Příliš žluťoučký 🟡\nDruhý řádek')
      expect(host.querySelector('[data-show-text]')?.textContent).toContain('Druhý řádek')
      await act(async () =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
      )
      expect(host.querySelector('[data-show-text]')).toBeNull()
      await act(async () =>
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })),
      )
      expect(host.querySelector('[data-show-text]')?.textContent).toContain('Příliš žluťoučký')
      if (Component === PresenterView)
        expect(host.querySelector('.presenter-notes-content')?.textContent).toBe(
          'Soukromé poznámky',
        )
      act(() =>
        host.querySelector<HTMLButtonElement>('button[aria-label="paneOverlayText"]')!.click(),
      )
      const surface = host.querySelector<HTMLElement>('.show-annotations-surface')!
      surface.getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
      act(() =>
        surface.dispatchEvent(
          new MouseEvent('pointerdown', { bubbles: true, clientX: 240, clientY: 150, button: 0 }),
        ),
      )
      const editor = host.querySelector<HTMLTextAreaElement>('.show-overlay-text-input')!
      expect(editor).not.toBeNull()
      expect(document.activeElement).toBe(editor)
      for (const key of ['b', ' ', '2', 'Enter']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        act(() => editor.dispatchEvent(event))
        expect(event.defaultPrevented).toBe(false)
        expect(host.querySelector('[data-slide="0"]')).not.toBeNull()
        expect(host.querySelector('.ss-black,.pv-black')).toBeNull()
      }
      const yellow = host.querySelector<HTMLButtonElement>(
        'button[aria-label="paneOverlayColor #FFFF00"]',
      )!
      const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      act(() => {
        yellow.dispatchEvent(mouseDown)
        yellow.click()
      })
      expect(mouseDown.defaultPrevented).toBe(true)
      expect(document.activeElement).toBe(editor)
      act(() =>
        editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
      )
      expect(host.querySelector('.show-overlay-text-input')).toBeNull()
      expect(host.querySelector('[data-slide="0"]')).not.toBeNull()
    })
  }
  it('presenter applies selected notes emphasis through the private notes API', async () => {
    await mount(PresenterView)
    const text = host.querySelector('.presenter-notes-content span')!.firstChild!
    const range = document.createRange()
    range.setStart(text, 0)
    range.setEnd(text, 8)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
    act(() => document.dispatchEvent(new Event('selectionchange')))
    vi.mocked(window.slidesApi.formatNotesRange).mockResolvedValueOnce({
      text: 'Soukromé poznámky',
      runs: [
        { start: 0, end: 8, bold: true, italic: false },
        { start: 8, end: 16, bold: false, italic: false },
      ],
    })
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button[aria-label="ribbonBold"]')!.click(),
    )
    expect(window.slidesApi.formatNotesRange).toHaveBeenCalledWith({
      slideIndex: 0,
      start: 0,
      end: 8,
      patch: { bold: true },
    })
    expect(host.querySelector<HTMLElement>('.presenter-notes-content span')!.style.fontWeight).toBe(
      'bold',
    )
    expect(
      vi
        .mocked(window.slidesApi.presenterInk)
        .mock.calls.every(([event]) => !JSON.stringify(event).includes('Soukromé')),
    ).toBe(true)
    window.getSelection()!.removeAllRanges()
  })
  it('audience hydrates late snapshots, ignores other slides and contains no private controls', async () => {
    await act(async () => root.render(createElement(AudienceView)))
    expect(host.querySelector('[data-show-text]')?.textContent).toBe(overlay.text)
    expect(host.querySelector('[role="toolbar"],textarea,.presenter-notes')).toBeNull()
    act(() =>
      inkListener({
        type: 'annotations',
        slideIndex: 1,
        items: [{ ...overlay, text: 'Other page' }],
      }),
    )
    expect(host.querySelector('[data-show-text]')?.textContent).toBe(overlay.text)
    act(() =>
      inkListener({
        type: 'annotations',
        slideIndex: 0,
        items: [{ ...overlay, text: 'Live update' }],
      }),
    )
    expect(host.querySelector('[data-show-text]')?.textContent).toBe('Live update')
    act(() => syncListener(sync(1)))
    expect(host.querySelector('[data-show-text]')).toBeNull()
  })
})
