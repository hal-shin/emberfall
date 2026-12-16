import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Plus, RotateCcw, SunMedium, X } from 'lucide-react'
import { sceneById, styleIds, styles, thumbnail } from '../catalog.ts'
import { listeningNotes, summary } from '../pages.ts'
import { effects, triggerEffect } from '../engine/effects.ts'
import {
  activeMix,
  defaults,
  get,
  motionPaused,
  set,
  updateMix,
  usePlayer,
  type Panel,
} from '../state.ts'
import { setSleep } from '../player.ts'
import { Fader, IconButton, Remaining, Switch } from './primitives.tsx'
import { Mixer } from './Mixer.tsx'
import { OfflineDownload } from './About.tsx'
import { Library } from './Saved.tsx'
import { usePanelFocus } from './focus.ts'
import { pixelSizes } from '../engine/pixels.ts'

// Keep TV remote arrows in the gallery while a swatch has focus. Moving
// focus is instant and OK applies the choice without skipping a scene.
function navigateChoices(event: KeyboardEvent<HTMLDivElement>, columns: number) {
  const step: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowUp: -columns,
    ArrowDown: columns,
  }
  const delta = step[event.key]
  if (!delta || !(event.target instanceof HTMLButtonElement)) return
  const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
  const next = (buttons.indexOf(event.target) + delta + buttons.length) % buttons.length
  event.preventDefault()
  event.stopPropagation()
  buttons[next].focus()
}

