// Oyundaki her <script> bloğu sözdizimi olarak geçerli mi (çalıştırmadan)
const fs=require('fs');const h=fs.readFileSync(process.argv[2]||require('./lib').GAME,'utf8');
const re=/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g;let m,i=0,bad=0;while((m=re.exec(h))){i++;try{new Function(m[1]);}catch(e){bad++;console.log('block',i,e.message);}}console.log('betik bloğu',i,'bozuk',bad);process.exit(bad?1:0);
