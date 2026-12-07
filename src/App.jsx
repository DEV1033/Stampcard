import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, FileText, Mic, ScanSearch } from 'lucide-react'
import { TextureButton } from '@/components/ui/texture-button'
import KeyboardScene from './KeyboardScene.jsx'
import PixelGrid from './PixelGrid.jsx'
import CustomCursor from './CustomCursor.jsx'
import TornEdge from './TornEdge.jsx'
import { SELECTED_WORK } from './sticker/StickerWord.jsx'
import Navbar from './Navbar.jsx'
import WorkPage, { WorkCards } from './WorkPage.jsx'
import PageGrab from './transition/PageGrab.jsx'
import StickerName from './sticker/StickerName.jsx'
import { playKey, unlockSound } from './keySound.js'

// Where the hero buttons go. Replace with your real work page and resume file.
const WORK_URL = '#work'
const RESUME_URL = '/resume.pdf' // put the file at public/resume.pdf

const PHRASES = ['Creative Designer', 'Tech Oriented', 'AI Assisted Design']

// Faint warm tint of the hero "sheet" (the torn edge uses the same colour).
const HERO_TINT = 'rgba(110, 90, 60, 0.045)'

// Collage stickers cut from the ransom-letter SVG. Repeated letters get their own tilt/offset.
const WORDS = [
  [
    { l: 'D', r: -4, y: 2 },
    { l: 'E', r: 3, y: -3 },
    { l: 'V', r: -2, y: 4 },
  ],
  [
    { l: 'C', r: 2, y: -2 },
    { l: 'H', r: -3, y: 3 },
    { l: 'A', r: 4, y: -4 },
    { l: 'U', r: -2, y: 1 },
    { l: 'D', r: 5, y: -2 },
    { l: 'H', r: 2, y: 4, s: 0.92 },
    { l: 'A', r: -5, y: 1, s: 1.06 },
    { l: 'R', r: 3, y: -3 },
    { l: 'Y', r: -3, y: 3 },
  ],
]

const keyFor = (ch) => (ch === ' ' ? 'space' : ch.toLowerCase())
// Capitals use the Shift on the opposite hand, like a touch typist.
const LEFT_HAND = new Set('`12345qwertasdfgzxcvb')
const shiftFor = (ch) => (LEFT_HAND.has(ch.toLowerCase()) ? 'shiftR' : 'shiftL')

