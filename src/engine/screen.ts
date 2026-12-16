import { backdrop, compressedArt, hasPortrait, sceneById, type Style } from '../catalog.ts'
import { sceneMix, get, motionPaused, notify, set, sleepProgress, usePlayer } from '../state.ts'
import { audio } from '../player.ts'
import { makeSoftware } from './fallback.ts'
import { makeWebGL, type Painter, type View } from './gl.ts'
import { effects } from './effects.ts'
import { Motion } from './motion.ts'
import { pixelGrid } from './pixels.ts'

const glOptions: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  depth: false,
  stencil: false,
  preserveDrawingBuffer: true,
  powerPreference: 'low-power' as const,
}

function crop(m: Motion, aspect: number): View {
  const image = m.tall ? 941 / 1672 : 1672 / 941
  const w = Math.min(1, aspect / image),
    h = Math.min(1, image / aspect)
  const x = Math.min(1 - w, Math.max(0, m.scene.focus - w / 2))
  const foreground = m.scene.id === 'alpine' || m.scene.id === 'library' || m.scene.id === 'cafe'
  const y = (1 - h) * (m.tall ? 0.34 : foreground ? 0.72 : 0.5)
  return { x, y, w, h }
}

async function loadArt(url: string | null) {
  if (!url) return null
  const image = new Image()
  image.decoding = 'async'
  image.fetchPriority = 'high'
  // Start decoding only after the request has delivered its bytes. WebKit
  // cancels pending network requests before pagehide on a quick refresh.
  // Calling decode() earlier makes that cancellation look like corrupt art.
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('Could not load scene artwork'))
    image.src = url
  })
  try {
    await image.decode()
  } catch (error) {
    // A decoded, cached image can remain drawable after an interrupted decode.
    if (!image.complete || !image.naturalWidth) throw error
  }
  return image
}

