# Drop Anchor! — testler

Oyun tek dosya (`../index.html`). Bu klasördeki testler o dosyayı gerçek tarayıcıda (Chromium, Playwright)
açıp dener; hiçbiri canlı sunucuya bir şey göndermez.

## Kurulum (bir kez)
```
cd demir-at/tests
npm install                                   # lint için acorn
npm install --no-save playwright              # tarayıcı sürücüsü
npx playwright install chromium
cd ../server && npm install                   # online testler için (wrangler)
```

## Çalıştırma
```
npm test                 # hızlı takım, ~5 dk  → her yayından önce
npm run test:online      # yerel sunucuyu kendisi açar: sunucu + telemetri + panel, ~3 dk
npm run test:tam         # hepsi + otomatik maç taraması, ~25 dk  → büyük değişikliklerden sonra
node calistir.js kuleler lobi     # yalnızca seçilen testler
```
Sonunda özet çıkar; bir test kalırsa komut hata koduyla biter. Ekran görüntüleri `cikti/` klasörüne yazılır
(repoya girmez).

## Testler
| Dosya | Ne dener | Kalma koşulu |
|---|---|---|
| `sozdizimi.js` | Oyundaki betik blokları sözdizimi olarak geçerli mi | bozuk blok |
| `lint.js` | Tanımsız değişken, yanlışlıkla global atama, aynı ismin iki kez tanımı | bilinen tabanın dışında yeni bulgu |
| `kuleler.js` | 5 efsanevi kulenin davranışı kare kare (34 kontrol), yetenekler, 40 sn karışık oyun | herhangi bir kontrol ya da sayfa hatası |
| `lobi.js` | Liman menüsü, kilitli kapılar, level ile açılan sistemler (PC + iPhone) | sayfa hatası |
| `dusman-karti.js` | Yeni düşman kartı 5 ekranda, TR/EN, online paneli açıkken | sayfa hatası |
| `otosatis.js` | Otomatik satış düğmesi ve paneli 6 ekranda | sayfa hatası |
| `ayarlar.js` | Ayarlar → Gizlilik satırı 5 ekranda TR/EN | taşma, çakışma, eksik çeviri, sayfa hatası |
| `ses.js` | Kayıtlı ses katmanı: sesler çözülüyor mu, her ses adı çalıyor mu, kayıt yokken eski ses devrede mi, sesi açık kısa oyun | hata, sessiz kalan ses, sınır aşımı |
| `maymun.js` | 500 rastgele tıklama / basılı tutma / tuş | sayfa ya da konsol hatası |
| `tarama.js` | Otomatik oynanan ~45 maç: her kaptan, her THE END kulesi, level 5–55, sonsuz mod | sayfa/konsol hatası ya da çöken maç |
| `telemetri.js` | Oyun → `/t`, `/e` uçtan uca (29 kontrol): sayaçlar, hata yakalama, kapatma düğmesi | herhangi bir kontrol |
| `panel.js` | Yönetim paneli açık/koyu × masaüstü/telefon, örnek veriyle | taşma, HTML kaçışı, sayfa hatası |
| `../server/test/test.mjs` | Sunucu: eşleştirme, düello, filo, boss, istatistik (66 kontrol) | herhangi bir kontrol |

`lobi`, `dusman-karti` ve `otosatis` düzen ölçülerini ekrana yazar ve görüntü kaydeder; otomatik olarak yalnızca
sayfa hatasında kalır. Görsel değişiklikten sonra `cikti/` içindeki görüntülere göz atmak gerekir.

## Ayarlar
- `GAME=baska.html npm test` → başka bir oyun dosyasını dener.
- `SUNUCU=http://localhost:8787`, `STATS_KEY=testkey` → online testlerin kullandığı yerel sunucu ve panel anahtarı.
- `node maymun.js 390x844 en 1000 7` → ekran boyutu, dil, adım sayısı, rastgelelik tohumu.

## Araçlar
- `araclar/i18n-ekle.py ceviri.json` → `{"Türkçe": "English"}` çiftlerini oyundaki çeviri sözlüğüne işler.

## Yeni test eklemek
Dosyayı bu klasöre koy, `lib.js`'ten `GAME_URL` ve `OUT` al, başarısızlıkta `process.exit(1)` ile bitir,
`calistir.js` içindeki listeye bir satır ekle.
