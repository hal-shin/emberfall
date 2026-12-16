import { triggerEffect } from '../engine/effects.ts'
import { get, set, motionPaused, toggleFavorite, usePlayer, notify } from '../state.ts'
import { setVolume, step, toggleMute, togglePanel, togglePlayback } from '../player.ts'

let revealAfter = 0
function scrollBehavior(): ScrollBehavior {
  return get().reduced || motionPaused(get()) ? 'instant' : 'smooth'
}
export function browseScenes() {
  const grid = document.getElementById('scenes')
  if (!grid) return
  grid.focus({ preventScroll: true })
  grid.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
}
export function returnToPlayer(selected = false) {
  // On selection the scene already crossfades. Don't scroll through a
  // reshuffled grid while the new art is fading in.
  window.scrollTo({ top: 0, behavior: selected ? 'instant' : scrollBehavior() })
  document.querySelector<HTMLElement>(selected ? '.transport .play' : '.browse-scenes')?.focus({
    preventScroll: true,
  })
}

export function hideControls() {
  conceal(460)
}
function conceal(delay: number) {
  revealAfter = performance.now() + delay
  const focus = document.activeElement
  if (focus instanceof HTMLElement) focus.blur()
  set({ hidden: true, panel: null, message: '' })
}

export function toggleFullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => {})
    set({ hidden: false })
  } else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    void document.documentElement
      .requestFullscreen()
      .then(hideControls)
      .catch(() => {
        hideControls()
        notify('The controls are hidden. Tap to bring them back.')
      })
  } else {
    hideControls()
    notify('Tap anywhere to show controls')
  }
}
export function mountInteraction() {
  let idle: ReturnType<typeof setTimeout>
  function reset() {
    clearTimeout(idle)
    if (get().mode !== 'playing' || get().panel || get().hidden || get().browsing) return
    idle = setTimeout(() => {
      const focus = document.activeElement
      if (focus?.matches(':focus-visible') || document.querySelector('button:active, input:active'))
        return
      if (!get().panel && get().mode === 'playing') conceal(0)
    }, 5900)
  }
  function reveal() {
    if (get().mode === 'asleep') set({ mode: 'paused', hidden: false })
    else if (get().hidden) set({ hidden: false })
    reset()
  }
  function scroll() {
    const { browsing, mode, panel } = get()
    const below = window.scrollY > 0 && mode !== 'asleep' && !panel
    if (below !== browsing) set({ browsing: below, ...(below && { hidden: false }) })
  }
  function moving(e: PointerEvent) {
    if (e.pointerType === 'touch' || performance.now() < revealAfter || get().mode === 'asleep') return
    if (e.movementX || e.movementY) reveal()
    else reset()
  }
  // Mobile browsers may retarget the synthesized click after pointerup.
  // Suppress just the click belonging to a reveal, never a later tap or a key.
  let revealing = false
  function click(e: MouseEvent) {
    if (!revealing || e.detail === 0) return
    revealing = false
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  function down(e: PointerEvent) {
    const { panel, hidden } = get()
    revealing = hidden
    if (hidden) {
      e.stopPropagation()
      reveal()
      return
    }
    if (panel && e.target instanceof Element && !e.target.closest('.panel,[data-panel]')) {
      if (e.target.closest('.stage')) e.stopPropagation()
      set({ panel: null })
    }
    reset()
  }
  function fullscreen() {
    const fullScreen = !!document.fullscreenElement
    set({ fullScreen })
    if (!fullScreen) reveal()
  }
  function key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.isComposing) return
    const el = e.target instanceof HTMLElement ? e.target : null
    const { mode, panel, hidden } = get()
    // A browser can deliver a key before the first scroll event.
    const browsing = window.scrollY > 0 || !!el?.closest('.scene-browser')
    if (mode === 'asleep') {
      e.preventDefault()
      reveal()
      return
    }
    if (e.key === 'Escape') {
      if (panel) set({ panel: null })
      else if (browsing) returnToPlayer()
      else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      reveal()
      return
    }
    // The About page scrolls like a regular document, including on TV remotes.
    if (panel === 'about' && e.key !== '?' && e.key !== 'MediaPlayPause') return
    if (el?.matches('input:not([type=range]),textarea,select,[contenteditable]')) return
    // Use a whole page for the handoff. Native Page Down leaves part of the
    // strip onscreen and can keep scrolling after an immediate selection.
    if (!panel && !el?.matches('input[type=range]')) {
      if (e.key === 'PageDown' && window.scrollY === 0) {
        e.preventDefault()
        reveal()
        // React first needs to remove inert from the hidden gallery.
        if (hidden) requestAnimationFrame(browseScenes)
        else browseScenes()
        return
      }
      if (e.key === 'PageUp' && window.scrollY > 0 && window.scrollY <= window.innerHeight) {
        e.preventDefault()
        returnToPlayer()
        return
      }
    }
    if (e.key.startsWith('Arrow') && (panel || browsing || el?.matches('input[type=range]'))) return
    if (e.key.length === 1 && e.key !== ' ' && !get().shortcuts) return
    if (e.key === 'Tab') {
      reveal()
      return
    }
    if (e.key === ' ' && (panel || browsing || el?.matches('button:focus-visible'))) return
    // TV remotes often send Enter for OK. Leave form and focus activation to the browser.
    if (e.key === 'Enter' && (panel || browsing || el?.closest('button, a, input'))) return
    const commands: Record<string, () => void> = {
      ' ': togglePlayback,
      enter: togglePlayback,
      mediaplaypause: togglePlayback,
      arrowright: () => step(1),
      arrowleft: () => step(-1),
      arrowup: () => setVolume(get().volume + 0.05),
      arrowdown: () => setVolume(get().volume - 0.05),
      m: toggleMute,
      l: () => toggleFavorite(),
      i: () => {
        if (!panel) triggerEffect(e.shiftKey ? 1 : 0)
      },
      s: () => togglePanel('mix'),
      v: () => togglePanel('style'),
      t: () => togglePanel('timer'),
      b: () => togglePanel('library'),
      '?': () => togglePanel('help'),
      f: toggleFullscreen,
      h: () => (hidden ? reveal() : hideControls()),
    }
    const command = commands[e.key.toLowerCase()]
    if (!command) return
    e.preventDefault()
    if (e.repeat && !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    if (browsing && ['f', 'h', 'i'].includes(e.key.toLowerCase())) returnToPlayer(true)
    reveal()
    command()
    reset()
  }

  function checkFocus() {
    if (document.activeElement?.matches(':focus-visible')) reveal()
  }
  const onChange = usePlayer.subscribe((state, prev) => {
    if (
      state.mode !== prev.mode ||
      state.panel !== prev.panel ||
      state.hidden !== prev.hidden ||
      state.browsing !== prev.browsing
    )
      reset()
  })
  window.addEventListener('scroll', scroll, { passive: true })
  scroll()
  window.addEventListener('keydown', key)
  window.addEventListener('pointermove', moving)
  window.addEventListener('pointerdown', down, true)
  window.addEventListener('click', click, true)
  window.addEventListener('pointerup', reset)
  document.addEventListener('fullscreenchange', fullscreen)
  document.addEventListener('focusin', checkFocus)
  return () => {
    onChange()
    clearTimeout(idle)
    window.removeEventListener('scroll', scroll)
    window.removeEventListener('keydown', key)
    window.removeEventListener('pointermove', moving)
    window.removeEventListener('pointerdown', down, true)
    window.removeEventListener('click', click, true)
    window.removeEventListener('pointerup', reset)
    document.removeEventListener('fullscreenchange', fullscreen)
    document.removeEventListener('focusin', checkFocus)
  }
}
