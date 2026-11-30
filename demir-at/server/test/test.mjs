// Sunucu testi: node test/test.mjs [taban-url]   (önce: npm run dev)
import WebSocket from 'ws';
const BASE = process.argv[2] || 'http://localhost:8787';
const WSB = BASE.replace(/^http/, 'ws');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('  ✔', m); } else { fails++; console.log('  ✘', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function client(path) {
  const ws = new WebSocket(WSB + path); const msgs = []; const waiters = [];
  ws.on('message', (d) => { const o = JSON.parse(d.toString()); const w = waiters.find((x) => x.f(o)); if (w) { waiters.splice(waiters.indexOf(w), 1); w.r(o); } else msgs.push(o); });
  const c = {
    ws, msgs,
    open: () => new Promise((r, j) => { ws.on('open', r); ws.on('error', j); }),
    send: (o) => ws.send(JSON.stringify(o)),
    wait: (t, ms = 4000) => new Promise((r, j) => { const f = typeof t === 'function' ? t : (o) => o.t === t; const hit = msgs.find(f); if (hit) { msgs.splice(msgs.indexOf(hit), 1); return r(hit); } const w = { f, r }; waiters.push(w); setTimeout(() => { const i = waiters.indexOf(w); if (i >= 0) { waiters.splice(i, 1); j(new Error('timeout ' + (typeof t === 'string' ? t : 'fn'))); } }, ms); }),
    closed: () => new Promise((r) => ws.on('close', (code) => r(code))),
  };
  return c;
}
const id = (p) => p + '-' + Math.random().toString(36).slice(2, 10);

async function testMatch() {
  console.log('Eşleştirme + düello');
  const A = client(`/mm?id=${id('a')}&name=Ahmet&lv=10`), B = client(`/mm?id=${id('b')}&name=Bora&lv=12`);
  await Promise.all([A.open(), B.open()]);
  const [ma, mb] = await Promise.all([A.wait('match'), B.wait('match')]);
  ok(ma.room === mb.room && ma.side !== mb.side, `aynı oda (${ma.room}), farklı taraf`);
  ok(ma.opp.name === 'Bora' && mb.opp.name === 'Ahmet', 'rakip adları doğru');
  ok(ma.lv === 11, 'ortak level ortalama (11)');
  const ida = id('a'), idb = id('b');
  const RA = client(`/room/${ma.room}?mode=duel&id=${ida}&name=Ahmet&lv=10`), RB = client(`/room/${ma.room}?mode=duel&id=${idb}&name=Bora&lv=12`);
  await Promise.all([RA.open(), RB.open()]);
  const [ra, rb] = await Promise.all([RA.wait('ready'), RB.wait('ready')]);
  ok(ra.startAt === rb.startAt && ra.startAt > Date.now(), 'iki tarafa aynı başlangıç zamanı');
  RA.send({ t: 'st', hp: 80, hpMax: 100, wave: 3, kills: 25, tw: [[17, 2], [12, 3]] });
  const op = await RB.wait('opp'); ok(op.hp === 80 && op.wave === 3 && op.tw.length === 2, 'durum rakibe iletildi');
  RA.send({ t: 'send', n: 4, kind: 'boat' }); const rv = await RB.wait('recv'); ok(rv.n === 4, 'korsan gönderme iletildi (4)');
  RA.send({ t: 'send', n: 999 }); const rv2 = await RB.wait('recv'); ok(rv2.n === 12, 'gönderme sınırlı (en fazla 12): ' + JSON.stringify(rv2));
  RA.send('çöp'); RA.ws.send('{bozuk'); RA.send({ t: 'yok' }); await sleep(200); ok(RA.ws.readyState === 1, 'bozuk mesajlar bağlantıyı düşürmedi');
  RB.send({ t: 'dead' });
  const [ea, eb] = await Promise.all([RA.wait('end'), RB.wait('end')]);
  ok(ea.winner === ra.players.find((p) => p.name === 'Ahmet').side && eb.winner === ea.winner, 'batan kaybetti, kazanan iki tarafa bildirildi');
  RA.ws.close(); RB.ws.close();
}

async function testDisconnect() {
  console.log('Düelloda bağlantı kopması');
  const code = 'DC' + Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
  const A = client(`/room/${code}?mode=duel&id=${id('a')}&name=A`), B = client(`/room/${code}?mode=duel&id=${id('b')}&name=B`);
  await Promise.all([A.open(), B.open()]); const r = await A.wait('ready'); await B.wait('ready');
  await sleep(Math.max(0, r.startAt - Date.now()) + 100);
  B.ws.terminate();
  const d = await A.wait('drop', 3000).catch(() => null); ok(!!d, 'kopma bildirildi');
  const e = await A.wait('end', 12000).catch(() => null); ok(e && e.reason === 'left', 'geri gelmeyen oyuncu 8 sn sonra kaybetti');
  A.ws.close();
}

async function testFleet() {
  console.log('Filo (davet kodu)');
  const bad = client(`/room/ZZZZ99?mode=fleet&id=${id('x')}&name=X`); await bad.open();
  const e = await bad.wait('err'); ok(e.err === 'notfound', 'olmayan davet kodu reddedildi');
  const code = 'FL' + Math.floor(Math.random() * 9000 + 1000);
  const H = client(`/room/${code}?mode=fleet&host=1&id=${id('h')}&name=Host&lv=20`); await H.open();
  await H.wait('wait'); ok(true, 'ev sahibi bekliyor');
  const G = client(`/room/${code}?mode=fleet&id=${id('g')}&name=Guest&lv=8`); await G.open();
  const [rh, rg] = await Promise.all([H.wait('ready'), G.wait('ready')]);
  ok(rh.lv === 20 && rg.lv === 20, 'filo leveli ev sahibinin (20)');
  const T = client(`/room/${code}?mode=fleet&id=${id('t')}&name=Third`); await T.open(); const ef = await T.wait('err'); ok(ef.err === 'full', 'üçüncü oyuncu alınmadı');
  H.send({ t: 'gift', kind: 'gold', amt: 250 }); const gf = await G.wait('gift'); ok(gf.kind === 'gold' && gf.amt === 250 && gf.from === 'Host', 'altın yardımı iletildi');
  H.send({ t: 'bset', max: 1000 }); const b0 = await G.wait('bhp'); ok(b0.max === 1000 && b0.dmg === 0, 'ortak boss canı ayarlandı');
  G.send({ t: 'bset', max: 99999 }); const b1 = await H.wait((o) => o.t === 'bhp' && o.max); ok(b1.max === 1000, 'ikinci bset canı değiştirmedi');
  for (let i = 0; i < 3; i++) { H.send({ t: 'bhit', d: 200 }); G.send({ t: 'bhit', d: 150 }); await sleep(60); }
  H.send({ t: 'bhit', d: 5000 }); // tek vuruş en fazla %25
  const en = await H.wait('end', 4000).catch(() => null);
  ok(en && en.reason === 'bossdown' && en.winner === -1, 'ortak boss iki oyuncunun hasarıyla öldü, ikisi kazandı');
  H.ws.close(); G.ws.close(); T.ws.close();
}

async function testFleetLeave() {
  console.log('Filo: biri batınca / ayrılınca');
  const code = 'FV' + Math.floor(Math.random() * 9000 + 1000);
  const H = client(`/room/${code}?mode=fleet&host=1&id=${id('h')}&name=H`); await H.open(); await H.wait('wait');
  const G = client(`/room/${code}?mode=fleet&id=${id('g')}&name=G`); await G.open(); await H.wait('ready'); await G.wait('ready');
  G.send({ t: 'dead' }); const pd = await H.wait('pdead'); ok(pd.side === 1, 'arkadaş batınca haber geldi');
  H.send({ t: 'win' }); const e = await G.wait('end'); ok(e.reason === 'cleared' && e.winner === -1, 'kalan oyuncu bitirince ikisi de kazandı');
  H.ws.close(); G.ws.close();
}

async function testBoss() {
  console.log('Haftalık dev boss');
  const s0 = await (await fetch(BASE + '/boss')).json();
  ok(s0.maxHp > 0 && s0.hp <= s0.maxHp && typeof s0.kind === 'string' && s0.endsAt > Date.now(), `durum: ${s0.kind}, can ${s0.hp}/${s0.maxHp}`);
  const p1 = id('p');
  const h1 = await (await fetch(BASE + '/boss/hit', { method: 'POST', body: JSON.stringify({ id: p1, name: 'Deneme', pts: 500 }) })).json();
  ok(h1.hp === Math.max(0, s0.hp - 500) && h1.me.p === 500, 'katkı canı düşürdü (500)');
  const h2r = await fetch(BASE + '/boss/hit', { method: 'POST', body: JSON.stringify({ id: p1, name: 'Deneme', pts: 500 }) });
  ok(h2r.status === 429, 'aynı oyuncu 20 sn içinde tekrar katkı veremez');
  const p2 = id('p');
  const h3 = await (await fetch(BASE + '/boss/hit', { method: 'POST', body: JSON.stringify({ id: p2, name: '<b>Hile</b>', pts: 9e9 }) })).json();
  ok(h3.me.p === 6000, 'tek katkı en fazla 6000 puan');
  ok(!/[<>]/.test(h3.me.n), 'isim temizlendi: ' + h3.me.n);
  const s1 = await (await fetch(BASE + '/boss?id=' + p1)).json();
  ok(s1.me && s1.me.p === 500 && s1.top.some((x) => x.n === 'Deneme'), 'oyuncu katkısı ve sıralama okunuyor');
  const cl = await fetch(BASE + '/boss/claim?week=' + s1.week + '&id=' + p1); ok(cl.status === 400, 'bu haftanın ödülü hafta bitmeden alınamaz');
  const cors = await fetch(BASE + '/boss', { method: 'OPTIONS' }); ok(cors.headers.get('access-control-allow-origin') === '*', 'CORS açık');
}

(async () => {
  for (const t of [testMatch, testDisconnect, testFleet, testFleetLeave, testBoss]) { try { await t(); } catch (e) { fails++; console.log('  ✘ HATA', e.message); } }
  console.log(`\n${passes} geçti, ${fails} kaldı`); process.exit(fails ? 1 : 0);
})();
