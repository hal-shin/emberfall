import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  AudioLines,
  BellRing,
  Bird,
  BookOpen,
  BookmarkPlus,
  Building2,
  ChevronDown,
  CloudLightning,
  CloudRain,
  CloudDrizzle,
  Coffee,
  DoorOpen,
  Droplets,
  Flame,
  Flower2,
  Headphones,
  MessagesSquare,
  Minus,
  Music2,
  Pencil,
  Plus,
  RotateCcw,
  TrainFront,
  TrainTrack,
  Waves,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import {
  defaults,
  activeMix,
  get,
  set,
  maxLayers,
  carrySounds,
  updateMix,
  usePlayer,
  type Layer,
} from '../state.ts'
import { entryLevel, sounds, type SoundId } from '../catalog.ts'
import { previewEdit, setVolume } from '../player.ts'
import { Fader, IconButton, MuteButton, Speaker, Switch } from './primitives.tsx'
import { usePanelFocus } from './focus.ts'
import { SaveMix } from './Saved.tsx'

const soundIcons: Record<SoundId, LucideIcon> = {
  fire: Flame,
  rain: CloudRain,
  thunder: CloudLightning,
  wind: Wind,
  waves: Waves,
  stream: Droplets,
  city: Building2,
  birds: Bird,
  crickets: Flower2,
  chimes: BellRing,
  drone: Music2,
  white: AudioLines,
  pink: AudioLines,
  brown: AudioLines,
  room: DoorOpen,
  pages: BookOpen,
  pencil: Pencil,
  murmur: MessagesSquare,
  cups: Coffee,
  window: CloudDrizzle,
  carriage: TrainFront,
  rails: TrainTrack,
}

const groups: Record<string, SoundId[]> = {
  'Rooms & travel': ['room', 'pages', 'pencil', 'murmur', 'cups', 'window', 'carriage', 'rails'],
  Outdoors: [
    'fire',
    'rain',
    'thunder',
    'wind',
    'waves',
    'stream',
    'city',
    'birds',
    'crickets',
    'chimes',
  ],
  'Tones & noise': ['drone', 'white', 'pink', 'brown'],
}

function endSolo() {
  if (get().solo) set({ solo: null })
}

