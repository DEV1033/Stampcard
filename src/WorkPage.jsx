import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import PixelGrid from './PixelGrid.jsx'
import StickerName from './sticker/StickerName.jsx'
import { SELECTED_WORK } from './sticker/StickerWord.jsx'

// Work page: Dev's case studies as cards, revealed when the hand crumples the hero away.
// Content comes from the existing portfolio (devchaudhary.com). Media lives in public/work/.

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Muted looping video that only loads/plays while it's on screen and the Work page is showing.
function LazyVideo({ src, poster, active }) {
  const ref = useRef(null)
  useEffect(() => {
    const v = ref.current
    if (!v || !active || reducedMotion()) {
      v?.pause()
      return
    }
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.25 })
    io.observe(v)
    return () => {
      io.disconnect()
      v.pause()
    }
  }, [active])
  return <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none" aria-hidden="true" className="h-full w-full object-cover" />
}

const WORKS = [
  {
    id: 'trustyy',
    title: 'Trustyy',
    meta: 'Shopify app revamp · UI/UX Designer · 1 month',
    video: '/work/trustyy.mp4',
    poster: '/work/trustyy-poster.jpg',
    body: "I redesigned Trustyy Reviews from the user's point of view. Not just a UI makeover: a month spent rethinking the experience, simplifying flows and removing friction.",
    stats: [
      { value: '497', label: 'merchants (from 390)' },
      { value: '260', label: 'installs in July' },
      { value: '+22%', label: 'merchant growth' },
    ],
    tags: ['Shopify App', 'UI/UX Design'],
  },
  {
    id: 'goodex',
    title: 'Goodex',
    meta: 'AI-powered candidate search · Goodspace AI',
    video: '/work/goodex.mp4',
    poster: '/work/goodex-poster.webp',
    body: 'Helping recruiters discover the right talent, faster. Describe who you need in one sentence; role, experience, location and skills are detected as filters you can review before searching.',
    points: ['Natural-language search', 'Auto-detected filters', 'Scannable candidate cards'],
    tags: ['Internal Tool', 'Early Stage Startup', '0 → 1'],
  },
]

function WorkCard({ work, active }) {
  return (
    <article data-cursor={`${work.title}: ${work.meta}`} className="group overflow-hidden rounded-[24px] border border-[var(--line-soft)] bg-[var(--card)] shadow-[0_1px_2px_rgba(40,32,24,0.05),0_22px_48px_-30px_rgba(40,32,24,0.5)] transition-shadow duration-300 hover:shadow-[0_1px_2px_rgba(40,32,24,0.06),0_28px_60px_-28px_rgba(40,32,24,0.55)] flex h-full flex-col">
      <div className="p-2.5 pb-0">
        <div className="aspect-video overflow-hidden rounded-[16px] bg-[#ece8e2]">
          <div className="h-full w-full transition-transform duration-700 group-hover:scale-[1.025]">
            <LazyVideo src={work.video} poster={work.poster} active={active} />
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--muted)]">{work.meta}</p>
        <h3 className="mt-2 text-[clamp(24px,2.4vw,30px)] font-semibold tracking-tight text-[var(--ink)]">{work.title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{work.body}</p>

        {work.stats && (
          <dl className="mt-5 grid grid-cols-3 gap-2">
            {work.stats.map((s) => (
              <div key={s.label} className="rounded-[14px] border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2.5">
                <dt className="sr-only">{s.label}</dt>
                <dd>
                  <span className="block text-[22px] font-semibold leading-none tracking-tight text-[var(--ink)]">{s.value}</span>
                  <span className="mt-1 block text-[12px] leading-tight text-[var(--muted)]">{s.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}

        {work.points && (
          <ul className="mt-5 space-y-2">
            {work.points.map((p) => (
              <li key={p} className="flex items-center gap-2.5 text-[14px] text-[var(--ink)]">
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563eb]" />
                {p}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-wrap gap-1.5 pt-5">
          {work.tags.map((t) => (
            <span key={t} className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[12px] font-medium text-blue-700">
              {t}
            </span>
          ))}
        </div>
      </div>
    </article>
  )
}

// The case-study cards, shared by the Work page and the section under the hero.
export function WorkCards({ active }) {
  return (
    <div className="grid gap-[clamp(20px,3vw,36px)] md:grid-cols-2">
      {WORKS.map((w) => (
        <WorkCard key={w.id} work={w} active={active} />
      ))}
    </div>
  )
}

export default function WorkPage({ active }) {
  return (
    <section
      aria-label="Work"
      aria-hidden={!active}
      inert={active ? undefined : ''}
      className="paper fixed inset-0 z-0 overflow-y-auto overscroll-contain [background-attachment:local]"
    >
      <div className="relative isolate min-h-full">
        {active && <PixelGrid follow={false} ghosts={2} />}
        <div className="mx-auto max-w-[1080px] px-4 pb-32 pt-[clamp(28px,7vh,72px)] sm:px-6">
          <header className="mb-[clamp(28px,5vw,52px)]">
            <a
              href="#"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line-soft)] bg-[var(--card)] px-4 py-2 text-[14px] text-[var(--ink)] shadow-sm transition-colors hover:bg-[var(--chip)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]"
            >
              <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
              Back to the start
            </a>
            <div className="mt-[clamp(20px,4vw,40px)]">
              <StickerName
                as="h2"
                words={SELECTED_WORK}
                label="Selected work"
                layoutClass="flex flex-wrap items-center justify-center gap-x-[clamp(16px,2.6vw,30px)] gap-y-2"
                sizeClass="h-[clamp(40px,6.4vw,64px)]"
                pasteOnView
                enabled={active}
              />
            </div>
          </header>

          <WorkCards active={active} />
        </div>
      </div>
    </section>
  )
}
