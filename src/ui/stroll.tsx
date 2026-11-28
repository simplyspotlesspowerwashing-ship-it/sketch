// The cast out and about in the town scene on the home screen: full-body cartoon figures with jointed limbs,
// walking in two depth lanes (smaller and higher at the back), turning at the edges, each with their own gait.
// Drawn facing right with the feet at (0, 0); all motion is CSS (see .stroll in styles.css) and stops for reduced motion.
import type { ComponentChildren } from 'preact';

const INK = '#29231F';
const L = { stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' as const, 'stroke-linecap': 'round' as const };
type Mood = 'happy' | 'sad';

/** Soft light from the top left and shade underneath, so the flat shapes read as round. */
const Shine = ({ cx, cy, rx, ry }: { cx: number; cy: number; rx: number; ry: number }) => (
  <>
    <ellipse cx={cx - rx * 0.3} cy={cy - ry * 0.35} rx={rx * 0.45} ry={ry * 0.3} fill="#fff" opacity=".28" />
    <path d={`M${cx - rx} ${cy} a${rx} ${ry} 0 0 0 ${rx * 2} 0`} fill={INK} opacity=".1" />
  </>
);
const eyes = (m: Mood, x: number, y: number, gap = 0) => m === 'happy'
  ? <path d={`M${x - 2.5} ${y} q2.5 -3 5 0${gap ? ` M${x - 2.5 - gap} ${y} q2.5 -3 5 0` : ''}`} fill="none" {...L} stroke-width="1.6" />
  : <>{gap ? <circle cx={x - gap} cy={y} r="1.5" fill={INK} /> : null}<circle cx={x} cy={y} r="1.5" fill={INK} /><path d={`M${x - 3} ${y - 4} l5 1.5`} {...L} stroke-width="1.4" fill="none" /></>;
const smile = (m: Mood, x: number, y: number, w = 5) => <path d={m === 'happy' ? `M${x - w / 2} ${y} q${w / 2} ${w * 0.6} ${w} 0` : `M${x - w / 2} ${y + 2} q${w / 2} ${-w * 0.45} ${w} 0`} fill="none" {...L} stroke-width="1.6" />;
const leg = (cls: string, x: number, top: number, len: number, color: string, foot: string) => (
  <g class={`leg ${cls}`}><path d={`M${x} ${top} v${len}`} stroke={INK} stroke-width="6" stroke-linecap="round" /><path d={`M${x} ${top} v${len}`} stroke={color} stroke-width="3.4" stroke-linecap="round" /><ellipse cx={x + 3} cy={top + len + 1} rx="5" ry="2.6" fill={foot} {...L} stroke-width="1.6" /></g>
);
const arm = (cls: string, x: number, top: number, len: number, color: string, hand: string) => (
  <g class={`arm ${cls}`}><path d={`M${x} ${top} q2 ${len / 2} 1 ${len}`} stroke={INK} stroke-width="5.4" stroke-linecap="round" fill="none" /><path d={`M${x} ${top} q2 ${len / 2} 1 ${len}`} stroke={color} stroke-width="3" stroke-linecap="round" fill="none" /><circle cx={x + 1} cy={top + len + 1} r="2.6" fill={hand} {...L} stroke-width="1.4" /></g>
);

const RANDY = (m: Mood) => (
  <>
    <g class="tail"><path d="M-9 -22 q-14 2 -16 -10 q8 2 12 6z" fill="#8C8577" {...L} /><path d="M-19 -26 l4 4 M-23 -31 l5 3" stroke="#3A322C" stroke-width="2.4" stroke-linecap="round" /></g>
    {leg('b', -3, -16, 14, '#5E5648', '#3A322C')}
    {arm('b', -6, -36, 15, '#B58D55', '#8C8577')}
    <path d="M-10 -40 q10 -6 20 0 l3 26 q-13 5 -26 0z" fill="#C8A26A" {...L} /><Shine cx={0} cy={-27} rx={11} ry={13} />
    <path d="M0 -40 v26" stroke={INK} stroke-width="1.4" /><circle cx="3" cy="-30" r="1.2" fill={INK} /><circle cx="3" cy="-23" r="1.2" fill={INK} />
    {leg('f', 3, -16, 14, '#6B6252', '#3A322C')}
    {arm('f', 6, -36, 15, '#C8A26A', '#8C8577')}
    <g class="head">
      <path d="M-6 -57 l-2 -7 l6 3z M8 -57 l2 -7 l-6 3z" fill="#8C8577" {...L} stroke-width="1.6" />
      <ellipse cx="2" cy="-49" rx="11" ry="9" fill="#B8B1A4" {...L} /><Shine cx={2} cy={-49} rx={11} ry={9} />
      <path d="M-6 -50 q5 -5 9 0 q-2 4 -7 3z M5 -50 q5 -5 9 0 q-2 4 -7 3z" fill="#3A322C" />
      <circle cx="1" cy="-49.5" r="1.4" fill="#fff" /><circle cx="10" cy="-49.5" r="1.4" fill="#fff" />
      <ellipse cx="13" cy="-45" rx="2.4" ry="1.8" fill={INK} />
      {smile(m, 8, -42, 5)}
      <path d="M-10 -56 q12 -6 24 0 l-1 3 q-11 -5 -22 0z" fill="#6B5B4B" {...L} stroke-width="1.6" /><path d="M-6 -57 q7 -10 15 0z" fill="#6B5B4B" {...L} stroke-width="1.6" />
    </g>
  </>
);

const GERALD = (m: Mood) => (
  <>
    {leg('b', -3, -10, 9, '#E8943A', '#E8943A')}
    <g class="waddle">
      <path d="M-15 -18 q-6 -4 -2 -9 q4 2 6 6z" fill="#fff" {...L} />
      <ellipse cx="0" cy="-18" rx="14" ry="10" fill="#fff" {...L} /><Shine cx={0} cy={-18} rx={14} ry={10} />
      <path class="wing" d="M-8 -20 q8 -8 16 0 q-8 6 -16 0z" fill="#ECE7DD" {...L} stroke-width="1.6" />
      <g class="head">
        <path d="M6 -24 q-2 -12 4 -22" stroke={INK} stroke-width="9" stroke-linecap="round" fill="none" /><path d="M6 -24 q-2 -12 4 -22" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" />
        <circle cx="11" cy="-48" r="7" fill="#fff" {...L} />
        <path d="M16 -49 l10 2 l-10 3z" fill="#E8943A" {...L} stroke-width="1.6" />
        {m === 'happy' ? <path d="M9 -50 q2 -3 4 0" fill="none" {...L} stroke-width="1.5" /> : <><circle cx="11" cy="-50" r="1.5" fill={INK} /><path d="M8 -54 l5 2" {...L} stroke-width="1.4" /></>}
        <path d="M4 -52 q7 -7 14 0 l-1 -4 q-6 -5 -12 0z" fill="#3B6FB6" {...L} stroke-width="1.6" />
        <rect x="5" y="-32" width="10" height="3" rx="1" fill="#C23B3B" {...L} stroke-width="1.2" />
      </g>
    </g>
    {leg('f', 3, -10, 9, '#F2A04A', '#F2A04A')}
  </>
);

const PIP = (m: Mood) => (
  <>
    <g class="tail"><path d="M-9 -14 q-12 4 -15 -6 q6 0 8 -4 l2 6z" fill="#6DA65A" {...L} /></g>
    <g class="wings"><path d="M-6 -28 q-14 -10 -10 -22 q6 8 14 10z" fill="#4E8A4C" {...L} /></g>
    {leg('b', -3, -12, 10, '#5E9450', '#5E9450')}
    {arm('b', -6, -26, 9, '#B84A3E', '#7FB069')}
    <ellipse cx="0" cy="-20" rx="11" ry="11" fill="#7FB069" {...L} />
    <path d="M-11 -20 a11 11 0 0 0 22 0 l-1 -4 q-10 5 -20 0z" fill="#B84A3E" {...L} stroke-width="1.6" /><Shine cx={0} cy={-20} rx={11} ry={11} />
    {leg('f', 3, -12, 10, '#6DA65A', '#6DA65A')}
    {arm('f', 6, -26, 9, '#C9574A', '#7FB069')}
    <g class="head">
      <path d="M-3 -46 l-2 -7 l6 4z M7 -46 l2 -7 l-6 4z" fill="#E8D9A0" {...L} stroke-width="1.6" />
      <ellipse cx="3" cy="-38" rx="11" ry="10" fill="#7FB069" {...L} /><Shine cx={3} cy={-38} rx={11} ry={10} />
      <ellipse cx="11" cy="-35" rx="5" ry="4" fill="#A6CC8C" {...L} stroke-width="1.6" /><circle cx="13" cy="-36" r=".9" fill={INK} />
      {eyes(m, 6, -41, 5)}
      {smile(m, 6, -32, 4)}
    </g>
    <g class="puff"><circle cx="18" cy="-40" r="3" fill="#D9D3C8" {...L} stroke-width="1.2" /></g>
  </>
);

const BOUNCE = (m: Mood) => (
  <>
    {leg('b', -4, -10, 9, '#3F8F5A', '#fff')}
    {leg('f', 4, -10, 9, '#3F8F5A', '#fff')}
    <g class="ball">
      <circle cx="0" cy="-22" r="13" fill="#fff" {...L} />
      <path d="M0 -35 q-8 13 0 26 q-13 -2 -13 -13 q0 -11 13 -13z" fill="#D9453B" />
      <path d="M0 -35 q8 13 0 26 q13 -2 13 -13 q0 -11 -13 -13z" fill="#3B6FB6" />
      <path d="M0 -35 q-2.5 13 0 26 q2.5 -13 0 -26z" fill="#F2C230" />
      <circle cx="0" cy="-22" r="13" fill="none" {...L} /><Shine cx={0} cy={-22} rx={13} ry={13} />
      <path d="M-12 -28 q12 -6 24 0" fill="none" stroke="#fff" stroke-width="3.2" /><path d="M-12 -28 q12 -6 24 0" fill="none" stroke="#C23B3B" stroke-width="1.8" />
      <circle cx="-3" cy="-21" r="3" fill="#fff" {...L} stroke-width="1.2" /><circle cx="5" cy="-21" r="3" fill="#fff" {...L} stroke-width="1.2" />
      {m === 'happy' ? <><circle cx="-2.5" cy="-21" r="1.3" fill={INK} /><circle cx="5.5" cy="-21" r="1.3" fill={INK} /></> : <><circle cx="-3" cy="-20" r="1.3" fill={INK} /><circle cx="5" cy="-20" r="1.3" fill={INK} /><path d="M-6 -25 l5 1.5 M8 -25 l-5 1.5" {...L} stroke-width="1.3" /></>}
      {smile(m, 1, -15, 6)}
    </g>
  </>
);

const CLOUDIA = (m: Mood) => (
  <>
    {m === 'sad' && <g class="rain"><path d="M-6 -20 l-1 4 M2 -18 l-1 4 M10 -20 l-1 4" stroke="#6FA8DC" stroke-width="1.8" stroke-linecap="round" /></g>}
    <g class="cloudbody">
      <path d="M-14 -24 q-8 0 -7 -7 q1 -6 8 -5 q0 -10 10 -10 q5 -7 13 -3 q8 -1 9 8 q8 1 6 10 q-1 7 -9 7z" fill="#EEF2F6" {...L} />
      <Shine cx={0} cy={-32} rx={14} ry={9} />
      <path d="M-5 -36 l-1 -2 M-2 -37 l-.5 -2 M7 -37 l.5 -2 M10 -36 l1 -2" stroke={INK} stroke-width="1" stroke-linecap="round" />
      {eyes(m, 6, -31, 9)}
      <circle cx="-6" cy="-28" r="1.8" fill="#F2B8C6" opacity=".8" /><circle cx="9" cy="-28" r="1.8" fill="#F2B8C6" opacity=".8" />
      {smile(m, 1.5, -27, 4)}
      <path d="M14 -28 l5 4" {...L} stroke-width="1.6" /><rect x="17" y="-26" width="4" height="6" rx="2" fill={INK} transform="rotate(-30 19 -23)" />
    </g>
  </>
);

/** Who walks where: lane (back is higher, smaller and slower), how long a lap takes, and where in the lap they start. */
const CAST: { who: string; body: (m: Mood) => ComponentChildren; lane: 'back' | 'front'; lap: number; start: number; gait: string }[] = [
  { who: 'gerald', body: GERALD, lane: 'back', lap: 30, start: 0.15, gait: 'waddle' },
  { who: 'cloudia', body: CLOUDIA, lane: 'back', lap: 38, start: 0.6, gait: 'float' },
  { who: 'randy', body: RANDY, lane: 'front', lap: 26, start: 0.05, gait: 'walk' },
  { who: 'pip', body: PIP, lane: 'front', lap: 22, start: 0.45, gait: 'trot' },
  { who: 'bounce', body: BOUNCE, lane: 'front', lap: 24, start: 0.78, gait: 'hop' },
];
const LANE = { back: { y: 130, scale: 0.62 }, front: { y: 163, scale: 0.92 } };

export function TownStroll({ happy }: { happy: boolean }) {
  const m: Mood = happy ? 'happy' : 'sad';
  return (
    <svg class={`stroll ${m}`} viewBox="0 0 400 170" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {CAST.map(({ who, body, lane, lap, start, gait }) => {
        const { y, scale } = LANE[lane];
        const slow = happy ? 1 : 1.6;
        return (
          <g key={who} transform={`translate(0 ${y})`}>
            <g class="lap" style={{ 'animation-duration': `${lap * slow}s`, 'animation-delay': `${-lap * slow * start}s`, '--rx': `${40 + start * 320}px` }}>
              <g class="facing" style={{ 'animation-duration': `${lap * slow}s`, 'animation-delay': `${-lap * slow * start}s` }}>
                <g transform={`scale(${scale})`}>
                  <ellipse class={`shadow s-${gait}`} cx="0" cy="0" rx="13" ry="3" fill={INK} opacity={lane === 'back' ? 0.16 : 0.22} />
                  <g class={`figure g-${gait} c-${who}`}>{body(m)}</g>
                </g>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
