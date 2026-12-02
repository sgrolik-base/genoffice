import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ShowAnnotations,
  ShowAnnotationToolbar,
  DEFAULT_SHOW_LABELS,
} from '../src/renderer/components/ShowAnnotations'
import { useShowAnnotations } from '../src/renderer/show-annotations'

let host: HTMLDivElement, root: Root
const nextSlide = vi.fn()
function Harness() {
  const [slide, setSlide] = React.useState(0)
  const controller = useShowAnnotations(slide)
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      'button',
      { onClick: () => setSlide((value) => 1 - value) },
      'Switch slide',
    ),
    React.createElement(ShowAnnotationToolbar, { controller, labels: DEFAULT_SHOW_LABELS }),
    React.createElement(
      'div',
      { onClick: nextSlide },
      React.createElement(ShowAnnotations, { controller, width: 960, height: 540 }),
    ),
  )
}
const button = (label: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
const paste = (target: EventTarget, text: string) => {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  target.dispatchEvent(event)
}

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  nextSlide.mockClear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(React.createElement(Harness)))
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

describe('live annotation controls', () => {
  it('commits typed text before starting a draft at another position', async () => {
    await act(async () => button('Text overlay').click())
    const surface = host.querySelector<HTMLDivElement>('.show-annotations-surface')!
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
    const down = (x: number) =>
      surface.dispatchEvent(
        new MouseEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          button: 0,
          clientX: x,
          clientY: 100,
        }),
      )
    await act(async () => down(100))
    const input = host.querySelector<HTMLTextAreaElement>('.show-overlay-text-input')!
    await act(async () => {
      input.value = 'Keep this phrase'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => down(400))
    expect(host.querySelector('[data-show-text]')?.textContent).toBe('Keep this phrase')
    expect(host.querySelector<HTMLTextAreaElement>('.show-overlay-text-input')?.value).toBe('')
  })

  it('keeps focus in a new text draft through the native pointer default action', async () => {
    await act(async () => button('Text overlay').click())
    const surface = host.querySelector<HTMLDivElement>('.show-annotations-surface')!
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
    const event = new MouseEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      button: 0,
      clientX: 100,
      clientY: 100,
    })
    await act(async () => surface.dispatchEvent(event))
    // Otherwise Chromium's following mousedown blurs and immediately closes the draft.
    expect(event.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(host.querySelector('.show-overlay-text-input'))
  })

  it('moves an existing text overlay without letting the captured click advance', async () => {
    await act(async () => paste(document.body, 'Move this text'))
    const surface = host.querySelector<HTMLDivElement>('.show-annotations-surface')!
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
    const text = host.querySelector<HTMLDivElement>('[data-show-text]')!
    let captured: HTMLElement | null = null
    surface.setPointerCapture = () => {
      captured = surface
    }
    text.setPointerCapture = () => {
      captured = text
    }
    const pointer = (target: HTMLElement, type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      target.dispatchEvent(event)
    }
    await act(async () => pointer(text, 'pointerdown', 100, 100))
    await act(async () => pointer(captured ?? text, 'pointermove', 400, 200))
    await act(async () => pointer(captured ?? text, 'pointerup', 400, 200))
    // Chromium dispatches the click to the pointer-capture owner, even after release.
    await act(async () => (captured ?? text).click())
    expect(nextSlide).not.toHaveBeenCalled()
    expect(parseFloat(host.querySelector<HTMLElement>('[data-show-text]')!.style.left)).toBeCloseTo(
      396,
    )
  })

  it('keeps an active text draft when changing its size', async () => {
    await act(async () => button('Text overlay').click())
    const surface = host.querySelector<HTMLDivElement>('.show-annotations-surface')!
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
    await act(async () =>
      surface.dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, clientY: 100 }),
      ),
    )
    const input = host.querySelector<HTMLTextAreaElement>('.show-overlay-text-input')!
    await act(async () => {
      input.value = 'Important phrase'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const size = host.querySelector<HTMLSelectElement>('select[aria-label="Text size"]')!
    await act(async () => size.focus())
    expect(host.querySelector('.show-overlay-text-input')).toBe(input)
    await act(async () => {
      size.value = '40'
      size.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(document.activeElement).toBe(input)
    expect(input.style.fontSize).toBe('40px')
    await act(async () =>
      input.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, key: 'Enter', ctrlKey: true }),
      ),
    )
    expect(host.querySelector<HTMLElement>('[data-show-text]')?.style.fontSize).toBe('40px')
    expect(nextSlide).not.toHaveBeenCalled()
  })

  it('keeps text editable while using the wheel and applies its chosen color', async () => {
    const canvasContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
      putImageData: () => {},
    } as unknown as CanvasRenderingContext2D)
    try {
      await act(async () => button('Text overlay').click())
      const surface = host.querySelector<HTMLDivElement>('.show-annotations-surface')!
      surface.getBoundingClientRect = () =>
        ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
      await act(async () =>
        surface.dispatchEvent(
          new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, clientY: 100 }),
        ),
      )
      const input = host.querySelector<HTMLTextAreaElement>('.show-overlay-text-input')!
      await act(async () => {
        input.value = 'Custom color'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await act(async () => button('Color wheel').click())
      const wheel = host.querySelector<HTMLCanvasElement>('.show-color-disc canvas')!
      wheel.getBoundingClientRect = () => ({ left: 0, top: 0, width: 144, height: 144 }) as DOMRect
      wheel.setPointerCapture = vi.fn()
      await act(async () => wheel.focus())
      expect(host.querySelector('.show-overlay-text-input')).toBe(input)
      await act(async () => {
        const event = new MouseEvent('pointerdown', {
          bubbles: true,
          clientX: 0,
          clientY: 72,
          button: 0,
        })
        Object.defineProperty(event, 'pointerId', { value: 1 })
        wheel.dispatchEvent(event)
      })
      await act(async () => button('Color wheel').click())
      expect(document.activeElement).toBe(input)
      expect(input.style.color).toBe('rgb(0, 229, 229)')
      await act(async () =>
        input.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, key: 'Enter', ctrlKey: true }),
        ),
      )
      expect(host.querySelector<HTMLElement>('[data-show-text]')?.style.color).toBe(
        'rgb(0, 229, 229)',
      )
    } finally {
      canvasContext.mockRestore()
    }
  })

  it('pastes plain text, keeps it for that slide, and supports undoable clear', async () => {
    await act(async () => paste(document.body, '<b>Příliš 🟡</b>\nSecond line'))
    expect(host.querySelector('[data-show-text]')?.textContent).toBe(
      '<b>Příliš 🟡</b>\nSecond line',
    )
    expect(host.querySelector('[data-show-text] b')).toBeNull()
    await act(async () =>
      [...host.querySelectorAll('button')].find((b) => b.textContent === 'Switch slide')!.click(),
    )
    expect(host.querySelector('[data-show-text]')).toBeNull()
    await act(async () =>
      [...host.querySelectorAll('button')].find((b) => b.textContent === 'Switch slide')!.click(),
    )
    expect(host.querySelector('[data-show-text]')).not.toBeNull()
    await act(async () => button('Clear current slide').click())
    expect(host.querySelector('[data-show-text]')).toBeNull()
    await act(async () => button('Undo overlay').click())
    expect(host.querySelector('[data-show-text]')).not.toBeNull()
  })

  it('leaves paste inside an input alone', async () => {
    const input = document.createElement('textarea')
    host.append(input)
    input.focus()
    await act(async () => paste(input, 'private field text'))
    expect(host.querySelector('[data-show-text]')).toBeNull()
    input.remove()
  })

  it('draws a translucent highlighter without advancing the show', async () => {
    await act(async () => button('Highlighter').click())
    const surface = host.querySelector<HTMLDivElement>('.show-annotations-surface')!
    surface.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 540 }) as DOMRect
    surface.setPointerCapture = vi.fn()
    const pointer = (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      surface.dispatchEvent(event)
    }
    await act(async () => {
      pointer('pointerdown', 100, 100)
      pointer('pointermove', 400, 100)
      pointer('pointerup', 400, 100)
    })
    expect(host.querySelector('polyline')?.getAttribute('stroke-opacity')).toBe('0.35')
    expect(button('Undo overlay').disabled).toBe(false)
    await act(async () => button('Undo overlay').click())
    expect(host.querySelector('polyline')).toBeNull()
    await act(async () => surface.click())
    expect(nextSlide).not.toHaveBeenCalled()
  })
})
