// Torn-paper bottom edge: the hero "sheet" ripped along the bottom, casting a soft shadow
// onto the work section. The rag is generated once (deterministic) so it never changes.

const W = 1600 // viewBox width; stretched to the page width
const H = 44

function tornPath() {
  let seed = 7
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const pts = []
  let y = 22
  for (let x = 0; x <= W; x += 6 + rand() * 7) {
    // slow wander + small jagged fibres
    y += (rand() - 0.5) * 5
    y = Math.max(10, Math.min(30, y + (22 - y) * 0.05))
    const wave = Math.sin(x / 140) * 5 + Math.sin(x / 47 + 1.3) * 2
    pts.push([x, y + wave + (rand() < 0.18 ? rand() * 5 : 0)])
  }
  pts.push([W, pts[pts.length - 1][1]])
  return `M0 0 L${W} 0 L${W} ${pts[pts.length - 1][1].toFixed(1)} ` + pts.reverse().map(([x, py]) => `L${x.toFixed(1)} ${py.toFixed(1)}`).join(' ') + ' Z'
}
const D = tornPath()

export default function TornEdge({ fill }) {
  return (
    <div aria-hidden="true" className="pointer-events-none relative z-[1] h-0">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 block h-[clamp(26px,3vw,44px)] w-full">
        <defs>
          <filter id="torn-blur" x="-2%" y="-60%" width="104%" height="220%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>
          {/* only below the tear: the hero's own area must not darken */}
          <mask id="torn-below">
            <rect width={W} height={H} fill="white" />
            <path d={D} fill="black" />
          </mask>
        </defs>
        <g mask="url(#torn-below)">
          <path d={D} transform="translate(0 3)" fill="rgba(40, 32, 24, 0.16)" filter="url(#torn-blur)" />
          <path d={D} transform="translate(0 1)" fill="rgba(40, 32, 24, 0.07)" />
        </g>
        <path d={D} fill={fill} />
      </svg>
    </div>
  )
}
