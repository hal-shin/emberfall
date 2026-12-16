import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Public media has stable paths so the offline packager can find it. Keep
// cached previews and the sound engine in step with revised art and shaders.
function mediaRevisions() {
  const revisions: Record<string, string> = {}
  for (const dir of ['art', 'thumbs', 'audio', 'optimized']) {
    for (const file of readdirSync('public/' + dir).sort()) {
      if (file.startsWith('.')) continue
      const path = '/' + dir + '/' + file
      revisions[path] = createHash('sha256')
        .update(readFileSync('public' + path))
        .digest('hex')
        .slice(0, 12)
    }
  }
  return revisions
}

export default defineConfig(({ command, isSsrBuild, isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  plugins: [react()],
  define: { __MEDIA_REVISIONS__: JSON.stringify(command === 'build' ? mediaRevisions() : {}) },
  build: {
    outDir: '.work/dist',
    target: 'es2022',
    assetsInlineLimit: 0,
    copyPublicDir: !isSsrBuild,
  },
}))
