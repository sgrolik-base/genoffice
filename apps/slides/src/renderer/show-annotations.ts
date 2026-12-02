import { useCallback, useMemo, useRef, useState } from 'react'
import {
  annotationHistory,
  emptyAnnotationHistory,
  type AnnotationAction,
  type AnnotationHistory,
  type ShowAnnotation,
  type ShowThickness,
  type ShowTool,
} from '../shared/show-annotations'

export function isShowControlTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest(
      'input, textarea, [contenteditable="true"], [data-show-control], .presenter-notes',
    )
  )
}

/** Owned by a mounted show view only; never written to document/storage. */
export function useShowAnnotations(slideIndex: number) {
  const [pages, setPages] = useState<Record<number, AnnotationHistory>>({})
  const [tool, setTool] = useState<ShowTool>('pointer')
  const [color, setColor] = useState('#E53935')
  const [thickness, setThickness] = useState<ShowThickness>('medium')
  const [fontSize, setFontSize] = useState(28)
  const textEditorRef = useRef<HTMLTextAreaElement>(null)
  const history = useMemo(() => pages[slideIndex] ?? emptyAnnotationHistory(), [pages, slideIndex])
  const dispatch = useCallback(
    (action: AnnotationAction) => {
      setPages((current) => ({
        ...current,
        [slideIndex]: annotationHistory(current[slideIndex] ?? emptyAnnotationHistory(), action),
      }))
    },
    [slideIndex],
  )
  const commit = useCallback(
    (items: ShowAnnotation[]) => dispatch({ type: 'commit', items }),
    [dispatch],
  )
  const undo = useCallback(() => dispatch({ type: 'undo' }), [dispatch])
  const clear = useCallback(() => dispatch({ type: 'clear' }), [dispatch])
  return {
    slideIndex,
    tool,
    setTool,
    color,
    setColor,
    thickness,
    setThickness,
    fontSize,
    setFontSize,
    textEditorRef,
    items: history.items,
    canUndo: history.previous.length > 0,
    commit,
    undo,
    clear,
  }
}

export type ShowAnnotationController = ReturnType<typeof useShowAnnotations>
