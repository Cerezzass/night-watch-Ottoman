// =====================================================================
//  KLANLAR (Clash of Clans mantığı)
//
//  ClanDir (tek nesne): klan adları (benzersiz), arama listesi, oyuncu → klan eşlemesi
//  Clan (klan başına bir nesne): üyeler, roller, katılma istekleri, sohbet, bağışlar,
//                               klan seviyesi (XP) ve haftalık klan sandığı
//
//  Kimlik: her oyuncunun cihazında rastgele bir oyuncu kimliği (id) ve gizli anahtar (sk) vardır.
//  Sunucu anahtarın yalnızca SHA-256 özetini saklar; klan işlemleri id + sk ile yapılır.
//
//  POST /clan/create   {id,sk,name,lv,clan:{name,desc,emblem,join,minLv}}
//  GET  /clan/search?q=&lv=          → klan listesi (q boşsa önerilenler)
//  GET  /clan/my?id=                 → oyuncunun klanı (yoksa null)
//  GET  /clan/:cid?id=&sk=           → klan bilgisi (+ üyeyse sohbet, istekler, bağışlar)
//  POST /clan/:cid/join  {id,sk,name,lv}
//  POST /clan/:cid/leave {id,sk}
//  POST /clan/:cid/act   {id,sk,a,to,...}   a: accept | decline | kick | promote | demote | lead | settings | delmsg
//  POST /clan/:cid/chat  {id,sk,txt}
//  POST /clan/:cid/report {id,sk,mid}
//  POST /clan/:cid/dreq  {id,sk,kind,amt}   bağış isteği (inci / anahtar)
//  POST /clan/:cid/donate {id,sk,rid,amt}
//  POST /clan/:cid/claim {id,sk}            bekleyen bağışlar + geçen haftaların sandık ödülleri
//  POST /clan/:cid/xp    {id,sk,pts}        bitirilen savaş puanı (klan XP + haftalık sandık)
//  WS   /clan/:cid/ws?id=&sk=               canlı sohbet ve olaylar
// =====================================================================

const WEEK_MS = 7 * 24 * 3600 * 1000;
const EPOCH = Date.UTC(2024, 0, 1);
const weekOf = (t = Date.now()) => Math.floor((t - EPOCH) / WEEK_MS);
const DAY = (t = Date.now()) => Math.floor(t / 86400000);

export const CLAN_MAX = 20;
export const CLAN_LV = [0, 1500, 5000, 12000, 25000, 45000, 75000, 120000, 180000, 260000];
export const CHEST_T = [600, 2000, 5000, 10000, 18000];
export const CHEST_R = [null, { p: 150, k: 2, s: 0 }, { p: 300, k: 4, s: 0 }, { p: 600, k: 6, s: 1 }, { p: 1000, k: 9, s: 1 }, { p: 1600, k: 14, s: 2 }];
const DREQ = { p: [100, 250, 500], k: [3, 5, 10] };
const DON_STEP = { p: 50, k: 1 };
const DON_DAY = { p: 1000, k: 15 };
const DREQ_CD = 8 * 3600e3;
const DREQ_TTL = 24 * 3600e3;
const EMB = { s: 8, i: 24, c: 16 }; // şekil, ikon, renk sayısı (oyundaki hazır setlerle aynı)

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const err = (e, status = 400) => json({ err: e }, status);
const cleanId = (s) => (/^[a-z0-9-]{6,40}$/i.test(String(s || '')) ? String(s) : null);
const cleanSk = (s) => (/^[A-Za-z0-9_-]{16,64}$/.test(String(s || '')) ? String(s) : null);
const clampLv = (v) => Math.max(1, Math.min(999, parseInt(v, 10) || 1));
const strip = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f<>&"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const rid = (n = 8) => { const A = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(n))) s += A[x % A.length]; return s; };
async function hash(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('demirat:' + s)); return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join(''); }
const clanLv = (xp) => { let l = 1; for (let i = 0; i < CLAN_LV.length; i++) if (xp >= CLAN_LV[i]) l = i + 1; return l; };
const tierOf = (p) => { let t = 0; for (let i = 0; i < CHEST_T.length; i++) if (p >= CHEST_T[i]) t = i + 1; return t; };

