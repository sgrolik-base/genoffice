// @vitest-environment node
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ShowAnnotationLayer } from '../src/renderer/components/ShowAnnotations'
import type { ShowAnnotation } from '../src/shared/show-annotations'

describe('show annotation rendering', () => {
  it('uses slide-relative geometry and translucent colored highlighter strokes', () => {
    const items: ShowAnnotation[] = [
      {
        id: 'mark',
        kind: 'highlighter',
        color: '#FFFF00',
        width: 16,
        points: [
          { x: 0.1, y: 0.2 },
          { x: 0.9, y: 0.2 },
        ],
      },
      {
        id: 'shape',
        kind: 'rectangle',
        color: '#2A73C5',
        width: 4,
        start: { x: 0.8, y: 0.8 },
        end: { x: 0.2, y: 0.3 },
      },
    ]
    const markup = renderToStaticMarkup(
      React.createElement(ShowAnnotationLayer, { items, width: 480, height: 270 }),
    )
    expect(markup).toContain('viewBox="0 0 960 540"')
    expect(markup).toContain('stroke="#FFFF00"')
    expect(markup).toContain('stroke-opacity="0.35"')
    expect(markup).toContain('stroke-width="16"')
    expect(markup).toContain('x="192"')
  })

  it('renders pasted markup as literal text rather than HTML', () => {
    const items: ShowAnnotation[] = [
      {
        id: 'text',
        kind: 'text',
        x: 0.1,
        y: 0.1,
        text: '<script>danger()</script>\nPříliš 🟡',
        color: '#FFFF00',
        fontSize: 28,
      },
    ]
    const markup = renderToStaticMarkup(
      React.createElement(ShowAnnotationLayer, { items, width: 960, height: 540 }),
    )
    expect(markup).toContain('&lt;script&gt;danger()&lt;/script&gt;')
    expect(markup).not.toContain('<script>')
    expect(markup).toContain('Příliš 🟡')
  })
})
