// The cast passing through the town on the home screen. Full-body cartoon figures built from their portrait artwork
// (same heads, colours and details), with jointed limbs. Two lanes run in opposite directions; each character walks
// across once and leaves, and the next one follows, so the whole cast comes through in turn.
// Feet at (0, 0), facing right. All motion is CSS (.stroll in styles.css, every keyframe prefixed st-); still for reduced motion.
import type { ComponentChildren } from 'preact';

const INK = '#29231F';
const L = { stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' as const, 'stroke-linecap': 'round' as const };
type Mood = 'happy' | 'sad';

/** A highlight top-left and shade underneath, so the flat cut-out shapes read as round. */
const Shine = ({ cx, cy, rx, ry }: { cx: number; cy: number; rx: number; ry: number }) => (
  <>
    <ellipse cx={cx - rx * 0.3} cy={cy - ry * 0.38} rx={rx * 0.42} ry={ry * 0.26} fill="#fff" opacity=".26" />
    <path d={`M${cx - rx} ${cy} a${rx} ${ry} 0 0 0 ${rx * 2} 0`} fill={INK} opacity=".09" />
  </>
);
const mouth = (m: Mood, x: number, y: number, w = 5) => <path d={m === 'happy' ? `M${x - w / 2} ${y} q${w / 2} ${w * 0.6} ${w} 0` : `M${x - w / 2} ${y + 2} q${w / 2} ${-w * 0.45} ${w} 0`} fill="none" {...L} stroke-width="1.6" />;
const leg = (cls: string, x: number, top: number, len: number, color: string, foot: string, w = 3.4) => (
  <g class={`leg ${cls}`}><path d={`M${x} ${top} v${len}`} stroke={INK} stroke-width={w + 2.6} stroke-linecap="round" /><path d={`M${x} ${top} v${len}`} stroke={color} stroke-width={w} stroke-linecap="round" /><ellipse cx={x + 2.5} cy={top + len + 1} rx="4.6" ry="2.4" fill={foot} {...L} stroke-width="1.5" /></g>
);
const arm = (cls: string, x: number, top: number, len: number, color: string, hand: string) => (
  <g class={`arm ${cls}`}><path d={`M${x} ${top} q2 ${len / 2} 1 ${len}`} stroke={INK} stroke-width="5.4" stroke-linecap="round" fill="none" /><path d={`M${x} ${top} q2 ${len / 2} 1 ${len}`} stroke={color} stroke-width="3" stroke-linecap="round" fill="none" /><circle cx={x + 1} cy={top + len + 1} r="2.5" fill={hand} {...L} stroke-width="1.4" /></g>
);
/** Four-legged walkers: front and back pairs swing against each other. */
const legs4 = (xs: number[], top: number, len: number, color: string) => xs.map((x, i) => (
  <g key={i} class={`leg ${i % 2 ? 'b' : 'f'}`}><path d={`M${x} ${top} v${len}`} stroke={INK} stroke-width="5.6" stroke-linecap="round" /><path d={`M${x} ${top} v${len}`} stroke={color} stroke-width="3.2" stroke-linecap="round" /></g>
));

/** Randy, from his portrait: grey raccoon head with the dark mask, fedora, trench coat with lapels, a cousin in the pocket. */
const RANDY = (m: Mood) => (
  <>
    <g class="tail"><path d="M-8 -20 q-15 -1 -15 -12 q8 3 12 8z" fill="#8C8577" {...L} /><path d="M-17 -24 l3 3 M-21 -29 l4 2" stroke="#3A322C" stroke-width="2.2" stroke-linecap="round" /></g>
    {leg('b', -3, -15, 13, '#5E5648', '#3A322C')}
    {arm('b', -7, -35, 14, '#B58D55', '#8C8577')}
    <path d="M-11 -37 q11 -5 22 0 l3 24 q-14 5 -28 0z" fill="#C8A26A" {...L} /><Shine cx={0} cy={-25} rx={12} ry={12} />
    <path d="M-6 -37 l6 7 l6 -7 l2 4 l-8 8 l-8 -8z" fill="#B58D55" {...L} stroke-width="1.5" />
    <path d="M0 -30 v17" stroke={INK} stroke-width="1.3" /><circle cx="-3" cy="-24" r="1.1" fill={INK} /><circle cx="-3" cy="-18" r="1.1" fill={INK} />
    <rect x="3" y="-25" width="7" height="7" rx="1" fill="#3A322C" {...L} stroke-width="1.3" /><circle cx="6.5" cy="-22" r="2.2" fill="#B8B1A4" stroke={INK} stroke-width=".8" /><path d="M5 -22.4 h3" stroke="#3A322C" stroke-width="1.2" />
    {leg('f', 3, -15, 13, '#6B6252', '#3A322C')}
    {arm('f', 7, -35, 14, '#C8A26A', '#8C8577')}
    <g class="head"><g transform="translate(1 -47) scale(.56)">
      <path d="M-16 -12 l-4 -12 l12 6z M16 -12 l4 -12 l-12 6z" fill="#8C8577" {...L} stroke-width="3" />
      <ellipse cx="0" cy="0" rx="19" ry="15" fill="#B8B1A4" {...L} stroke-width="3" /><Shine cx={0} cy={0} rx={19} ry={15} />
      <path d="M-17 -2 q8 -8 15 0 q-4 8 -12 6z M17 -2 q-8 -8 -15 0 q4 8 12 6z" fill="#3A322C" />
      <circle cx="-8" cy="0" r="2.6" fill="#fff" /><circle cx="8" cy="0" r="2.6" fill="#fff" />
      <ellipse cx="0" cy="7" rx="3.6" ry="2.6" fill={INK} />
      <path d={m === 'happy' ? 'M-5 10 q5 5 10 0' : 'M-5 13 q5 -4 10 0'} {...L} stroke-width="2.6" fill="none" />
      <path d="M-28 -14 q28 -10 56 0 l-2 5 q-26 -8 -52 0z" fill="#6B5B4B" {...L} stroke-width="3" />
      <path d="M-18 -15 q2 -16 18 -16 q16 0 18 16 q-18 -5 -36 0z" fill="#8C7A64" {...L} stroke-width="3" />
    </g></g>
  </>
);

/** Gerald: white goose, blue cap, red collar, orange beak and feet. */
const GERALD = (m: Mood) => (
  <>
    {leg('b', -3, -10, 9, '#E8943A', '#E8943A', 2.6)}
    <g class="waddle">
      <path d="M-15 -18 q-6 -4 -2 -9 q4 2 6 6z" fill="#fff" {...L} />
      <ellipse cx="0" cy="-18" rx="14" ry="10" fill="#fff" {...L} /><Shine cx={0} cy={-18} rx={14} ry={10} />
      <path class="wing" d="M-8 -20 q8 -8 16 0 q-8 6 -16 0z" fill="#ECE7DD" {...L} stroke-width="1.6" />
      <g class="head">
        <path d="M6 -24 q-2 -12 4 -22" stroke={INK} stroke-width="9" stroke-linecap="round" fill="none" /><path d="M6 -24 q-2 -12 4 -22" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" />
        <rect x="4" y="-32" width="11" height="3.5" rx="1" fill="#C23B3B" {...L} stroke-width="1.2" />
        <circle cx="11" cy="-48" r="7.5" fill="#fff" {...L} />
        <path d={m === 'happy' ? 'M17 -49 l11 2 l-11 3z' : 'M17 -48 l11 -1 l-11 4z'} fill="#E8943A" {...L} stroke-width="1.5" />
        <circle cx="10" cy="-49" r="1.5" fill={INK} /><path d={m === 'happy' ? 'M7 -53 l6 -.5' : 'M6 -54 l6 2'} {...L} stroke-width="1.4" />
        <path d="M3 -52 q8 -7 16 0 l-1.5 -4 q-6 -5 -13 0z" fill="#3B6FB6" {...L} stroke-width="1.5" /><path d="M14 -54 q6 -1 9 2 q-5 1 -9 -.5z" fill="#3B6FB6" {...L} stroke-width="1.3" />
      </g>
    </g>
    {leg('f', 3, -10, 9, '#F2A04A', '#F2A04A', 2.6)}
  </>
);

/** Pip: green baby dragon in a red school jumper, horns, little wings, smoke. */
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
      <path d="M-4 -46 l-2 -7 l6 4z M8 -46 l2 -7 l-6 4z" fill="#E8D9A0" {...L} stroke-width="1.5" />
      <ellipse cx="2" cy="-38" rx="11" ry="10" fill="#7FB069" {...L} /><Shine cx={2} cy={-38} rx={11} ry={10} />
      <ellipse cx="2" cy="-33" rx="6.5" ry="4.5" fill="#A6CC8C" {...L} stroke-width="1.5" /><circle cx="0" cy="-33" r=".9" fill={INK} /><circle cx="4" cy="-33" r=".9" fill={INK} />
      {m === 'happy' ? <path d="M-5 -40 q2.5 -3 5 0 M4 -40 q2.5 -3 5 0" fill="none" {...L} stroke-width="1.5" /> : <><circle cx="-2.5" cy="-40" r="1.6" fill={INK} /><circle cx="6.5" cy="-40" r="1.6" fill={INK} /></>}
      {mouth(m, 2, -29, 4)}
    </g>
    <g class="puff"><circle cx="12" cy="-38" r="2.6" fill="#D9D3C8" {...L} stroke-width="1.1" /></g>
  </>
);

