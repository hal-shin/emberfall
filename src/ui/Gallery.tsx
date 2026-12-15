import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { scenes, thumbnail } from '../catalog.ts'
import { activate, audio } from '../player.ts'
import { activeMix, usePlayer } from '../state.ts'
import { IconButton } from './primitives.tsx'

function LevelMeter() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const bars = ref.current!.children
    const samples = new Float32Array(2048)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    function measure() {
      if (document.hidden || reduced.matches || !audio.readMeter(samples)) return
      const stride = samples.length / bars.length
      for (let i = 0; i < bars.length; i++) {
        let square = 0
        for (let j = i * stride; j < (i + 1) * stride; j++) square += samples[j] * samples[j]
        const level = Math.sqrt(square / stride)
        const bar = bars[i] as HTMLElement
        bar.style.transform = 'scaleY(' + Math.min(1.08, 0.14 + level * 16) + ')'
      }
    }
    measure()
    const interval = setInterval(measure, 90)
    return () => clearInterval(interval)
  }, [])
  return (
    <span ref={ref} aria-hidden="true" className="equalizer">
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}

export function Gallery() {
  const state = usePlayer()
  const { scene, style, favorites, mode, muted, volume, hidden } = state
  const metering =
    !hidden &&
    mode === 'playing' &&
    !muted &&
    !!volume &&
    activeMix(state).layers.some((layer) => layer.level > 0 && !layer.muted)
  const row = useRef<HTMLDivElement>(null)
  const sel = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; left: number; pointer: number; scale: number } | null>(null)
  const moved = useRef(false)
  const [left, setLeft] = useState(false)
  const [right, setRight] = useState(true)
  const behavior = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')

  useEffect(() => {
    const el = row.current!
    function edges() {
      setLeft(el.scrollLeft > 4)
      setRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 5)
    }
    function wheel(e: WheelEvent) {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.ctrlKey || el.scrollWidth === el.clientWidth)
        return
      e.preventDefault()
      el.scrollLeft += e.deltaY * (e.deltaMode ? 26 : 1)
    }
    el.addEventListener('scroll', edges)
    el.addEventListener('wheel', wheel, { passive: false })
    const observer = new ResizeObserver(edges)
    observer.observe(el)
    edges()
    return () => {
      el.removeEventListener('scroll', edges)
      el.removeEventListener('wheel', wheel)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const el = row.current!,
      target = sel.current!
    const x = target.offsetLeft - el.scrollLeft
    const gutter = parseFloat(getComputedStyle(el).paddingLeft) + 6
    if (x < gutter - 7 || x + target.offsetWidth > el.clientWidth - gutter + 7) {
      el.scrollTo({
        left: target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2,
        behavior: behavior(),
      })
    }
  }, [scene])

  function start(e: PointerEvent<HTMLDivElement>) {
    moved.current = false
    if (e.pointerType === 'mouse' && e.button === 0) {
      const reel = e.currentTarget
      // Pointer coordinates use screen pixels. Scroll offsets use local CSS pixels.
      const scale = reel.getBoundingClientRect().width / reel.clientWidth
      drag.current = { x: e.clientX, left: reel.scrollLeft, pointer: e.pointerId, scale }
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const origin = drag.current
    if (!origin || e.pointerId !== origin.pointer) return
    if (!e.buttons) {
      drag.current = null
      return
    }
    if (Math.abs(e.clientX - origin.x) > 4) {
      moved.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.scrollLeft = origin.left + (origin.x - e.clientX) / origin.scale
    }
  }
  function shift(direction: number) {
    const el = row.current!
    el.scrollBy({ left: direction * el.clientWidth * 0.71, behavior: behavior() })
  }
  return (
    <nav
      className={'gallery' + (left ? ' can-left' : '') + (right ? ' can-right' : '')}
      aria-label="Scenes"
    >
      <div
        className="reel"
        ref={row}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        {scenes.map((s) => {
          const active = s.id === scene
          return (
            <button
              type="button"
              key={s.id}
              className="tile"
              ref={active ? sel : undefined}
              aria-label={s.name}
              aria-current={active ? 'true' : undefined}
              draggable={false}
              onClick={(event) => {
                if (!moved.current || !event.detail) activate(s.id)
              }}
            >
              <span className="tile-picture">
                <img
                  src={thumbnail(s.id, style)}
                  alt=""
                  draggable={false}
                  className={style === 'pixel' ? 'pixel' : ''}
                />
                {favorites.includes(s.id) && (
                  <Heart size={14} fill="currentColor" className="heart-mark" />
                )}
                {active && metering && <LevelMeter />}
              </span>
              <span className="tile-name">{s.name}</span>
            </button>
          )
        })}
      </div>
      {left && (
        <IconButton
          className="scroll-button scroll-left"
          label="Scroll scenes left"
          onClick={() => shift(-1)}
        >
          <ChevronLeft />
        </IconButton>
      )}
      {right && (
        <IconButton
          className="scroll-button scroll-right"
          label="Scroll scenes right"
          onClick={() => shift(1)}
        >
          <ChevronRight />
        </IconButton>
      )}
    </nav>
  )
}
