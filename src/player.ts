import { sceneById, sceneIds, thumbnail, type SceneId } from './catalog.ts'
import { Sound } from './engine/sound.ts'
import { listenForNavigation } from './links.ts'
import {
  clamp,
  defaults,
  get,
  listeningLayers,
  notify,
  persistSettings,
  set,
  usePlayer,
  type Panel,
  type Preset,
} from './state.ts'

function onAudioError() {
  audio.dispose()
  if (get().mode !== 'playing') return
  set({ mode: 'preview', hidden: false })
  notify('Sound unavailable. Press play to try again.')
}
export const audio = new Sound(onAudioError)

export function play() {
  if (get().mode !== 'playing') set({ mode: 'playing' })
}
export function togglePlayback() {
  if (get().mode === 'playing') set({ mode: 'paused', hidden: false })
  else play()
}
export function togglePanel(panel: Panel) {
  set({ panel: get().panel === panel ? null : panel, hidden: false })
}
export function activate(scene: SceneId, preset?: Preset) {
  const { mode, mixes, sharedLayers, scene: previous, linked } = get()
  set({
    scene,
    linked: !preset && previous === scene ? linked : null,
    ...(preset && {
      style: preset.style,
      mixes: {
        ...mixes,
        [scene]: sharedLayers
          ? { ...preset.recipe, layers: (mixes[scene] ?? defaults(scene)).layers }
          : preset.recipe,
      },
      sharedLayers: sharedLayers ? preset.recipe.layers : null,
    }),
  })
  if (mode === 'preview' || mode === 'asleep') play()
}

export function step(direction: number) {
  const index = sceneIds.indexOf(get().scene)
  activate(sceneIds[(index + direction + sceneIds.length) % sceneIds.length])
}

// Preview the first edit, but never override an explicit master mute or pause.
export function previewEdit() {
  if (get().mode === 'preview') play()
}

function listen() {
  const { volume } = get()
  set({ volume: volume || 0.45, muted: false })
  play()
}

export function toggleMute() {
  const { mode, muted, volume } = get()
  if (muted || !volume || mode !== 'playing') listen()
  else set({ muted: true })
}
export function setVolume(value: number) {
  set({ volume: clamp(value), muted: false })
  if (value > 0) play()
}

export function setSleep(minutes: number) {
  if (minutes <= 0) {
    set({ timer: null })
    notify('Sleep timer off')
    return
  }
  const now = Date.now()
  set({ timer: { start: now, end: now + minutes * 60000 }, panel: null })
  if (get().mode === 'preview') play()
  notify('Sleep timer set for ' + minutes + ' min')
}

function updateMedia() {
  if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return
  const { scene, mode, style } = get()
  if (mode === 'preview') {
    navigator.mediaSession.playbackState = 'none'
    return
  }
  navigator.mediaSession.playbackState = mode === 'playing' ? 'playing' : 'paused'
  navigator.mediaSession.metadata = new MediaMetadata({
    title: sceneById(scene).name,
    artist: 'Emberfall',
    artwork: [{ src: thumbnail(scene, style), type: 'image/webp' }],
  })
}

export function mountPlayer() {
  const stopSaving = persistSettings()
  const stopLinks = listenForNavigation()
  let lock: WakeLockSentinel | undefined
  let locking = false
  let disposed = false
  let rotateAt = Infinity
  let run = 0
  const shouldLock = () => !disposed && get().keepAwake && get().mode === 'playing' && !document.hidden
  async function updateScreen() {
    if (!shouldLock()) {
      void lock?.release()
      lock = undefined
    } else if ('wakeLock' in navigator && !locking && !lock) {
      locking = true
      try {
        const acquired = await navigator.wakeLock.request('screen')
        if (!shouldLock()) void acquired.release()
        else {
          lock = acquired
          acquired.addEventListener('release', () => {
            if (lock === acquired) lock = undefined
          })
        }
      } catch {
        // Low power mode or device policy can decline a screen wake lock.
      } finally {
        locking = false
      }
    }
  }

  const unsubscribe = usePlayer.subscribe((state, prev) => {
    const changedScene = prev.scene !== state.scene
    if (state.rotate !== prev.rotate || changedScene || state.mode !== prev.mode) {
      rotateAt = state.rotate ? Date.now() + state.rotate * 60000 : Infinity
    }
    if (state.mode !== prev.mode || prev.keepAwake !== state.keepAwake) void updateScreen()
    if (state.mode !== prev.mode || changedScene || prev.style !== state.style) updateMedia()
    if (state.mode !== prev.mode) {
      const id = ++run
      if (state.mode === 'playing') {
        void audio
          .start(() => run !== id || disposed)
          .then(() => {
            if (run !== id || disposed) return
            const current = get()
            audio.mix(listeningLayers(current), false, current.solo)
            audio.setVolume(current.volume, current.muted)
            audio.setTimer(current.timer, current.burnDown)
            audio.play()
          })
          .catch(() => {
            if (run === id && !disposed) onAudioError()
          })
      } else audio.pause()
    }
    if (state.mode !== 'playing') return
    if (
      changedScene ||
      prev.solo !== state.solo ||
      prev.sharedLayers !== state.sharedLayers ||
      prev.linked?.layers !== state.linked?.layers ||
      prev.mixes[prev.scene]?.layers !== state.mixes[state.scene]?.layers
    )
      audio.mix(listeningLayers(state), changedScene, state.solo)
    if (prev.volume !== state.volume || prev.muted !== state.muted)
      audio.setVolume(state.volume, state.muted)
    if (prev.timer !== state.timer || prev.burnDown !== state.burnDown)
      audio.setTimer(state.timer, state.burnDown)
  })

  function tick() {
    const { timer, mode, panel, browsing } = get()
    if (timer && timer.end <= Date.now()) {
      set({ mode: 'asleep', timer: null, panel: null, hidden: true, message: '' })
    } else if (mode === 'playing' && !panel && !browsing && Date.now() >= rotateAt) {
      step(1)
    }
  }

  function visibility() {
    tick()
    void updateScreen()
    if (!document.hidden && get().mode === 'playing') audio.setTimer(get().timer, get().burnDown)
  }
  document.addEventListener('visibilitychange', visibility)
  const clock = setInterval(tick, 400)
  const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', play],
    ['pause', () => set({ mode: 'paused', hidden: false })],
    ['previoustrack', () => step(-1)],
    ['nexttrack', () => step(1)],
  ]
  if ('mediaSession' in navigator) {
    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler)
      } catch {
        /* Partial implementations */
      }
    }
  }
  return () => {
    disposed = true
    run++
    clearInterval(clock)
    document.removeEventListener('visibilitychange', visibility)
    if ('mediaSession' in navigator) {
      for (const [action] of actions) {
        try {
          navigator.mediaSession.setActionHandler(action, null)
        } catch {
          /* Partial implementations */
        }
      }
    }
    stopSaving()
    stopLinks()
    unsubscribe()
    void lock?.release()
    audio.dispose()
  }
}