/** Coach Bounce: striped beach ball with a red sweatband, little legs in sneakers. */
const BOUNCE = (m: Mood) => (
  <>
    {leg('b', -4, -10, 9, '#3F8F5A', '#fff')}
    {leg('f', 4, -10, 9, '#3F8F5A', '#fff')}
    <circle cx="0" cy="-22" r="13" fill="#fff" {...L} />
    <path d="M0 -35 q-8 13 0 26 q-13 -2 -13 -13 q0 -11 13 -13z" fill="#D9453B" />
    <path d="M0 -35 q8 13 0 26 q13 -2 13 -13 q0 -11 -13 -13z" fill="#3B6FB6" />
    <path d="M0 -35 q-2.5 13 0 26 q2.5 -13 0 -26z" fill="#F2C230" />
    <circle cx="0" cy="-22" r="13" fill="none" {...L} /><Shine cx={0} cy={-22} rx={13} ry={13} />
    <path d="M-12 -28 q12 -6 24 0" fill="none" stroke="#fff" stroke-width="3.2" /><path d="M-12 -28 q12 -6 24 0" fill="none" stroke="#C23B3B" stroke-width="1.8" />
    <circle cx="-4" cy="-21" r="3.2" fill="#fff" {...L} stroke-width="1.2" /><circle cx="4" cy="-21" r="3.2" fill="#fff" {...L} stroke-width="1.2" />
    {m === 'happy' ? <path d="M-6 -21 q2 -2.5 4 0 M2 -21 q2 -2.5 4 0" fill="none" {...L} stroke-width="1.3" /> : <><circle cx="-4" cy="-20" r="1.3" fill={INK} /><circle cx="4" cy="-20" r="1.3" fill={INK} /><path d="M-7 -25 l5 1.5 M7 -25 l-5 1.5" {...L} stroke-width="1.3" /></>}
    {mouth(m, 0, -15, 6)}
  </>
);

