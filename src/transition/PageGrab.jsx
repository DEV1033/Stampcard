import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { capturePage } from './capturePage.js'
import * as THREE from 'three'
import { GrabHand, lerp } from './GrabHand.js'

const clamp01 = (x) => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Page sheet pose for pull progress q (0 = lying flat, 1 = pulled off the top of the screen).
function applySheet(sheet, q) {
  if (q <= 0) {
    // At rest the sheet must have no transform (it would break `position: fixed` inside it).
    sheet.style.transform = ''
    sheet.style.boxShadow = ''
    return 0
  }
  const lift = smooth(0, 0.3, q)
  const travel = easeInOut(clamp01((q - 0.12) / 0.88))
  const rx = -16 * lift * (1 - 0.5 * smooth(0.6, 1, q))
  const ty = -travel * window.innerHeight * 1.25
  sheet.style.transformOrigin = '50% 100%'
  sheet.style.transform = `perspective(1600px) translateY(${ty}px) rotateX(${rx}deg) rotateZ(${-2.5 * travel}deg) scale(${1 + 0.015 * lift})`
  sheet.style.boxShadow = `0 ${28 * lift}px ${80 * lift}px rgba(40, 32, 24, ${0.28 * lift})`
  return lift
}

// Animates `from → to` over `ms`, calling step(t, eased t). Resolves when done (or when cancelled).
function tween(ms, step, token) {
  return new Promise((resolve) => {
    const t0 = performance.now()
    const frame = (now) => {
      if (token.cancelled) return resolve(false)
      const t = Math.min(1, (now - t0) / ms)
      step(t)
      if (t < 1) requestAnimationFrame(frame)
      else resolve(true)
    }
    requestAnimationFrame(frame)
  })
}

