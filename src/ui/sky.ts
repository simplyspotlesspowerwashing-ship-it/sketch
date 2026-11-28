// The home screen's sky follows real US Eastern time: the sun rises and sets at that date's actual sunrise and sunset
// (worked out for New York, 40.7°N 74°W), dawn and dusk glow, and after dark there's a moon and stars.
export interface SkyClock { day: boolean; tone: 'night' | 'dawn' | 'day' | 'dusk'; sky: string | null; sunX: number; sunY: number; moonX: number; moonY: number; label: string }

const LAT = 40.7, LON = -74;
const rad = (d: number) => (d * Math.PI) / 180;

/** Eastern time right now: hours as a decimal, day of the year, and whether daylight saving is on. */
function eastern(now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false, timeZoneName: 'short' }).formatToParts(now).map((p) => [p.type, p.value]));
  const h = (Number(parts.hour) % 24) + Number(parts.minute) / 60;
  const y = Number(parts.year), mo = Number(parts.month), d = Number(parts.day);
  const doy = Math.round((Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  return { h, doy, dst: /EDT/.test(parts.timeZoneName ?? '') };
}

/** Sunrise and sunset for the date, in Eastern hours (NOAA's simplified solar equations). */
export function sunTimes(doy: number, dst: boolean) {
  const decl = 23.44 * Math.sin(rad((360 / 365) * (doy - 81)));
  const ha = Math.acos(Math.max(-1, Math.min(1, -Math.tan(rad(LAT)) * Math.tan(rad(decl))))) * (180 / Math.PI);
  const b = rad((360 / 364) * (doy - 81));
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const noon = 12 - (eot + 4 * (LON - -75)) / 60 + (dst ? 1 : 0);
  return { rise: noon - ha / 15, set: noon + ha / 15 };
}

const fmt = (h: number) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); const t = hh % 12 || 12; return `${t}:${String(mm % 60).padStart(2, '0')}${hh < 12 ? 'am' : 'pm'}`; };

export function skyNow(now = new Date()): SkyClock {
  const { h, doy, dst } = eastern(now);
  const { rise, set } = sunTimes(doy, dst);
  const day = h >= rise && h <= set;
  const glow = 0.75; // hours of dawn and dusk colour either side of sunrise and sunset
  const tone = Math.abs(h - rise) < glow ? 'dawn' : Math.abs(h - set) < glow ? 'dusk' : day ? 'day' : 'night';
  const sky = tone === 'dawn' ? '#F5C49B' : tone === 'dusk' ? '#E8987E' : tone === 'night' ? '#27314F' : null;
  // the sun climbs an arc from the left horizon to the right; the moon does the same through the night
  const p = day ? (h - rise) / (set - rise) : (((h - set + 24) % 24) / (24 - (set - rise)));
  const arcX = 30 + p * 340, arcY = 92 - Math.sin(p * Math.PI) * 68;
  return { day, tone, sky, sunX: arcX, sunY: arcY, moonX: arcX, moonY: arcY, label: day ? `Sunset ${fmt(set)} ET` : `Sunrise ${fmt(rise)} ET` };
}