/** Cloudia: fluffy rain cloud with eyelashes, rosy cheeks and her microphone. */
const CLOUDIA = (m: Mood) => (
  <>
    {m === 'sad' && <g class="rain"><path d="M-6 -20 l-1 4 M2 -18 l-1 4 M10 -20 l-1 4" stroke="#6FA8DC" stroke-width="1.8" stroke-linecap="round" /></g>}
    <path d="M-14 -24 q-8 0 -7 -7 q1 -6 8 -5 q0 -10 10 -10 q5 -7 13 -3 q8 -1 9 8 q8 1 6 10 q-1 7 -9 7z" fill="#EEF2F6" {...L} />
    <Shine cx={0} cy={-32} rx={14} ry={9} />
    <path d="M-6 -37 l-1 -2 M-3 -38 l-.5 -2 M6 -38 l.5 -2 M9 -37 l1 -2" stroke={INK} stroke-width="1" stroke-linecap="round" />
    {m === 'happy' ? <path d="M-6 -32 q2.5 -3 5 0 M3 -32 q2.5 -3 5 0" fill="none" {...L} stroke-width="1.5" /> : <><circle cx="-3.5" cy="-32" r="1.6" fill={INK} /><circle cx="5.5" cy="-32" r="1.6" fill={INK} /></>}
    <circle cx="-8" cy="-28" r="1.8" fill="#F2B8C6" opacity=".8" /><circle cx="11" cy="-28" r="1.8" fill="#F2B8C6" opacity=".8" />
    {mouth(m, 1, -27, 4)}
    <path d="M14 -28 l5 4" {...L} stroke-width="1.6" /><rect x="17" y="-26" width="4" height="6" rx="2" fill={INK} transform="rotate(-30 19 -23)" />
  </>
);

