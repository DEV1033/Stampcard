import { useEffect, useRef, useState } from 'react'
import { Menu, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { TextureButton } from '@/components/ui/texture-button'

// PLACEHOLDER targets: point these at your real sections or pages once they exist.
const LINKS = [
  { label: 'Work', href: '#work', cursor: 'A hand will take you there ✋' },
  { label: 'About', href: '#about' },
  { label: 'Craft', href: '#craft' },
  { label: 'Contact', href: '#contact' },
]
const CONTACT_URL = '#contact'

const iconBtn =
  'grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--ink)] transition-colors hover:bg-[var(--chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ink)]'
const linkCls =
  'rounded-full px-3 py-1.5 text-[14px] text-[var(--muted)] transition-colors hover:bg-[var(--chip)] hover:text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ink)]'

// Floating bottom navigation: brand, section links, sound + letter-reset controls and a contact button.
export default function Navbar({ soundOn, toggleSound, soundHint, onResetLetters }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const menuBtnRef = useRef(null)

  // Close the phone menu on Escape or a tap outside it.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        menuBtnRef.current?.focus()
      }
    }
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  return (
    <header ref={wrapRef} className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-50 px-3 md:bottom-4">
      <div className="relative mx-auto w-fit max-w-full">
        <nav
          aria-label="Main"
          className="flex h-12 items-center gap-0.5 rounded-full border border-[var(--line-soft)] bg-[color-mix(in_srgb,var(--card)_85%,transparent)] px-3 shadow-[0_1px_2px_rgba(40,32,24,0.06),0_12px_32px_-14px_rgba(40,32,24,0.28)] backdrop-blur-md"
        >
          {/* Brand: a mini "DC" made from the name stickers */}
          <a
            href="#"
            onClick={(e) => {
              // On the Work page this brings the hero back (the hand lays it down again).
              if (window.location.hash) return
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            className="flex shrink-0 items-center rounded-full py-1 pl-1 pr-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
            aria-label="Dev Chaudhary, home"
          >
            <span className="flex items-center" aria-hidden="true">
              <img src="/letters/D.svg" alt="" draggable="false" className="tile h-7 w-auto -rotate-6" />
              <img src="/letters/C.svg" alt="" draggable="false" className="tile -ml-1 h-7 w-auto rotate-3" />
            </span>
          </a>

          {/* Section links (tablet and up) */}
          <ul className="hidden items-center md:flex">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={linkCls} data-cursor={l.cursor}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-0.5">
            <button type="button" onClick={onResetLetters} aria-label="Put the name letters back in place" title="Put letters back" className={`${iconBtn} hidden sm:grid`}>
              <RotateCcw size={16} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              data-sound-toggle
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? 'Mute keyboard sound' : 'Turn on keyboard sound'}
              title={soundOn ? 'Mute keyboard sound' : 'Turn on keyboard sound'}
              className={iconBtn}
            >
              {soundOn ? <Volume2 size={17} strokeWidth={1.7} /> : <VolumeX size={17} strokeWidth={1.7} />}
            </button>
            <div className="ml-1 hidden w-[96px] md:block">
              <TextureButton asChild variant="blue" size="sm" className="block rounded-full">
                <a href={CONTACT_URL} className="[&>span]:rounded-full" data-cursor="Say hi 👋">
                  Let&apos;s talk
                </a>
              </TextureButton>
            </div>
            <button
              ref={menuBtnRef}
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              className={`${iconBtn} md:hidden`}
            >
              {open ? <X size={18} strokeWidth={1.8} /> : <Menu size={18} strokeWidth={1.8} />}
            </button>
          </div>
        </nav>

        {soundHint && (
          <span className="absolute right-1 bottom-[56px] whitespace-nowrap rounded-full border border-[var(--line-soft)] bg-[var(--card)] px-3 py-1 font-mono text-[11px] text-[var(--muted)] shadow-sm">
            Tap anywhere for sound
          </span>
        )}

        {/* Phone menu */}
        {open && (
          <div
            id="mobile-menu"
            className="absolute left-1/2 bottom-[56px] w-[min(280px,calc(100vw-24px))] -translate-x-1/2 rounded-[22px] border border-[var(--line-soft)] bg-[var(--card)] p-2 shadow-[0_18px_40px_-18px_rgba(40,32,24,0.35)] md:hidden"
          >
            <ul className="flex flex-col">
              {LINKS.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className="block rounded-[14px] px-4 py-3 text-[17px] text-[var(--ink)] transition-colors hover:bg-[var(--chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
                  >
                    {l.label}
                  </a>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    onResetLetters()
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-2 rounded-[14px] px-4 py-3 text-left text-[17px] text-[var(--muted)] transition-colors hover:bg-[var(--chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ink)]"
                >
                  <RotateCcw size={16} strokeWidth={1.7} aria-hidden="true" />
                  Put letters back
                </button>
              </li>
            </ul>
            <div className="mt-2 px-1 pb-1">
              <TextureButton asChild variant="blue" size="lg" className="block">
                <a href={CONTACT_URL} onClick={() => setOpen(false)}>
                  Let&apos;s talk
                </a>
              </TextureButton>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
