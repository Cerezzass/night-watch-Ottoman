# Drop Anchor! — online sunucu

Cloudflare Workers + Durable Objects üzerinde çalışır. Üç parça var:

| Parça | Ne yapar |
|---|---|
| `Matchmaker` | Korsan Düellosu kuyruğu: seviyesi yakın iki oyuncuyu eşler, oda kodu verir |
| `Room` | Tek bir maç (düello ya da filo): mesajları rakibe/arkadaşa iletir, kazananı belirler, filo bossunun ortak canını tutar, kopan oyuncuya 8 sn tanır |
| `WorldBoss` | Haftalık Dev Boss: tüm oyuncuların katkısı tek cana işler, ilk 50 sıralama, geçen haftanın sonucu (ödül için), haftaya göre can ayarı |

## Yayına alma (bir kez)
1. https://dash.cloudflare.com adresinden ücretsiz hesap aç.
2. Bilgisayarında Node.js yüklü olsun (https://nodejs.org).
3. Bu klasörde:
   ```
   npm install
   npx wrangler login        # tarayıcı açılır, Cloudflare hesabına izin ver
   npx wrangler deploy
   ```
4. Sonunda `https://demir-at-online.<senin-adın>.workers.dev` gibi bir adres yazar. Bu adresi oyuna yazmak yeterli.

**Deneme sayfası:** `https://demir-at-online.demirat.workers.dev/` → `/oyna/` (oyunun kendisi, arama motorlarına kapalı).
`npm run deploy` önce `../index.html` dosyasını `public/oyna/` içine kopyalar, sunucu onu metin olarak paketleyip verir.
Kapatmak için `src/index.js` içindeki `/oyna` satırlarını silip yeniden yayınlamak yeterli.

**Şu anki canlı adres:** `https://demir-at-online.demirat.workers.dev` (oyunda `ONLINE_URL`).
Güncellemek için bu klasörde yeniden `npx wrangler deploy` çalıştırmak yeterli; adres değişmez.

## Bağlantı kopmaları
- Oyun 1,5 sn'de bir ping atar; sunucu buna nesneyi uyandırmadan otomatik cevap verir (ücretsiz).
- Oyun 5 sn veri alamazsa kopmuş sayar ve 13 sn boyunca yeniden bağlanmayı dener.
- Sunucu, 8 sn'dir ses vermeyen oyuncuyu kopmuş sayar (sessiz kopma: soket açık görünür ama veri akmaz).
  Kapanan bağlantıya 15 sn, sessiz kopana 8 + 10 sn tanınır; dönmezse düelloyu kaybeder.
- Korsan gönderme ve filo yardımları sıra numarasıyla (k) saklanır; dönen oyuncuya yeniden yollanır, oyun tekrarları atlar.
- Eşleşilen rakip odaya 9 sn içinde gelmezse oyun bot kaptana geçer.

Başlangıç için ücretsiz katman yeterli; oyuncu sayısı büyüyünce Workers'ın aylık ücretli planına geçilir.

## Yerelde çalıştırma ve test
```
npm install
npm run dev                 # http://localhost:8787
npm test                    # sahte oyuncularla otomatik kontroller
```

## Uç noktalar
- `GET /health`
- `WS /mm?id=&name=&lv=` → `match {room, side, lv, seed, opp}`
- `WS /room/:code?mode=duel|fleet&id=&name=&lv=&host=1`
  - gelen: `joined`, `wait`, `ready {startAt, players, lv, seed}`, `opp`, `recv`, `gift`, `bhp`, `pdead`, `drop`, `left`, `end {winner, reason}`
  - giden: `st`, `send`, `gift`, `bset`, `bhit`, `dead`, `win`, `leave`, `emote`, `ping`
- `GET /boss?id=`, `POST /boss/hit {id, name, pts}`, `GET /boss/claim?week=&id=`

## Anonim istatistik ve hata takibi
Oyun, kimlik içermeyen sayaçları (`POST /t`) ve cihazda oluşan hataları (`POST /e`) buraya gönderir.
Oyuncu kimliği, çerez ya da IP saklanmaz; elde tutma oranı, oyunun kendi kaydında tuttuğu ilk oynama
gününe göre hesaplanır. Oyuncu bunu Ayarlar → Gizlilik'ten kapatabilir.

- Panel: `/panel?k=ANAHTAR` — anahtar gizli değişkendir: `npx wrangler secret put STATS_KEY`
- Ham veri: `GET /stats?k=ANAHTAR&days=14`, hata grubunu silme: `POST /stats/errdel?k=ANAHTAR {h}`
- `wrangler.toml` → `TEL_IV`: oyunun gönderme aralığı (sn). `TEL_OFF = "1"`: toplamayı tamamen kapatır.
- Sayaçlar 120 gün, hata kayıtları 60 gün saklanır.
- Ücretsiz plan bütçesi için sayaçlar Worker'da ~20 sn biriktirilip tek istekle yazılır (`TEL_BUF`, sn) ve günün
  bütün sayaçları tek satırda tutulur; panel bu yüzden en fazla ~20 sn geriden gelir.
- Her sürümde `index.html` başındaki `__tel` içindeki `v` değerini artır; panel hataları sürüme göre gösterir.
- Yerelde (`localhost`, `file:`) ve otomatik testlerde oyun hiçbir şey göndermez.
