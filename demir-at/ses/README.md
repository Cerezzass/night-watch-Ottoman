# Kayıtlı ses efektleri

Oyunun sesleri iki katmanlı:

1. **Sentez sesler** – `index.html` içindeki `SFX` tablosu (Web Audio ile anında üretilir). Her zaman vardır.
2. **Kayıtlı sesler** – `SMP_DATA` tablosu (base64 mp3). Bir sesin kaydı varsa o çalar; yoksa ya da henüz
   çözülmediyse sentez ses çalar. Yani kayıt eklemek/çıkarmak hiçbir sesi susturmaz.

## Yeni ses ekleme / değiştirme

1. Sesin kaynağını `ses/kaynak/<ad>.mp3` olarak koy (`<ad>` = oyundaki ses adı: `click`, `cannon`, …).
   `reveal` için üç kademe var: `reveal_lo` (0–1), `reveal_mid` (2–3), `reveal_hi` (4–5).
2. `ses/sesler.json` içine satırını ekle:
   - `hedef` – hedef yükseklik (en yüksek 60 ms'nin RMS'i). Eski sentez sesin ≈1,5 katı, en az 0,045.
   - `kap` – en fazla süre (sn). Çok sık çalan kısa seslerde kullan.
   - `oyna` – her çalışta rastgele perde oynaması (0,08 = ±%4). Arka arkaya çalan atış/vuruş seslerinde.
   - `ses` – aynı anda en çok kaç kopya çalabilir (varsayılan 4). Aşılırsa en eskisi kısılır.
   - `bas` – kaynağın başından atlanacak süre (sn); kayıt bir ön hazırlıkla başlıyorsa asıl vuruşa atlamak için.
   - `sik` – uzun seste de asıl vuruşun 5 ms öncesinden başla (anında duyulması gereken patlamalar).
   - `kat` – kazanca ek çarpan (bir ses fazla kısık/yüksek kaldıysa).
3. `python3 ses/gom.py` çalıştır (ffmpeg gerekir). Sessizliği kırpar, yüksekliği eşitler, mono 64 kbps'e
   çevirir ve tabloyu `index.html` içindeki `/*SMP-BEGIN*/ … /*SMP-END*/` arasına yazar.
4. `cd tests && node calistir.js ses` ile doğrula.

Sesler ElevenLabs Sound Effects ile üretildi (ücretli plan, ticari kullanım hakkı).

## Müzik

Oyunun müziği de aynı yolla gömülür. `ses/muzik.json` dört parçayı tanımlar: `ana` (lobi ve dalgalar), `boss`,
`karanlik` (THE END gemisi ve karanlık bölümler) ve `vals` (Kaptan Edward'ın Orkestra yeteneği).
Kaynak dosyalar `ses/kaynak/muz_<ad>.mp3` adıyla konur; `python3 ses/gom.py` bunları mono 64 kbps'e çevirip
`/*MUS-BEGIN*/ ... /*MUS-END*/` arasındaki `MUS_DATA` tablosuna yazar.

- `ana` gömülü değilse eski sentez müzik çalar; gömülüyse sentez müzik susar.
- Parçalar ilk gerektiğinde çözülür; oyun, parçanın sonunu başına bindirerek kesintisiz dönen bir tampon üretir.
- Boss gelince ve karanlık bölümde parçalar arasında yumuşak geçiş yapılır; vals çalarken asıl müzik susar.
- Ayarlar: `hedef` (genel RMS hedefi), `kap` (en çok kaç saniye), `son` (sonda kısılma süresi), `kat` (ek çarpan).

## Özel durumlar

- `riser(süre)`: kayıt sondan çalınır, doruk noktası istenen süreye denk gelir.
- `tung3`: ayrı kayıt yok, `tung` üç kez çalınır.
- `augPick(nadirlik)`: nadirlik arttıkça perde yükselir.
- `choir(5)`: `choir_dark` kaydı varsa onu çalar. `reveal(6)`: `reveal_end` kaydı varsa onu çalar.
- Yavaş açılan seslerde (`"yavas":1`) baştaki yükseliş kırpılmaz.