// Keep the current world visible until its replacement has decoded and compiled.
// Slow loads from abandoned selections can never replace a more recent choice.
export function mountScreen(stage: HTMLElement) {
  let canvas = document.createElement('canvas')
  const snapshot = document.createElement('canvas')
  snapshot.className = 'outgoing'
  stage.append(canvas, snapshot)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let painter: Painter
  let current: Motion | null = null
  let style: Style = 'natural'
  let currentArt: HTMLImageElement | null = null
  let software = false
  let disposed = false
  let onscreen = true
  let serial = 0
  let selection = ''
  let raf = 0
  let lastDraw = 0
  let lastWeather = 0
  let portrait = false
  let mobile = false
  let dirty = true
  let size: View = { x: 0, y: 0, w: 1, h: 1 }
  let paintSize = size
  let quality = 1
  let slowFrames = 0
  let stableFrames = 0
  let transition: Animation | undefined

  function useSoftware(reason?: unknown) {
    if (reason) console.warn('Using software rendering', reason)
    if (software) return
    software = true
    const next = document.createElement('canvas')
    canvas.replaceWith(next)
    canvas = next
    painter = makeSoftware(canvas)
    stage.dataset.renderer = 'canvas'
    if (current) {
      painter.switchTo(current, currentArt, style)
      resize()
    }
  }

  try {
    const gl = canvas.getContext('webgl2', glOptions)
    if (gl) {
      painter = makeWebGL(gl)
      stage.dataset.renderer = 'webgl2'
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        if (!disposed) useSoftware()
      })
    } else useSoftware()
  } catch (error) {
    useSoftware(error)
  }

  function resize() {
    if (disposed || !current) return
    const width = Math.max(1, stage.clientWidth)
    const height = Math.max(1, stage.clientHeight)
    mobile = width < 850
    const aspect = width / height
    size = crop(current, aspect)
    const cap = software ? 920_000 : 2_550_000 * quality
    const grid =
      style === 'pixel'
        ? pixelGrid(width, height, window.devicePixelRatio, sceneMix(get()).pixelSize ?? 'Fine')
        : null
    const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(cap / (width * height)))
    const targetW = grid?.width ?? Math.max(1, Math.round(width * scale)),
      targetH = grid?.height ?? Math.max(1, Math.round(height * scale))
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }
    // Keep the extra cells outside the viewport, without stretching the
    // visible scene or shifting where a tap lands in the simulation.
    paintSize = grid
      ? { ...size, w: (size.w * grid.cssWidth) / width, h: (size.h * grid.cssHeight) / height }
      : size
    canvas.style.imageRendering = grid ? 'pixelated' : 'auto'
    const room = current.scene.id
    const lift = current.tall ? 0 : room === 'library' ? 0.085 : room === 'cafe' ? 0.119 : 0
    const dpr = window.devicePixelRatio
    canvas.style.setProperty('--desk-offset', -Math.round(lift * height * dpr) / dpr + 'px')
    canvas.classList.toggle('desk', lift > 0)
    canvas.style.width = grid ? grid.cssWidth + 'px' : ''
    canvas.style.height = grid ? grid.cssHeight + 'px' : ''
    dirty = true
    requestFrame()
  }

  function beginFade() {
    transition?.cancel()
    snapshot.width = canvas.width
    snapshot.height = canvas.height
    snapshot.style.setProperty('--desk-offset', canvas.style.getPropertyValue('--desk-offset'))
    snapshot.classList.toggle('desk', canvas.classList.contains('desk'))
    snapshot.style.imageRendering = canvas.style.imageRendering
    snapshot.style.width = canvas.style.width
    snapshot.style.height = canvas.style.height
    const ctx = snapshot.getContext('2d')!
    ctx.drawImage(canvas, 0, 0)
    transition = snapshot.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: reduced.matches ? 180 : 1050,
      easing: 'cubic-bezier(.37,0,.25,1)',
    })
    transition.onfinish = () => {
      snapshot.width = snapshot.height = 1
    }
  }

  async function load() {
    const { scene, style: nextStyle } = get()
    const tall = hasPortrait(scene) && portrait
    const key = [scene, nextStyle, tall].join('-')
    if (key === selection) return
    selection = key
    const token = ++serial
    stage.setAttribute('aria-busy', 'true')
    try {
      const avif = compressedArt(scene, nextStyle, tall)
      const original = () => loadArt(backdrop(scene, nextStyle, tall))
      const image = await (avif
        ? loadArt(avif).catch(() => (token === serial && !disposed ? original() : null))
        : original())
      if (disposed || token !== serial) return
      const motion =
        current?.scene.id === scene && current.tall === tall
          ? current
          : new Motion(sceneById(scene), tall)
      if (current && onscreen && !motionPaused(get()) && !reduced.matches) beginFade()
      try {
        painter.switchTo(motion, image, nextStyle)
      } catch (error) {
        if (software) throw error
        useSoftware(error)
        painter.switchTo(motion, image, nextStyle)
      }
      motion.onCue = (event) => {
        if (get().mode === 'playing') audio.cue(event)
      }
      current = motion
      style = nextStyle
      currentArt = image
      stage.dataset.scene = scene
      stage.dataset.style = style
      stage.setAttribute('aria-busy', 'false')
      lastDraw = 0
      lastWeather = 0
      resize()
      draw(performance.now(), true)
    } catch (error) {
      if (disposed || token !== serial) return
      stage.setAttribute('aria-busy', 'false')
      console.error('Scene unavailable', error)
      selection = ''
      if (current) {
        selection = [current.scene.id, style, current.tall].join('-')
        set({ scene: current.scene.id, style })
      }
      notify('This scene could not load. Try again in a moment.')
    }
  }

  function requestFrame() {
    if (!disposed && !raf && current && !document.hidden && onscreen) raf = requestAnimationFrame(render)
  }

  function draw(now: number, force = false) {
    // A style change can reset the canvas size while browsing. Paint its
    // first frame so that scrolling back never reveals an empty canvas.
    if (!current || document.hidden || (!onscreen && !force)) return
    const state = get()
    const playing = !motionPaused(state)
    if (state.mode === 'asleep') return
    const fps =
      style === 'pixel'
        ? reduced.matches
          ? 12
          : 24
        : reduced.matches
          ? 18
          : software
            ? 25
            : mobile || state.mode === 'preview' || !!state.panel
              ? 30
              : 60
    const elapsed = lastDraw ? Math.max(0, now - lastDraw) : 0
    if (!force && !dirty && elapsed < 1000 / fps - 0.95) return
    if (!force && !dirty && !playing) return
    if (playing && !dirty && elapsed < 500 && !software && style !== 'pixel') {
      if (elapsed > Math.max(51, 1380 / fps)) {
        slowFrames++
        stableFrames = 0
      } else {
        slowFrames = Math.max(0, slowFrames - 1)
        stableFrames++
      }
      if (slowFrames > 16 && quality > 0.31) {
        quality *= 0.66
        slowFrames = 0
        resize()
      } else if (stableFrames > 900 && quality < 1) {
        quality = Math.min(1, quality * 1.18)
        stableFrames = 0
        resize()
      }
    }
    const recipe = sceneMix(state)
    const sleep = sleepProgress(state.timer, state.burnDown, Date.now())
    current.motion = (reduced.matches ? 0.24 : 1) * (0.48 + 0.52 * sleep.effect)
    current.power = recipe.strength * sleep.effect
    current.brightness = recipe.brightness * sleep.light
    const dt = playing ? Math.min(0.135, elapsed * 0.001) : 0
    if (playing || !lastDraw) current.advance(dt * current.motion, dt)
    if (playing && now - lastWeather > 125) {
      audio.weather(current.weather)
      lastWeather = now
    }
    lastDraw = now
    dirty = false
    painter.render(current, paintSize)
  }

  function render(now: number) {
    raf = 0
    if (disposed) return
    draw(now)
    const state = get()
    if (!motionPaused(state)) requestFrame()
  }

  function canInteract() {
    const state = get()
    return (
      !motionPaused(state) &&
      !state.hidden &&
      !state.panel &&
      !reduced.matches &&
      current?.scene.id === state.scene
    )
  }

  function effect(event: Event) {
    if (!current || !canInteract()) return
    const index = (event as CustomEvent<number>).detail
    if (index !== 0 && index !== 1) return
    const point = effects[current.scene.id][index]
    if (!point) return
    const [, x, y, portraitY] = point
    current.interact(x, current.tall ? (portraitY ?? y) : y)
  }

  // Direct manipulation starts as a possible tap. A pan or pinch sends
  // pointercancel, so swiping down to browse never stirs the fire.
  let pendingTap: number | null = null
  function press(e: PointerEvent) {
    if (e.pointerType === 'mouse') return touch(e)
    pendingTap = e.isPrimary && canInteract() ? e.pointerId : null
  }
  function release(e: PointerEvent) {
    if (pendingTap !== e.pointerId) return
    pendingTap = null
    if (e.type === 'pointerup') touch(e)
  }
  function touch(e: PointerEvent) {
    if (!current || !canInteract() || !e.isPrimary || e.button !== 0) return
    const bounds = stage.getBoundingClientRect()
    const top = canvas.getBoundingClientRect().top
    current.interact(
      size.x + (size.w * (e.clientX - bounds.left)) / bounds.width,
      size.y + (size.h * (e.clientY - top)) / bounds.height,
    )
  }

  function layout() {
    portrait = stage.clientWidth < stage.clientHeight * 0.946
    resize()
    void load()
  }
  function pageHide() {
    if (stage.getAttribute('aria-busy') === 'true') {
      serial++
      selection = ''
    }
  }
  function pageShow(event: PageTransitionEvent) {
    if (event.persisted) layout()
  }
  const observer = new ResizeObserver(layout)
  observer.observe(stage)
  window.addEventListener('resize', layout)
  layout()
  const unsubscribe = usePlayer.subscribe((state, prev) => {
    if (motionPaused(state) !== motionPaused(prev)) {
      if (motionPaused(state)) {
        transition?.cancel()
        snapshot.width = snapshot.height = 1
      } else {
        lastDraw = 0
        dirty = true
        requestFrame()
      }
    }
    if (state.scene !== prev.scene || state.style !== prev.style) void load()
    if (style === 'pixel' && sceneMix(state).pixelSize !== sceneMix(prev).pixelSize) resize()
    if (
      state.mode !== prev.mode ||
      state.timer !== prev.timer ||
      state.mixes !== prev.mixes ||
      state.linked !== prev.linked ||
      state.burnDown !== prev.burnDown
    ) {
      dirty = true
      requestFrame()
    }
  })
  function motionPreference() {
    set({ reduced: reduced.matches, allowMotion: false })
  }
  reduced.addEventListener('change', motionPreference)
  function visibility() {
    if (document.hidden || !onscreen) {
      cancelAnimationFrame(raf)
      raf = 0
    } else {
      lastDraw = 0
      dirty = true
      requestFrame()
    }
  }
  // The grid can cover the whole viewport. Let the audio/weather clock
  // keep going there without spending GPU time on invisible frames.
  const viewport = new IntersectionObserver(
    ([entry]) => {
      const visible = entry.intersectionRatio >= 0.001
      if (onscreen === visible) return
      onscreen = visible
      visibility()
    },
    { threshold: 0.001 },
  )
  viewport.observe(stage)
  const background = setInterval(() => {
    const state = get()
    if (
      motionPaused(state) &&
      state.timer &&
      !document.hidden &&
      state.timer.end - Date.now() <= 600_000
    ) {
      dirty = true
      requestFrame()
    }
    if ((onscreen && !document.hidden && !motionPaused(state)) || state.mode !== 'playing' || !current)
      return
    // Keep generating the weather for audio with the canvas at rest.
    current.advance(0, 0.9)
    audio.weather(current.weather)
  }, 900)
  window.addEventListener('emberfall-effect', effect)
  stage.addEventListener('pointerdown', press)
  stage.addEventListener('pointerup', release)
  stage.addEventListener('pointercancel', release)
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', pageHide)
  window.addEventListener('pageshow', pageShow)
  return () => {
    disposed = true
    unsubscribe()
    reduced.removeEventListener('change', motionPreference)
    observer.disconnect()
    viewport.disconnect()
    window.removeEventListener('resize', layout)
    clearInterval(background)
    cancelAnimationFrame(raf)
    transition?.cancel()
    window.removeEventListener('emberfall-effect', effect)
    stage.removeEventListener('pointerdown', press)
    stage.removeEventListener('pointerup', release)
    stage.removeEventListener('pointercancel', release)
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', pageHide)
    window.removeEventListener('pageshow', pageShow)
    painter.dispose()
    canvas.remove()
    snapshot.remove()
  }
}
