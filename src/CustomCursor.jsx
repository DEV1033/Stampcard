import { useEffect, useRef, useState } from 'react'

// Decorative arrow cursor (Figma-style, in the CTA blue) with a coloured chat bubble that types out a line about
// whatever you're hovering. Labels come from `data-cursor` (preferred), else aria-label / title.
// Mouse / trackpad only: touch devices keep their normal behaviour.

const CLICKABLE = 'a, button, [role="button"], [role="tab"], summary, label'
const INTERACTIVE = `${CLICKABLE}, [data-cursor]`

function labelFor(el) {
  const custom = el.closest('[data-cursor]')
  if (custom) return custom.getAttribute('data-cursor') || ''
  const hit = el.closest(INTERACTIVE)
  if (!hit) return ''
  return hit.getAttribute('aria-label') || hit.dataset.cursorTitle || hit.getAttribute('title') || ''
}

export default function CustomCursor() {
  const arrowRef = useRef(null)
  const bubbleRef = useRef(null)
  const [label, setLabel] = useState('')
  const [typed, setTyped] = useState('')
  const [enabled, setEnabled] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    if (!mq.matches) return
    setEnabled(true)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = document.documentElement
    root.classList.add('custom-cursor')

    let x = -100
    let y = -100
    let rx = x
    let ry = y
    let visible = false
    let raf = 0
    let titled = null // element whose native tooltip we've muted

    const arrow = arrowRef.current
    const bubble = bubbleRef.current

    const placeBubble = () => {
      const bw = bubble.offsetWidth
      const bh = bubble.offsetHeight
      // Sit to the lower right of the cursor; flip near the edges.
      let bx = rx + 18
      let by = ry + 22
      bubble.classList.toggle('flip-x', bx + bw > window.innerWidth - 8)
      bubble.classList.toggle('flip-y', by + bh > window.innerHeight - 8)
      if (bx + bw > window.innerWidth - 8) bx = rx - 8 - bw
      if (by + bh > window.innerHeight - 8) by = ry - 8 - bh
      bubble.style.transform = `translate3d(${bx}px, ${by}px, 0)`
    }

    const loop = () => {
      // The bubble trails the arrow just a touch, like a tag on a string.
      const k = reduce ? 1 : 0.45
      rx += (x - rx) * k
      ry += (y - ry) * k
      placeBubble()
      raf = requestAnimationFrame(loop)
    }

    const onMove = (e) => {
      x = e.clientX
      y = e.clientY
      arrow.style.transform = `translate3d(${x}px, ${y}px, 0)`
      if (!visible) {
        visible = true
        rx = x
        ry = y
        root.classList.add('cursor-visible')
      }
    }
    const onOver = (e) => {
      const t = e.target instanceof Element ? e.target : null
      if (!t) return
      // The arrow reacts only over things you can click; hover lines alone don't change it.
      const hit = t.closest(CLICKABLE)
      arrow.classList.toggle('is-link', !!hit && !t.closest('.sticker'))
      arrow.classList.toggle('is-drag', !!t.closest('.sticker'))
      // Mute the browser's own tooltip while our bubble shows.
      const withTitle = t.closest('[title]')
      if (withTitle && withTitle !== titled) {
        if (titled) restoreTitle()
        withTitle.dataset.cursorTitle = withTitle.getAttribute('title')
        withTitle.removeAttribute('title')
        titled = withTitle
      } else if (!withTitle && titled && !titled.contains(t)) restoreTitle()
      setLabel(labelFor(t))
    }
    const restoreTitle = () => {
      if (titled?.dataset.cursorTitle !== undefined) {
        titled.setAttribute('title', titled.dataset.cursorTitle)
        delete titled.dataset.cursorTitle
      }
      titled = null
    }
    const onDown = () => arrow.classList.add('is-down')
    const onUp = () => arrow.classList.remove('is-down')
    const onLeave = (e) => {
      if (e.relatedTarget) return
      visible = false
      root.classList.remove('cursor-visible')
      setLabel('')
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerover', onOver)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    document.addEventListener('pointerout', onLeave)
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      restoreTitle()
      root.classList.remove('custom-cursor', 'cursor-visible')
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointerout', onLeave)
    }
  }, [])

  // Type the bubble text out, a nod to the typing hero.
  useEffect(() => {
    if (!label) {
      setTyped('')
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTyped(label)
      return
    }
    let i = 0
    setTyped('')
    const id = setInterval(() => {
      i += 1
      setTyped(label.slice(0, i))
      if (i >= label.length) clearInterval(id)
    }, 18)
    return () => clearInterval(id)
  }, [label])

  return (
    <div aria-hidden="true" className={enabled ? '' : 'hidden'}>
      <div ref={arrowRef} className="cursor-arrow">
        <svg viewBox="0 0 24 26" width="24" height="26">
          <path d="M2.2 1.6 21 10.4c.9.4.8 1.7-.1 2l-7.4 2.3c-.4.1-.7.4-.8.8l-2.6 7.6c-.3.9-1.6 1-2 .1L1 2.9c-.4-.8.4-1.6 1.2-1.3Z" />
        </svg>
      </div>
      <div ref={bubbleRef} className={`cursor-bubble ${label ? 'is-on' : ''}`}>
        <span>{typed || ' '}</span>
      </div>
    </div>
  )
}
