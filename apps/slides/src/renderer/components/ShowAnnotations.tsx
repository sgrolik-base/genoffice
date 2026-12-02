import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  annotationBounds,
  clampShowPoint,
  normalizedShowPoint,
  showStrokeWidth,
  type ShowAnnotation,
  type ShowPoint,
  type ShowShape,
  type ShowTool,
} from '../../shared/show-annotations'
import { isShowControlTarget, type ShowAnnotationController } from '../show-annotations'
import { ShowColorWheel } from './ShowColorWheel'

export const DEFAULT_SHOW_LABELS = {
  pointer: 'Pointer',
  text: 'Text overlay',
  pen: 'Pen',
  highlighter: 'Highlighter',
  rectangle: 'Rectangle',
  ellipse: 'Ellipse',
  line: 'Line',
  arrow: 'Arrow',
  laser: 'Laser',
  shapes: 'Shapes',
  color: 'Color',
  colorWheel: 'Color wheel',
  brightness: 'Brightness',
  hex: 'Hex color',
  thickness: 'Thickness',
  thin: 'Thin',
  medium: 'Medium',
  thick: 'Thick',
  textSize: 'Text size',
  undo: 'Undo overlay',
  clear: 'Clear current slide',
  textHint: 'Type or paste text; Ctrl+Enter to place',
}
export type ShowAnnotationLabels = typeof DEFAULT_SHOW_LABELS
let annotationSequence = 0
const nextId = () => `show-${Date.now()}-${annotationSequence++}`

export function ShowAnnotationLayer({
  items,
  width,
  height,
  onTextPointerDown,
}: {
  items: ShowAnnotation[]
  width: number
  height: number
  onTextPointerDown?: (
    event: React.PointerEvent<HTMLDivElement>,
    item: Extract<ShowAnnotation, { kind: 'text' }>,
  ) => void
}) {
  const refHeight = (960 * height) / width
  return (
    <div className="show-annotation-layer" style={{ width, height }}>
      <svg width={width} height={height} viewBox={`0 0 960 ${refHeight}`} aria-hidden="true">
        {items.map((item) => {
          if (item.kind === 'text') return null
          const common = { stroke: item.color, strokeWidth: item.width, fill: 'none' }
          if ('points' in item) {
            if (item.points.length === 1)
              return (
                <circle
                  key={item.id}
                  cx={item.points[0]!.x * 960}
                  cy={item.points[0]!.y * refHeight}
                  r={item.width / 2}
                  fill={item.color}
                  opacity={item.kind === 'highlighter' ? 0.35 : 1}
                />
              )
            return (
              <polyline
                key={item.id}
                {...common}
                points={item.points
                  .map((point) => `${point.x * 960},${point.y * refHeight}`)
                  .join(' ')}
                strokeLinecap={item.kind === 'highlighter' ? 'butt' : 'round'}
                strokeLinejoin="round"
                strokeOpacity={item.kind === 'highlighter' ? 0.35 : 1}
              />
            )
          }
          const bounds = annotationBounds(item.start, item.end)
          if (item.kind === 'rectangle')
            return (
              <rect
                key={item.id}
                {...common}
                x={bounds.x * 960}
                y={bounds.y * refHeight}
                width={bounds.width * 960}
                height={bounds.height * refHeight}
              />
            )
          if (item.kind === 'ellipse')
            return (
              <ellipse
                key={item.id}
                {...common}
                cx={(bounds.x + bounds.width / 2) * 960}
                cy={(bounds.y + bounds.height / 2) * refHeight}
                rx={bounds.width * 480}
                ry={(bounds.height * refHeight) / 2}
              />
            )
          const marker = `arrow-${item.id}`
          return (
            <g key={item.id}>
              {item.kind === 'arrow' && (
                <defs>
                  <marker
                    id={marker}
                    viewBox="0 0 10 10"
                    refX={9}
                    refY={5}
                    markerWidth={4}
                    markerHeight={4}
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill={item.color} />
                  </marker>
                </defs>
              )}
              <line
                {...common}
                x1={item.start.x * 960}
                y1={item.start.y * refHeight}
                x2={item.end.x * 960}
                y2={item.end.y * refHeight}
                strokeLinecap="round"
                markerEnd={item.kind === 'arrow' ? `url(#${marker})` : undefined}
              />
            </g>
          )
        })}
      </svg>
      {items.map(
        (item) =>
          item.kind === 'text' && (
            <div
              key={item.id}
              data-show-text={item.id}
              className={`show-overlay-text${onTextPointerDown ? ' show-overlay-text-movable' : ''}`}
              style={{
                left: item.x * width,
                top: item.y * height,
                color: item.color,
                fontSize: (item.fontSize * width) / 960,
              }}
              onPointerDown={
                onTextPointerDown ? (event) => onTextPointerDown(event, item) : undefined
              }
              onClick={onTextPointerDown ? (event) => event.stopPropagation() : undefined}
            >
              {item.text}
            </div>
          ),
      )}
    </div>
  )
}