// ---------------- küfür / bağlantı süzgeci ----------------
const BAD = ['amk', 'amq', 'aq', 'amina', 'amına', 'amcik', 'amcık', 'orospu', 'orosbu', 'oç', 'piç', 'pic', 'sik', 'sık', 'sikik', 'yarrak', 'yarak', 'göt', 'got', 'gavat', 'kahpe', 'pezevenk', 'puşt', 'pust', 'ibne', 'yavşak', 'yavsak', 'kaltak', 'şerefsiz', 'serefsiz', 'siktir', 'sktr', 'mk', 'aw', 'ananı', 'anani', 'bacını', 'bacini',
  'fuck', 'fck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'whore', 'slut', 'bastard', 'asshole', 'nigger', 'nigga', 'faggot', 'fag', 'retard', 'rape', 'motherfucker', 'wanker', 'twat'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };
const norm = (w) => w.toLowerCase().replace(/[013457@$!]/g, (c) => LEET[c] || c).replace(/(.)\1+/g, '$1').replace(/[^a-zçğıöşü]/g, '');
const BADN = BAD.map(norm);
export function filterText(s, n = 140) {
  let t = strip(s, n);
  t = t.replace(/(https?:\/\/|www\.)\S+/gi, '***').replace(/\b[\w-]+\.(com|net|org|io|gg|tr|xyz|ru|me)\b\S*/gi, '***');
  return t.split(/(\s+)/).map((w) => { const k = norm(w); if (!k) return w; return BADN.some((b) => k === b || (b.length >= 4 && k.includes(b))) ? '*'.repeat(Math.min(6, w.length)) : w; }).join('');
}
const nameOk = (s) => { const t = strip(s, 16); return t.length >= 3 && filterText(t, 16) === t ? t : null; };
const cleanEmblem = (e) => { e = e || {}; const n = (v, m) => Math.max(0, Math.min(m - 1, parseInt(v, 10) || 0)); return { s: n(e.s, EMB.s), i: n(e.i, EMB.i), c1: n(e.c1, EMB.c), c2: n(e.c2, EMB.c), c3: n(e.c3, EMB.c) }; };

async function body(req) { try { const o = await req.json(); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }

// ---------------- yönlendirme ----------------
export async function clanRoute(req, env, url) {
  const p = url.pathname;
  const dir = () => env.CDIR.get(env.CDIR.idFromName('dir'));
  if (p === '/clan/create' || p === '/clan/search' || p === '/clan/my') return dir().fetch(req);
  const m = p.match(/^\/clan\/([a-z0-9]{8})(\/[a-z]+)?$/);
  if (!m) return err('notfound', 404);
  return env.CLAN.get(env.CLAN.idFromName(m[1])).fetch(req);
}

// =====================================================================
export class ClanDir {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname, S = this.ctx.storage;
    if (p === '/clan/search') {
      const q = norm(String(url.searchParams.get('q') || '')).slice(0, 16), lv = clampLv(url.searchParams.get('lv'));
      const all = (await S.list({ prefix: 'c:' })).values();
      let list = [...all];
      if (q) list = list.filter((c) => norm(c.name).includes(q));
      else list = list.filter((c) => c.n < CLAN_MAX && c.join !== 'closed' && lv >= (c.minLv || 1));
      list.sort((a, b) => (q ? 0 : (b.act || 0) - (a.act || 0)) || b.lv - a.lv || b.n - a.n);
      return json({ list: list.slice(0, 30) });
    }
    if (p === '/clan/my') { const id = cleanId(url.searchParams.get('id')); if (!id) return err('id'); return json({ clan: (await S.get('p:' + id)) || null }); }
    if (p === '/clan/create' && req.method === 'POST') {
      const b = await body(req), id = cleanId(b.id), sk = cleanSk(b.sk); if (!id || !sk) return err('auth');
      const lv = clampLv(b.lv); if (lv < 10) return err('lv');
      if (await S.get('p:' + id)) return err('inclan');
      const c = b.clan || {}, name = nameOk(c.name); if (!name) return err('name');
      if (await S.get('n:' + norm(name))) return err('taken');
      let cid = rid(8); while (await S.get('c:' + cid)) cid = rid(8);
      await S.put('n:' + norm(name), cid);
      const info = { id: cid, name, desc: filterText(c.desc, 80), emblem: cleanEmblem(c.emblem), join: c.join === 'open' ? 'open' : 'req', minLv: Math.max(1, Math.min(200, parseInt(c.minLv, 10) || 1)) };
      const r = await this.env.CLAN.get(this.env.CLAN.idFromName(cid)).fetch('https://x/_init', { method: 'POST', body: JSON.stringify({ info, founder: { id, skh: await hash(sk), n: strip(b.name, 16) || 'Kaptan', lv } }) });
      if (!r.ok) { await S.delete('n:' + norm(name)); return err('create', 500); }
      const sum = await r.json();
      await S.put('c:' + cid, sum); await S.put('p:' + id, cid);
      return json({ ok: 1, clan: sum });
    }
    // klan nesnelerinden gelen iç güncellemeler
    if (p === '/_upd') { const s = await body(req); if (s.id) await S.put('c:' + s.id, s); return json({ ok: 1 }); }
    if (p === '/_del') { const s = await body(req); if (s.id) { await S.delete('c:' + s.id); if (s.name) await S.delete('n:' + norm(s.name)); } return json({ ok: 1 }); }
    if (p === '/_mem') { const s = await body(req); const id = cleanId(s.pid); if (id) { if (s.clan) await S.put('p:' + id, s.clan); else { const cur = await S.get('p:' + id); if (!s.only || cur === s.only) await S.delete('p:' + id); } } return json({ ok: 1 }); }
    if (p === '/_rename') { const s = await body(req); if (await S.get('n:' + norm(s.to))) return err('taken'); await S.delete('n:' + norm(s.from)); await S.put('n:' + norm(s.to), s.id); return json({ ok: 1 }); }
    if (p === '/_who') { const s = await body(req); return json({ clan: (await S.get('p:' + s.pid)) || null }); }
    return err('notfound', 404);
  }
}

// =====================================================================
export class Clan {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.c = null; this.chat = null;
    ctx.blockConcurrencyWhile(async () => { this.c = (await ctx.storage.get('c')) || null; this.chat = (await ctx.storage.get('chat')) || []; });
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}')); } catch {} }
  dir(path, o) { return this.env.CDIR.get(this.env.CDIR.idFromName('dir')).fetch('https://x' + path, { method: 'POST', body: JSON.stringify(o) }); }
  async save(chat) { await this.ctx.storage.put('c', this.c); if (chat) await this.ctx.storage.put('chat', this.chat); }
  summary() { const c = this.c, ms = Object.values(c.members); const wk = weekOf();
    const act = ms.filter((m) => Date.now() - (m.seen || 0) < 3 * 86400e3).length;
    return { id: c.id, name: c.name, desc: c.desc, emblem: c.emblem, join: c.join, minLv: c.minLv, n: ms.length, lv: clanLv(c.xp), xp: c.xp, act, wp: c.week && c.week.w === wk ? c.week.p : 0 }; }
  async pushDir() { try { await this.dir('/_upd', this.summary()); } catch {} }
  role(id) { const m = this.c && this.c.members[id]; return m ? m.role : null; }
  async auth(b) { const id = cleanId(b.id), sk = cleanSk(b.sk); if (!id || !sk || !this.c) return null; const h = this.c.sk[id]; if (!h || h !== await hash(sk)) return null; const m = this.c.members[id]; if (m) m.seen = Date.now(); return id; }
  rollWeek() { const w = weekOf(), c = this.c; if (!c.week || c.week.w !== w) { if (c.week && c.week.p > 0) { c.hist = c.hist || {}; c.hist[c.week.w] = { p: c.week.p, t: tierOf(c.week.p), who: c.week.who || {} }; const ks = Object.keys(c.hist).map(Number).sort((a, b) => b - a); for (const k of ks.slice(4)) delete c.hist[k]; } c.week = { w, p: 0, who: {} }; } }
  sys(txt, extra) { const msg = { i: rid(6), t: Date.now(), k: 's', x: txt, ...(extra || {}) }; this.chat.push(msg); if (this.chat.length > 100) this.chat.splice(0, this.chat.length - 100); this.bcast({ t: 'msg', m: msg }); return msg; }
  bcast(o) { for (const ws of this.ctx.getWebSockets()) { try { ws.send(JSON.stringify(o)); } catch {} } }
  bcastState() { this.bcast({ t: 'state', clan: this.publicInfo(true) }); }
  publicInfo(member) { const c = this.c; const ms = Object.entries(c.members).map(([id, m]) => ({ id, n: m.n, lv: m.lv, role: m.role, don: m.don || 0, rcv: m.rcv || 0, wk: m.wk && m.wk.w === weekOf() ? m.wk.p : 0, on: Date.now() - (m.seen || 0) < 300e3 }));
    const o = { ...this.summary(), members: ms, lvNext: CLAN_LV[clanLv(c.xp)] || null, week: { w: weekOf(), p: c.week ? c.week.p : 0, t: tierOf(c.week ? c.week.p : 0), T: CHEST_T, R: CHEST_R.slice(1) } };
    if (member) { o.reqs = Object.entries(c.reqs || {}).map(([id, r]) => ({ id, n: r.n, lv: r.lv, t: r.t })); o.dreqs = Object.entries(c.dreq || {}).filter(([, r]) => Date.now() - r.t < DREQ_TTL).map(([rid_, r]) => ({ rid: rid_, ...r, donors: undefined })); }
    return o; }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname, part = (p.match(/^\/clan\/[a-z0-9]{8}(\/[a-z]+)?$/) || [])[1] || '';
    if (p === '/_init') { if (this.c) return err('exists'); const b = await body(req), f = b.founder;
      this.c = { ...b.info, created: Date.now(), xp: 0, members: { [f.id]: { n: f.n, lv: f.lv, role: 'leader', j: Date.now(), seen: Date.now() } }, sk: { [f.id]: f.skh }, reqs: {}, kicked: {}, week: { w: weekOf(), p: 0, who: {} }, hist: {}, pend: {}, dreq: {}, don: {}, reports: {}, xpT: {} };
      this.chat = []; this.sys(`🏴 ${f.n} klanı kurdu: ${b.info.name}`, { code: 'created', a: f.n }); await this.save(true); return json(this.summary()); }
    if (!this.c) return err('noclan', 404);
    this.rollWeek();
    if (part === '/ws') return this.ws(req, url);
    if (req.method === 'GET') { const id = cleanId(url.searchParams.get('id')), sk = cleanSk(url.searchParams.get('sk'));
      let me = null; if (id && sk && this.c.sk[id] && this.c.sk[id] === await hash(sk) && this.c.members[id]) me = id;
      const o = this.publicInfo(!!me); if (me) { o.chat = this.chat.filter((m) => !(m.hid || (m.rep && m.rep.includes(me)))); o.me = { id: me, role: this.c.members[me].role, lastReq: this.c.members[me].lastReq || 0, don: this.c.don[me] && this.c.don[me].d === DAY() ? { p: this.c.don[me].p, k: this.c.don[me].k } : { p: 0, k: 0 } }; const pd = this.c.pend[me]; o.claimable = !!(pd && (pd.p || pd.k)) || Object.entries(this.c.hist || {}).some(([w, h]) => h.t && h.who[me] && !(this.c.claimed || {})[w + ':' + me]); o.cfg = { DREQ, DON_STEP, DON_DAY, DREQ_CD, MAX: CLAN_MAX, LV: CLAN_LV }; this.c.members[me].seen = Date.now(); await this.save(); }
      return json(o); }
    const b = await body(req);
    switch (part) {
      case '/join': return this.join(b);
      case '/leave': return this.leave(b);
      case '/act': return this.act(b);
      case '/chat': return this.chatPost(b);
      case '/report': return this.report(b);
      case '/dreq': return this.donReq(b);
      case '/donate': return this.donate(b);
      case '/claim': return this.claim(b);
      case '/xp': return this.xp(b);
      case '/tw': if (this.env.TEST === '1') { this.c.week.w -= 1; this.rollWeek(); await this.save(); return json({ ok: 1, hist: this.c.hist }); } break; // yalnızca yerel test: haftayı geri sar
    }
    return err('notfound', 404);
  }
  async join(b) { const c = this.c, id = cleanId(b.id), sk = cleanSk(b.sk); if (!id || !sk) return err('auth');
    if (c.members[id]) return err('member');
    const lv = clampLv(b.lv), n = filterText(b.name, 16) || 'Kaptan';
    if (lv < 10) return err('lv'); if (lv < (c.minLv || 1)) return err('minlv');
    if ((c.kicked[id] || 0) > Date.now()) return err('kicked');
    if (Object.keys(c.members).length >= CLAN_MAX) return err('full');
    // başka bir klanda mı?
    try { const w = await (await this.dir('/_who', { pid: id })).json(); if (w.clan && w.clan !== c.id) return err('inclan'); } catch {}
    const skh = await hash(sk);
    if (c.join === 'open') { c.members[id] = { n, lv, role: 'member', j: Date.now(), seen: Date.now() }; c.sk[id] = skh; delete c.reqs[id];
      this.sys(`👋 ${n} klana katıldı`, { code: 'joined', a: n }); await this.save(true); await this.dir('/_mem', { pid: id, clan: c.id }); await this.pushDir(); this.bcastState(); return json({ ok: 1, joined: 1 }); }
    if (Object.keys(c.reqs).length >= 30) return err('reqfull');
    c.reqs[id] = { n, lv, t: Date.now(), h: skh }; this.sys(`📨 ${n} katılmak istiyor`, { code: 'req', a: n }); await this.save(true); this.bcastState(); return json({ ok: 1, pending: 1 }); }
  async removeMember(id, why, by) { const c = this.c, m = c.members[id]; if (!m) return; delete c.members[id]; delete c.sk[id];
    for (const [k, r] of Object.entries(c.dreq)) if (r.pid === id) delete c.dreq[k];
    if (m.role === 'leader') { const rest = Object.entries(c.members); if (rest.length) { rest.sort((a, b) => (b[1].role === 'co') - (a[1].role === 'co') || a[1].j - b[1].j); rest[0][1].role = 'leader'; this.sys(`👑 Yeni lider: ${rest[0][1].n}`, { code: 'lead', a: rest[0][1].n }); } }
    this.sys(why === 'kick' ? `🚪 ${m.n} klandan atıldı` : `🚪 ${m.n} klandan ayrıldı`, { code: why === 'kick' ? 'kicked' : 'left', a: m.n, b: by || '' });
    await this.dir('/_mem', { pid: id, clan: null, only: c.id });
    for (const ws of this.ctx.getWebSockets()) { try { const a = ws.deserializeAttachment() || {}; if (a.id === id) { ws.send(JSON.stringify({ t: 'removed', why })); ws.close(4005, why); } } catch {} } }
  async leave(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const c = this.c;
    await this.removeMember(id, 'left');
    if (!Object.keys(c.members).length) { await this.dir('/_del', { id: c.id, name: c.name }); await this.ctx.storage.deleteAll(); this.c = null; this.chat = []; return json({ ok: 1, disbanded: 1 }); }
    await this.save(true); await this.pushDir(); this.bcastState(); return json({ ok: 1 }); }
  async act(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const c = this.c, me = c.members[id], to = cleanId(b.to), T = to ? c.members[to] : null;
    const isL = me.role === 'leader', isC = me.role === 'co';
    switch (b.a) {
      case 'accept': case 'decline': { if (!isL && !isC) return err('role', 403); const r = c.reqs[to]; if (!r) return err('noreq');
        delete c.reqs[to];
        if (b.a === 'accept') { if (Object.keys(c.members).length >= CLAN_MAX) { await this.save(); return err('full'); }
          try { const w = await (await this.dir('/_who', { pid: to })).json(); if (w.clan && w.clan !== c.id) { await this.save(); this.bcastState(); return err('inclan'); } } catch {}
          c.members[to] = { n: r.n, lv: r.lv, role: 'member', j: Date.now(), seen: 0 }; c.sk[to] = r.h; this.sys(`✅ ${r.n} klana alındı (${me.n})`, { code: 'accepted', a: r.n, b: me.n }); await this.dir('/_mem', { pid: to, clan: c.id }); }
        await this.save(true); await this.pushDir(); this.bcastState(); return json({ ok: 1 }); }
      case 'kick': { if (!T || to === id) return err('target'); if (!(isL || (isC && T.role === 'member'))) return err('role', 403);
        c.kicked[to] = Date.now() + 24 * 3600e3; await this.removeMember(to, 'kick', me.n); await this.save(true); await this.pushDir(); this.bcastState(); return json({ ok: 1 }); }
      case 'promote': case 'demote': { if (!isL || !T || to === id) return err('role', 403); T.role = b.a === 'promote' ? 'co' : 'member';
        this.sys(b.a === 'promote' ? `⭐ ${T.n} yardımcı lider oldu` : `${T.n} üye yapıldı`, { code: b.a, a: T.n }); await this.save(true); this.bcastState(); return json({ ok: 1 }); }
      case 'lead': { if (!isL || !T || to === id) return err('role', 403); T.role = 'leader'; me.role = 'co'; this.sys(`👑 Liderlik ${T.n} kaptana geçti`, { code: 'lead', a: T.n }); await this.save(true); this.bcastState(); return json({ ok: 1 }); }
      case 'settings': { if (!isL) return err('role', 403); const s = b.set || {};
        if (s.name && s.name !== c.name) { const nm = nameOk(s.name); if (!nm) return err('name'); const r = await this.dir('/_rename', { id: c.id, from: c.name, to: nm }); if (!r.ok) return err('taken'); c.name = nm; }
        if (s.desc !== undefined) c.desc = filterText(s.desc, 80);
        if (s.emblem) c.emblem = cleanEmblem(s.emblem);
        if (s.join) c.join = s.join === 'open' ? 'open' : 'req';
        if (s.minLv !== undefined) c.minLv = Math.max(1, Math.min(200, parseInt(s.minLv, 10) || 1));
        this.sys(`⚙️ Klan ayarları güncellendi`, { code: 'settings' }); await this.save(true); await this.pushDir(); this.bcastState(); return json({ ok: 1 }); }
      case 'delmsg': { if (!isL && !isC) return err('role', 403); const m = this.chat.find((x) => x.i === b.mid); if (!m) return err('nomsg'); m.hid = 1; await this.save(true); this.bcast({ t: 'del', mid: b.mid }); return json({ ok: 1 }); }
    }
    return err('act'); }
  async chatPost(b, wsId) { const id = wsId || await this.auth(b); if (!id) return err('auth', 403); const c = this.c, m = c.members[id];
    const now = Date.now(); m.cm = (m.cm || []).filter((t) => now - t < 600e3); if (m.cm.length && now - m.cm[m.cm.length - 1] < 2000) return err('slow', 429); if (m.cm.length >= 30) return err('slow', 429);
    const x = filterText(b.txt, 140); if (!x) return err('empty'); m.cm.push(now);
    const msg = { i: rid(6), t: now, k: 'm', p: id, n: m.n, r: m.role, x }; this.chat.push(msg); if (this.chat.length > 100) this.chat.splice(0, this.chat.length - 100);
    await this.save(true); this.bcast({ t: 'msg', m: msg }); return json({ ok: 1, m: msg }); }
  async report(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const m = this.chat.find((x) => x.i === b.mid); if (!m || m.p === id) return err('nomsg');
    m.rep = m.rep || []; if (!m.rep.includes(id)) m.rep.push(id); if (m.rep.length >= 3) { m.hid = 1; this.bcast({ t: 'del', mid: m.i }); } await this.save(true); return json({ ok: 1 }); }
  async donReq(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const c = this.c, m = c.members[id], kind = b.kind === 'k' ? 'k' : 'p', amt = parseInt(b.amt, 10);
    if (!DREQ[kind].includes(amt)) return err('amt'); const now = Date.now(); if (m.lastReq && now - m.lastReq < DREQ_CD) return err('cd', 429);
    for (const [k, r] of Object.entries(c.dreq)) if (r.pid === id || now - r.t > DREQ_TTL) delete c.dreq[k];
    const r_ = rid(6); c.dreq[r_] = { pid: id, n: m.n, kind, amt, got: 0, t: now, donors: {} }; m.lastReq = now;
    const msg = this.sys('', { code: 'dreq', rid: r_, a: m.n, kind, amt }); await this.save(true); this.bcastState(); return json({ ok: 1, rid: r_, m: msg }); }
  async donate(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const c = this.c, me = c.members[id], r = c.dreq[b.rid];
    if (!r || Date.now() - r.t > DREQ_TTL) return err('noreq'); if (r.pid === id) return err('self'); if (!c.members[r.pid]) return err('noreq');
    const k = r.kind, step = DON_STEP[k], amt = Math.min(step, r.amt - r.got); if (amt <= 0) return err('done');
    const d = DAY(); if (!c.don[id] || c.don[id].d !== d) c.don[id] = { d, p: 0, k: 0 }; if (c.don[id][k] + amt > DON_DAY[k]) return err('daily', 429);
    c.don[id][k] += amt; r.got += amt; r.donors[id] = (r.donors[id] || 0) + amt; me.don = (me.don || 0) + amt; const R = c.members[r.pid]; R.rcv = (R.rcv || 0) + amt;
    c.pend[r.pid] = c.pend[r.pid] || { p: 0, k: 0 }; c.pend[r.pid][k] += amt; c.xp += k === 'k' ? amt * 20 : Math.round(amt / 5);
    if (r.got >= r.amt) delete c.dreq[b.rid];
    await this.save(); this.bcast({ t: 'don', rid: b.rid, got: r.got, amt: r.amt, by: me.n, kind: k, to: r.pid }); await this.pushDir();
    return json({ ok: 1, gave: amt, kind: k, left: DON_DAY[k] - c.don[id][k] }); }
  async claim(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const c = this.c, out = { p: 0, k: 0, s: 0, chests: [] };
    const pd = c.pend[id]; if (pd) { out.p += pd.p; out.k += pd.k; out.don = { p: pd.p, k: pd.k }; delete c.pend[id]; }
    c.claimed = c.claimed || {}; for (const [w, h] of Object.entries(c.hist || {})) { const key = w + ':' + id; if (c.claimed[key] || !h.who[id] || !h.t) continue; const R = CHEST_R[h.t]; out.p += R.p; out.k += R.k; out.s += R.s; out.chests.push({ w: +w, t: h.t, ...R }); c.claimed[key] = 1; }
    for (const k of Object.keys(c.claimed)) if (+k.split(':')[0] < weekOf() - 5) delete c.claimed[k];
    await this.save(); return json({ ok: 1, ...out }); }
  async xp(b) { const id = await this.auth(b); if (!id) return err('auth', 403); const c = this.c, now = Date.now(); if (c.xpT[id] && now - c.xpT[id] < 20000) return err('slow', 429);
    const pts = Math.max(0, Math.min(6000, parseInt(b.pts, 10) || 0)); c.xpT[id] = now; const lv0 = clanLv(c.xp); c.xp += pts; c.week.p += pts; c.week.who[id] = (c.week.who[id] || 0) + pts;
    const m = c.members[id]; m.wk = m.wk && m.wk.w === weekOf() ? m.wk : { w: weekOf(), p: 0 }; m.wk.p += pts; if (b.lv) m.lv = clampLv(b.lv);
    const lv1 = clanLv(c.xp); if (lv1 > lv0) this.sys(`🎉 Klan seviye atladı: Seviye ${lv1}`, { code: 'lvup', a: String(lv1) });
    await this.save(lv1 > lv0); await this.pushDir(); this.bcast({ t: 'xp', xp: c.xp, lv: lv1, wp: c.week.p }); return json({ ok: 1, xp: c.xp, lv: lv1, wp: c.week.p }); }
  // ---- canlı bağlantı ----
  async ws(req, url) { const id = cleanId(url.searchParams.get('id')), sk = cleanSk(url.searchParams.get('sk'));
    if (req.headers.get('Upgrade') !== 'websocket') return err('websocket', 426);
    if (!id || !sk || !this.c.sk[id] || this.c.sk[id] !== await hash(sk) || !this.c.members[id]) return err('auth', 403);
    const pair = new WebSocketPair(), [client, server] = Object.values(pair); this.ctx.acceptWebSocket(server); server.serializeAttachment({ id });
    this.c.members[id].seen = Date.now(); await this.save(); return new Response(null, { status: 101, webSocket: client }); }
  async webSocketMessage(ws, msg) { let o; try { o = JSON.parse(msg); } catch { return; } const a = ws.deserializeAttachment() || {}; if (!this.c || !this.c.members[a.id]) { try { ws.close(4005, 'removed'); } catch {} return; }
    if (o.t === 'chat') { const r = await this.chatPost({ txt: o.txt }, a.id); if (r.status !== 200) { try { ws.send(JSON.stringify({ t: 'err', err: (await r.json()).err })); } catch {} } } }
  async webSocketClose(ws) { try { ws.close(); } catch {} }
  async webSocketError(ws) { try { ws.close(); } catch {} }
}
