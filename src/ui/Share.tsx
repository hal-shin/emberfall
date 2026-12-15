import { useRef } from 'react'
import { ArrowLeft, Copy } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { sceneById, styles } from '../catalog.ts'
import { mixHash } from '../links.ts'
import { activeMix, notify, usePlayer } from '../state.ts'

export function Share({ back }: { back: () => void }) {
  const state = usePlayer()
  const { scene, style } = state
  const field = useRef<HTMLInputElement>(null)
  const hash = mixHash({ scene, style, recipe: activeMix(state) })
  const url = location.origin + location.pathname + hash
  const local = ['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(location.hostname)

  async function copy() {
    const input = field.current
    if (!input) return
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        notify('Mix link copied')
        return
      }
    } catch {
      // Some browsers block clipboard access outside a secure context.
    }
    input.focus()
    input.select()
    input.setSelectionRange(0, url.length)
    try {
      if (document.execCommand('copy')) {
        notify('Mix link copied')
        return
      }
    } catch {
      // Leave the text selected for the device's native Copy action.
    }
    notify('Link selected. Use Copy on your device.')
  }

  return (
    <div className="share">
      <button type="button" className="text-link" onClick={back} autoFocus>
        <ArrowLeft size={16} /> Back to library
      </button>
      <h3>
        {sceneById(scene).name} · {styles[style]}
      </h3>
      <p className="muted-copy">
        {local
          ? 'This address opens on this device. Use your network address to share with another screen.'
          : 'Scan or copy this link to open the same mix on another screen that can reach Emberfall.'}
      </p>
      {!local && (
        <QRCodeSVG
          role="img"
          aria-label="QR code for this mix"
          className="mix-qr"
          size={204}
          value={url}
          marginSize={4}
          level="M"
          fgColor="#0a1422"
        />
      )}
      <div className="custom-time">
        <input
          type="text"
          aria-label="Mix link"
          readOnly
          ref={field}
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          onClick={(e) => e.currentTarget.select()}
        />
        <button className="primary" type="button" onClick={copy}>
          <Copy size={16} />
          Copy link
        </button>
      </div>
    </div>
  )
}
