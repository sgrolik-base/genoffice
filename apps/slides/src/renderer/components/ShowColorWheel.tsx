import React, { useEffect, useRef, useState } from 'react'
import { hexToHsv, hsvToHex, wheelPointToHsv, type ShowHsv } from '../show-colors'

const SIZE = 144

export function ShowColorWheel({
  color,
  onPick,
  labels,
}: {
  color: string
  onPick: (color: string) => void
  labels: { colorWheel: string; brightness: string; hex: string }
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hsv, setHsv] = useState<ShowHsv>(() => hexToHsv(color) ?? { h: 60, s: 1, v: 1 })
  const [hex, setHex] = useState(color)
  useEffect(() => {
    const next = hexToHsv(color)
    if (next) {
      setHsv(next)
      setHex(color)
    }
  }, [color])
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(SIZE, SIZE)
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const index = (y * SIZE + x) * 4
        if (Math.hypot(x - SIZE / 2, y - SIZE / 2) > SIZE / 2) continue
        const value = hsvToHex(wheelPointToHsv(x, y, SIZE, hsv.v))
        image.data[index] = parseInt(value.slice(1, 3), 16)
        image.data[index + 1] = parseInt(value.slice(3, 5), 16)
        image.data[index + 2] = parseInt(value.slice(5, 7), 16)
        image.data[index + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  }, [hsv.v])
  const pick = (next: ShowHsv) => {
    setHsv(next)
    onPick(hsvToHex(next))
  }
  const pointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    pick(
      wheelPointToHsv(
        ((event.clientX - rect.left) * SIZE) / rect.width,
        ((event.clientY - rect.top) * SIZE) / rect.height,
        SIZE,
        hsv.v,
      ),
    )
  }
  return (
    <div className="show-color-wheel" data-show-control="true">
      <div className="show-color-disc">
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          role="slider"
          tabIndex={0}
          aria-label={labels.colorWheel}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv.h)}
          aria-valuetext={color}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            pointer(event)
          }}
          onPointerMove={(event) => {
            if (event.buttons === 1) pointer(event)
          }}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
            event.preventDefault()
            event.stopPropagation()
            pick({
              ...hsv,
              h: hsv.h + (event.key === 'ArrowLeft' ? -5 : event.key === 'ArrowRight' ? 5 : 0),
              s: Math.max(
                0,
                Math.min(
                  1,
                  hsv.s + (event.key === 'ArrowUp' ? 0.05 : event.key === 'ArrowDown' ? -0.05 : 0),
                ),
              ),
            })
          }}
        />
        <span
          className="show-color-position"
          aria-hidden="true"
          style={{
            left: SIZE / 2 + (Math.cos((hsv.h * Math.PI) / 180) * hsv.s * SIZE) / 2,
            top: SIZE / 2 + (Math.sin((hsv.h * Math.PI) / 180) * hsv.s * SIZE) / 2,
          }}
        />
      </div>
      <label>
        {labels.brightness}
        <input
          type="range"
          min={0}
          max={100}
          aria-label={labels.brightness}
          value={Math.round(hsv.v * 100)}
          onChange={(event) => pick({ ...hsv, v: Number(event.currentTarget.value) / 100 })}
        />
      </label>
      <label>
        {labels.hex}
        <input
          type="text"
          aria-label={labels.hex}
          value={hex}
          maxLength={7}
          onChange={(event) => {
            const value = event.currentTarget.value
            setHex(value)
            if (hexToHsv(value)) onPick('#' + value.replace('#', '').toUpperCase())
          }}
          onBlur={() => setHex(color)}
        />
      </label>
    </div>
  )
}
