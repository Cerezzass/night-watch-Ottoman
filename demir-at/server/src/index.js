// =====================================================================
//  Drop Anchor! online sunucusu (Cloudflare Workers + Durable Objects)
//
//  GET  /health                         → "ok"
//  WS   /mm?id=&name=&lv=               → düello eşleştirme kuyruğu (Matchmaker)
//  WS   /room/:code?mode=&id=&name=&lv=&host=1   → maç odası (Room): düello ya da filo
//  GET  /boss?id=                       → bu haftanın dev boss durumu (+ oyuncunun katkısı)
//  POST /boss/hit   {id,name,pts}       → katkı ekle (oran ve miktar sınırlı)
//  GET  /boss/claim?week=&id=           → geçmiş haftanın sonucu (ödül için)
//  /clan/...                            → klanlar (ayrıntı: src/clan.js)
//  POST /t, /e · GET /stats, /panel     → anonim istatistik + hata raporu (ayrıntı: src/stats.js)
// =====================================================================

const WEEK_MS = 7 * 24 * 3600 * 1000;
const EPOCH = Date.UTC(2024, 0, 1); // Pazartesi 00:00 UTC
const weekOf = (t = Date.now()) => Math.floor((t - EPOCH) / WEEK_MS);
const weekEnd = (w) => EPOCH + (w + 1) * WEEK_MS;
const BOSS_KINDS = ['kraken', 'leviathan', 'cthulhu', 'queen', 'dragon'];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const cleanName = (s) => filterText(String(s || '').replace(/[\u0000-\u001f<>&"'`\\]/g, '').trim(), 16) || 'Kaptan';
const cleanId = (s) => (/^[a-z0-9-]{6,40}$/i.test(String(s || '')) ? String(s) : null);
const clampLv = (v) => Math.max(1, Math.min(999, parseInt(v, 10) || 1));
const randCode = (n = 6) => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; const b = crypto.getRandomValues(new Uint8Array(n)); for (const x of b) s += A[x % A.length]; return s; };

import GAME_HTML from '../public/oyna/index.html';
import { ClanDir, Clan, clanRoute, filterText } from './clan.js';
export { ClanDir, Clan };
import { Stats, statsRoute } from './stats.js';
import PANEL_HTML from './panel.html';
export { Stats };
const PAGE_HDR = { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'no-cache' };

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    // deneme sayfası: oyunun kendisi (arama motorlarına kapalı)
    if (p === '/') return Response.redirect(url.origin + '/oyna/', 302);
    if (p === '/oyna' || p === '/oyna/') return new Response(GAME_HTML, { headers: PAGE_HDR });
    if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain' } });
    if (p === '/health') return new Response('ok', { headers: CORS });
    if (p === '/mm') {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ err: 'websocket' }, 426);
      return env.MM.get(env.MM.idFromName('global')).fetch(req);
    }
    const m = p.match(/^\/room\/([A-Z0-9]{4,8})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ err: 'websocket' }, 426);
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    if (p.startsWith('/clan/')) return clanRoute(req, env, url);
    if (p === '/t' || p === '/e' || p === '/stats' || p === '/stats/errdel' || p === '/panel') return statsRoute(req, env, url, PANEL_HTML, ctx);
    if (p === '/boss' || p === '/boss/hit' || p === '/boss/claim') {
      return env.BOSS.get(env.BOSS.idFromName('world')).fetch(req);
    }
    return json({ err: 'notfound' }, 404);
  },
};

