// A heading spelled with the ransom-letter sticker tiles (static: no paste or drag).
// `words` is a list of words, each a list of { l: letter, r: tilt°, y: offset px, s?: scale }.

export const SELECTED_WORK = [
  [
    { l: 'S', r: -4, y: 2 },
    { l: 'E', r: 3, y: -3 },
    { l: 'L', r: -2, y: 3 },
    { l: 'E', r: 4, y: -1, s: 0.94 },
    { l: 'C', r: -3, y: 2 },
    { l: 'T', r: 2, y: -3 },
    { l: 'E', r: -5, y: 1, s: 1.05 },
    { l: 'D', r: 3, y: -2 },
  ],
  [
    { l: 'W', r: -2, y: 2 },
    { l: 'O', r: 4, y: -3 },
    { l: 'R', r: -3, y: 1 },
    { l: 'K', r: 2, y: 3 },
  ],
]

export default function StickerWord({ words, label, id, as: Tag = 'h2', className = '', sizeClass = 'h-[clamp(40px,6.4vw,64px)]' }) {
  return (
    <Tag id={id} className={`flex flex-wrap items-center justify-center gap-x-[clamp(16px,2.6vw,30px)] gap-y-2 ${className}`}>
      <span className="sr-only">{label}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden="true" className="flex items-center">
          {word.map((t, i) => (
            <img
              key={i}
              src={`/letters/${t.l}.svg`}
              alt=""
              draggable="false"
              className={`tile -mx-[0.5%] block w-auto select-none ${sizeClass}`}
              style={{ transform: `translateY(${t.y}px) rotate(${t.r}deg) scale(${t.s ?? 1})` }}
            />
          ))}
        </span>
      ))}
    </Tag>
  )
}
