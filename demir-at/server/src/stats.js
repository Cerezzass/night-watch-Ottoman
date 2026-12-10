// =====================================================================
//  Anonim istatistik + hata raporu
//
//  POST /t  {v, e:{sayaç:adet}}      → günlük sayaçlar (kimlik saklanmaz)
//  POST /e  {v, m, s, cx}            → hata raporu (mesaj + yığın; aynı hatalar gruplanır)
//  GET  /stats?k=ANAHTAR&days=30     → panel verisi (JSON)
//  POST /stats/errdel?k=ANAHTAR {h}  → bir hata grubunu sil ("çözüldü")
//  GET  /panel?k=ANAHTAR             → panel sayfası
//
//  Oyuncu kimliği, IP ya da çerez SAKLANMAZ. IP yalnızca bellekte hız sınırı için kullanılır.
//
//  Ücretsiz plan bütçesi (günde 100.000 Durable Object isteği + 100.000 satır yazma, online
//  özelliklerle ortak) için: gelen sayaçlar Worker belleğinde ~20 sn biriktirilir, Stats
//  nesnesine TEK istekle gönderilir ve günün bütün sayaçları TEK satırda (JSON) tutulur.
// =====================================================================
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'cache-control': 'no-store', ...CORS } });
const dayOf = (t = Date.now()) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
const KEY_RE = /^[a-z0-9_:.\-]{1,40}$/;
const COH_RE = /^D(\d{8})\/(coh|ret:\d{1,2})$/;
const MAX_KEYS_DAY = 3000, MAX_ERR_GROUPS = 300, KEEP_DAYS = 120, KEEP_ERR_DAYS = 60;
function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); }
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
// yığındaki adresleri at: gruplama sürümden ve alan adından bağımsız olsun
const stripUrls = (s) => s.replace(/(?:https?|file|blob|about):[^\s)]*?(?=:\d+:\d+|[\s)]|$)/g, '');
function errKey(m, s) {
  const nm = m.replace(/\d+/g, '#').slice(0, 120);
  const lines = stripUrls(s).split('\n').map((x) => x.trim()).filter(Boolean);
  let fr = '';
  for (const l of lines) { const a = l.match(/^at ([^\s(]+) \(/) || l.match(/^([^@\s]+)@/); if (a) { fr = a[1]; break; } }
  if (!fr) { const l = lines.find((x) => /:\d+:\d+/.test(x)); fr = l ? (l.match(/:\d+:\d+/) || [''])[0] : ''; }
  return fnv(nm + '|' + fr);
}
// sabit zamanlı karşılaştırma
function sameKey(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

// ---------------------------------------------------------------------
//  Worker tarafı: doğrula, bellekte biriktir, toplu gönder
// ---------------------------------------------------------------------
const BUF = { c: {}, e: new Map(), n: 0, keys: 0, timer: false, rl: new Map() };
// dakikada en fazla n istek (IP başına, yalnızca bellekte)
function rate(ip, kind, n) {
  const now = Date.now(), k = kind + ip; let r = BUF.rl.get(k);
  if (!r || now - r.t > 60000) { if (BUF.rl.size > 5000) BUF.rl.clear(); r = { t: now, c: 0 }; BUF.rl.set(k, r); }
  return ++r.c <= n;
}
function add(k, n) { if (!(k in BUF.c)) { if (BUF.keys >= MAX_KEYS_DAY) return; BUF.keys++; } BUF.c[k] = (BUF.c[k] || 0) + n; BUF.n++; }
function addCounters(ev) {
  const lo = dayOf(Date.now() - 70 * 864e5), hi = dayOf(Date.now() + 864e5);
  let i = 0;
  for (const k in ev) {
    if (++i > 60) break;
    const n = Math.max(1, Math.min(500, Math.floor(+ev[k]) || 1));
    const c = k.match(COH_RE);
    if (c) { if (c[1] >= lo && c[1] <= hi) add(k, Math.min(n, 2)); continue; } // elde tutma: kurulum günü anahtarın içinde
    if (KEY_RE.test(k)) add(k, n);
  }
}
function addErr(b, uaRaw) {
  const m = clip(b && b.m, 300).trim(); if (!m) return false;
  const s = stripUrls(clip(b.s, 2000)), cx = clip(b.cx, 200), ua = clip(uaRaw, 180), v = Math.max(0, Math.min(99999, parseInt(b.v, 10) || 0));
  const h = errKey(m, s), now = Date.now(), o = BUF.e.get(h);
  if (o) { o.n++; o.last = now; o.v0 = Math.min(o.v0, v); o.v1 = Math.max(o.v1, v); o.ua = ua; o.cx = cx; }
  else if (BUF.e.size < 100) BUF.e.set(h, { h, m, s, n: 1, first: now, last: now, v0: v, v1: v, ua, cx });
  add('err', 1); if (v) add('err:v' + v, 1);
  return true;
}
const stub = (env) => env.STATS.get(env.STATS.idFromName('global'));
async function flush(env) {
  if (!BUF.n) return;
  const body = JSON.stringify({ c: BUF.c, e: [...BUF.e.values()] });
  BUF.c = {}; BUF.e = new Map(); BUF.n = 0; BUF.keys = 0;
  try { await stub(env).fetch(new Request('https://stats/ingest', { method: 'POST', headers: { 'content-type': 'application/json' }, body })); } catch {}
}
function schedule(env, ctx) {
  if (BUF.n >= 2000) { ctx.waitUntil(flush(env)); return; }
  if (BUF.timer) return;
  BUF.timer = true;
  const ms = Math.max(0, Math.min(25, parseInt(env.TEL_BUF, 10) || 20)) * 1000;
  ctx.waitUntil(new Promise((r) => setTimeout(r, ms)).then(() => { BUF.timer = false; return flush(env); }));
}
const reply = (env) => json({ ok: 1, iv: Math.max(30, Math.min(900, parseInt(env.TEL_IV, 10) || 180)), off: env.TEL_OFF === '1' ? 1 : 0 });

export async function statsRoute(req, env, url, PANEL_HTML, ctx) {
  const p = url.pathname;
  if (p === '/t' || p === '/e') {
    if (req.method !== 'POST') return json({ err: 'method' }, 405);
    if (env.TEL_OFF === '1') return reply(env);
    const ip = req.headers.get('CF-Connecting-IP') || '?';
    if (!rate(ip, p, p === '/t' ? 30 : 10)) return json({ err: 'rate' }, 429);
    let b; try { const tx = await req.text(); if (tx.length > (p === '/t' ? 6000 : 8000)) return json({ err: 'big' }, 413); b = JSON.parse(tx); } catch { return json({ err: 'json' }, 400); }
    if (p === '/t') {
      const ev = b && typeof b.e === 'object' && b.e ? b.e : null; if (!ev) return json({ err: 'e' }, 400);
      addCounters(ev);
    } else if (!addErr(b, req.headers.get('User-Agent'))) return json({ err: 'm' }, 400);
    schedule(env, ctx);
    return reply(env);
  }
  // --- aşağısı yalnızca anahtarla ---
  if (!sameKey(url.searchParams.get('k') || '', env.STATS_KEY || '')) return json({ err: 'forbidden' }, 403);
  if (p === '/panel') return new Response(PANEL_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  await flush(env); // bu Worker örneğinde bekleyenler panele yansısın
  return stub(env).fetch(new Request('https://stats' + p + url.search, { method: req.method, headers: { 'content-type': 'application/json' }, body: req.method === 'POST' ? req.body : undefined }));
}

// ---------------------------------------------------------------------
//  Stats Durable Object: gün başına tek satır (JSON) + hata grupları
// ---------------------------------------------------------------------
export class Stats {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS d(day TEXT PRIMARY KEY, j TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS e(h TEXT PRIMARY KEY, m TEXT, s TEXT, n INTEGER, first INTEGER, last INTEGER, v0 INTEGER, v1 INTEGER, ua TEXT, cx TEXT)');
    this.day = ''; this.obj = null; // bugünün sayaçları bellekte de durur
  }
  today() {
    const d = dayOf();
    if (this.day !== d) {
      const r = this.sql.exec('SELECT j FROM d WHERE day=?', d).toArray()[0];
      let o = {}; try { if (r) o = JSON.parse(r.j) || {}; } catch {}
      this.day = d; this.obj = o;
    }
    return this.obj;
  }
  prune() {
    this.sql.exec('DELETE FROM d WHERE day<?', dayOf(Date.now() - KEEP_DAYS * 864e5));
    this.sql.exec('DELETE FROM e WHERE last<?', Date.now() - KEEP_ERR_DAYS * 864e5);
  }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname;
    if (p === '/ingest' && req.method === 'POST') {
      let b; try { b = await req.json(); } catch { return json({ err: 'json' }, 400); }
      const o = this.today(); let size = Object.keys(o).length;
      const bump = (k, n) => { if (!(k in o)) { if (size >= MAX_KEYS_DAY) { k = '_overflow'; if (!(k in o)) size++; } else size++; } o[k] = (o[k] || 0) + n; };
      for (const x of (b && Array.isArray(b.e) ? b.e : []).slice(0, 100)) {
        if (!x || typeof x.h !== 'string') continue;
        const has = this.sql.exec('SELECT 1 FROM e WHERE h=?', x.h).toArray().length > 0;
        if (!has && this.sql.exec('SELECT COUNT(*) AS n FROM e').one().n >= MAX_ERR_GROUPS) { bump('err_overflow', 1); continue; }
        this.sql.exec('INSERT INTO e(h,m,s,n,first,last,v0,v1,ua,cx) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(h) DO UPDATE SET n=n+excluded.n,last=excluded.last,v1=max(v1,excluded.v1),v0=min(v0,excluded.v0),ua=excluded.ua,cx=excluded.cx,s=excluded.s,m=excluded.m',
          x.h, clip(x.m, 300), clip(x.s, 2000), Math.max(1, x.n | 0), +x.first || Date.now(), +x.last || Date.now(), x.v0 | 0, x.v1 | 0, clip(x.ua, 180), clip(x.cx, 200));
      }
      const c = b && typeof b.c === 'object' && b.c ? b.c : {};
      for (const k in c) { const n = Math.floor(+c[k]); if (n > 0 && k.length <= 48) bump(k, n); }
      this.sql.exec('INSERT INTO d(day,j) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET j=excluded.j', this.day, JSON.stringify(o));
      if (Math.random() < 0.01) this.prune();
      return json({ ok: 1 });
    }
    if (p === '/stats' && req.method === 'GET') {
      const days = Math.max(1, Math.min(90, parseInt(url.searchParams.get('days'), 10) || 30));
      const from = dayOf(Date.now() - (days - 1) * 864e5), out = {};
      for (const r of this.sql.exec('SELECT day,j FROM d WHERE day>=? ORDER BY day', from)) { try { out[r.day] = JSON.parse(r.j) || {}; } catch { out[r.day] = {}; } }
      const errs = this.sql.exec('SELECT h,m,s,n,first,last,v0,v1,ua,cx FROM e ORDER BY last DESC LIMIT 150').toArray();
      return json({ today: dayOf(), from, days: out, errs, now: Date.now() });
    }
    if (p === '/stats/errdel' && req.method === 'POST') {
      let b; try { b = await req.json(); } catch { return json({ err: 'json' }, 400); }
      if (b && b.all === 1) this.sql.exec('DELETE FROM e'); else this.sql.exec('DELETE FROM e WHERE h=?', clip(b && b.h, 20));
      return json({ ok: 1 });
    }
    return json({ err: 'notfound' }, 404);
  }
}
