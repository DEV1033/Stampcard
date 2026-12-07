// Paints the hero page into a canvas ourselves (no DOM-to-image library): background + grid,
// canvases (pixel grid, keyboard), sticker images with their tilt, and the boxes / text / icons
// of anything marked [data-snap]. Deterministic, quick, and never leaves see-through holes.

const isHidden = (el) => {
  const cs = getComputedStyle(el)
  return cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

const COLOR_RE = /(rgba?\([^)]*\)|oklch\([^)]*\)|oklab\([^)]*\)|color\([^)]*\)|#[0-9a-fA-F]{3,8})/g
const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)

function paintBox(ctx, el, r) {
  const cs = getComputedStyle(el)
  const radius = parseFloat(cs.borderTopLeftRadius) || 0
  let fill = transparent(cs.backgroundColor) ? null : cs.backgroundColor
  // Gradients (e.g. the texture buttons): rebuild a vertical gradient from their colours.
  const stops = cs.backgroundImage !== 'none' ? cs.backgroundImage.match(COLOR_RE) : null
  if (stops && stops.length >= 2) {
    const g = ctx.createLinearGradient(0, r.top, 0, r.bottom)
    try {
      g.addColorStop(0, stops[0])
      g.addColorStop(1, stops[stops.length - 1])
      fill = g
    } catch {
      /* colour format the canvas can't parse: keep the flat colour */
    }
  }
  const bw = parseFloat(cs.borderTopWidth) || 0
  if (!fill && !bw) return
  ctx.save()
  if (fill && cs.boxShadow !== 'none') {
    ctx.shadowColor = 'rgba(40, 32, 24, 0.14)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 3
  }
  roundRect(ctx, r.left, r.top, r.width, r.height, radius)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  ctx.shadowColor = 'transparent'
  if (bw && !transparent(cs.borderTopColor)) {
    ctx.lineWidth = bw
    ctx.strokeStyle = cs.borderTopColor
    roundRect(ctx, r.left + bw / 2, r.top + bw / 2, r.width - bw, r.height - bw, radius)
    ctx.stroke()
  }
  ctx.restore()
}

function paintText(ctx, node) {
  const text = node.textContent.replace(/\s+/g, ' ')
  if (!text.trim()) return
  const parent = node.parentElement
  if (!parent || isHidden(parent)) return
  const range = document.createRange()
  range.selectNodeContents(node)
  const r = range.getBoundingClientRect()
  if (!r.width) return
  const cs = getComputedStyle(parent)
  ctx.save()
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  ctx.fillStyle = cs.color
  ctx.textBaseline = 'middle'
  ctx.fillText(text.trim(), r.left, r.top + r.height / 2)
  ctx.restore()
}

function svgImage(svg) {
  const clone = svg.cloneNode(true)
  const cs = getComputedStyle(svg)
  clone.setAttribute('color', cs.color)
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone))
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export async function capturePage(root) {
  const W = window.innerWidth
  const H = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  // Page background + the 40px grid (aligned like `background-position: center top`).
  const rootCs = getComputedStyle(root)
  ctx.fillStyle = transparent(rootCs.backgroundColor) ? '#ffffff' : rootCs.backgroundColor
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = rootCs.getPropertyValue('--grid').trim() || 'rgba(74, 59, 46, 0.09)'
  const ox = ((((W - 40) / 2) % 40) + 40) % 40
  for (let x = ox; x < W; x += 40) ctx.fillRect(Math.round(x), 0, 1, H)
  const oy = ((root.getBoundingClientRect().top % 40) + 40) % 40 // page may be scrolled
  for (let y = oy; y < H; y += 40) ctx.fillRect(0, Math.round(y), W, 1)

  // Icons load asynchronously; collect them first so painting stays in DOM order.
  const snapRoots = [...root.querySelectorAll('[data-snap]')]
  const icons = new Map()
  await Promise.all(
    snapRoots.flatMap((s) => [...s.querySelectorAll('svg')]).map(async (svg) => icons.set(svg, await svgImage(svg)))
  )

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const inSnap = snapRoots.some((s) => s.contains(node))
    if (node.nodeType === Node.TEXT_NODE) {
      if (inSnap) paintText(ctx, node)
      node = walker.nextNode()
      continue
    }
    const el = node
    if (isHidden(el)) {
      // Skip the whole hidden subtree.
      let next = walker.nextSibling()
      while (!next && walker.parentNode()) next = walker.nextSibling()
      node = next
      continue
    }
    const r = el.getBoundingClientRect()
    if (r.width && r.height) {
      if (el.tagName === 'CANVAS') {
        try {
          ctx.drawImage(el, r.left, r.top, r.width, r.height)
        } catch {
          /* unreadable canvas: skip */
        }
      } else if (el.tagName === 'IMG' && el.complete && el.naturalWidth) {
        // Stickers: rotation/scale keep the box centre, so the transformed bounding box's centre
        // minus the CSS translation is the layout centre. Draw there, then apply the transform.
        const t = getComputedStyle(el).transform
        const m = new DOMMatrixReadOnly(t === 'none' ? undefined : t)
        const box = { left: r.left + r.width / 2 - m.e, top: r.top + r.height / 2 - m.f, width: 0, height: 0 }
        ctx.save()
        ctx.shadowColor = 'rgba(52, 57, 64, 0.18)'
        ctx.shadowBlur = 3
        ctx.shadowOffsetX = 1
        ctx.shadowOffsetY = 2
        ctx.translate(box.left + box.width / 2, box.top + box.height / 2)
        ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f)
        ctx.drawImage(el, -el.offsetWidth / 2, -el.offsetHeight / 2, el.offsetWidth, el.offsetHeight)
        ctx.restore()
      } else if (el.tagName === 'svg' || el instanceof SVGSVGElement) {
        const img = icons.get(el)
        if (img) ctx.drawImage(img, r.left, r.top, r.width, r.height)
        let next = walker.nextSibling()
        while (!next && walker.parentNode()) next = walker.nextSibling()
        node = next
        continue
      } else if (inSnap) {
        paintBox(ctx, el, r)
      }
    }
    node = walker.nextNode()
  }
  return canvas
}