/** Councillor Pebbles: white goat on four legs, grey horns, yellow eyes, blue rosette. */
const PEBBLES = (m: Mood) => (
  <>
    {legs4([-9, 9, -5, 13], -14, 13, '#E2D8C6')}
    <g class="tail"><path d="M-16 -22 q-6 -4 -3 -8 q4 2 5 6z" fill="#F4EFE6" {...L} stroke-width="1.6" /></g>
    <ellipse cx="2" cy="-19" rx="17" ry="9" fill="#F4EFE6" {...L} /><Shine cx={2} cy={-19} rx={17} ry={9} />
    <g transform="translate(-4 -18)"><circle r="3.6" fill="#3B6FB6" {...L} stroke-width="1.2" /><circle r="1.5" fill="#E8C55A" /></g>
    <g class="head">
      <path d="M13 -38 q-4 -9 -11 -8 q6 2 7 9z M22 -38 q4 -9 11 -8 q-6 2 -7 9z" fill="#B8B1A4" {...L} stroke-width="1.5" />
      <path d="M11 -33 q-7 -2 -10 2 q4 3 10 1z M24 -33 q7 -2 10 2 q-4 3 -10 1z" fill="#F4EFE6" {...L} stroke-width="1.4" />
      <path d="M11 -36 q6 -5 13 0 q2 9 -1.5 17 q-5 3 -10 0 q-3.5 -8 -1.5 -17z" fill="#F4EFE6" {...L} /><Shine cx={17.5} cy={-30} rx={6} ry={8} />
      <ellipse cx="14.5" cy="-31" rx="2.4" ry="1.9" fill="#E8C55A" {...L} stroke-width="1" /><ellipse cx="20.5" cy="-31" rx="2.4" ry="1.9" fill="#E8C55A" {...L} stroke-width="1" />
      {m === 'happy' ? <path d="M13 -31 q1.5 -1.5 3 0 M19 -31 q1.5 -1.5 3 0" fill="none" stroke={INK} stroke-width="1.1" /> : <><rect x="13.5" y="-31.6" width="2" height="1.1" fill={INK} /><rect x="19.5" y="-31.6" width="2" height="1.1" fill={INK} /></>}
      {mouth(m, 17.5, -24, 4)}
      <path d="M16 -19 l1.5 6 l1.5 -6z" fill="#E2D8C6" {...L} stroke-width="1.2" />
    </g>
  </>
);

/** Inspector Biscuit: tan dog on four legs in a navy police cap with a gold badge. */
const BISCUIT = (m: Mood) => (
  <>
    {legs4([-9, 9, -5, 13], -13, 12, '#B58D55')}
    <g class="tail"><path d="M-15 -20 q-8 -6 -6 -12" fill="none" stroke={INK} stroke-width="5" stroke-linecap="round" /><path d="M-15 -20 q-8 -6 -6 -12" fill="none" stroke="#C8A26A" stroke-width="2.6" stroke-linecap="round" /></g>
    <ellipse cx="1" cy="-18" rx="16" ry="8.5" fill="#C8A26A" {...L} /><Shine cx={1} cy={-18} rx={16} ry={8.5} />
    <g class="head">
      <path d="M8 -32 q-6 2 -5 11 q5 -2 6 -8z" fill="#7A5234" {...L} stroke-width="1.5" />
      <circle cx="15" cy="-29" r="8" fill="#C8A26A" {...L} /><Shine cx={15} cy={-29} rx={8} ry={8} />
      <ellipse cx="22" cy="-26" rx="4.5" ry="3.2" fill="#E2C49A" {...L} stroke-width="1.3" /><ellipse cx="25" cy="-27" rx="1.6" ry="1.2" fill={INK} />
      {m === 'happy' ? <path d="M13 -31 q2 -2.5 4 0" fill="none" {...L} stroke-width="1.4" /> : <circle cx="15" cy="-30.5" r="1.5" fill={INK} />}
      {mouth(m, 21, -22, 4)}
      <path d="M7 -35 q8 -8 17 -2 l-1.5 -5 q-8 -6 -15 1z" fill="#27497A" {...L} stroke-width="1.5" /><path d="M7 -35 q9 -4 18 0 l.5 2 q-9 -4 -19 0z" fill={INK} />
      <path d="M15 -42 l1.5 1.5 l-.5 2.5 l-2.5 0 l-.5 -2.5z" fill="#E8C55A" {...L} stroke-width=".9" />
    </g>
  </>
);

