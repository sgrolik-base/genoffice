import { describe, expect, it } from 'vitest'
import {
  annotationBounds,
  annotationHistory,
  emptyAnnotationHistory,
  normalizedShowPoint,
  showStrokeWidth,
  type ShowAnnotation,
} from '../src/shared/show-annotations'

const text: ShowAnnotation = {
  id: 'text-1',
  kind: 'text',
  x: 0.1,
  y: 0.2,
  text: 'Příliš žluťoučký 🟡\nNext line',
  color: '#FFFF00',
  fontSize: 28,
}

describe('temporary presentation annotations', () => {
  it('keeps content in immutable show history and can undo a clear', () => {
    const empty = emptyAnnotationHistory()
    const added = annotationHistory(empty, { type: 'commit', items: [text] })
    const cleared = annotationHistory(added, { type: 'clear' })
    expect(empty.items).toEqual([])
    expect(cleared.items).toEqual([])
    expect(annotationHistory(cleared, { type: 'undo' }).items).toEqual([text])
    expect(annotationHistory(added, { type: 'undo' }).items).toEqual([])
    expect(annotationHistory(empty, { type: 'undo' })).toBe(empty)
  })

  it('does not add an undo entry for clearing an already empty slide', () => {
    const empty = emptyAnnotationHistory()
    expect(annotationHistory(empty, { type: 'clear' })).toBe(empty)
  })

  it('clamps a pointer to the actual slide frame, independent of screen size', () => {
    expect(
      normalizedShowPoint(600, 350, { left: 100, top: 100, width: 1000, height: 500 }),
    ).toEqual({ x: 0.5, y: 0.5 })
    expect(normalizedShowPoint(-5, 800, { left: 100, top: 100, width: 1000, height: 500 })).toEqual(
      { x: 0, y: 1 },
    )
    expect(normalizedShowPoint(0, 0, { left: 0, top: 0, width: 0, height: 0 })).toBeNull()
  })

  it('preserves reverse arrow direction while normalizing shape bounds', () => {
    expect(annotationBounds({ x: 0.8, y: 0.9 }, { x: 0.2, y: 0.3 })).toEqual({
      x: 0.2,
      y: 0.3,
      width: expect.closeTo(0.6),
      height: expect.closeTo(0.6),
    })
  })

  it('has three visibly different widths and a wider highlighter', () => {
    expect(
      ['thin', 'medium', 'thick'].map((size) => showStrokeWidth('pen', size as 'thin')),
    ).toEqual([2, 4, 8])
    expect(
      ['thin', 'medium', 'thick'].map((size) => showStrokeWidth('highlighter', size as 'thin')),
    ).toEqual([8, 16, 28])
  })
})