function Visuals() {
  const state = usePlayer()
  const { scene, style, rotate } = state
  const mix = activeMix(state)
  const effect = sceneById(scene).effect
  return (
    <>
      <div
        className="styles-grid"
        role="group"
        aria-label="Art styles"
        onKeyDown={(e) => navigateChoices(e, 3)}
      >
        {styleIds.map((id) => (
          <button
            type="button"
            className="style-choice"
            key={id}
            aria-pressed={style === id}
            onClick={() => set({ style: id })}
          >
            <span>
              <img src={thumbnail(scene, id)} alt="" />
              {style === id && (
                <i>
                  <Check size={13} strokeWidth={3} />
                </i>
              )}
            </span>
            {styles[id]}
          </button>
        ))}
      </div>
      <div className="group-heading">
        {style === 'pixel' ? (
          <div
            className="pixel-size"
            role="group"
            aria-label="Pixel size"
            onKeyDown={(e) => navigateChoices(e, 1)}
          >
            <span>Pixel size</span>
            <div>
              {pixelSizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={(mix.pixelSize ?? 'Fine') === size}
                  onClick={() => updateMix({ pixelSize: size })}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <h3>{sceneById(scene).name}</h3>
        )}
        <button
          aria-label="Reset"
          className="text-link small reset-visuals"
          onClick={() => {
            const { strength, brightness } = defaults(scene)
            updateMix({ strength, brightness, ...(style === 'pixel' && { pixelSize: undefined }) })
          }}
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
      </div>
      <div className="adjust">
        <span>{effect}</span>
        <Fader label={effect} value={mix.strength} onChange={(strength) => updateMix({ strength })} />
        <span className="readout">{Math.round(mix.strength * 100)}%</span>
      </div>
      <div className="adjust">
        <span>Brightness</span>
        <Fader
          label="Brightness"
          value={mix.brightness}
          min={0.15}
          onChange={(brightness) => updateMix({ brightness })}
        />
        <span className="readout">{Math.round(mix.brightness * 100)}%</span>
      </div>
      <div className="panel-actions">
        <label htmlFor="rotate">Change scene</label>
        <div className="select">
          <select id="rotate" value={rotate} onChange={(e) => set({ rotate: +e.target.value })}>
            <option value="0">Manually</option>
            {[5, 15, 30, 60].map((n) => (
              <option key={n} value={n}>
                Every {n} min
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </div>
      </div>
    </>
  )
}

function TimerPanel() {
  const { timer, burnDown, keepAwake } = usePlayer()
  const [custom, change] = useState('')
  const focusAfter = usePanelFocus()
  const minutes = Number(custom)
  const canStayAwake = 'wakeLock' in navigator
  return (
    <>
      {timer ? (
        <div className="active-timer">
          <Remaining />
          <div className="timer-buttons">
            <button
              className="action"
              onClick={() => set({ timer: { ...timer, end: timer.end + 15 * 60000 } })}
            >
              <Plus size={16} />
              15 min
            </button>
            <button
              className="action danger"
              onClick={() => {
                focusAfter('preset-15')
                setSleep(0)
              }}
            >
              Turn off
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="timer-grid">
            {[15, 30, 45, 60, 90, 120].map((n) => (
              <button className="action" data-focus={'preset-' + n} key={n} onClick={() => setSleep(n)}>
                {n} min
              </button>
            ))}
          </div>
          <form
            className="custom-time"
            onSubmit={(e) => {
              e.preventDefault()
              if (minutes >= 1 && minutes <= 720) setSleep(minutes)
            }}
          >
            <input
              type="number"
              min={1}
              max={720}
              required
              inputMode="numeric"
              placeholder="Custom minutes"
              value={custom}
              aria-label="Custom minutes"
              onChange={(e) => change(e.currentTarget.value)}
            />
            <button
              className="primary"
              disabled={minutes < 1 || minutes > 720 || !Number.isInteger(minutes)}
            >
              Start
            </button>
          </form>
        </>
      )}
      <div className="rule" />
      <div className="setting">
        <div>
          <strong>Wind down</strong>
          <p>
            Slow the scene over the last 10 minutes, or half of a shorter timer. Fade to black and
            silence.
          </p>
        </div>
        <Switch label="Wind down" checked={burnDown} onChange={(value) => set({ burnDown: value })} />
      </div>
      <div className="setting">
        <div>
          <strong>Keep screen awake</strong>
          <p>
            {canStayAwake
              ? 'During playback, when the device allows it.'
              : 'Unavailable here. Check your device’s sleep settings.'}
          </p>
        </div>
        <Switch
          label="Keep screen awake"
          disabled={!canStayAwake}
          checked={canStayAwake && keepAwake}
          onChange={(value) => set({ keepAwake: value })}
        />
      </div>
    </>
  )
}

function Help() {
  const state = usePlayer()
  const { scene, shortcuts } = state
  const actions = state.reduced || motionPaused(state) ? [] : effects[scene]
  return (
    <>
      <button className="text-link accent" onClick={() => set({ panel: 'about' })}>
        About Emberfall
      </button>
      <p className="muted-copy">{summary}</p>
      <h3>{sceneById(scene).name}</h3>
      <p className="muted-copy">{listeningNotes[scene]}</p>
      <div className="setting">
        <SunMedium />
        <div>
          <p>Controls fade during playback. Move your pointer or tap the scene to bring them back.</p>
          <p className="scene-tip">
            Scroll down to browse scenes. Use the up arrow to return to the player.
          </p>
          {actions.length > 0 && <p className="scene-tip">{sceneById(scene).hint}</p>}
        </div>
      </div>
      {actions.length > 0 && (
        <div className="scene-actions">
          {actions.map(([label], index) => (
            <button
              key={label}
              type="button"
              className="action"
              onClick={() => {
                set({ panel: null })
                triggerEffect(index)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <OfflineDownload />
      <div className="rule" />
      <h3>Keyboard shortcuts</h3>
      <div className="setting">
        <div>
          <strong>Single-key shortcuts</strong>
          <p>Turn off letter keys and ? for speech input. Open this guide from About at any time.</p>
        </div>
        <Switch
          label="Single-key shortcuts"
          checked={shortcuts}
          onChange={(shortcuts) => set({ shortcuts })}
        />
      </div>
      <dl className="keys">
        {[
          ['Play or pause', 'Space'],
          ['Previous or next scene', '← →'],
          ['Browse scenes', 'PgDn'],
          ['Back to player', 'PgUp'],
          ['Volume', '↑ ↓'],
          ['Mute', 'M'],
          ['Sound mixer', 'S'],
          ['Visual style', 'V'],
          ['Sleep timer', 'T'],
          ['Favorite', 'L'],
          ['Library', 'B'],
          ['Hide controls', 'H'],
          ['Full screen', 'F'],
          ['Player guide', '?'],
          ...actions.map(([label], index) => [label, index ? 'Shift + I' : 'I']),
          ['Close', 'Esc'],
        ]
          .filter(([, key]) => shortcuts || ['Space', '← →', 'PgDn', 'PgUp', '↑ ↓', 'Esc'].includes(key))
          .map(([label, key]) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>
                <kbd>{key}</kbd>
              </dd>
            </div>
          ))}
      </dl>
    </>
  )
}

const contents = { mix: Mixer, style: Visuals, timer: TimerPanel, library: Library, help: Help }
const titles = {
  mix: 'Sound mixer',
  style: 'Visual style',
  timer: 'Sleep timer',
  library: 'Library',
  help: 'Player guide',
}

export function PanelView({ panel }: { panel: Exclude<Panel, 'about'> }) {
  const Body = contents[panel]
  const root = useRef<HTMLElement>(null)
  const startY = useRef(0)
  useEffect(() => {
    const target = root.current
    const active = document.activeElement
    const selected = target?.querySelector<HTMLButtonElement>('.style-choice[aria-pressed="true"]')
    if (selected) selected.focus({ preventScroll: true })
    else target?.focus({ preventScroll: true })
    return () => {
      if (get().panel || get().hidden) return
      const previous = active instanceof HTMLElement && active.isConnected && active !== document.body
      if (previous) active.focus({ preventScroll: true })
      else {
        // Making the backdrop inert can blur its trigger before this effect runs.
        const trigger = panel === 'help' ? '.brand' : 'button[data-panel="' + panel + '"][aria-expanded]'
        document.querySelector<HTMLElement>(trigger)?.focus({ preventScroll: true })
      }
    }
  }, [panel])

  return (
    <section
      ref={root}
      className={'panel panel-' + panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="panel-title"
      tabIndex={-1}
      onKeyDown={(event) => {
        // Some TV and WebKit browsers send arrow keys to the outer dialog
        // without scrolling its inner reading area.
        if (
          panel === 'help' &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          (event.key === 'ArrowDown' || event.key === 'ArrowUp')
        ) {
          const content = event.currentTarget.querySelector('.panel-inner')
          if (content && content.scrollHeight > content.clientHeight) {
            event.preventDefault()
            content.scrollBy(0, event.key === 'ArrowDown' ? 46 : -46)
          }
          return
        }
        if (event.key !== 'Tab') return
        const nodes = event.currentTarget.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select,a[href],[tabindex="0"]',
        )
        const first = nodes[0],
          last = nodes[nodes.length - 1]
        if (
          event.shiftKey &&
          (document.activeElement === first || document.activeElement === event.currentTarget)
        ) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }}
    >
      <div
        className="panel-heading"
        onTouchStart={(e) => {
          startY.current = e.touches[0].pageY
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches[0].pageY - startY.current > 58) set({ panel: null })
        }}
      >
        <h2 id="panel-title">{titles[panel]}</h2>
        <IconButton label="Close panel" onClick={() => set({ panel: null })}>
          <X size={20} />
        </IconButton>
      </div>
      <div className="panel-inner" tabIndex={panel === 'help' ? 0 : undefined}>
        <Body />
      </div>
    </section>
  )
}
