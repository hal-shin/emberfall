import { useLayoutEffect, useRef } from 'react'

// A mixer or library action often replaces the button that had focus.
// Restore the corresponding control in the new view before the next paint.
export function usePanelFocus() {
  const pending = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (pending.current === null) return
    const key = CSS.escape(pending.current)
    pending.current = null
    const target = document.querySelector<HTMLElement>('.panel [data-focus="' + key + '"]')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'nearest' })
  })
  return (key: string) => {
    pending.current = key
  }
}