/** Chef Pinchy: red crab in chef's whites and a tall hat, scuttling with a ladle. */
const PINCHY = (m: Mood) => (
  <>
    {[-10, -6, 6, 10].map((x, i) => <g key={i} class={`leg ${i % 2 ? 'b' : 'f'}`}><path d={`M${x} -10 l${x < 0 ? -4 : 4} 10`} stroke={INK} stroke-width="4.6" stroke-linecap="round" /><path d={`M${x} -10 l${x < 0 ? -4 : 4} 10`} stroke="#D9453B" stroke-width="2.4" stroke-linecap="round" /></g>)}
    <g class="claw b"><path d="M-12 -20 q-10 -2 -10 -10 q4 0 6 3 q3 -3 6 -1 q-1 6 -6 8" fill="#D9453B" {...L} stroke-width="1.6" /></g>
    <path d="M-11 -22 q11 -4 22 0 l1 12 q-12 4 -24 0z" fill="#FBF7EE" {...L} /><circle cx="-3" cy="-17" r=".9" fill={INK} /><circle cx="3" cy="-17" r=".9" fill={INK} />
    <ellipse cx="0" cy="-28" rx="13" ry="8" fill="#D9453B" {...L} /><Shine cx={0} cy={-28} rx={13} ry={8} />
    {mouth(m, 0, -27, 6)}
    <path d="M-5 -34 l-3 -7 M5 -34 l3 -7" {...L} />
    <g class="head">
      <circle cx="-8" cy="-43" r="3.6" fill="#fff" {...L} stroke-width="1.4" /><circle cx="8" cy="-43" r="3.6" fill="#fff" {...L} stroke-width="1.4" />
      {m === 'happy' ? <path d="M-10 -43 q2 -2 4 0 M6 -43 q2 -2 4 0" fill="none" stroke={INK} stroke-width="1.2" /> : <><circle cx="-8" cy="-43" r="1.4" fill={INK} /><circle cx="8" cy="-43" r="1.4" fill={INK} /></>}
      <path d="M-6 -36 h12 l-1.5 -9 h-9z" fill="#fff" {...L} stroke-width="1.4" /><path d="M-7 -44 q2 -5 6 -2 q3 -4 6 0 q4 -3 6 2" fill="#fff" {...L} stroke-width="1.4" />
    </g>
    <g class="claw f"><path d="M12 -20 q10 -2 10 -10 q-4 0 -6 3 q-3 -3 -6 -1 q1 6 6 8" fill="#D9453B" {...L} stroke-width="1.6" /><path d="M21 -30 v-10" stroke="#B9B2A6" stroke-width="2.2" stroke-linecap="round" /><ellipse cx="21" cy="-41" rx="3.4" ry="2.2" fill="#B9B2A6" {...L} stroke-width="1.2" /></g>
  </>
);

