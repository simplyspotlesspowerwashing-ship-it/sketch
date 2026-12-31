// Shared leaderboard for a copied game that keeps its scores in Claude's artifact database (Longshadow). That database
// doesn't exist on our site, so this gives the game the same small interface (window.claude.use) backed by our own
// Firestore. The build adds it to the published page only; the game's files stay exact copies.
//   boards/<key>/rows/<player>  { name, v, t }        one score per player per board: d20261230 = ms, inf_all = metres
//   best/<day key>              { uid, name, v, t }   that day's fastest, so naming past winners is one small read
//   ghosts/<player>             { key, v, g }         the drive to race against
// Who may write what is in site/firestore.rules. A player gets an anonymous ID only when they first post a score.
(() => {
  const { project, key: API } = document.currentScript.dataset;
  const ROOT = `projects/${project}/databases/(default)/documents`, DB = `https://firestore.googleapis.com/v1/${ROOT}`;
  const KEEP = 'badtown.board', SELF = 'self';
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { /* fresh */ }
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(mem)); } catch { /* this visit only */ } };
  const row = () => mem.row || {};

  // ---------- names: anything rude, or that looks like an address or phone number, shows as "Driver" (lists are ROT13) ----------
  const rot = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)).split(' ');
  const ANY = rot('shpx fuvg phag avttre avttn snttbg ovgpu juber fyhg cbea cravf intvan chffl nffubyr onfgneq jnaxre ergneq genaal uvgyre anmv encvfg cnrqb crqbcuvyr qvyqb wvmm oybjwbo znfgheong');
  const WORD = rot('nff nefr qvpx pbpx phz frk encr snt gjng fcvp puvax xvxr xxx fuvgr ubzb cvff gvgf obbof nany nahf jnax ubr fcrez');
  const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
  const clean = (raw) => {
    const name = String(raw ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').trim().slice(0, 16);
    const low = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[0134578@$!]/g, (c) => LEET[c] ?? c);
    const solid = low.replace(/[^a-z]/g, ''), once = solid.replace(/(.)\1+/g, '$1'), words = low.split(/[^a-z]+/);
    const bad = ANY.some((w) => solid.includes(w) || once.includes(w.replace(/(.)\1+/g, '$1'))) || WORD.some((w) => words.includes(w) || solid === w) || /\w\.[a-z]{2,}/i.test(name) || name.replace(/\D/g, '').length > 6;
    return !name || bad ? 'Driver' : name;
  };

  // ---------- requests ----------
  // The game treats the words "permission" and "invalid argument" as "ask the owner for access", so errors here never use them.
  const fail = (status) => Object.assign(new Error(`leaderboard unavailable (${status})`), { code: 'unavailable', status });
  async function call(url, body, token) {
    let ticks = 0; const ctl = new AbortController(), t = setInterval(() => { if (++ticks > 18) ctl.abort(); }, 500); // 9 seconds, not counting time the page is frozen while the 3D world loads
    try {
      const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) throw fail(r.status);
      return await r.json();
    } catch (e) { throw e.code === 'unavailable' ? e : fail('offline'); } finally { clearInterval(t); }
  }
  let token = '', until = 0, signing = null;
  const signIn = () => (signing ??= (async () => {
    if (token && Date.now() < until) return token;
    let r = null;
    if (mem.refresh) {
      try { const x = await call(`https://securetoken.googleapis.com/v1/token?key=${API}`, { grant_type: 'refresh_token', refresh_token: mem.refresh }); r = { t: x.id_token, f: x.refresh_token, u: x.user_id, s: x.expires_in }; } catch (e) { if (e.status !== 400) throw e; mem = { days: mem.days, upto: mem.upto }; } // that ID is gone: start again as a new driver
    }
    if (!r) { const x = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API}`, { returnSecureToken: true }); r = { t: x.idToken, f: x.refreshToken, u: x.localId, s: x.expiresIn }; }
    token = r.t; until = Date.now() + (Number(r.s) - 120) * 1000; mem.refresh = r.f; mem.uid = r.u; keep();
    return token;
  })().finally(() => { signing = null; }));

  const plain = (d) => Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, 'integerValue' in v ? Number(v.integerValue) : Object.values(v)[0]]));
  const typed = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(Math.round(v)) } : { stringValue: v }]));
  const tail = (d) => d.name.split('/').pop();
  const who = (uid) => (uid === mem.uid ? SELF : uid);
  const put = (path, data, stamp = true) => ({ update: { name: `${ROOT}/${path}`, fields: typed(data) }, ...(stamp && { updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }] }) });
  const commit = async (writes) => {
    for (let n = 0; ; n++) try { return await call(`${DB}:commit`, { writes }, await signIn()); } catch (e) { if (e.status !== 409 || n > 3) throw e; await new Promise((r) => setTimeout(r, 150 + Math.random() * 400 * (n + 1))); } // 409: two players at the same instant
  };
  const read = async (path) => { try { return plain(await call(`${DB}/${path}`)); } catch (e) { if (e.status === 404) return null; throw e; } };
  const query = async (parent, q) => (await call(`${DB}${parent}:runQuery`, { structuredQuery: q })).filter((x) => x.document).map((x) => x.document);

  // ---------- boards ----------
  const isDay = (k) => /^d\d{8}$/.test(k), isBoard = (k) => isDay(k) || k === 'inf_all';
  const ends = (k) => Date.UTC(+k.slice(1, 5), k.slice(5, 7) - 1, +k.slice(7, 9)) + 36 * 36e5; // the day is over everywhere: noon UTC the day after
  const watchers = new Set(), recent = new Map();
  const doc = (id, data) => ({ id, exists: data != null, data: () => data });
  function top(k, dir) {
    const old = recent.get(k); if (old && Date.now() - old.at < 20000) return old.rows;
    const rows = query(`/boards/${k}`, { from: [{ collectionId: 'rows' }], orderBy: [{ field: { fieldPath: 'v' }, direction: dir === 'desc' ? 'DESCENDING' : 'ASCENDING' }], limit: 50 })
      .then((ds) => ds.map((d) => { const x = plain(d); return doc(who(tail(d)), { name: clean(x.name), [k]: x.v }); }));
    recent.set(k, { at: Date.now(), rows }); rows.catch(() => recent.delete(k));
    return rows;
  }
  function watch(k, dir, ok, no) {
    const w = { k, on: true, at: 0, go() { w.at = Date.now(); top(k, dir).then((docs) => w.on && ok({ docs }), (e) => w.on && no?.(e)); } };
    watchers.add(w); w.go();
    return () => { w.on = false; watchers.delete(w); };
  }
  const changed = (k) => { recent.delete(k); for (const w of watchers) if (w.k === k) w.go(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const w of watchers) if (Date.now() - w.at > 60000) w.go(); });

  async function post(k, v, name) {
    await signIn();
    const mine = () => put(`boards/${k}/rows/${mem.uid}`, { name, v });
    let lead = null, ahead = false;
    if (isDay(k)) { lead = await read(`best/${k}`); ahead = !lead || v < lead.v || (v === lead.v && lead.uid === mem.uid); }
    if (ahead) { try { await commit([mine(), put(`best/${k}`, { uid: mem.uid, name, v })]); return; } catch (e) { if (e.status !== 403) throw e; } } // someone got there first: just the row
    await commit([mine()]);
  }
  async function save(next) {
    const name = clean(next.name), had = row();
    const keys = Object.keys(next).filter((k) => isBoard(k) && typeof next[k] === 'number' && (had[k] !== next[k] || (had.name !== name && (!isDay(k) || Date.now() < ends(k)))));
    for (const k of keys) { await post(k, next[k], name); mem.row = { ...row(), [k]: next[k] }; keep(); changed(k); }
    mem.row = { ...row(), name }; keep();
  }

  // ---------- past winners: a finished day never changes, so each is fetched once ----------
  let daysFailed = false;
  async function days() {
    daysFailed = false; mem.days ??= {};
    const from = mem.upto || 'd20261229', q = { from: [{ collectionId: 'best' }], orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }], startAt: { values: [{ referenceValue: `${ROOT}/best/${from}` }], before: true }, limit: 300 };
    try {
      for (const d of await query('', q)) { const k = tail(d), x = plain(d); if (!isDay(k) || Date.now() < ends(k) + 6e5) continue; mem.days[k] = [x.uid, x.name, x.v]; mem.upto = k; }
      keep();
    } catch (e) { daysFailed = true; throw e; }
    return { docs: Object.entries(mem.days).map(([k, [uid, name, v]]) => doc(k, { winner: who(uid), name: clean(name), ms: v })) };
  }

  // ---------- what the game sees ----------
  const no = async () => { throw fail('unsupported'); };
  const db = {
    collection: (c) => {
      let k = '', dir = 'asc';
      const q = {
        orderBy(f, d) { k = f; dir = d; return q; }, limit: () => q,
        // The game asks for a day's rows only when `days` had no winner for it: nobody raced. If `days` itself failed, say so, or a player's cars would look lost.
        get: () => (c === 'days' ? days() : daysFailed ? no() : Promise.resolve({ docs: [] })),
        onSnapshot: (ok, err) => watch(k, dir, ok, err),
      };
      return q;
    },
    doc: (path) => {
      const [c, id] = path.split('/');
      if (c === 'runs' && id === SELF) return { get: async () => doc(SELF, mem.row ? { ...mem.row } : null), set: save };
      if (c === 'ghosts') return {
        get: async () => doc(id, await read(`ghosts/${id === SELF ? mem.uid : id}`)),
        set: async (g) => { await signIn(); await commit([put(`ghosts/${mem.uid}`, { key: g.key, v: g.v, g: g.g }, false)]); },
      };
      return { get: no, set: no };
    },
  };
  window.claude = { use: async (what) => (what === 'db' ? db : what === 'user' ? { id: async () => SELF, can: async () => true, isOwner: async () => false } : null) };
})();