// Plays the "hand grabs the page" transition whenever `route` changes:
// hero → work: the hand pinches the top edge and pulls the page away, revealing Work beneath.
// work → hero: the hand brings the page back down, lays it flat and lets go.
export default function PageGrab({ route, sheetRef, markerRef }) {
  const canvasRef = useRef(null)
  const handRef = useRef(null)
  const shownRoute = useRef(null)
  const token = useRef({ cancelled: false })
  const snapRef = useRef(null) // last snapshot of the hero page (reused for the way back)

  useEffect(() => {
    try {
      handRef.current = new GrabHand(canvasRef.current)
    } catch {
      handRef.current = null // no WebGL: the page still moves, just without a hand
    }
    const onResize = () => handRef.current?.resize()
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      handRef.current?.dispose()
      handRef.current = null
    }
  }, [])

  useEffect(() => {
    const sheet = sheetRef.current
    if (!sheet) return
    const setResting = (r) => {
      const away = r === 'work'
      sheet.toggleAttribute('inert', away)
      sheet.setAttribute('aria-hidden', away ? 'true' : 'false')
      sheet.style.visibility = away ? 'hidden' : ''
    }

    // First render: just place the page, no animation.
    if (shownRoute.current === null) {
      shownRoute.current = route
      applySheet(sheet, 0)
      setResting(route)
      return
    }
    if (shownRoute.current === route) return
    const toWork = route === 'work'
    shownRoute.current = route
    token.current.cancelled = true
    const tk = (token.current = { cancelled: false })

    sheet.style.visibility = ''
    sheet.setAttribute('inert', '')

    if (reducedMotion()) {
      sheet.style.transition = 'opacity 250ms ease'
      sheet.style.opacity = toWork ? '0' : '1'
      applySheet(sheet, 0)
      setTimeout(() => {
        if (tk.cancelled) return
        sheet.style.transition = ''
        sheet.style.opacity = ''
        setResting(route)
      }, 260)
      return
    }

    const hand = handRef.current
    // Picture of the hero page, painted onto the 3D paper.
    const snapshot = async () => {
      // A hidden page paints nothing, so show it (practically invisible) just while capturing.
      const prev = { visibility: sheet.style.visibility, opacity: sheet.style.opacity }
      sheet.style.visibility = 'visible'
      if (!toWork) sheet.style.opacity = '0.001'
      try {
        return (snapRef.current = await capturePage(sheet))
      } finally {
        sheet.style.visibility = prev.visibility
        sheet.style.opacity = prev.opacity
      }
    }
    const snapReady = toWork || !snapRef.current ? snapshot().catch(() => null) : Promise.resolve(snapRef.current)

    const run = async () => {
      // Wait briefly for the hand model if it's still loading.
      if (hand) await Promise.race([hand.ready, new Promise((r) => setTimeout(r, 1500))])
      const useHand = hand && hand.model && !hand.failed
      const W = window.innerWidth
      const H = window.innerHeight
      const gripY = Math.min(34, H * 0.04)
      const g0 = { x: W / 2, y: gripY } // top-centre of the page
      const fist = { x: W * 0.5, y: H * 0.3 } // where the ball ends up
      const offTop = -H * 0.6
      const pose = (x, y, z, g, pitch) => {
        if (!useHand) return
        hand.setGrip(g)
        hand.place(x, y, z, pitch, -0.08)
      }
      const draw = () => useHand && hand.render()
      const C = new THREE.Vector3()
      const paper = useHand ? hand.sheet : null
      const R = useHand ? hand.ballRadius() : 0
      if (useHand) hand.show(true)

      // Crumple timeline shared by both directions: c = 0 flat page, 1 ball in the fist.
      const crumpleFrame = (c) => {
        const e = c * c * (3 - 2 * c)
        const x = lerp(g0.x, fist.x, e)
        const y = lerp(g0.y, fist.y, e)
        const z = lerp(14, 70 + R * 1.3, e)
        pose(x, y, z, 1, 0.62 - 0.2 * e)
        hand.ballCentre(x, y, z, C)
        paper.update(c, C, R, c * 1.3)
        draw()
      }
      const carryFrame = (k) => {
        const x = lerp(fist.x, W * 0.66, k)
        const y = lerp(fist.y, offTop, k)
        const z = lerp(70 + R * 1.3, 260, k)
        pose(x, y, z, 1, 0.42 - 0.15 * k)
        hand.ballCentre(x, y, z, C)
        paper.update(1, C, R, 1.3 + k * 2.2)
        draw()
      }

      if (toWork) {
        // A: reach down to the top edge, fingers open (the snapshot is taken meanwhile).
        await tween(620, (t) => {
          const e = 1 - Math.pow(1 - t, 3)
          pose(lerp(W * 0.62, g0.x, e), lerp(offTop, g0.y, e), lerp(320, 46, e), 0, 0.62)
          draw()
        }, tk)
        // B: press down and pinch.
        await tween(240, (t) => {
          pose(g0.x, g0.y, lerp(46, 14, t), smooth(0.2, 1, t), 0.62)
          draw()
        }, tk)
        const snap = useHand ? await Promise.race([snapReady, new Promise((r) => setTimeout(() => r(null), 1200))]) : null
        if (tk.cancelled) return
        if (snap) {
          // Swap the real page for the paper copy, then crumple it into a ball and carry it off.
          paper.build(snap, W, H)
          paper.show(true)
          crumpleFrame(0)
          sheet.style.visibility = 'hidden'
          await tween(1000, crumpleFrame, tk)
          await tween(620, (t) => carryFrame(t * t), tk)
          paper.show(false)
        } else {
          // Fallback (no snapshot): pull the page away instead.
          await tween(1150, (t) => {
            const lift = applySheet(sheet, t)
            const r = markerRef.current.getBoundingClientRect()
            pose(r.left, r.top + gripY, 14 + 190 * lift, 1, 0.62 - 0.22 * lift)
            draw()
          }, tk)
          applySheet(sheet, 0)
        }
      } else {
        const snap = useHand ? await Promise.race([snapReady, new Promise((r) => setTimeout(() => r(null), 1500))]) : null
        if (tk.cancelled) return
        if (snap) {
          // Bring the ball back, smooth it out flat, then swap the real page back in.
          sheet.style.visibility = 'hidden'
          paper.build(snap, W, H)
          paper.show(true)
          await tween(620, (t) => carryFrame((1 - t) * (1 - t)), tk) // mirror of the exit: slows as it arrives
          await tween(1000, (t) => crumpleFrame(1 - t), tk)
          sheet.style.visibility = ''
          paper.show(false)
          draw()
        } else {
          sheet.style.visibility = ''
        }
        // Let go, then the hand leaves.
        await tween(240, (t) => {
          pose(g0.x, g0.y, lerp(14, 46, t), 1 - smooth(0, 0.8, t), 0.62)
          draw()
        }, tk)
        await tween(560, (t) => {
          const e = t * t
          pose(lerp(g0.x, W * 0.62, e), lerp(g0.y, offTop, e), lerp(46, 320, e), 0, 0.62)
          draw()
        }, tk)
      }
      if (tk.cancelled) return
      if (useHand) hand.show(false)
      setResting(route)
    }
    run()
  }, [route, sheetRef, markerRef])

  return createPortal(<canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] block h-full w-full" />, document.body)
}
