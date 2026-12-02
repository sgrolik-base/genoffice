import { useEffect, useRef, useState } from 'react'
import type { NotesEmphasisPatch, SlideNotesFormatting } from '@genoffice/pptx-engine'

export interface PresenterNotesProps {
  formatting: SlideNotesFormatting
  labels: { bold: string; italic: string; empty: string }
  onFormat: (start: number, end: number, patch: NotesEmphasisPatch) => void
  fontSize?: number
}

/** Private, read-only notes. The only document operation is selected emphasis. */
export function PresenterNotes({ formatting, labels, onFormat, fontSize }: PresenterNotesProps) {
  const content = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<{ start: number; end: number } | null>(null)

  useEffect(() => {
    setSelected(null)
  }, [formatting.text])

  useEffect(() => {
    const readSelection = () => {
      const element = content.current
      const selection = window.getSelection()
      if (!element || !selection?.rangeCount || selection.isCollapsed) {
        setSelected(null)
        return
      }
      const range = selection.getRangeAt(0)
      if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
        setSelected(null)
        return
      }
      const before = document.createRange()
      before.selectNodeContents(element)
      before.setEnd(range.startContainer, range.startOffset)
      const start = before.toString().length
      const end = start + range.toString().length
      setSelected(end > start && end <= formatting.text.length ? { start, end } : null)
    }
    document.addEventListener('selectionchange', readSelection)
    return () => document.removeEventListener('selectionchange', readSelection)
  }, [formatting.text])

  const selectedRuns = selected
    ? formatting.runs.filter((run) => run.end > selected.start && run.start < selected.end)
    : []
  const allBold = selectedRuns.length > 0 && selectedRuns.every((run) => run.bold)
  const allItalic = selectedRuns.length > 0 && selectedRuns.every((run) => run.italic)
  const apply = (key: 'bold' | 'italic') => {
    if (selected)
      onFormat(selected.start, selected.end, {
        [key]: !(key === 'bold' ? allBold : allItalic),
      })
  }
  const segments: { start: number; end: number; bold: boolean; italic: boolean }[] = []
  let offset = 0
  for (const run of formatting.runs) {
    if (run.start > offset)
      segments.push({ start: offset, end: run.start, bold: false, italic: false })
    segments.push(run)
    offset = run.end
  }
  if (offset < formatting.text.length)
    segments.push({ start: offset, end: formatting.text.length, bold: false, italic: false })

  return (
    <div className="presenter-notes">
      <div className="presenter-notes-toolbar">
        <button
          type="button"
          aria-label={labels.bold}
          title={labels.bold}
          aria-pressed={allBold}
          disabled={!selected || !selectedRuns.length}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => apply('bold')}
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          aria-label={labels.italic}
          title={labels.italic}
          aria-pressed={allItalic}
          disabled={!selected || !selectedRuns.length}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => apply('italic')}
        >
          <em>I</em>
        </button>
      </div>
      <div
        ref={content}
        className="presenter-notes-content"
        style={{ fontSize, whiteSpace: 'pre-wrap', userSelect: 'text' }}
      >
        {formatting.text
          ? segments.map((run) => (
              <span
                key={run.start}
                style={{
                  fontWeight: run.bold ? 'bold' : 'normal',
                  fontStyle: run.italic ? 'italic' : 'normal',
                }}
              >
                {formatting.text.slice(run.start, run.end)}
              </span>
            ))
          : labels.empty}
      </div>
    </div>
  )
}