type TextAnnotation = Extract<ShowAnnotation, { kind: 'text' }>
type Gesture =
  { mode: 'draw'; item: ShowAnnotation } | { mode: 'move'; item: TextAnnotation; origin: ShowPoint }

export function ShowAnnotations({
  controller,
  width,
  height,
  onSnapshot,
  onLaser,
  labels = DEFAULT_SHOW_LABELS,
}: {
  controller: ShowAnnotationController
  width: number
  height: number
  onSnapshot?: (items: ShowAnnotation[]) => void
  onLaser?: (point: ShowPoint | null) => void
  labels?: ShowAnnotationLabels
}) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [draft, setDraftState] = useState<ShowAnnotation | null>(null)
  const draftRef = useRef<ShowAnnotation | null>(null)
  const setDraft = useCallback((item: ShowAnnotation | null) => {
    draftRef.current = item
    setDraftState(item)
  }, [])
  const [textDraft, setTextDraft] = useState<{ point: ShowPoint; text: string } | null>(null)
  const textRef = controller.textEditorRef
  const lastPoint = useRef<ShowPoint>({ x: 0.1, y: 0.1 })
  const snapshotRef = useRef(onSnapshot)
  snapshotRef.current = onSnapshot
  const items = useMemo(
    () =>
      !draft
        ? controller.items
        : gesture.current?.mode === 'move'
          ? controller.items.map((item) => (item.id === draft.id ? draft : item))
          : [...controller.items, draft],
    [controller.items, draft],
  )
  useEffect(() => {
    snapshotRef.current?.(items)
  }, [items])
  useEffect(() => {
    gesture.current = null
    setDraft(null)
    setTextDraft(null)
    lastPoint.current = { x: 0.1, y: 0.1 }
  }, [controller.slideIndex, setDraft])
  const editingText = textDraft !== null
  useEffect(() => {
    if (editingText) textRef.current?.focus()
  }, [editingText, textRef])

  const addText = (text: string, point: ShowPoint) => {
    if (!text.trim()) return
    controller.commit([
      ...controller.items,
      {
        id: nextId(),
        kind: 'text',
        ...point,
        text,
        color: controller.color,
        fontSize: controller.fontSize,
      },
    ])
  }
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (isShowControlTarget(event.target)) return
      const text = event.clipboardData?.getData('text/plain')
      if (!text) return
      event.preventDefault()
      event.stopPropagation()
      addText(text, lastPoint.current)
    }
    const onKey = (event: KeyboardEvent) => {
      if (isShowControlTarget(event.target)) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        event.stopImmediatePropagation()
        controller.undo()
      }
    }
    window.addEventListener('paste', onPaste)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('keydown', onKey, true)
    }
  })
  const pointFor = (event: React.PointerEvent) => {
    const rect = surfaceRef.current?.getBoundingClientRect()
    return rect ? normalizedShowPoint(event.clientX, event.clientY, rect) : null
  }
  const down = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || controller.tool === 'pointer') return
    event.stopPropagation()
    const point = pointFor(event)
    if (!point) return
    lastPoint.current = point
    if (controller.tool === 'text') {
      event.preventDefault()
      if (textDraft) addText(textDraft.text, textDraft.point)
      setTextDraft({ point, text: '' })
      return
    }
    if (controller.tool === 'laser') {
      onLaser?.(point)
      return
    }
    const item: ShowAnnotation =
      controller.tool === 'pen' || controller.tool === 'highlighter'
        ? {
            id: nextId(),
            kind: controller.tool,
            points: [point],
            color: controller.color,
            width: showStrokeWidth(controller.tool, controller.thickness),
          }
        : {
            id: nextId(),
            kind: controller.tool,
            start: point,
            end: point,
            color: controller.color,
            width: showStrokeWidth(controller.tool, controller.thickness),
          }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    gesture.current = { mode: 'draw', item }
    setDraft(item)
  }
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const point = pointFor(event)
    if (!point) return
    lastPoint.current = point
    if (controller.tool === 'laser') {
      onLaser?.(point)
      return
    }
    const current = gesture.current
    if (!current) return
    event.stopPropagation()
    if (current.mode === 'move') {
      setDraft({
        ...current.item,
        ...clampShowPoint({
          x: current.item.x + point.x - current.origin.x,
          y: current.item.y + point.y - current.origin.y,
        }),
      })
    } else {
      const item = current.item
      const next =
        'points' in item
          ? { ...item, points: [...item.points, point] }
          : 'start' in item
            ? { ...item, end: point }
            : item
      current.item = next
      setDraft(next)
    }
  }
  const up = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = gesture.current
    const item = draftRef.current
    if (!current || !item) return
    event.stopPropagation()
    controller.commit(
      current.mode === 'move'
        ? controller.items.map((existing) => (existing.id === item.id ? item : existing))
        : [...controller.items, item],
    )
    gesture.current = null
    setDraft(null)
  }
  const finishText = () => {
    if (textDraft) addText(textDraft.text, textDraft.point)
    setTextDraft(null)
  }
  return (
    <div
      ref={surfaceRef}
      className={`show-annotations-surface show-annotation-tool-${controller.tool}`}
      style={{ width, height, pointerEvents: controller.tool === 'pointer' ? 'none' : 'auto' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        gesture.current = null
        setDraft(null)
      }}
      onLostPointerCapture={() => {
        gesture.current = null
        setDraft(null)
      }}
      onPointerLeave={() => {
        if (controller.tool === 'laser') onLaser?.(null)
      }}
      onClick={(event) => {
        if (controller.tool !== 'pointer') event.stopPropagation()
      }}
    >
      <ShowAnnotationLayer
        items={items}
        width={width}
        height={height}
        onTextPointerDown={(event, item) => {
          if (controller.tool !== 'pointer') return
          event.stopPropagation()
          const point = pointFor(event)
          if (!point) return
          event.currentTarget.setPointerCapture?.(event.pointerId)
          gesture.current = { mode: 'move', item, origin: point }
          setDraft(item)
        }}
      />
      {textDraft && (
        <textarea
          ref={textRef}
          className="show-overlay-text-input"
          data-show-control="true"
          aria-label={labels.text}
          placeholder={labels.textHint}
          value={textDraft.text}
          style={{
            left: textDraft.point.x * width,
            top: textDraft.point.y * height,
            color: controller.color,
            fontSize: (controller.fontSize * width) / 960,
          }}
          onInput={(event) => setTextDraft({ ...textDraft, text: event.currentTarget.value })}
          onChange={() => {}}
          onBlur={(event) => {
            if (
              event.relatedTarget instanceof Element &&
              event.relatedTarget.closest('.show-annotation-toolbar')
            )
              return
            finishText()
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === 'Escape') {
              event.preventDefault()
              setTextDraft(null)
            } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              finishText()
            }
          }}
        />
      )}
    </div>
  )
}

