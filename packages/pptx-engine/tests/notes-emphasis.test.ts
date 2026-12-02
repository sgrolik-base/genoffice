import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import {
  createBlankPptx,
  openPptx,
  savePptx,
  setSlideNotes,
  getSlideNotes,
  notesPathForSlide,
  getSlideNotesFormatting,
  formatSlideNotesRange,
  insertBlankSlide,
} from '../src/index'

async function fixture(paragraphs: string) {
  const opened = await openPptx(await createBlankPptx())
  setSlideNotes(opened, 0, 'placeholder')
  const slidePath = opened.deck.slides[0]!.path
  const path = notesPathForSlide(opened.archive, slidePath)!
  const xml = opened.archive.readText(path)!.replace(/<a:p>[\s\S]*?<\/a:p>/, paragraphs)
  opened.archive.entries.set(path, Buffer.from(xml))
  return { opened, slidePath, path, xml }
}

describe('selective notes emphasis', () => {
  it('splits only the selected run and preserves unrelated XML and archive entries', async () => {
    const rPr =
      '<a:rPr lang="cs-CZ" sz="1800"><a:solidFill><a:srgbClr val="112233"/></a:solidFill></a:rPr>'
    const { opened, slidePath, path } = await fixture(
      `<a:p><a:r>${rPr}<a:t>Ahoj světe!</a:t></a:r><a:endParaRPr lang="cs-CZ"/></a:p>`,
    )
    insertBlankSlide(opened, 0)
    setSlideNotes(opened, 1, 'Untouched notes & punctuation')
    const untouchedPath = notesPathForSlide(opened.archive, opened.deck.slides[1]!.path)!
    const untouchedBytes = opened.archive.entries.get(untouchedPath)!
    const before = new Map(opened.archive.entries)
    expect(formatSlideNotesRange(opened, 0, 5, 10, { bold: true })).toBe(true)
    expect(getSlideNotesFormatting(opened.archive, slidePath)).toEqual({
      text: 'Ahoj světe!',
      runs: [
        { start: 0, end: 5, bold: false, italic: false },
        { start: 5, end: 10, bold: true, italic: false },
        { start: 10, end: 11, bold: false, italic: false },
      ],
    })
    const xml = opened.archive.readText(path)!
    expect(xml).toContain(`<a:r>${rPr}<a:t>Ahoj </a:t></a:r>`)
    expect(xml).toContain(`<a:r>${rPr}<a:t>!</a:t></a:r>`)
    expect(xml.match(/<a:srgbClr val="112233"\/>/g)).toHaveLength(3)
    for (const [key, bytes] of before)
      if (key !== path) expect(opened.archive.entries.get(key)).toBe(bytes)
    const saved = await savePptx(opened)
    const reopened = await openPptx(saved)
    expect(getSlideNotesFormatting(reopened.archive, slidePath)).toEqual(
      getSlideNotesFormatting(opened.archive, slidePath),
    )
    const zip = await JSZip.loadAsync(saved)
    expect(await zip.file(untouchedPath)!.async('nodebuffer')).toEqual(Buffer.from(untouchedBytes))
  })

  it('crosses runs and paragraph newlines with entity and UTF-16 offsets', async () => {
    const { opened, slidePath, path } = await fixture(
      '<a:p><a:r><a:rPr b="1"/><a:t>Žluť &amp; </a:t></a:r><a:r><a:t>&lt;😀&gt;</a:t></a:r></a:p><a:p><a:r><a:t>další</a:t></a:r></a:p><a:p></a:p>',
    )
    const text = 'Žluť & <😀>\ndalší'
    expect(getSlideNotes(opened.archive, slidePath)).toBe(text)
    expect(formatSlideNotesRange(opened, 0, 5, 14, { italic: true })).toBe(true)
    const result = getSlideNotesFormatting(opened.archive, slidePath)
    expect(result.text).toBe(text)
    for (const run of result.runs) expect(run.italic).toBe(run.start >= 5 && run.end <= 14)
    expect(opened.archive.readText(path)).toContain('&amp;')
    expect(opened.archive.readText(path)).toContain('&lt;😀&gt;')
    expect(formatSlideNotesRange(opened, 0, 5, 14, { italic: false })).toBe(true)
    expect(getSlideNotesFormatting(opened.archive, slidePath).runs.every((r) => !r.italic)).toBe(
      true,
    )
  })

  it('uses paragraph default emphasis and rejects empty, invalid or unchanged edits', async () => {
    const { opened, slidePath, path, xml } = await fixture(
      '<a:p><a:pPr><a:defRPr b="1"/></a:pPr><a:r><a:t>abc</a:t></a:r></a:p>',
    )
    expect(getSlideNotesFormatting(opened.archive, slidePath).runs[0]!.bold).toBe(true)
    expect(formatSlideNotesRange(opened, 0, 0, 3, { bold: true })).toBe(false)
    expect(formatSlideNotesRange(opened, 0, 1, 1, { bold: false })).toBe(false)
    expect(formatSlideNotesRange(opened, 0, -1, 3, { bold: false })).toBe(false)
    expect(formatSlideNotesRange(opened, 0, 0, 5, { bold: false })).toBe(false)
    expect(opened.archive.readText(path)).toBe(xml)
    expect(formatSlideNotesRange(opened, 0, 1, 2, { bold: false })).toBe(true)
    expect(getSlideNotesFormatting(opened.archive, slidePath).runs[1]!.bold).toBe(false)
  })

  it('keeps numeric entities byte-for-byte and rejects a surrogate-pair midpoint atomically', async () => {
    const { opened, path, xml, slidePath } = await fixture(
      '<a:p><a:r><a:t>A&#x1F600;&#269;&amp;Z</a:t></a:r></a:p>',
    )
    expect(formatSlideNotesRange(opened, 0, 0, 2, { bold: true })).toBe(false)
    expect(opened.archive.readText(path)).toBe(xml)
    expect(formatSlideNotesRange(opened, 0, 1, 4, { italic: true })).toBe(true)
    expect(opened.archive.readText(path)).toContain('<a:t>&#x1F600;&#269;</a:t>')
    expect(getSlideNotesFormatting(opened.archive, slidePath).text).toBe('A😀č&Z')
  })
})
