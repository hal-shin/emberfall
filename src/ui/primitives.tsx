import { useEffect, useState, type ButtonHTMLAttributes, type CSSProperties } from 'react'
import { MonitorPause, MonitorPlay, Volume1, Volume2, VolumeX } from 'lucide-react'
import { motionPaused, toggleMotion, usePlayer } from '../state.ts'
import { toggleMute } from '../player.ts'

type ActionProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string }

export function IconButton({ label, className = '', children, ...rest }: ActionProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={'icon-button ' + className}
      {...rest}
    >
      {children}
    </button>
  )
}
export function Fader({
  label,
  value,
  onChange,
  min = 0,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
}) {
  return (
    <input
      type="range"
      aria-label={label}
      className="fader"
      style={{ '--percent': ((value - min) * 100) / (1 - min) + '%' } as CSSProperties}
      value={Math.round(value * 100)}
      min={min * 100}
      max={100}
      step={1}
      aria-valuetext={Math.round(value * 100) + '%'}
      onChange={(e) => onChange(Number(e.target.value) / 100)}
    />
  )
}

export function Speaker({ silent, level }: { silent: boolean; level: number }) {
  const Icon = silent || !level ? VolumeX : level < 0.48 ? Volume1 : Volume2
  return <Icon size={21} />
}
export function MuteButton() {
  const { mode, muted, volume } = usePlayer()
  const off = mode !== 'playing' || muted || !volume
  return (
    <IconButton label={off ? 'Turn sound on' : 'Mute sound'} onClick={toggleMute} className="mute">
      <Speaker silent={off} level={volume} />
    </IconButton>
  )
}
export function MotionButton() {
  const frozen = usePlayer(motionPaused)
  const label = frozen ? 'Resume motion' : 'Pause motion'
  return (
    <IconButton className="motion-button" label={label} onClick={toggleMotion}>
      {frozen ? <MonitorPlay size={20} /> : <MonitorPause size={20} />}
    </IconButton>
  )
}
export function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      disabled={disabled}
      className="toggle"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  )
}
export function Remaining({ compact = false }: { compact?: boolean }) {
  const timer = usePlayer((s) => s.timer)
  const [now, update] = useState(Date.now)
  useEffect(() => {
    if (!timer) return
    const end = timer.end
    let pending: ReturnType<typeof setTimeout>
    function tick() {
      const time = Date.now()
      update(time)
      const remaining = end - time
      if (remaining <= 0) return
      // The small timer only changes at minute boundaries, plus the <1 mark.
      const interval = compact ? 60_000 : 1000
      if (compact && remaining <= 59_000) return
      const delay =
        compact && remaining <= 60_000 ? remaining - 59_000 : remaining % interval || interval
      pending = setTimeout(tick, delay + 25)
    }
    tick()
    return () => clearTimeout(pending)
  }, [timer, compact])
  if (!timer) return null
  const sec = Math.max(0, Math.ceil((timer.end - now) / 1000))
  if (compact)
    return (
      <span className="remaining">
        <span className="sr-only">Sleep timer, </span>
        {sec < 60 ? '<1' : Math.ceil(sec / 60)} min<span className="sr-only"> left</span>
      </span>
    )
  return (
    <span className="remaining">
      {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}
    </span>
  )
}
