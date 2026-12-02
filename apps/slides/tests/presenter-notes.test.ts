import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { PresenterNotes } from '../src/renderer/components/PresenterNotes'

describe('presenter notes selection', () => {
  it('formats only selected UTF-16 offsets across spans and paragraphs; toggles bold off', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    const onFormat = vi.fn()
    act(() =>
      root.render(
        createElement(PresenterNotes, {
          formatting: {
            text: 'A😀B\nČeský',
            runs: [
              { start: 0, end: 4, bold: true, italic: false },
              { start: 4, end: 5, bold: false, italic: false },
              { start: 5, end: 10, bold: false, italic: true },
            ],
          },
          labels: { bold: 'Bold', italic: 'Italic', empty: 'No notes' },
          onFormat,
        }),
      ),
    )
    try {
      const content = container.querySelector('.presenter-notes-content')!
      expect(content.textContent).toBe('A😀B\nČeský')
      expect(content.getAttribute('contenteditable')).not.toBe('true')
      const spans = content.querySelectorAll('span')
      const selection = window.getSelection()!
      const range = document.createRange()
      range.setStart(spans[0]!.firstChild!, 1)
      range.setEnd(spans[0]!.firstChild!, 3)
      selection.removeAllRanges()
      selection.addRange(range)
      act(() => document.dispatchEvent(new Event('selectionchange')))
      const bold = container.querySelector<HTMLButtonElement>('button[aria-label="Bold"]')!
      expect(bold.disabled).toBe(false)
      const mouseDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      act(() => bold.dispatchEvent(mouseDown))
      expect(mouseDown.defaultPrevented).toBe(true)
      act(() => bold.click())
      expect(onFormat).toHaveBeenLastCalledWith(1, 3, { bold: false })
      range.setStart(spans[0]!.firstChild!, 3)
      range.setEnd(spans[2]!.firstChild!, 2)
      selection.removeAllRanges()
      selection.addRange(range)
      act(() => document.dispatchEvent(new Event('selectionchange')))
      act(() => bold.click())
      expect(onFormat).toHaveBeenLastCalledWith(3, 7, { bold: true })
      act(() => container.querySelector<HTMLButtonElement>('button[aria-label="Italic"]')!.click())
      expect(onFormat).toHaveBeenLastCalledWith(3, 7, { italic: true })
      selection.removeAllRanges()
      act(() => document.dispatchEvent(new Event('selectionchange')))
      expect(bold.disabled).toBe(true)
    } finally {
      act(() => root.unmount())
      container.remove()
    }
  })
})
