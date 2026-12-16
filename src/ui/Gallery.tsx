import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { compactTile, scenes, thumbnail } from '../catalog.ts'
import { activate, audio } from '../player.ts'
import { sceneHref } from '../links.ts'
import { activeMix, motionPaused, usePlayer } from '../state.ts'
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

// The HTML arrives before IntersectionObserver can measure the reel. Select
// an initial strip around the linked scene, with extra artwork on wide screens.
function initialWidth(index: number, selected: number) {
  const within = (count: number) => {
    const start = Math.max(0, Math.min(selected - Math.floor(count / 2), scenes.length - count))
    return index >= start && index < start + count
  }
  if (within(3)) return 0
  if (within(5)) return 420
  if (within(7)) return 560
  if (within(9)) return 840
  return 2300
}

export function Gallery() {
  const state = usePlayer()
  const { scene, style, favorites, mode, muted, volume, hidden } = state
  const metering =
    !hidden &&
    !state.panel &&
    !motionPaused(state) &&
    mode === 'playing' &&
    !muted &&
    !!volume &&
    activeMix(state).layers.some((layer) => layer.level > 0 && !layer.muted)
  const row = useRef<HTMLDivElement>(null)
  const sel = useRef<HTMLAnchorElement>(null)
  const drag = useRef<{ x: number; left: number; pointer: number; scale: number } | null>(null)
  const moved = useRef(false)
  const [left, setLeft] = useState(false)
  const [right, setRight] = useState(false)
  const [near, setNear] = useState<Set<string> | null>(null)
  const selectedIndex = scenes.findIndex((s) => s.id === scene)
  const behavior = () => (state.reduced || motionPaused(state) ? 'instant' : 'smooth')

  function revealScene(motion: ScrollBehavior) {
    const el = row.current!,
      target = sel.current!
    const x = target.offsetLeft - el.scrollLeft
    const gutter = parseFloat(getComputedStyle(el).paddingLeft) + 6
    if (x < gutter - 7 || x + target.offsetWidth > el.clientWidth - gutter + 7) {
      el.scrollTo({
        left: target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2,
        behavior: motion,
      })
    }
  }

  useLayoutEffect(() => {
    const el = row.current!
    // Release the initial CSS snap and position the strip before observing
    // visible tiles. Subsequent swipes and scene changes can scroll freely.
    el.dataset.ready = ''
    revealScene('instant')
    // Native lazy loading fetches most of this horizontal strip on phones.
    // Keep one tile ahead of a swipe and let offscreen styles stay unloaded.
    const tiles = new IntersectionObserver(
      (entries) =>
        setNear((previous) => {
          const next = new Set(previous)
          for (const entry of entries) {
            const id = (entry.target as HTMLElement).dataset.scene!
            if (entry.isIntersecting) next.add(id)
            else next.delete(id)
          }
          return next
        }),
      { root: el, rootMargin: '0px 156px' },
    )
    for (const tile of el.children) tiles.observe(tile)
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
    const observer = new ResizeObserver(() => {
      revealScene('instant')
      edges()
    })
    observer.observe(el)
    edges()
    return () => {
      tiles.disconnect()
      el.removeEventListener('scroll', edges)
      el.removeEventListener('wheel', wheel)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    revealScene(behavior())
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
        {scenes.map((s, index) => {
          const active = s.id === scene
          const minWidth = near === null ? initialWidth(index, selectedIndex) : 0
          return (
            <a
              href={sceneHref(s.id)}
              id={s.id}
              key={s.id}
              className="tile"
              data-scene={s.id}
              ref={active ? sel : undefined}
              aria-label={s.name}
              aria-current={active ? 'true' : undefined}
              draggable={false}
              onClick={(event) => {
                if (event.button || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)
                  return
                event.preventDefault()
                if (!moved.current || !event.detail) activate(s.id)
              }}
            >
              <span className="tile-picture">
                {state.panel !== 'about' && (active || !near || near.has(s.id)) && (
                  <picture>
                    {minWidth > 0 && (
                      <source
                        media={'(width < ' + minWidth + 'px)'}
                        srcSet="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'/%3E"
                      />
                    )}
                    <source
                      media="(max-width: 760px), (max-width: 1920px) and (max-resolution: 1.5dppx)"
                      srcSet={compactTile(s.id, style)}
                    />
                    <img
                      src={thumbnail(s.id, style)}
                      width="420"
                      height="236"
                      alt=""
                      draggable={false}
                      decoding="async"
                      fetchPriority="low"
                    />
                  </picture>
                )}
                {favorites.includes(s.id) && (
                  <Heart size={14} fill="currentColor" className="heart-mark" />
                )}
                {active && metering && <LevelMeter />}
              </span>
              <span className="tile-name">{s.name}</span>
            </a>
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
