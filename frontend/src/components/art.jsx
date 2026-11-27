/** Original soft-3D SVG illustrations. Decorative only. */
import { useId } from 'react'

function Svg({ children, className, box = '0 0 200 170' }) {
  const id = useId().replace(/:/g, '')
  const stops = { green: ['#5DB08E', '#174C3C'], cream: ['#FFFFFF', '#E8E1D0'], coral: ['#FFA98F', '#D9604C'], gold: ['#FFE08A', '#E9A52F'], brown: ['#B96B45', '#74361F'], leaf: ['#9BD8A8', '#3E8E5E'] }
  const g = (n) => `url(#${id}${n})`
  return (
    <svg viewBox={box} className={className} aria-hidden="true">
      <defs>{Object.entries(stops).map(([n, [a, b]]) => (
        <radialGradient key={n} id={id + n} cx="35%" cy="25%" r="85%"><stop stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient>
      ))}</defs>
      {children(g)}
    </svg>
  )
}
const Shadow = ({ cx = 100, cy = 154, rx = 70 }) => <ellipse cx={cx} cy={cy} rx={rx} ry="9" fill="#174C3C" opacity=".13" />

export const Bowl = (p) => (
  <Svg {...p}>{(g) => <>
    <Shadow />
    <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".9"><path d="M76 44c-12-12 10-18 0-32" /><path d="M105 38c-12-12 10-18 0-32" /><path d="M134 44c-12-12 10-18 0-32" /></g>
    <path d="M28 84h144c0 42-30 68-72 68S28 126 28 84Z" fill={g('green')} />
    <ellipse cx="100" cy="84" rx="72" ry="23" fill={g('cream')} />
    <circle cx="75" cy="76" r="21" fill={g('brown')} /><circle cx="110" cy="70" r="24" fill={g('coral')} /><circle cx="137" cy="82" r="15" fill={g('gold')} />
    <path d="M94 60c8-22 28-24 38-20-4 16-18 24-38 20Z" fill={g('leaf')} />
    <path d="M44 106c6 20 20 30 34 34" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".3" />
  </>}</Svg>
)
export const Pot = (p) => (
  <Svg {...p}>{(g) => <>
    <Shadow />
    <rect x="14" y="84" width="34" height="16" rx="8" fill={g('green')} /><rect x="152" y="84" width="34" height="16" rx="8" fill={g('green')} />
    <path d="M36 74h128v52a26 26 0 0 1-26 26H62a26 26 0 0 1-26-26Z" fill={g('coral')} />
    <ellipse cx="100" cy="68" rx="70" ry="17" fill={g('cream')} />
    <path d="M44 64c8-34 104-34 112 0Z" fill={g('green')} /><circle cx="100" cy="35" r="11" fill={g('gold')} />
    <path d="M52 90v34" stroke="#fff" strokeWidth="7" strokeLinecap="round" opacity=".4" />
  </>}</Svg>
)
export const Stall = (p) => (
  <Svg {...p}>{(g) => <>
    <Shadow />
    <rect x="40" y="66" width="120" height="86" rx="12" fill={g('cream')} />
    <rect x="86" y="100" width="32" height="52" rx="8" fill={g('green')} />
    <rect x="52" y="94" width="26" height="26" rx="6" fill={g('gold')} /><rect x="126" y="94" width="24" height="26" rx="6" fill={g('gold')} />
    <path d="M44 36h112l16 32H28Z" fill={g('coral')} />
    {[28, 64, 100, 136].map((x, i) => <path key={x} d={`M${x} 67h36a18 16 0 0 1-36 0Z`} fill={g(i % 2 ? 'cream' : 'coral')} />)}
  </>}</Svg>
)
export const Chart = (p) => (
  <Svg {...p}>{(g) => <>
    <Shadow />
    <rect x="42" y="94" width="30" height="58" rx="12" fill={g('gold')} /><rect x="86" y="68" width="30" height="84" rx="12" fill={g('coral')} /><rect x="130" y="40" width="30" height="112" rx="12" fill={g('green')} />
    <path d="M38 72 96 36l24 12 40-32" fill="none" stroke="#174C3C" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="160" cy="16" r="10" fill={g('leaf')} />
  </>}</Svg>
)