// ---------------------------------------------------------------------
//  Ortak: WebSocket yardımcıları (hibernation API)
// ---------------------------------------------------------------------
const STALE_MS = 8000; // bu kadar süre ses vermeyen bağlantı kopmuş sayılır
function att(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
function send(ws, o) { try { ws.send(JSON.stringify(o)); } catch { /* bağlantı kapanmış */ } }
function parse(msg) { if (typeof msg !== 'string' || msg.length > 4096) return null; try { const o = JSON.parse(msg); return o && typeof o === 'object' ? o : null; } catch { return null; } }
// basit hız sınırı: saniyede en fazla N mesaj
function rateOk(ws, a, n = 25) { const now = Date.now(); if (!a.rw || now - a.rw > 1000) { a.rw = now; a.rc = 0; } a.rc = (a.rc || 0) + 1; if (a.rc > n) return false; return true; }

// ---------------------------------------------------------------------
//  Matchmaker: düello kuyruğu. İki oyuncu bulunca oda kodu verir.
// ---------------------------------------------------------------------
export class Matchmaker {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async fetch(req) {
    const url = new URL(req.url);
    const id = cleanId(url.searchParams.get('id'));
    if (!id) return json({ err: 'id' }, 400);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, name: cleanName(url.searchParams.get('name')), lv: clampLv(url.searchParams.get('lv')), t: Date.now() });
    // aynı oyuncunun eski kuyruk bağlantısını kapat
    for (const ws of this.ctx.getWebSockets()) if (ws !== server && att(ws).id === id) { try { ws.close(4000, 'dup'); } catch {} }
    send(server, { t: 'queued', n: this.ctx.getWebSockets().length });
    this.tryPair();
    return new Response(null, { status: 101, webSocket: client });
  }
  tryPair() {
    const now = Date.now();
    // 8 sn'dir ses vermeyen (sessizce kopmuş) bekleyenler eşleştirilmez
    const q = this.ctx.getWebSockets().map((ws) => ({ ws, a: att(ws) })).filter((x) => {
      if (x.a.done) return false;
      if (now - (x.a.ls || x.a.t) > 8000) { try { x.ws.close(4003, 'stale'); } catch {} return false; }
      return true;
    }).sort((x, y) => x.a.t - y.a.t);
    while (q.length >= 2) {
      const A = q.shift();
      // en yakın seviyedeki rakip (bekledikçe seviye farkı toleransı artar)
      const wait = (Date.now() - A.a.t) / 1000;
      const tol = 5 + wait * 2;
      let bi = -1, bd = 1e9;
      q.forEach((B, i) => { const d = Math.abs(B.a.lv - A.a.lv); if (d < bd) { bd = d; bi = i; } });
      if (bi < 0 || bd > tol) continue;
      const B = q.splice(bi, 1)[0];
      const room = randCode(6), lv = Math.max(1, Math.round((A.a.lv + B.a.lv) / 2)), seed = (crypto.getRandomValues(new Uint32Array(1))[0] >>> 0);
      A.a.done = 1; B.a.done = 1; A.ws.serializeAttachment(A.a); B.ws.serializeAttachment(B.a);
      send(A.ws, { t: 'match', room, side: 0, lv, seed, opp: { name: B.a.name, lv: B.a.lv } });
      send(B.ws, { t: 'match', room, side: 1, lv, seed, opp: { name: A.a.name, lv: A.a.lv } });
      try { A.ws.close(1000, 'matched'); } catch {}
      try { B.ws.close(1000, 'matched'); } catch {}
    }
  }
  async webSocketMessage(ws, msg) {
    const a = att(ws); a.ls = Date.now(); ws.serializeAttachment(a);
    const o = parse(msg); if (!o) return;
    if (o.t === 'ping') send(ws, { t: 'pong', n: this.ctx.getWebSockets().length });
    this.tryPair();
  }
  async webSocketClose(ws) { try { ws.close(); } catch {} }
  async webSocketError(ws) { try { ws.close(); } catch {} }
}

