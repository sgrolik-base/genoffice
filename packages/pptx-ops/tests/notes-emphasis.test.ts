import { describe, expect, it } from 'vitest'
import {
  createBlankPptx,
  getSlideNotesFormatting,
  openPptx,
  setSlideNotes,
} from '@genoffice/pptx-engine'
import { runTxn } from '../src/ops/executor'
import '../src/ops/index'

describe('speaker note formatting transactions', () => {
  it('formats selected notes through the same atomic operation pipeline as other edits', async () => {
    const opened = await openPptx(await createBlankPptx())
    setSlideNotes(opened, 0, 'One important phrase')
    const result = runTxn(opened, {
      ops: [{ op: 'formatNotesRange', target: { slide: 0 }, start: 4, end: 13, bold: true }],
    })
    expect(result.applied).toBe(true)
    expect(
      getSlideNotesFormatting(opened.archive, opened.deck.slides[0]!.path).runs,
    ).toContainEqual({ start: 4, end: 13, bold: true, italic: false })
  })

  it('rejects invalid selection atomically, retaining all original archive entries', async () => {
    const opened = await openPptx(await createBlankPptx())
    setSlideNotes(opened, 0, 'One phrase')
    const before = new Map(opened.archive.entries)
    const result = runTxn(opened, {
      ops: [{ op: 'formatNotesRange', target: { slide: 0 }, start: 1, end: 999, italic: true }],
    })
    expect(result.applied).toBe(false)
    expect(opened.archive.entries).toEqual(before)
  })
})