export function Mixer() {
  const state = usePlayer()
  const { solo } = state
  const layers = activeMix(state).layers
  const canSolo = layers.filter((layer) => !layer.muted && layer.level > 0).length > 1
  const [pick, setPick] = useState<number | null>(null)
  const focusAfter = usePanelFocus()
  const add = useRef<HTMLButtonElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const layersNode = useRef<HTMLDivElement>(null)
  const selectedIndex = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (pick !== null) {
      back.current?.focus({ preventScroll: true })
      back.current?.scrollIntoView({ block: 'start' })
      selectedIndex.current = pick
    } else if (selectedIndex.current !== null) {
      const row = layersNode.current?.children[selectedIndex.current]
      if (!row) add.current?.focus()
      row?.querySelector('button')?.focus({ preventScroll: true })
      row?.scrollIntoView({ block: 'nearest' })
      selectedIndex.current = null
    }
  }, [pick])
  const [saving, setSaving] = useState(false)
  const [removed, setRemoved] = useState<{ layer: Layer; index: number }>()
  useEffect(() => {
    setPick(null)
    setSaving(false)
    setRemoved(undefined)
    return endSolo
  }, [state.scene])

  useEffect(() => {
    if (!solo) return
    if (
      pick !== null ||
      saving ||
      !canSolo ||
      !layers.some((layer) => layer.id === solo && !layer.muted && layer.level > 0)
    )
      endSolo()
  }, [pick, saving, layers, solo, canSolo])

  function modify(index: number, patch: Partial<Layer>, audible = false) {
    const current = activeMix(get()).layers
    if (solo && current[index].id !== solo) endSolo()
    updateMix({ layers: current.map((layer, i) => (i === index ? { ...layer, ...patch } : layer)) })
    if (audible) previewEdit()
  }

  if (pick !== null) {
    const replacing = layers[pick]
    const available = (id: SoundId) => !layers.some((l) => l.id === id)
    return (
      <div className="sound-choice">
        <button ref={back} className="text-link back" onClick={() => setPick(null)}>
          <ArrowLeft size={16} /> Back to mix
        </button>
        <h3>{replacing ? 'Replace ' + sounds[replacing.id].toLowerCase() : 'Add a sound'}</h3>
        {Object.entries(groups).map(([label, ids]) => {
          const options = ids.filter(available)
          if (!options.length) return null
          return (
            <div role="group" aria-label={label} key={label}>
              <h4>{label}</h4>
              <div className="pick-grid">
                {options.map((id) => {
                  const Icon = soundIcons[id]
                  return (
                    <button
                      className="sound-option"
                      key={id}
                      onClick={() => {
                        setRemoved(undefined)
                        const level = Math.min(replacing?.level || 1, entryLevel[id])
                        if (replacing) modify(pick, { id, muted: false, level }, true)
                        else {
                          updateMix({ layers: [...layers, { id, level, muted: false }] })
                          previewEdit()
                        }
                        setPick(null)
                      }}
                    >
                      <Icon size={18} />
                      {sounds[id]}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    )
  }
  if (saving)
    return (
      <SaveMix
        done={() => {
          focusAfter('save')
          setSaving(false)
        }}
      />
    )
  return (
    <>
      <div className="master-row">
        <MuteButton />
        <span>Volume</span>
        <Fader label="Master volume" value={state.volume} onChange={setVolume} />
        <span className="readout">{Math.round(state.volume * 100)}%</span>
      </div>
      <div className="group-heading">
        <h3 aria-live="polite">
          {solo ? (
            <>
              <Headphones size={16} /> {sounds[solo]}
            </>
          ) : (
            'Sound layers'
          )}
        </h3>
        {solo ? (
          <button className="text-link small accent" onClick={endSolo}>
            <AudioLines size={15} />
            Full mix
          </button>
        ) : (
          <button
            className="text-link small"
            onClick={() => {
              setRemoved(undefined)
              updateMix({ layers: defaults(state.scene).layers })
              previewEdit()
            }}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        )}
      </div>
      {!layers.length && (
        <p className="muted-copy">This scene is silent. Add a sound to begin a new mix.</p>
      )}
      <div className="layers" ref={layersNode}>
        {layers.map((layer, i) => {
          const label = sounds[layer.id]
          const Icon = soundIcons[layer.id]
          const silent = layer.muted || !layer.level
          const selected = solo === layer.id
          return (
            <div key={layer.id} className={'layer' + (silent || (solo && !selected) ? ' silent' : '')}>
              <button
                className="layer-name"
                data-focus={'layer-' + layer.id}
                aria-label={'Replace ' + label}
                title={'Replace ' + label}
                onClick={() => setPick(i)}
              >
                <Icon size={18} />
                <span>{label}</span>
                <ChevronDown size={13} />
              </button>
              <Fader
                label={label + ' volume'}
                value={layer.level}
                onChange={(level) => modify(i, { level, muted: false }, level > 0)}
              />
              {layers.length > 1 && (
                <button
                  className="solo"
                  aria-label={'Solo ' + label}
                  aria-pressed={selected}
                  title={selected ? 'Return to full mix' : 'Hear only ' + label.toLowerCase()}
                  disabled={silent || !canSolo}
                  onClick={() => {
                    set({ solo: selected ? null : layer.id })
                    previewEdit()
                  }}
                >
                  <span>Solo</span>
                </button>
              )}
              <IconButton
                label={(layer.muted || !layer.level ? 'Unmute ' : 'Mute ') + label}
                onClick={() => {
                  const enable = layer.muted || !layer.level
                  modify(i, { muted: !enable, level: layer.level || entryLevel[layer.id] }, enable)
                }}
              >
                <Speaker level={layer.level} silent={layer.muted} />
              </IconButton>
              <IconButton
                className="remove"
                label={'Remove ' + label}
                onClick={() => {
                  endSolo()
                  focusAfter('undo')
                  setRemoved({ layer, index: i })
                  updateMix({ layers: layers.filter((_, n) => n !== i) })
                }}
              >
                <Minus size={17} />
              </IconButton>
            </div>
          )
        })}
      </div>
      {removed && (
        <div className="undo-row" role="status">
          <span>Removed {sounds[removed.layer.id].toLowerCase()}</span>
          <button
            className="text-link accent"
            data-focus="undo"
            onClick={() => {
              focusAfter('layer-' + removed.layer.id)
              const next = layers.slice()
              next.splice(removed.index, 0, removed.layer)
              updateMix({ layers: next })
              setRemoved(undefined)
            }}
          >
            Undo
          </button>
        </div>
      )}
      <div className="shared-sounds">
        <span>Keep sounds across scenes</span>
        <Switch
          label="Keep sounds across scenes"
          checked={!!state.sharedLayers && !state.linked}
          onChange={(enabled) => {
            endSolo()
            setRemoved(undefined)
            carrySounds(enabled)
          }}
        />
      </div>
      <div className="panel-actions">
        {layers.length < maxLayers ? (
          <button ref={add} className="text-link accent" onClick={() => setPick(layers.length)}>
            <Plus size={18} />
            Add sound
          </button>
        ) : (
          <span className="muted-copy">Six layers in use</span>
        )}
        <button data-focus="save" className="action" onClick={() => setSaving(true)}>
          <BookmarkPlus size={16} />
          Save mix
        </button>
      </div>
    </>
  )
}
