export interface ShowHsv {
  h: number
  s: number
  v: number
}
const unit = (value: number) => Math.min(1, Math.max(0, value))

export function hsvToHex({ h, s, v }: ShowHsv): string {
  h = ((h % 360) + 360) % 360
  s = unit(s)
  v = unit(v)
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  const sectors = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ]
  return (
    '#' +
    sectors[Math.floor(h / 60)]!.map((channel) =>
      Math.round((channel! + m) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
      .join('')
      .toUpperCase()
  )
}

export function hexToHsv(hex: string): ShowHsv | null {
  if (!/^#?[\dA-Fa-f]{6}$/.test(hex)) return null
  const value = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map(
    (offset) => parseInt(value.slice(offset, offset + 2), 16) / 255,
  ) as [number, number, number]
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min
  let h =
    d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  return { h, s: max === 0 ? 0 : d / max, v: max }
}

export function wheelPointToHsv(x: number, y: number, size: number, value: number): ShowHsv {
  const dx = x - size / 2,
    dy = y - size / 2
  return {
    h: ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360,
    s: unit(Math.hypot(dx, dy) / (size / 2)),
    v: unit(value),
  }
}
