/** Session-only show data. No document or storage dependencies belong here. */
export interface ShowPoint {
  x: number
  y: number
}
export type ShowThickness = 'thin' | 'medium' | 'thick'
export type ShowShape = 'rectangle' | 'ellipse' | 'line' | 'arrow'
export type ShowTool = 'pointer' | 'text' | 'pen' | 'highlighter' | ShowShape | 'laser'

interface ShowAnnotationBase {
  id: string
  color: string
}
export type ShowAnnotation =
  | (ShowAnnotationBase & { kind: 'pen' | 'highlighter'; points: ShowPoint[]; width: number })
  | (ShowAnnotationBase & { kind: ShowShape; start: ShowPoint; end: ShowPoint; width: number })
  | (ShowAnnotationBase & { kind: 'text'; x: number; y: number; text: string; fontSize: number })

export interface AnnotationHistory {
  items: ShowAnnotation[]
  previous: ShowAnnotation[][]
}
export type AnnotationAction =
  { type: 'commit'; items: ShowAnnotation[] } | { type: 'undo' } | { type: 'clear' }

export const emptyAnnotationHistory = (): AnnotationHistory => ({ items: [], previous: [] })

export function annotationHistory(
  state: AnnotationHistory,
  action: AnnotationAction,
): AnnotationHistory {
  if (action.type === 'undo') {
    const items = state.previous.at(-1)
    return items ? { items, previous: state.previous.slice(0, -1) } : state
  }
  if (action.type === 'clear' && state.items.length === 0) return state
  return {
    items: action.type === 'clear' ? [] : action.items,
    previous: [...state.previous, state.items],
  }
}

export const clampShowPoint = (point: ShowPoint): ShowPoint => ({
  x: Math.max(0, Math.min(1, point.x)),
  y: Math.max(0, Math.min(1, point.y)),
})

export function normalizedShowPoint(
  x: number,
  y: number,
  rect: { left: number; top: number; width: number; height: number },
): ShowPoint | null {
  if (rect.width <= 0 || rect.height <= 0) return null
  return clampShowPoint({ x: (x - rect.left) / rect.width, y: (y - rect.top) / rect.height })
}

export function annotationBounds(start: ShowPoint, end: ShowPoint) {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
}

/** Width at a 960px slide; every display scales it with its slide frame. */
export function showStrokeWidth(
  tool: 'pen' | 'highlighter' | ShowShape,
  thickness: ShowThickness,
): number {
  return (
    tool === 'highlighter' ? { thin: 8, medium: 16, thick: 28 } : { thin: 2, medium: 4, thick: 8 }
  )[thickness]
}
