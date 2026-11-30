// Oyunu sunucuyla aynı adresten yayınlamak için kopyalar: public/oyna/index.html
// Sunucu bu dosyayı metin olarak paketler ve /oyna/ adresinden verir (arama motorlarına kapalı).
import { mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, '..', 'public');
mkdirSync(join(pub, 'oyna'), { recursive: true });
copyFileSync(join(here, '..', '..', 'index.html'), join(pub, 'oyna', 'index.html'));
console.log('oyun kopyalandı → public/oyna/index.html');
