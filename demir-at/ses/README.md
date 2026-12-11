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
