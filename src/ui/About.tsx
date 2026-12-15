import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowUpRight, BookOpen, Download, Mail } from 'lucide-react'
import { asset } from '../assets.ts'
import { get, set } from '../state.ts'
import { SocialIcon } from './SocialIcon.tsx'
import './about.css'

const profiles = [
  ['youtube', 'YouTube', 'https://www.youtube.com/@halshin'],
  ['discord', 'Discord', 'https://discord.gg/PgGCvmBde6'],
  ['github', 'GitHub', 'https://github.com/hal-shin'],
  ['x', '@_halshin', 'https://x.com/_halshin'],
  ['linkedin', 'LinkedIn', 'https://www.linkedin.com/in/halshin/'],
] as const

export function OfflineDownload() {
  if (!import.meta.env.PROD || window.emberfallAsset) return null
  return (
    <a className="text-link accent offline-download" href="/Emberfall.html" download="Emberfall.html">
      <Download size={17} /> Download for offline use
    </a>
  )
}

export function About() {
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    const title = document.title
    document.title = 'About Emberfall · Hal Shin & Overseed AI'
    page.current?.focus({ preventScroll: true })
    return () => {
      document.title = title
      if (!get().hidden && !get().panel) {
        document.querySelector<HTMLElement>('.brand')?.focus({ preventScroll: true })
      }
    }
  }, [])
  return (
    <section
      className="about-page"
      data-panel="about"
      ref={page}
      tabIndex={-1}
      aria-labelledby="about-title"
    >
      <button className="about-back" onClick={() => set({ panel: null })}>
        <ArrowLeft size={19} /> Back to player
      </button>
      <div className="about-content">
        <h1 id="about-title">About Emberfall</h1>
        <p className="about-story">
          Emberfall began with a fireplace that could burn all night without looping. A small neural
          network guides each scene as your device creates the light, weather and sound.
        </p>

        <div className="creator">
          <img src={asset('/art/hal-shin.jpg')} width="80" height="80" alt="" />
          <div>
            <h2>
              Created by{' '}
              <a
                href="https://halshin.com/"
                title="halshin.com"
                target="_blank"
                rel="noopener noreferrer"
              >
                Hal Shin <ArrowUpRight size={19} />
              </a>
            </h2>
            <p>
              A project from{' '}
              <a
                href="https://overseed.ai/"
                title="overseed.ai"
                target="_blank"
                rel="noopener noreferrer"
              >
                Overseed AI <ArrowUpRight size={15} />
              </a>
            </p>
          </div>
        </div>
        <nav className="profiles" aria-label="Connect with Hal Shin">
          {profiles.map(([name, label, href]) => (
            <a
              key={name}
              href={href}
              aria-label={name === 'x' ? '@_halshin on X' : undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              <SocialIcon name={name} />
              {label}
            </a>
          ))}
          <a href="mailto:hal@overseed.ai" title="hal@overseed.ai">
            <Mail size={18} /> Email
          </a>
        </nav>
        <div className="about-actions">
          <OfflineDownload />
          <button className="text-link" onClick={() => set({ panel: 'help' })}>
            <BookOpen size={17} />
            <span>
              Player guide<span className="guide-keys"> &amp; shortcuts</span>
            </span>
          </button>
        </div>
      </div>
    </section>
  )
}