const PALETTE = ['#E53935', '#FFFF00', '#2274E0', '#19A35B', '#FFFFFF', '#000000']
const TOOL_ICONS: Record<ShowTool, string> = {
  pointer: '↖',
  text: 'T',
  pen: '✎',
  highlighter: '▰',
  rectangle: '▭',
  ellipse: '◯',
  line: '╱',
  arrow: '↗',
  laser: '◉',
}

export function ShowAnnotationToolbar({
  controller,
  labels = DEFAULT_SHOW_LABELS,
}: {
  controller: ShowAnnotationController
  labels?: ShowAnnotationLabels
}) {
  const [wheelOpen, setWheelOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!wheelOpen) return
    const close = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setWheelOpen(false)
    }
    window.addEventListener('pointerdown', close, true)
    return () => window.removeEventListener('pointerdown', close, true)
  }, [wheelOpen])
  const choose = (tool: ShowTool) => {
    controller.setTool((current) => (current === tool && tool !== 'pointer' ? 'pointer' : tool))
    if (tool === 'highlighter' && controller.tool !== 'highlighter') controller.setColor('#FFFF00')
  }
  const restoreTextFocus = () => controller.textEditorRef.current?.focus()
  const toolButton = (tool: ShowTool) => (
    <button
      key={tool}
      type="button"
      aria-label={labels[tool]}
      title={labels[tool]}
      aria-pressed={controller.tool === tool}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => choose(tool)}
    >
      {TOOL_ICONS[tool]}
    </button>
  )
  return (
    <div
      className="show-annotation-toolbar"
      data-show-control="true"
      role="toolbar"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && wheelOpen) {
          event.stopPropagation()
          setWheelOpen(false)
          restoreTextFocus()
        }
      }}
    >
      {(['pointer', 'text', 'pen', 'highlighter'] as const).map(toolButton)}
      <select
        aria-label={labels.shapes}
        title={labels.shapes}
        value={
          (['rectangle', 'ellipse', 'line', 'arrow'] as string[]).includes(controller.tool)
            ? controller.tool
            : ''
        }
        onChange={(event) => controller.setTool(event.currentTarget.value as ShowShape)}
      >
        <option value="" disabled>
          {labels.shapes}
        </option>
        {(['rectangle', 'ellipse', 'line', 'arrow'] as const).map((tool) => (
          <option key={tool} value={tool}>
            {labels[tool]}
          </option>
        ))}
      </select>
      {toolButton('laser')}
      <select
        aria-label={labels.thickness}
        title={labels.thickness}
        value={controller.thickness}
        onChange={(event) => {
          controller.setThickness(event.currentTarget.value as 'thin' | 'medium' | 'thick')
          restoreTextFocus()
        }}
      >
        {(['thin', 'medium', 'thick'] as const).map((size) => (
          <option key={size} value={size}>
            {labels[size]}
          </option>
        ))}
      </select>
      {controller.tool === 'text' && (
        <select
          aria-label={labels.textSize}
          value={controller.fontSize}
          onChange={(event) => {
            controller.setFontSize(Number(event.currentTarget.value))
            restoreTextFocus()
          }}
        >
          {[20, 28, 40].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      )}
      <div className="show-color-palette" role="group" aria-label={labels.color}>
        {PALETTE.map((color) => (
          <button
            key={color}
            type="button"
            className="show-color-swatch"
            aria-label={`${labels.color} ${color}`}
            aria-pressed={controller.color.toUpperCase() === color}
            title={color}
            style={{ backgroundColor: color }}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => controller.setColor(color)}
          />
        ))}
      </div>
      <div className="show-color-popover-wrap" ref={wrapRef}>
        <button
          type="button"
          aria-label={labels.colorWheel}
          title={labels.colorWheel}
          aria-expanded={wheelOpen}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (wheelOpen) restoreTextFocus()
            setWheelOpen((open) => !open)
          }}
        >
          ◉
        </button>
        {wheelOpen && (
          <ShowColorWheel color={controller.color} onPick={controller.setColor} labels={labels} />
        )}
      </div>
      <button
        type="button"
        aria-label={labels.undo}
        title={labels.undo}
        disabled={!controller.canUndo}
        onMouseDown={(event) => event.preventDefault()}
        onClick={controller.undo}
      >
        ↶
      </button>
      <button
        type="button"
        aria-label={labels.clear}
        title={labels.clear}
        disabled={controller.items.length === 0}
        onMouseDown={(event) => event.preventDefault()}
        onClick={controller.clear}
      >
        ⌫
      </button>
    </div>
  )
}