/** Mr Whiskers Esq.: orange cat in a black suit and red bow tie, monocle, tail up. */
const WHISKERS = (m: Mood) => (
  <>
    <g class="tail"><path d="M-8 -16 q-12 -4 -10 -18 q2 -4 4 0 q-2 10 7 14z" fill="#E8943A" {...L} stroke-width="1.6" /></g>
    {leg('b', -3, -15, 13, '#2B2622', '#2B2622')}
    {arm('b', -7, -33, 13, '#3A322C', '#E8943A')}
    <path d="M-10 -35 q10 -5 20 0 l2 22 q-12 4 -24 0z" fill="#3A322C" {...L} /><Shine cx={0} cy={-24} rx={11} ry={11} />
    <path d="M-4 -35 l4 6 l4 -6" fill="#fff" {...L} stroke-width="1.3" /><path d="M-4 -30 l4 1.5 l4 -1.5 v3 l-4 -1.5 l-4 1.5z" fill="#C23B3B" {...L} stroke-width="1" />
    {leg('f', 3, -15, 13, '#3A322C', '#2B2622')}
    {arm('f', 7, -33, 13, '#3A322C', '#E8943A')}
    <g class="head">
      <path d="M-8 -50 l-3 -10 l9 6z M10 -50 l3 -10 l-9 6z" fill="#E8943A" {...L} stroke-width="1.5" />
      <ellipse cx="1" cy="-44" rx="12" ry="10" fill="#E8943A" {...L} /><Shine cx={1} cy={-44} rx={12} ry={10} />
      <path d="M-8 -49 l3 2 M10 -49 l-3 2 M-2 -53 v3 M1 -54 v3.5 M4 -53 v3" stroke="#B5651D" stroke-width="1.6" stroke-linecap="round" />
      <ellipse cx="-3" cy="-45" rx="1.8" ry={m === 'happy' ? 0.8 : 2.4} fill="#3F8F5A" {...L} stroke-width="1" /><ellipse cx="5" cy="-45" rx="1.8" ry={m === 'happy' ? 0.8 : 2.4} fill="#3F8F5A" {...L} stroke-width="1" />
      <circle cx="5" cy="-45" r="4.2" fill="none" stroke="#E8C55A" stroke-width="1.4" />
      <path d="M0 -41 l1 1.5 l1 -1.5z" fill="#E79AB0" stroke={INK} stroke-width=".8" />
      {mouth(m, 1, -38, 5)}
      <path d="M-10 -40 h6 M-10 -37.5 l6 -1 M12 -40 h-6 M12 -37.5 l-6 -1" stroke={INK} stroke-width=".9" />
    </g>
  </>
);

/** Reginald: tortoise with a patterned green shell, plodding very slowly. */
const REGINALD = (m: Mood) => (
  <>
    {legs4([-10, 8, -6, 12], -8, 7, '#9DBF8A')}
    <path d="M-17 -7 q1 -19 17 -19 q17 0 18 19z" fill="#5FA77A" {...L} /><Shine cx={0} cy={-12} rx={16} ry={11} />
    <path d="M-11 -8 q1 -12 11 -12 q11 0 12 12 M-5 -19 l3 11 M6 -19 l-2 11 M-14 -13 h28" fill="none" stroke="#3F7A55" stroke-width="1.6" />
    <g class="head">
      <path d="M16 -9 q6 -2 8 -10 q5 -3 8 1 q2 6 -4 9 q-5 2 -12 2z" fill="#9DBF8A" {...L} stroke-width="1.6" />
      {m === 'happy' ? <path d="M25 -15 q1.5 -1.5 3 0" fill="none" stroke={INK} stroke-width="1.2" /> : <circle cx="27" cy="-15" r="1.3" fill={INK} />}
      <path d={m === 'happy' ? 'M27 -11 q2 1.5 4 0' : 'M27 -10 q2 -1.5 4 0'} fill="none" stroke={INK} stroke-width="1.2" />
    </g>
  </>
);

/** Lorraine: white seagull with grey wings and a yellow beak, carrying a chip. */
const LORRAINE = (m: Mood) => (
  <>
    {leg('b', -2, -9, 8, '#E8C55A', '#E8C55A', 2.2)}
    <g class="waddle">
      <path d="M-14 -16 q-7 -2 -6 -6 q5 -1 8 3z" fill="#B8C2CC" {...L} stroke-width="1.5" />
      <ellipse cx="0" cy="-17" rx="12" ry="9" fill="#fff" {...L} /><Shine cx={0} cy={-17} rx={12} ry={9} />
      <path class="wing" d="M-9 -19 q8 -7 15 -1 q-7 6 -15 1z" fill="#B8C2CC" {...L} stroke-width="1.5" />
      <g class="head">
        <circle cx="9" cy="-31" r="7.5" fill="#fff" {...L} />
        <path d="M15 -31 l10 1.5 l-10 2.5z" fill="#F2C12E" {...L} stroke-width="1.3" /><circle cx="22.5" cy="-29.5" r="1.1" fill="#D9453B" />
        <path d="M23 -29 l6 -4 l1 2 l-6 3.5z" fill="#F2D27A" {...L} stroke-width="1" />
        {m === 'happy' ? <path d="M7 -33 q1.5 -2 3 0" fill="none" {...L} stroke-width="1.3" /> : <><circle cx="9" cy="-33" r="1.8" fill="#E8C55A" stroke={INK} stroke-width=".9" /><circle cx="9" cy="-33" r=".8" fill={INK} /></>}
        <path d={m === 'happy' ? 'M5 -37 l7 1' : 'M5 -38 l7 3'} {...L} stroke-width="1.8" />
      </g>
    </g>
    {leg('f', 3, -9, 8, '#F2D27A', '#F2D27A', 2.2)}
  </>
);

