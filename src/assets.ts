declare global {
  interface Window {
    emberfallAsset?: (path: string) => string
  }
}

/** Only the offline package installs this resolver. The hosted app uses normal URLs. */
export function asset(path: string) {
  return typeof window !== 'undefined' && window.emberfallAsset ? window.emberfallAsset(path) : path
}
