declare global {
  interface Window {
    emberfallAsset?: (path: string) => string
  }
}
declare const __MEDIA_REVISIONS__: Record<string, string>
const revisions = typeof __MEDIA_REVISIONS__ === 'undefined' ? {} : __MEDIA_REVISIONS__
export const portable = typeof window !== 'undefined' && !!window.emberfallAsset

/** Only the offline package installs a resolver, keyed by unversioned paths. */
export function asset(path: string) {
  if (typeof window !== 'undefined' && window.emberfallAsset) return window.emberfallAsset(path)
  return revisions[path] ? path + '?v=' + revisions[path] : path
}
