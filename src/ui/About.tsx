import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowUpRight, BookOpen, Download, Mail } from 'lucide-react'
import { asset, portable } from '../assets.ts'
import { profiles, story } from '../pages.ts'
import { get, set } from '../state.ts'
import { SocialIcon } from './SocialIcon.tsx'
import { MotionButton } from './primitives.tsx'
import './about.css'

export function OfflineDownload() {
  if (!import.meta.env.PROD || portable) return null
  return (
    <a
      className="text-link accent offline-download"
      href="/Emberfall.html"
      download="Emberfall.html"
      rel="nofollow"
    >
      <Download size={17} /> Download for offline use
    </a>
  )
}

export function About() {
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    page.current?.focus({ preventScroll: true })
    return () => {
      if (!get().hidden && !get().panel) {
        document.querySelector<HTMLElement>('.brand')?.focus({ preventScroll: true })
      }
    }
  }, [])
  return (
    <section
      className="about-page"
      id="about"
      data-panel="about"
      ref={page}
      tabIndex={-1}
      aria-labelledby="about-title"
    >
      <a
        className="about-back"
        href={portable ? '#' : '/'}
        onClick={(event) => {
          if (event.button || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
          event.preventDefault()
          set({ panel: null })
        }}
      >
        <ArrowLeft size={19} /> Back to player
      </a>
      <MotionButton />
      <div className="about-content">
        <h1 id="about-title">About Emberfall</h1>
        <div className="about-story">
          {story.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>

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
