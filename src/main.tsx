import { createRoot } from 'react-dom/client'
import '@fontsource/marcellus/latin-400.css'
import '@fontsource-variable/commissioner/wght.css'
import './ui/player.css'
import './ui/panels.css'
import App from './App.tsx'
import { openMixLink } from './links.ts'

openMixLink()

createRoot(document.getElementById('root')!).render(<App />)
