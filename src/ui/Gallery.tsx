import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { scenes, thumbnail } from '../catalog.ts'
import { activate } from '../player.ts'
import { usePlayer } from '../state.ts'
import { IconButton } from './primitives.tsx'

export function Gallery() {
  const { scene, style, favorites, mode, muted, volume } = usePlayer()
  const row = useRef<HTMLDivElement>(null)
  const sel = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; left: number; pointer: number } | null>(null)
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
      drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, pointer: e.pointerId }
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
      e.currentTarget.scrollLeft = origin.left + origin.x - e.clientX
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
                {active && mode === 'playing' && !muted && !!volume && (
                  <span className="equalizer">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                )}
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