// ---------------------------------------------------------------------
//  Room: tek bir düello ya da filo maçı (en fazla 2 oyuncu)
//  düello: 'send' (korsan gönder), 'st' (durum), 'dead' → kazanan belirlenir
//  filo:   'st', 'gift' (yardım), 'bhit' (ortak boss hasarı), 'dead', 'win'
// ---------------------------------------------------------------------
export class Room {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.s = null;
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; });
    // ping'e nesne uyandırılmadan cevap verilir (ücretsiz ve gecikmesiz kopma tespiti)
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}')); } catch { /* eski çalışma zamanı */ }
  }
  async save() { await this.ctx.storage.put('s', this.s); }
  // kopan tarafa son tarih (dl) verilir; o zamana kadar dönmezse maçtan ayrılmış sayılır.
  // Sürekli kopuk kalan oyuncunun süresi yeni olaylarla uzamaz.
  async markGone(side, ms) {
    const dl = (this.s.dl ||= {});
    if (!dl[side]) { dl[side] = Date.now() + ms; await this.save(); }
    await this.schedule();
  }
  async schedule() {
    const ts = Object.values(this.s.dl || {}).filter(Boolean); if (!ts.length) return;
    const at = Math.min(...ts), cur = await this.ctx.storage.getAlarm();
    if (cur === null || cur > at) await this.ctx.storage.setAlarm(at);
  }
  // son haber: son mesaj ya da sunucunun otomatik cevapladığı son ping
  lastSeen(x) { let t = x.a.ls || 0; try { const d = this.ctx.getWebSocketAutoResponseTimestamp(x.ws); if (d) t = Math.max(t, +d); } catch {} return t; }
  alive(x) { return Date.now() - this.lastSeen(x) < STALE_MS; }
  players() { return this.ctx.getWebSockets().map((ws) => ({ ws, a: att(ws) })).filter((x) => x.a.side !== undefined && (x.ws.readyState === undefined || x.ws.readyState === 1) && !x.a.gone); }
  other(side) { return this.players().find((x) => x.a.side !== side && this.alive(x)); }
  // korsan / yardım iletimi: her mesaja sıra numarası (k) verilir ve son 30'u saklanır;
  // kopup dönen oyuncuya hepsi yeniden gönderilir, oyun k ile tekrarları ayıklar
  relay(tgt, msg) {
    const L = ((this.s.log ||= {})[tgt] ||= []); msg.k = this.s.k = (this.s.k || 0) + 1;
    L.push(msg); while (L.length > 30) L.shift();
    const T = this.players().find((x) => x.a.side === tgt && this.alive(x)); if (T) send(T.ws, msg);
  }
  async fetch(req) {
    const url = new URL(req.url);
    const id = cleanId(url.searchParams.get('id'));
    const mode = url.searchParams.get('mode') === 'fleet' ? 'fleet' : 'duel';
    const host = url.searchParams.get('host') === '1';
    if (!id) return json({ err: 'id' }, 400);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const fail = (err) => { send(server, { t: 'err', err }); try { server.close(4001, err); } catch {} return new Response(null, { status: 101, webSocket: client }); };
    const now = Date.now();
    // eski / bitmiş oda temizlenir
    const re = url.searchParams.get('re') === '1'; // kopup geri dönen oyuncu: odayı sıfırlama
    if (this.s && (this.s.ended || now - this.s.created > 3 * 3600e3) && host && !re) this.s = null;
    if (!this.s) {
      if (mode === 'fleet' && !host) return fail('notfound');
      this.s = { mode, created: now, lv: clampLv(url.searchParams.get('lv')), seed: parseInt(url.searchParams.get('seed'), 10) >>> 0 || ((Math.random() * 2 ** 32) >>> 0), started: 0, ended: 0, dead: {}, boss: { max: 0, dmg: 0 } };
    }
    if (this.s.mode !== mode) return fail('mode');
    if (this.s.ended) {
      // maç sen kopukken bittiyse sonucu geri dönünce öğrenirsin
      if (this.s.ids && this.s.ids[id] !== undefined) { send(server, { t: 'end', winner: this.s.win, reason: this.s.why }); try { server.close(1000, 'ended'); } catch {} return new Response(null, { status: 101, webSocket: client }); }
      return fail('ended');
    }
    const ps = this.players();
    // yeniden bağlanma: aynı id aynı tarafı alır
    let side = ps.find((x) => x.a.id === id)?.a.side;
    // eski bağlantısı tamamen kapanmış oyuncu da kendi tarafına döner
    const known = this.s.ids && this.s.ids[id];
    if (side === undefined && known !== undefined && !ps.some((x) => x.a.side === known)) side = known;
    if (side === undefined) {
      // başlamış maçta kopan oyuncunun yerini başkası alamaz
      if (ps.length >= 2 || (this.s.started && Object.keys(this.s.ids || {}).length >= 2)) return fail('full');
      side = ps.some((x) => x.a.side === 0) ? 1 : 0;
    } else {
      for (const x of ps) if (x.a.id === id) { x.a.gone = 1; x.ws.serializeAttachment(x.a); try { x.ws.close(4002, 'replaced'); } catch {} }
    }
    server.serializeAttachment({ id, side, name: cleanName(url.searchParams.get('name')), lv: clampLv(url.searchParams.get('lv')), ls: now });
    (this.s.ids ||= {})[id] = side;
    if (this.s.dl) delete this.s.dl[side];
    await this.save();
    send(server, { t: 'joined', side, mode, code: url.pathname.split('/').pop(), lv: this.s.lv, seed: this.s.seed, now: Date.now() });
    // iki oyuncu tamamsa başlat
    const all = this.players().filter((x) => x.ws !== server).concat([{ ws: server, a: att(server) }]);
    if (all.length === 2 && !this.s.started) {
      this.s.started = Date.now() + 3500;
      await this.save();
      const info = all.map((x) => ({ side: x.a.side, name: x.a.name, lv: x.a.lv }));
      for (const x of all) send(x.ws, { t: 'ready', startAt: this.s.started, now: Date.now(), lv: this.s.lv, seed: this.s.seed, players: info });
    } else if (all.length === 2 && this.s.started) {
      const o = all.find((x) => x.ws !== server);
      if (o) send(o.ws, { t: 'back', side });
      send(server, { t: 'ready', startAt: this.s.started, now: Date.now(), lv: this.s.lv, seed: this.s.seed, players: all.map((x) => ({ side: x.a.side, name: x.a.name, lv: x.a.lv })), resume: 1 });
      // kopukken gönderilen korsanlar, ortak boss canı ve arkadaşın durumu geri dönene iletilir
      for (const m of (this.s.log && this.s.log[side]) || []) send(server, m);
      if (this.s.mode === 'fleet' && this.s.boss.max) send(server, { t: 'bhp', max: this.s.boss.max, dmg: this.s.boss.dmg });
      if (this.s.dead[1 - side]) send(server, { t: 'pdead', side: 1 - side });
    } else {
      send(server, { t: 'wait' });
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  async end(winner, reason) {
    if (this.s.ended) return;
    this.s.ended = Date.now(); this.s.win = winner; this.s.why = reason;
    await this.save();
    for (const x of this.players()) send(x.ws, { t: 'end', winner, reason });
  }
  async webSocketMessage(ws, msg) {
    const a = att(ws); if (a.side === undefined || !this.s) return;
    a.ls = Date.now(); const wasStale = a.stale; a.stale = 0;
    const over = !rateOk(ws, a);
    ws.serializeAttachment(a);
    const o = parse(msg); if (!o || this.s.ended) return;
    // hız sınırı aşılırsa yalnızca sık gelen mesajlar atılır; batma / bitirme / ayrılma / boss tanımı asla kaybolmaz
    if (over && !['dead', 'win', 'leave', 'bset'].includes(o.t)) return;
    const O = this.other(a.side);
    if (wasStale && O) send(O.ws, { t: 'back', side: a.side });
    if (this.s.dl && this.s.dl[a.side]) { delete this.s.dl[a.side]; await this.save(); }
    // sessiz kopma tespiti: karşı taraf 8 sn'dir ses vermiyorsa kopmuş say, 10 sn daha bekle
    if (this.s.started && !O) {
      const P = this.players().find((x) => x.a.side !== a.side);
      if (P && !P.a.stale) { P.a.stale = 1; P.ws.serializeAttachment(P.a); send(ws, { t: 'drop', side: P.a.side }); await this.markGone(P.a.side, 10000); }
    }
    switch (o.t) {
      case 'ping': send(ws, { t: 'pong', now: Date.now() }); break;
      case 'st': // durum: can, dalga, öldürme, kuleler — rakibe/arkadaşa iletilir
        if (O) send(O.ws, { t: 'opp', hp: +o.hp || 0, hpMax: +o.hpMax || 1, wave: o.wave | 0, kills: o.kills | 0, tw: Array.isArray(o.tw) ? o.tw.slice(0, 6) : [], gold: o.gold | 0 });
        break;
      case 'send': // düello: rakibe korsan gönder
        if (this.s.mode !== 'duel') break;
        this.relay(1 - a.side, { t: 'recv', n: Math.max(1, Math.min(12, o.n | 0)), kind: String(o.kind || 'boat').slice(0, 12), elite: !!o.elite });
        await this.save();
        break;
      case 'gift': // filo: altın / tamir / kule yardımı
        if (this.s.mode !== 'fleet') break;
        this.relay(1 - a.side, { t: 'gift', kind: String(o.kind || '').slice(0, 12), amt: Math.max(0, Math.min(1e7, +o.amt || 0)), tw: o.tw | 0, from: a.name });
        await this.save();
        break;
      case 'emote': if (O) send(O.ws, { t: 'emote', e: String(o.e || '').slice(0, 4) }); break;
      case 'bset': // filo: ortak boss canı (ilk gelen belirler)
        if (this.s.mode !== 'fleet') break;
        if (!this.s.boss.max) { this.s.boss = { max: Math.max(1, +o.max || 1), dmg: 0 }; await this.save(); }
        for (const x of this.players()) send(x.ws, { t: 'bhp', max: this.s.boss.max, dmg: this.s.boss.dmg });
        break;
      case 'bhit': {
        if (this.s.mode !== 'fleet' || !this.s.boss.max) break;
        const d = Math.max(0, Math.min(this.s.boss.max * 0.25, +o.d || 0));
        this.s.boss.dmg = Math.min(this.s.boss.max, this.s.boss.dmg + d);
        const nowt = Date.now();
        if (!this.s.boss.lb || nowt - this.s.boss.lb > 150 || this.s.boss.dmg >= this.s.boss.max) {
          this.s.boss.lb = nowt;
          for (const x of this.players()) send(x.ws, { t: 'bhp', max: this.s.boss.max, dmg: this.s.boss.dmg });
        }
        if (this.s.boss.dmg >= this.s.boss.max) await this.end(-1, 'bossdown');
        else await this.save();
        break;
      }
      case 'dead':
        this.s.dead[a.side] = 1; await this.save();
        if (this.s.mode === 'duel') await this.end(1 - a.side, 'sunk');
        else { if (O) send(O.ws, { t: 'pdead', side: a.side }); if (this.s.dead[0] && this.s.dead[1]) await this.end(-2, 'allsunk'); }
        break;
      case 'win': // filo: dalgalar bitti
        if (this.s.mode === 'fleet') await this.end(-1, 'cleared');
        break;
      case 'leave':
        await this.leave(a);
        try { ws.close(1000, 'leave'); } catch {}
        break;
    }
  }
  async leave(a) {
    if (!this.s || this.s.ended) return;
    const O = this.other(a.side);
    if (this.s.mode === 'duel') {
      if (this.s.started && Date.now() >= this.s.started) await this.end(1 - a.side, 'left');
      else { if (O) send(O.ws, { t: 'left', side: a.side }); this.s.ended = Date.now(); await this.save(); }
    } else if (O) send(O.ws, { t: 'left', side: a.side });
  }
  async webSocketClose(ws) {
    const a = att(ws);
    try { ws.close(); } catch {}
    if (a.side === undefined || !this.s || this.s.ended) return;
    // yerine yeni bağlantı açılmışsa (yeniden bağlanma) eski soketin kapanması önemsiz
    if (a.gone || this.players().some((x) => x.a.id === a.id && x.ws !== ws)) return;
    // kısa kopmalarda (ör. Wi-Fi → mobil veri geçişi) 15 sn yeniden bağlanma süresi
    await this.markGone(a.side, 15000);
    const O = this.other(a.side); if (O) send(O.ws, { t: 'drop', side: a.side });
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }
  async alarm() {
    if (!this.s || this.s.ended) return;
    // son tarihi geçmiş ve hâlâ dönmemiş (kapalı ya da 8 sn'dir sessiz) taraf maçtan ayrılmış sayılır
    const now = Date.now(), dl = this.s.dl || {};
    const ps = this.players().filter((x) => this.alive(x));
    for (const sd of [0, 1]) {
      if (!dl[sd]) continue;
      if (ps.some((x) => x.a.side === sd)) { delete dl[sd]; continue; }
      if (dl[sd] <= now + 50) { delete dl[sd]; await this.leave({ side: sd }); if (this.s.ended) return; }
    }
    await this.save(); await this.schedule();
  }
}

// ---------------------------------------------------------------------
//  WorldBoss: haftalık dev boss. Tüm oyuncuların katkısı tek bir cana işler.
//  Katkı "puan" olarak gelir (maç sonunda temizlenen dalga × level vb.), sunucu sınırlar.
// ---------------------------------------------------------------------
export class WorldBoss {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.m = null;
    ctx.blockConcurrencyWhile(async () => { this.m = (await ctx.storage.get('meta')) || null; await this.rotate(); });
  }
  async rotate() {
    const w = weekOf();
    if (this.m && this.m.week === w) return;
    let maxHp = 250000;
    if (this.m) {
      // geçen haftayı arşivle; can bir sonraki hafta sonuca göre ayarlanır
      const prev = this.m;
      await this.ctx.storage.put('w:' + prev.week, { week: prev.week, kind: prev.kind, maxHp: prev.maxHp, dead: prev.hp <= 0, deadAt: prev.deadAt || 0, players: prev.players, top: prev.top });
      maxHp = prev.hp <= 0 ? Math.round(prev.maxHp * (prev.deadAt && prev.deadAt - (weekEnd(prev.week) - WEEK_MS) < 3 * 24 * 3600e3 ? 1.6 : 1.25)) : Math.max(50000, Math.round(prev.maxHp * 0.8));
      // 4 haftadan eski kayıtları temizle
      const old = await this.ctx.storage.list({ prefix: 'c:', limit: 2000 });
      const del = [];
      for (const k of old.keys()) { const wk = parseInt(k.split(':')[1], 10); if (wk < w - 4) del.push(k); }
      for (let i = 0; i < del.length; i += 128) await this.ctx.storage.delete(del.slice(i, i + 128));
      const arch = await this.ctx.storage.list({ prefix: 'w:' });
      for (const k of arch.keys()) if (parseInt(k.slice(2), 10) < w - 4) await this.ctx.storage.delete(k);
    }
    this.m = { week: w, kind: BOSS_KINDS[((w % BOSS_KINDS.length) + BOSS_KINDS.length) % BOSS_KINDS.length], maxHp, hp: maxHp, players: 0, top: [], deadAt: 0 };
    await this.ctx.storage.put('meta', this.m);
  }
  state(me) {
    const m = this.m;
    return { week: m.week, kind: m.kind, maxHp: m.maxHp, hp: Math.max(0, m.hp), dead: m.hp <= 0, players: m.players, endsAt: weekEnd(m.week), top: m.top.slice(0, 10), me: me || null, now: Date.now() };
  }
  async fetch(req) {
    await this.rotate();
    const url = new URL(req.url);
    if (url.pathname === '/boss' && req.method === 'GET') {
      const id = cleanId(url.searchParams.get('id'));
      const me = id ? (await this.ctx.storage.get('c:' + this.m.week + ':' + id)) || null : null;
      return json(this.state(me));
    }
    if (url.pathname === '/boss/hit' && req.method === 'POST') {
      let b; try { b = await req.json(); } catch { return json({ err: 'json' }, 400); }
      const id = cleanId(b.id); if (!id) return json({ err: 'id' }, 400);
      const key = 'c:' + this.m.week + ':' + id;
      const cur = (await this.ctx.storage.get(key)) || { n: cleanName(b.name), p: 0, h: 0, last: 0 };
      const now = Date.now();
      if (now - cur.last < 20000) return json({ err: 'slow', ...this.state(cur) }, 429); // maç başına bir katkı
      const pts = Math.max(0, Math.min(6000, Math.round(+b.pts || 0)));
      if (!pts) return json(this.state(cur));
      if (!cur.p) this.m.players++;
      cur.p += pts; cur.h++; cur.last = now; cur.n = cleanName(b.name);
      if (this.m.hp > 0) { this.m.hp -= pts; if (this.m.hp <= 0) { this.m.hp = 0; this.m.deadAt = now; } }
      // ilk 50 sıralama
      const t = this.m.top.filter((x) => x.id !== id); t.push({ id, n: cur.n, p: cur.p }); t.sort((x, y) => y.p - x.p); this.m.top = t.slice(0, 50);
      await this.ctx.storage.put(key, cur);
      await this.ctx.storage.put('meta', this.m);
      return json(this.state(cur));
    }
    if (url.pathname === '/boss/claim' && req.method === 'GET') {
      const id = cleanId(url.searchParams.get('id')); const wk = parseInt(url.searchParams.get('week'), 10);
      if (!id || !(wk < this.m.week)) return json({ err: 'week' }, 400);
      const W = await this.ctx.storage.get('w:' + wk); if (!W) return json({ err: 'nodata' }, 404);
      const me = (await this.ctx.storage.get('c:' + wk + ':' + id)) || null;
      const rank = me ? W.top.findIndex((x) => x.id === id) + 1 : 0;
      return json({ week: wk, kind: W.kind, dead: W.dead, maxHp: W.maxHp, players: W.players, me, rank: rank || null });
    }
    return json({ err: 'notfound' }, 404);
  }
}
