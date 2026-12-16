import { ArrowUp, ChevronDown, Heart, Palette, Pause, Play } from 'lucide-react'
import {
  compactTile,
  poster,
  sceneById,
  scenes,
  sounds,
  styleIds,
  styles,
  type Style,
} from '../catalog.ts'
import { sceneHref } from '../links.ts'
import { activate, togglePlayback } from '../player.ts'
import { activeMix, set, toggleFavorite, usePlayer } from '../state.ts'
import { returnToPlayer } from './interaction.ts'
import { IconButton } from './primitives.tsx'
import './scene-browser.css'

function BrowserBar() {
  const { mode, scene, style, browsing } = usePlayer()
  const playing = mode === 'playing'
  const name = sceneById(scene).name
  return (
    <div className="browser-bar">
      <h2 id="scenes-title">More scenes</h2>
      <label className="browser-style">
        <Palette size={18} />
        <span>{styles[style]}</span>
        <ChevronDown size={15} />
        <select
          aria-label="Scene art style"
          value={style}
          onChange={(event) => set({ style: event.target.value as Style })}
        >
          {styleIds.map((id) => (
            <option key={id} value={id}>
              {styles[id]}
            </option>
          ))}
        </select>
      </label>
      <div className="browser-current">
        <IconButton
          className="browser-play"
          label={(playing ? 'Pause ' : 'Play ') + name}
          onClick={togglePlayback}
        >
          {browsing && <img src={compactTile(scene, style)} alt="" />}
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </IconButton>
        <button className="browser-return" onClick={() => returnToPlayer()}>
          <span className="current-caption">
            <span>{name}</span>
            <span>Back to player</span>
          </span>
          <ArrowUp size={20} />
        </button>
      </div>
    </div>
  )
}

export function SceneBrowser() {
  const state = usePlayer()
  const { scene, style, favorites, browsing, hidden } = state
  return (
    <section
      id="scenes"
      aria-labelledby="scenes-title"
      className="scene-browser"
      data-style={style}
      tabIndex={-1}
      inert={hidden}
    >
      <BrowserBar />
      <div className="scene-grid">
        {scenes
          .filter((s) => s.id !== scene)
          .map(({ id, name }) => {
            const liked = favorites.includes(id)
            const layers = activeMix({ ...state, scene: id, linked: null })
              .layers.filter((layer) => !layer.muted && layer.level > 0)
              .map((layer) => sounds[layer.id])
            return (
              <div className="scene-entry" key={id}>
                <a
                  href={sceneHref(id)}
                  className="scene-card"
                  onClick={(event) => {
                    if (event.button || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey)
                      return
                    event.preventDefault()
                    returnToPlayer(true)
                    activate(id)
                  }}
                >
                  <span className="scene-art">
                    {/* Native lazy loading alone reaches below the fold on entry.
                      Wait for a scroll before asking for any of the larger stills. */}
                    {browsing && (
                      <img
                        src={poster(id, style)}
                        alt=""
                        width="768"
                        height="432"
                        loading="lazy"
                        decoding="async"
                      />
                    )}
                  </span>
                  <span className="sr-only">Choose </span>
                  <span className="scene-name">{name}</span>
                  <span className="scene-sounds">
                    {layers.slice(0, 2).join('  ·  ') || 'No sound layers'}
                  </span>
                </a>
                <IconButton
                  label={liked ? 'Remove ' + name + ' from favorites' : 'Add ' + name + ' to favorites'}
                  className="scene-favorite"
                  aria-pressed={liked}
                  onClick={() => toggleFavorite(id)}
                >
                  <Heart size={19} fill={liked ? 'currentColor' : 'none'} />
                </IconButton>
              </div>
            )
          })}
      </div>
    </section>
  )
}