export default function App() {
  const kb = useRef(null)
  const stickers = useRef(null)
  const sheet = useRef(null) // the hero "page" the hand picks up
  const grabMark = useRef(null) // top-centre of that page, where the hand pinches

  // #work shows the Work page; anything else is the hero. The browser back button works too.
  const routeFromHash = () => (window.location.hash === '#work' ? 'work' : 'hero')
  const [route, setRoute] = useState(routeFromHash)
  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const [text, setText] = useState('')
  const [selected, setSelected] = useState(false)

  // Key click sound: on by default, remembered per visitor. Browsers need one gesture first.
  const [soundOn, setSoundOn] = useState(() => {
    try {
      return localStorage.getItem('kb-sound') !== 'off'
    } catch {
      return true
    }
  })
  const [unlocked, setUnlocked] = useState(false)
  const soundOnRef = useRef(soundOn)
  soundOnRef.current = soundOn

  useEffect(() => {
    const onGesture = (e) => {
      if (e.target?.closest?.('[data-sound-toggle]')) return // the button handles itself
      if (soundOnRef.current && unlockSound()) setUnlocked(true)
    }
    window.addEventListener('pointerdown', onGesture)
    window.addEventListener('keydown', onGesture)
    return () => {
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
    }
  }, [])

  const toggleSound = () => {
    // Sound is on but the browser hasn't allowed audio yet: this tap just starts it.
    if (soundOn && !unlocked) {
      if (unlockSound()) setUnlocked(true)
      return
    }
    const next = !soundOn
    setSoundOn(next)
    if (next && unlockSound()) setUnlocked(true)
    try {
      localStorage.setItem('kb-sound', next ? 'on' : 'off')
    } catch {
      /* storage unavailable: setting just won't persist */
    }
  }

  const onKeyDown = useCallback((id) => {
    if (soundOnRef.current) playKey(id)
  }, [])

  useEffect(() => {
    let alive = true
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    ;(async () => {
      await sleep(900)
      for (let i = 0; alive; i++) {
        const phrase = PHRASES[i % PHRASES.length]
        for (let k = 0; k < phrase.length; k++) {
          if (!alive) return
          const ch = phrase[k]
          kb.current?.press(keyFor(ch))
          if (ch !== ch.toLowerCase()) kb.current?.press(shiftFor(ch))
          setText(phrase.slice(0, k + 1))
          await sleep(ch === ' ' ? 180 : 85 + Math.random() * 95)
        }
        await sleep(1500)
        if (!alive) return
        setSelected(true)
        await sleep(650)
        kb.current?.press('del')
        setText('')
        setSelected(false)
        await sleep(550)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <WorkPage active={route === 'work'} />
      <main ref={sheet} className="paper relative isolate z-10">
        <PixelGrid />
        <span ref={grabMark} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-px w-px" />
        <div style={{ background: HERO_TINT }} className="flex h-dvh min-h-[520px] flex-col items-center justify-center overflow-hidden pb-[76px] pt-[clamp(20px,5vh,48px)] md:justify-start md:pb-0 md:pt-[clamp(28px,8vh,110px)]">
          <StickerName ref={stickers} words={WORDS} label="Dev Chaudhary" sizeClass="h-[min(calc((100vw-20px)/6.7),96px)] lg:h-[84px]" />

          <div data-snap data-cursor="Creative designer, tech oriented, AI assisted" className="mt-[clamp(18px,4.5vh,52px)] w-full max-w-[632px] px-4">
            <p className="sr-only">Creative Designer, Tech Oriented, AI Assisted Design</p>
            <div
              className="flex h-12 items-center gap-3 rounded-[4px] border border-[var(--line-soft)] bg-[var(--card)] px-4 shadow-[0_1px_2px_rgba(74,59,46,0.08),0_6px_18px_-8px_rgba(74,59,46,0.25)]"
              aria-hidden="true"
            >
              <span className="flex min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap font-sans text-[clamp(16px,2.4vw,20px)] text-[var(--ink)]">
                <span className={selected ? 'bg-[var(--select)]' : ''}>{text}</span>
                <span className="caret ml-[1px] inline-block h-[1.15em] w-[2px] bg-[var(--ink)]" />
              </span>
              <Mic size={18} strokeWidth={1.6} className="shrink-0 text-[var(--muted)]" />
              <ScanSearch size={18} strokeWidth={1.6} className="shrink-0 text-[var(--muted)]" />
            </div>
          </div>

          <nav data-snap aria-label="Primary" className="mt-5 flex w-full justify-center gap-3 px-4">
            <div className="w-[min(46%,176px)]">
              <TextureButton asChild variant="blue" size="lg" className="block">
                <a href={WORK_URL} data-cursor="Watch a hand grab this page ✋">
                  See my work
                  <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
                </a>
              </TextureButton>
            </div>
            <div className="w-[min(46%,176px)]">
              <TextureButton asChild variant="secondary" size="lg" className="block">
                <a href={RESUME_URL} target="_blank" rel="noopener noreferrer" data-cursor="Opens my resume (PDF)">
                  <FileText size={16} strokeWidth={1.8} aria-hidden="true" />
                  View resume
                </a>
              </TextureButton>
            </div>
          </nav>

          <div className="relative mt-3 min-h-0 w-full flex-1 max-h-[min(58vh,82vw)] [mask-image:linear-gradient(to_bottom,black_72%,transparent)] md:max-h-none md:[mask-image:linear-gradient(to_bottom,black_86%,transparent)]">
            <div data-cursor="Typing my intro, one key at a time" className="absolute inset-0">
              <KeyboardScene ref={kb} onKeyDown={onKeyDown} />
            </div>
          </div>
        </div>

        <TornEdge fill={HERO_TINT} />

        {/* The same work as the Work page, for people who just keep scrolling. */}
        {/* Under the torn edge: plain paper (no grid lines), with squares lit by wandering "ghost" cursors. */}
        <div className="relative isolate bg-[var(--paper)]">
          <PixelGrid follow={false} ghosts={2} />
          <section id="selected-work" aria-labelledby="selected-work-title" className="relative mx-auto max-w-[1080px] px-4 pb-32 pt-[clamp(80px,calc(8vh+40px),136px)] sm:px-6">
            <div className="mb-[clamp(28px,5vw,52px)]">
              <StickerName
                as="h2"
                id="selected-work-title"
                words={SELECTED_WORK}
                label="Selected work"
                layoutClass="flex flex-wrap items-center justify-center gap-x-[clamp(16px,2.6vw,30px)] gap-y-2"
                sizeClass="h-[clamp(40px,6.4vw,64px)]"
                pasteOnView
                enabled={route === 'hero'}
              />
            </div>
            <WorkCards active={route === 'hero'} />
          </section>
        </div>
      </main>
      <Navbar soundOn={soundOn} toggleSound={toggleSound} soundHint={soundOn && !unlocked} onResetLetters={() => stickers.current?.reset()} />
      <PageGrab route={route} sheetRef={sheet} markerRef={grabMark} />
      <CustomCursor />
    </>
  )
}
