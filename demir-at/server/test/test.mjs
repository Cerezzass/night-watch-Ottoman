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
  const ia = id('a'), ib = id('b');
  const A = client(`/room/${code}?mode=duel&id=${ia}&name=A`), B = client(`/room/${code}?mode=duel&id=${ib}&name=B`);
  await Promise.all([A.open(), B.open()]); const r = await A.wait('ready'); await B.wait('ready');
  await sleep(Math.max(0, r.startAt - Date.now()) + 100);
  const stI = setInterval(() => { try { A.send({ t: 'st', hp: 60, hpMax: 100, wave: 2, kills: 5, tw: [] }); } catch {} }, 1000);
  B.ws.send('{"t":"ping"}'); const pg = await B.wait('pong', 2000).catch(() => null); ok(!!pg, 'ping → pong (otomatik cevap)');
  B.ws.terminate();
  const d = await A.wait('drop', 14000).catch(() => null); ok(!!d, 'kopma bildirildi');
  A.send({ t: 'send', n: 3, kind: 'boat' }); A.send({ t: 'send', n: 2, kind: 'boat', elite: true }); await sleep(300);
  // B 2 sn sonra aynı kimlikle geri döner
  const B2 = client(`/room/${code}?mode=duel&id=${ib}&name=B&re=1`); await B2.open(); const pI = setInterval(() => { try { B2.ws.send('{"t":"ping"}'); } catch {} }, 1500);
  const rs = await B2.wait('ready', 3000).catch(() => null); ok(rs && rs.resume === 1 && rs.startAt === r.startAt, 'geri dönen oyuncu maça kaldığı yerden döndü');
  const q1 = await B2.wait('recv', 2000).catch(() => null), q2 = await B2.wait('recv', 2000).catch(() => null);
  ok(q1 && q2 && q1.n === 3 && q2.n === 2 && q2.elite, 'kopukken gönderilen korsanlar geri dönünce geldi');
  const bk = await A.wait('back', 2000).catch(() => null); ok(!!bk, 'rakibe geri döndü bilgisi gitti');
  A.send({ t: 'st', hp: 50, hpMax: 100, wave: 4, kills: 9, tw: [] }); const op = await B2.wait('opp', 2000).catch(() => null); ok(op && op.wave === 4, 'geri dönünce durum akışı devam ediyor');
  // B bu kez hiç dönmez → 15 sn sonra kaybeder
  clearInterval(pI); B2.ws.terminate(); const t0 = Date.now();
  const e = await A.wait('end', 26000).catch(() => null); const dt = (Date.now() - t0) / 1000; clearInterval(stI);
  ok(e && e.reason === 'left' && dt > 13 && dt < 22, `geri gelmeyen oyuncu ~15-18 sn sonra kaybetti (${dt.toFixed(1)} sn)`);
  const B3 = client(`/room/${code}?mode=duel&id=${ib}&name=B&re=1`); await B3.open();
  const e3 = await B3.wait('end', 3000).catch(() => null); ok(e3 && e3.reason === 'left' && e3.winner === e.winner, 'maç bittikten sonra dönen oyuncu sonucu öğrendi');
  const X = client(`/room/${code}?mode=duel&id=${id('x')}&name=X`); await X.open(); const ex = await X.wait('err', 3000).catch(() => null); ok(ex && ex.err === 'ended', 'bitmiş maça yabancı giremez');
  A.ws.close(); X.ws.close();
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
  H.send({ t: 'bhit', d: 100 }); await G.wait('bhp');
  // misafir kopup geri döner: ortak boss canı ona yeniden gelir; ev sahibi re=1 ile dönünce oda sıfırlanmaz
  const gid = new URL(G.ws.url).searchParams.get('id'); G.ws.terminate(); await H.wait('drop', 3000).catch(() => null);
  const G2 = client(`/room/${code}?mode=fleet&id=${gid}&name=Guest&lv=8&re=1`); await G2.open();
  const rr = await G2.wait('ready', 3000).catch(() => null); const bb = await G2.wait('bhp', 2000).catch(() => null);
  ok(rr && rr.resume === 1 && bb && bb.dmg === 100 && bb.max === 1000, 'filoda geri dönen oyuncuya boss canı geldi');
  const hid = new URL(H.ws.url).searchParams.get('id'); H.ws.terminate(); await sleep(300);
  const H2 = client(`/room/${code}?mode=fleet&host=1&id=${hid}&name=Host&lv=20&re=1`); await H2.open();
  const rh2 = await H2.wait('ready', 3000).catch(() => null); const bh2 = await H2.wait('bhp', 2000).catch(() => null);
  ok(rh2 && rh2.resume === 1 && bh2 && bh2.dmg === 100, 'ev sahibi geri dönünce oda sıfırlanmadı');
  for (let i = 0; i < 3; i++) { H2.send({ t: 'bhit', d: 200 }); G2.send({ t: 'bhit', d: 150 }); await sleep(60); }
  H2.send({ t: 'bhit', d: 5000 }); // tek vuruş en fazla %25
  const en = await H2.wait('end', 4000).catch(() => null);
  ok(en && en.reason === 'bossdown' && en.winner === -1, 'ortak boss iki oyuncunun hasarıyla öldü, ikisi kazandı');
  H2.ws.close(); G2.ws.close(); T.ws.close();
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
  ok(s1.me && s1.me.p === 500 && Array.isArray(s1.top) && s1.top.length > 0, 'oyuncu katkısı ve sıralama okunuyor');
  const cl = await fetch(BASE + '/boss/claim?week=' + s1.week + '&id=' + p1); ok(cl.status === 400, 'bu haftanın ödülü hafta bitmeden alınamaz');
  const cors = await fetch(BASE + '/boss', { method: 'OPTIONS' }); ok(cors.headers.get('access-control-allow-origin') === '*', 'CORS açık');
}


