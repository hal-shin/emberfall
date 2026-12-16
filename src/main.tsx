import { createRoot, hydrateRoot } from 'react-dom/client'
import '@fontsource/marcellus/latin-400.css'
import '@fontsource-variable/commissioner/wght.css'
import './ui/player.css'
import './ui/panels.css'
import App from './App.tsx'
import { openLocation } from './links.ts'
import { readSettings, set } from './state.ts'

set({ ...readSettings(), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches })
openLocation()

const root = document.getElementById('root')!
if (root.dataset.page) hydrateRoot(root, <App />)
else createRoot(root).render(<App />)
