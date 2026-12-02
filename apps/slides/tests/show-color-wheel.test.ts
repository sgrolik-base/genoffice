import { describe, expect, it } from 'vitest'
import { hexToHsv, hsvToHex, wheelPointToHsv } from '../src/renderer/show-colors'

describe('presentation color wheel', () => {
  it('includes exact yellow and round-trips a custom color', () => {
    expect(hsvToHex({ h: 60, s: 1, v: 1 })).toBe('#FFFF00')
    const hsv = hexToHsv('#2A73C5')!
    expect(hsvToHex(hsv)).toBe('#2A73C5')
    expect(hexToHsv('not-a-color')).toBeNull()
  })

  it('uses the wheel center for zero saturation and clamps outside its edge', () => {
    expect(wheelPointToHsv(50, 50, 100, 0.8)).toEqual({ h: 0, s: 0, v: 0.8 })
    expect(wheelPointToHsv(500, 50, 100, 1)).toEqual({ h: 0, s: 1, v: 1 })
    expect(wheelPointToHsv(50, 100, 100, 1).h).toBe(90)
  })
})