async function testSilent() {
  console.log('Sessiz kopma (soket açık, veri yok)');
  const code = 'SL' + Math.floor(Math.random() * 9000 + 1000);
  const A = client(`/room/${code}?mode=duel&id=${id('a')}&name=A`), B = client(`/room/${code}?mode=duel&id=${id('b')}&name=B`);
  await Promise.all([A.open(), B.open()]); const r = await A.wait('ready'); await B.wait('ready');
  await sleep(Math.max(0, r.startAt - Date.now()) + 100);
  const stI = setInterval(() => { try { A.send({ t: 'st', hp: 60, hpMax: 100, wave: 2, kills: 5, tw: [] }); } catch {} }, 1000);
  const t0 = Date.now(); // B artık hiç bir şey göndermiyor
  const d = await A.wait('drop', 14000).catch(() => null); const dd = (Date.now() - t0) / 1000;
  ok(d && dd >= 3 && dd < 11, `sunucu sessiz kopmayı fark etti (${dd.toFixed(1)} sn)`);
  const e = await A.wait('end', 16000).catch(() => null); const de = (Date.now() - t0) / 1000; clearInterval(stI);
  ok(e && e.reason === 'left', `sessiz kopan oyuncu maçı kaybetti (${de.toFixed(1)} sn)`);
  A.ws.close(); B.ws.close();
  console.log('Eşleştirmede sessiz bekleyen');
  const C = client(`/mm?id=${id('c')}&name=Ghost&lv=30`); await C.open(); await sleep(9000);
  const D = client(`/mm?id=${id('d')}&name=Dora&lv=30`); await D.open();
  const pD = setInterval(() => { try { D.ws.send('{"t":"ping"}'); } catch {} }, 1000);
  const mc = await D.wait('match', 2500).catch(() => null); ok(!mc, 'sessiz bekleyenle eşleştirilmedi');
  const E = client(`/mm?id=${id('e')}&name=Emre&lv=31`); await E.open();
  const [md, me] = await Promise.all([D.wait('match', 4000).catch(() => null), E.wait('match', 4000).catch(() => null)]);
  ok(md && me && md.room === me.room, 'canlı iki oyuncu eşleşti');
  clearInterval(pD); C.ws.close(); D.ws.close(); E.ws.close();
}

(async () => {
  for (const t of [testMatch, testDisconnect, testSilent, testFleet, testFleetLeave, testBoss]) { try { await t(); } catch (e) { fails++; console.log('  ✘ HATA', e.message); } }
  console.log(`\n${passes} geçti, ${fails} kaldı`); process.exit(fails ? 1 : 0);
})();
