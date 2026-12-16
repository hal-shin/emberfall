import { useEffect, useRef } from 'react'
import {
  AudioLines,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Heart,
  Info,
  LibraryBig,
  Maximize,
  Minimize,
  Moon,
  Palette,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from 'lucide-react'
import { asset } from './assets.ts'
import { hasPortrait, poster, sceneById, sounds, styles } from './catalog.ts'
import { mountScreen } from './engine/screen.ts'
import { aboutHref } from './links.ts'
import { listeningNotes } from './pages.ts'
import { mountPlayer, setVolume, step, togglePanel, togglePlayback } from './player.ts'
import { listeningLayers, motionPaused, toggleFavorite, usePlayer } from './state.ts'
import { About } from './ui/About.tsx'
import { Gallery } from './ui/Gallery.tsx'
import { browseScenes, hideControls, mountInteraction, toggleFullscreen } from './ui/interaction.ts'
import { SceneBrowser } from './ui/SceneBrowser.tsx'
import { PanelView } from './ui/Panels.tsx'
import { Fader, IconButton, MotionButton, MuteButton, Remaining } from './ui/primitives.tsx'

function Stage() {
  const ref = useRef<HTMLDivElement>(null)
  const scene = usePlayer((s) => s.scene)
  const about = usePlayer((s) => s.panel === 'about')
  // The canvas retains its own outgoing frame for subsequent scene changes.
  // Fetch one small still while the initial art and renderer are on the way.
  const style = usePlayer((s) => s.style)
  const initial = useRef({ scene, style }).current
  useEffect(() => mountScreen(ref.current!), [])
  return (
    <div className="stage" ref={ref} role="img" aria-hidden={about} aria-label={sceneById(scene).alt}>
      <picture className="poster">
        {hasPortrait(initial.scene) && (
          <source
            media="(aspect-ratio < 946/1000)"
            srcSet={poster(initial.scene, initial.style, true)}
          />
        )}
        <img src={poster(initial.scene, initial.style)} alt="" fetchPriority="high" />
      </picture>
    </div>
  )
}

function Header() {
  const { panel, timer, fullScreen, shortcuts } = usePlayer()
  return (
    <header className="topbar">
      <a
        className="brand"
        href={aboutHref()}
        data-panel="about"
        title="About Emberfall"
        onClick={(e) => {
          if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
          e.preventDefault()
          togglePanel('about')
        }}
      >
        <img src={asset('/ember.svg')} alt="" />
        <span>Emberfall </span>
        <span className="brand-about">About</span>
        <Info className="brand-info" size={16} />
      </a>
      <div className="tools">
        <button
          type="button"
          className="tool"
          data-panel="library"
          onClick={() => togglePanel('library')}
          aria-label="Library"
          aria-expanded={panel === 'library'}
          title={shortcuts ? 'Library · B' : 'Library'}
        >
          <LibraryBig size={19} />
          <span>Library</span>
        </button>
        <button
          type="button"
          className={'tool timer' + (timer ? ' running' : '')}
          data-panel="timer"
          onClick={() => togglePanel('timer')}
          aria-label={timer ? undefined : 'Sleep timer'}
          aria-expanded={panel === 'timer'}
          title={shortcuts ? 'Sleep timer · T' : 'Sleep timer'}
        >
          <Moon size={19} />
          {timer ? <Remaining compact /> : <span>Sleep timer</span>}
        </button>
        <span className="divider" />
        <MotionButton />
        <IconButton
          label="Hide controls"
          className="hide-controls"
          title={shortcuts ? 'Hide controls · H' : 'Hide controls'}
          onClick={hideControls}
        >
          <EyeOff size={20} />
        </IconButton>
        <IconButton
          label={fullScreen ? 'Exit full screen' : 'Full screen'}
          title={(fullScreen ? 'Exit full screen' : 'Full screen') + (shortcuts ? ' · F' : '')}
          onClick={toggleFullscreen}
        >
          {fullScreen ? <Minimize size={21} /> : <Maximize size={21} />}
        </IconButton>
      </div>
    </header>
  )
}

function Title() {
  const state = usePlayer()
  const { scene, favorites, muted, mode, volume } = state
  const liked = favorites.includes(scene)
  const tracks = listeningLayers(state)
    .filter((l) => !l.muted && l.level > 0)
    .map((l) => sounds[l.id])
  return (
    <div className="now">
      <div className="name-row">
        <h1 aria-live="polite" aria-atomic="true">
          <span key={scene}>{sceneById(scene).name}</span>
        </h1>
        <IconButton
          className={'heart' + (liked ? ' liked' : '')}
          label={liked ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={liked}
          onClick={() => toggleFavorite()}
        >
          <Heart size={24} fill={liked ? 'currentColor' : 'none'} />
        </IconButton>
      </div>
      <p className="sr-only">{listeningNotes[scene]}</p>
      <button
        className="tracklist"
        data-panel="mix"
        title="Edit sound layers"
        onClick={() => togglePanel('mix')}
      >
        <AudioLines className="signal" size={18} />
        <span>
          {mode === 'playing' && (!volume || muted)
            ? 'Sound muted'
            : mode === 'paused'
              ? 'Paused'
              : tracks.length
                ? tracks.join('  ·  ')
                : 'No sound layers'}
        </span>
      </button>
    </div>
  )
}

function Transport() {
  const state = usePlayer()
  const { mode, volume, muted } = state
  const noTracks = !listeningLayers(state).some((layer) => !layer.muted && layer.level > 0)
  const playing = mode === 'playing'
  const label = playing ? 'Pause' : muted || !volume || noTracks ? 'Play muted' : 'Play with sound'
  return (
    <div className="transport">
      <IconButton className="skip" label="Previous scene" onClick={() => step(-1)}>
        <SkipBack fill="currentColor" size={23} />
      </IconButton>
      <IconButton className="play" label={label} onClick={togglePlayback} title={label + ' · Space'}>
        {playing ? (
          <Pause size={25} fill="currentColor" strokeWidth={2.2} />
        ) : (
          <Play fill="currentColor" size={25} strokeWidth={1.7} className="triangle" />
        )}
        {mode === 'preview' && (
          <span className="start-hint" aria-hidden="true">
            {label}
          </span>
        )}
      </IconButton>
      <IconButton className="skip" label="Next scene" onClick={() => step(1)}>
        <SkipForward fill="currentColor" size={23} />
      </IconButton>
    </div>
  )
}

function SceneTools() {
  const { panel, volume, style, shortcuts } = usePlayer()
  return (
    <div className="scene-tools">
      <div className="quick-volume">
        <MuteButton />
        <Fader label="Volume" value={volume} onChange={setVolume} />
      </div>
      <button
        className="scene-tool sound"
        aria-label="Sounds, open sound mixer"
        title={shortcuts ? 'Sound mixer · S' : 'Sound mixer'}
        data-panel="mix"
        aria-expanded={panel === 'mix'}
        onClick={() => togglePanel('mix')}
      >
        <SlidersHorizontal size={19} />
        <span>Sounds</span>
      </button>
      <button
        className="scene-tool style"
        aria-label={styles[style] + ', visual style'}
        title={shortcuts ? 'Visual style · V' : 'Visual style'}
        data-panel="style"
        aria-expanded={panel === 'style'}
        onClick={() => togglePanel('style')}
      >
        <Palette size={20} />
        <span>{styles[style]}</span>
        <ChevronUp size={15} />
      </button>
    </div>
  )
}

export default function App() {
  const frozen = usePlayer(motionPaused)
  const { mode, hidden, panel, message, muted, volume } = usePlayer()
  const canBrowse = !panel && mode !== 'asleep'
  useEffect(mountPlayer, [])
  useEffect(mountInteraction, [])
  return (
    <main className="experience">
      <div
        data-still={frozen}
        data-silent={mode !== 'playing' || muted || !volume}
        className={'player' + (hidden ? ' clear' : '') + (mode === 'asleep' ? ' asleep' : '')}
        onDoubleClick={(event) => {
          if (event.target instanceof Element && event.target.matches('.stage, .stage canvas'))
            toggleFullscreen()
        }}
      >
        <Stage />
        <div className="controls" inert={hidden || !!panel}>
          <div className="shade" />
          <Header />
          <footer data-sheet-open={!!panel}>
            <div className="control-row">
              <Title />
              <Transport />
              <SceneTools />
            </div>
            <Gallery />
            <button
              className="browse-scenes"
              aria-controls={canBrowse ? 'scenes' : undefined}
              onClick={browseScenes}
              title="Browse scenes"
            >
              Browse scenes <ChevronDown size={17} />
            </button>
          </footer>
        </div>
        {panel === 'about' ? <About /> : panel && <PanelView panel={panel} key={panel} />}
        <div className="toast-slot" role="status">
          {message && <div className="toast">{message}</div>}
        </div>
      </div>
      {canBrowse && <SceneBrowser />}
    </main>
  )
}
