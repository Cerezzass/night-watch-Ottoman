// Klan sunucu testi: node test/clan.mjs [taban-url]   (önce: npx wrangler dev --local --port 8787 --var TEST:1)
import WebSocket from 'ws';
const BASE = process.argv[2] || 'http://localhost:8787', WSB = BASE.replace(/^http/, 'ws');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('  ✔', m); } else { fails++; console.log('  ✘', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (n = 10) => Math.random().toString(36).slice(2, 2 + n);
const P = (nm, lv = 20) => ({ id: 'p-' + rnd(12), sk: rnd(10) + rnd(10) + rnd(4), name: nm, lv });
const post = async (path, o) => { const r = await fetch(BASE + path, { method: 'POST', body: JSON.stringify(o) }); const j = await r.json().catch(() => ({})); j._s = r.status; return j; };
const get = async (path) => { const r = await fetch(BASE + path); const j = await r.json().catch(() => ({})); j._s = r.status; return j; };
const A = P('Ahmet', 25), B = P('Bora', 18), C = P('Cem', 12), D = P('Deniz', 9), E = P('Ece', 30);
const cname = 'Kara' + rnd(5);

console.log('Kurma');
let r = await post('/clan/create', { ...D, clan: { name: 'Deneme' + rnd(4) } }); ok(r.err === 'lv', 'Level 10 altı klan kuramaz');
r = await post('/clan/create', { ...A, clan: { name: 'sik' } }); ok(r.err === 'name', 'küfürlü klan adı reddedildi');
r = await post('/clan/create', { ...A, clan: { name: 'ab' } }); ok(r.err === 'name', 'çok kısa ad reddedildi');
r = await post('/clan/create', { ...A, clan: { name: cname, desc: 'Denizlerin kralları www.site.com', emblem: { s: 2, i: 5, c1: 3, c2: 9, c3: 1 }, join: 'req', minLv: 10 } });
ok(r.ok && r.clan.id && r.clan.n === 1 && r.clan.join === 'req', 'klan kuruldu: ' + (r.clan && r.clan.id));
const cid = r.clan.id;
ok(r.clan.desc.includes('***') && !r.clan.desc.includes('www'), 'açıklamadaki bağlantı silindi: ' + r.clan.desc);
r = await post('/clan/create', { ...E, clan: { name: cname.toLowerCase() } }); ok(r.err === 'taken', 'aynı ad (büyük/küçük harf farkıyla) alınamaz');
r = await post('/clan/create', { ...A, clan: { name: 'Baska' + rnd(4) } }); ok(r.err === 'inclan', 'klandaki oyuncu ikinci klan kuramaz');
r = await get('/clan/my?id=' + A.id); ok(r.clan === cid, 'oyuncu → klan eşlemesi');

console.log('Katılma');
r = await post(`/clan/${cid}/join`, B); ok(r.pending, 'istekli klanda istek gönderildi');
r = await post(`/clan/${cid}/join`, D); ok(r.err === 'lv', 'Level 10 altı katılamaz');
r = await post(`/clan/${cid}/act`, { ...B, a: 'accept', to: B.id }); ok(r._s === 403, 'üye olmayan istek kabul edemez');
let info = await get(`/clan/${cid}?id=${A.id}&sk=${A.sk}`); ok(info.reqs && info.reqs.some((x) => x.id === B.id), 'lider istekleri görüyor');
r = await post(`/clan/${cid}/act`, { ...A, a: 'accept', to: B.id }); ok(r.ok, 'lider isteği kabul etti');
r = await post(`/clan/${cid}/act`, { ...A, a: 'settings', set: { join: 'open' } }); ok(r.ok, 'katılma ayarı açık yapıldı');
r = await post(`/clan/${cid}/join`, C); ok(r.joined, 'açık klana direkt katılım');
info = await get(`/clan/${cid}?id=${C.id}&sk=${C.sk}`); ok(info.members.length === 3 && info.me && info.me.role === 'member', 'üye sayısı 3, rol üye');
r = await post(`/clan/${cid}/join`, { ...E, sk: E.sk }); ok(r.joined, 'Ece katıldı');

console.log('Roller');
r = await post(`/clan/${cid}/act`, { ...B, a: 'kick', to: C.id }); ok(r._s === 403, 'üye kimseyi atamaz');
r = await post(`/clan/${cid}/act`, { ...A, a: 'promote', to: B.id }); ok(r.ok, 'Bora yardımcı lider oldu');
r = await post(`/clan/${cid}/act`, { ...B, a: 'kick', to: A.id }); ok(r._s === 403, 'yardımcı lider lideri atamaz');
r = await post(`/clan/${cid}/act`, { ...B, a: 'kick', to: C.id }); ok(r.ok, 'yardımcı lider üyeyi atabildi');
r = await post(`/clan/${cid}/join`, C); ok(r.err === 'kicked', 'atılan oyuncu 24 sa geri giremez');
r = await post(`/clan/${cid}/act`, { ...B, a: 'settings', set: { join: 'req' } }); ok(r._s === 403, 'ayarları yalnızca lider değiştirir');
r = await post(`/clan/${cid}/act`, { ...A, a: 'settings', set: { name: 'amk' } }); ok(r.err === 'name', 'yeniden adlandırmada da süzgeç');

console.log('Sohbet');
const wsB = new WebSocket(`${WSB}/clan/${cid}/ws?id=${B.id}&sk=${B.sk}`); const gotB = []; wsB.on('message', (d) => gotB.push(JSON.parse(d.toString()))); await new Promise((res) => wsB.on('open', res));
r = await post(`/clan/${cid}/chat`, { ...A, txt: 'Selam tayfa! orospu çocuğu http://kotu.link' }); ok(r.ok && !/orospu|http/i.test(r.m.x), 'küfür ve bağlantı süzüldü: ' + r.m.x);
await sleep(300); ok(gotB.some((m) => m.t === 'msg' && m.m && m.m.n === 'Ahmet'), 'mesaj canlı olarak diğer üyeye ulaştı');
r = await post(`/clan/${cid}/chat`, { ...A, txt: 'hemen ikinci' }); ok(r._s === 429, '2 sn içinde ikinci mesaj engellendi');
wsB.send(JSON.stringify({ t: 'chat', txt: 'WS üzerinden merhaba' })); await sleep(400);
info = await get(`/clan/${cid}?id=${A.id}&sk=${A.sk}`); const wm = info.chat.find((m) => m.x === 'WS üzerinden merhaba'); ok(!!wm, 'WS ile gönderilen mesaj kaydedildi');
r = await post(`/clan/${cid}/chat`, { ...D, txt: 'ben de' }); ok(r._s === 403, 'üye olmayan yazamaz');
await post(`/clan/${cid}/report`, { ...A, mid: wm.i }); await post(`/clan/${cid}/report`, { ...E, mid: wm.i });
info = await get(`/clan/${cid}?id=${A.id}&sk=${A.sk}`); ok(!info.chat.some((m) => m.i === wm.i), 'şikâyet eden kişi mesajı artık görmüyor');
let infoB = await get(`/clan/${cid}?id=${B.id}&sk=${B.sk}`); ok(infoB.chat.some((m) => m.i === wm.i), '3 şikâyete kadar diğerleri görmeye devam');
r = await post(`/clan/${cid}/act`, { ...B, a: 'delmsg', mid: wm.i }); ok(r.ok, 'yardımcı lider mesaj silebildi');

console.log('Bağış');
r = await post(`/clan/${cid}/dreq`, { ...E, kind: 'p', amt: 250 }); ok(r.ok && r.rid, 'Ece 250 inci istedi'); const drid = r.rid;
r = await post(`/clan/${cid}/dreq`, { ...E, kind: 'k', amt: 5 }); ok(r._s === 429, 'bekleme süresi dolmadan yeni istek yok');
r = await post(`/clan/${cid}/donate`, { ...E, rid: drid }); ok(r.err === 'self', 'kendi isteğine bağış yok');
let tot = 0; for (let i = 0; i < 6; i++) { r = await post(`/clan/${cid}/donate`, { ...A, rid: drid }); if (r.ok) tot += r.gave; }
ok(tot === 250, 'Ahmet parça parça 250 inci bağışladı (' + tot + ')');
r = await post(`/clan/${cid}/claim`, E); ok(r.p === 250 && r.don && r.don.p === 250, 'Ece bağışı aldı');
r = await post(`/clan/${cid}/claim`, E); ok(r.p === 0, 'bağış ikinci kez alınamaz');

console.log('Klan seviyesi ve haftalık sandık');
r = await post(`/clan/${cid}/xp`, { ...A, pts: 5000 }); ok(r.ok && r.wp >= 5000, 'savaş puanı eklendi');
r = await post(`/clan/${cid}/xp`, { ...A, pts: 5000 }); ok(r._s === 429, '20 sn içinde tekrar puan yok');
r = await post(`/clan/${cid}/xp`, { ...B, pts: 99999 }); ok(r.ok && r.wp >= 11000, 'tek seferde en fazla 6000');
r = await post(`/clan/${cid}/tw`, {}); ok(r.ok && Object.values(r.hist || {}).some((h) => h.t >= 4), 'hafta kapandı, sandık kademesi ' + JSON.stringify(Object.values(r.hist || {}).map((h) => h.t)));
r = await post(`/clan/${cid}/claim`, A); ok(r.chests && r.chests.length === 1 && r.p >= 1000 && r.s >= 1, 'katkı veren sandığı aldı: ' + JSON.stringify(r.chests));
r = await post(`/clan/${cid}/claim`, E); ok(!r.chests.length, 'katkı vermeyen sandık almaz');
r = await post(`/clan/${cid}/claim`, A); ok(!r.chests.length, 'sandık ikinci kez alınmaz');

console.log('Arama ve ayrılma');
r = await get('/clan/search?q=' + cname.slice(0, 6).toLowerCase()); ok(r.list.some((c) => c.id === cid), 'klan adla bulundu');
r = await get('/clan/search?lv=20'); ok(Array.isArray(r.list), 'önerilen klanlar listesi');
r = await post(`/clan/${cid}/leave`, A); ok(r.ok, 'lider ayrıldı');
info = await get(`/clan/${cid}?id=${B.id}&sk=${B.sk}`); ok(info.me && info.me.role === 'leader', 'liderlik yardımcı lidere geçti');
r = await get('/clan/my?id=' + A.id); ok(r.clan === null, 'ayrılan oyuncunun klanı yok');
await post(`/clan/${cid}/leave`, E); r = await post(`/clan/${cid}/leave`, B); ok(r.disbanded, 'son üye ayrılınca klan dağıldı');
r = await get('/clan/search?q=' + cname.slice(0, 6).toLowerCase()); ok(!r.list.some((c) => c.id === cid), 'dağılan klan listeden silindi');
r = await post('/clan/create', { ...E, clan: { name: cname } }); ok(r.ok, 'dağılan klanın adı yeniden alınabiliyor'); if (r.ok) await post(`/clan/${r.clan.id}/leave`, E);
wsB.close();
console.log(`\n${passes} geçti, ${fails} kaldı`); process.exit(fails ? 1 : 0);
