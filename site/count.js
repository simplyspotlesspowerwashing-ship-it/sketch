// Anonymous visit counts for the whole site, on Abacus, like the Mayor's own (src/ui/platform.ts). No cookies, no IDs.
// Each counter goes up at most once per browser per day. Read them with tools/Bad Town Counter.html.
//   s-YYYYMMDD       people who opened any page      sn-YYYYMMDD  of those, first time on the site
//   p-home-…, p-<game>-…   opened the home page / that game's page
//   from-tiktok-…, from-instagram-…, from-youtube-…   arrived from there: a ?utm_source= link, or a click the browser says came from it
// Each also has a running -all total. Counts only on the live site, so tests and previews add nothing.
(() => {
  const url = new URL(location.href), tag = (url.searchParams.get('utm_source') || '').toLowerCase();
  const SOURCES = ['tiktok', 'instagram', 'youtube'];
  let ref = ''; try { ref = new URL(document.referrer).hostname; } catch { /* no referrer */ }
  const from = SOURCES.find((s) => tag === s) || (tag ? '' : SOURCES.find((s) => new RegExp(`(^|\\.)${s}(\\.|$)`).test(ref)));
  // drop the tag, so a visitor who shares or saves the address isn't counted as coming from there again
  if (tag) { url.searchParams.delete('utm_source'); history.replaceState(history.state, '', url.pathname + url.search + url.hash); }

  if (!/(^|\.)badtowngame\.com$/.test(location.hostname)) return;
  const d = new Date(), day = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const want = ['s'], place = document.body.dataset.count;
  if (place) want.push(`p-${place}`);
  if (from) want.push(`from-${from}`);
  try {
    const KEY = 'badtown.site', old = JSON.parse(localStorage.getItem(KEY) || 'null');
    // anything already saved here means they played before this counting began: a visitor, but not a new one
    const seen = old || { first: localStorage.length ? 'before' : day };
    if (seen.first === day) want.push('sn');
    const done = seen.day === day ? seen.done : [], fresh = want.filter((k) => !done.includes(k));
    if (!fresh.length) return;
    localStorage.setItem(KEY, JSON.stringify({ first: seen.first, day, done: [...done, ...fresh] }));
    for (const k of fresh) for (const end of [day, 'all']) fetch(`https://abacus.jasoncameron.dev/hit/badtowngame-com/${k}-${end}`, { keepalive: true, cache: 'no-store' }).catch(() => {});
  } catch { /* no storage: can't tell a repeat visit, so don't count */ }
})();