/** Finn: a goldfish in his bowl, rolling along on a skateboard, CEO lanyard on the glass. */
const FINN = (m: Mood) => (
  <>
    <rect x="-15" y="-6" width="30" height="3.5" rx="1.7" fill="#C23B3B" {...L} stroke-width="1.4" />
    <g class="wheel"><circle cx="-9" cy="-1" r="2.4" fill={INK} /></g><g class="wheel"><circle cx="9" cy="-1" r="2.4" fill={INK} /></g>
    <g class="bowl">
      <circle cx="0" cy="-20" r="13" fill="#CFE8F2" {...L} />
      <path d="M-12 -15 q12 6 24 0 q-1 8 -12 9 q-11 -1 -12 -9z" fill="#A9D6E8" />
      <ellipse cx="0" cy="-33" rx="6.5" ry="1.8" fill="#E4F2F8" {...L} stroke-width="1.3" />
      <path d="M-8 -26 q2 -5 6 -6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" />
      <g class="fish"><path d="M5 -20 l6 -4 l-1 4 l1 4z" fill="#E8862A" {...L} stroke-width="1.2" /><ellipse cx="-1" cy="-20" rx="7" ry="5" fill="#F29A3A" {...L} stroke-width="1.3" />
        {m === 'happy' ? <path d="M-5 -21 q1.5 -1.5 3 0" fill="none" stroke={INK} stroke-width="1.1" /> : <circle cx="-3.5" cy="-21" r="1.2" fill={INK} />}
        <path d={m === 'happy' ? 'M-6 -18 q1.5 1.2 3 0' : 'M-6 -17 q1.5 -1.2 3 0'} fill="none" stroke={INK} stroke-width="1.1" /></g>
      <rect x="-4" y="-11" width="8" height="5" rx=".8" fill="#FBF7EE" {...L} stroke-width="1" /><text x="0" y="-7.4" font-size="3" font-family="sans-serif" font-weight="800" text-anchor="middle" fill={INK}>CEO</text>
    </g>
  </>
);

/** Two lanes in opposite directions. Each character crosses once per cycle, one after another, so the cast takes turns. */
const LANES: { name: 'front' | 'back'; y: number; scale: number; cycle: number; cast: [string, (m: Mood) => ComponentChildren, string][] }[] = [
  { name: 'back', y: 131, scale: 0.6, cycle: 84, cast: [['gerald', GERALD, 'waddle'], ['cloudia', CLOUDIA, 'float'], ['whiskers', WHISKERS, 'walk'], ['reginald', REGINALD, 'plod'], ['lorraine', LORRAINE, 'waddle'], ['finn', FINN, 'roll']] },
  { name: 'front', y: 163, scale: 0.9, cycle: 66, cast: [['randy', RANDY, 'walk'], ['pip', PIP, 'trot'], ['bounce', BOUNCE, 'hop'], ['pebbles', PEBBLES, 'trot4'], ['biscuit', BISCUIT, 'trot4'], ['pinchy', PINCHY, 'scuttle']] },
];

export function TownStroll({ happy }: { happy: boolean }) {
  const m: Mood = happy ? 'happy' : 'sad';
  const pace = happy ? 1 : 1.5;
  return (
    <svg class={`stroll ${m}`} viewBox="0 0 400 170" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {LANES.map(({ name, y, scale, cycle, cast }) => (
        <g key={name} class={`lane lane-${name}`} transform={`translate(0 ${y})`}>
          {cast.map(([who, body, gait], i) => {
            const len = cycle * pace;
            return (
              <g key={who} class="pass" style={{ 'animation-duration': `${len}s`, 'animation-delay': `${-(len / cast.length) * (cast.length - i) + len * 0.12}s`, '--rx': `${30 + i * 62}px` }}>
                <g transform={`scale(${name === 'back' ? -scale : scale} ${scale})`}>
                  <ellipse class={`shadow s-${gait}`} cx="0" cy="0" rx="13" ry="3" fill={INK} opacity={name === 'back' ? 0.15 : 0.22} />
                  <g class={`figure g-${gait} c-${who}`}>{body(m)}</g>
                </g>
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}
