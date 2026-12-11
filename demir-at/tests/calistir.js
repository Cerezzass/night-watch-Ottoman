// Test koşucusu.
//   node calistir.js hizli    → statik kontroller + davranış + ekran düzeni + rastgele tıklama   (~5 dk)
//   node calistir.js online   → yerel sunucuyu açar; sunucu testleri + telemetri + panel         (~3 dk)
//   node calistir.js tam      → hepsi + otomatik maç taraması                                     (~25 dk)
//   node calistir.js kuleler lobi   → yalnızca adı verilen testler
const {spawnSync,spawn}=require('child_process');const path=require('path'),http=require('http');
const SRV=path.resolve(__dirname,'..','server'),{SUNUCU,ANAHTAR}=require('./lib');
const T={
  sozdizimi:{f:'sozdizimi.js',ad:'Sözdizimi'},
  lint:{f:'lint.js',ad:'Statik tarama (tanımsız / çift tanım)'},
  kuleler:{f:'kuleler.js',ad:'Kule davranışları (34 kontrol)'},
  lobi:{f:'lobi.js',ad:'Lobi ve kilitli kapılar'},
  'dusman-karti':{f:'dusman-karti.js',ad:'Yeni düşman kartı (5 ekran)'},
  otosatis:{f:'otosatis.js',ad:'Otomatik satış (6 ekran)'},
  ayarlar:{f:'ayarlar.js',ad:'Ayarlar ekranı (5 ekran, TR/EN)'},
  ses:{f:'ses.js',ad:'Kayıtlı ses katmanı'},
  tiklama:{f:'tiklama.js',ad:'Tıklama sesi basışta (fare + dokunma)'},
  maymun:{f:'maymun.js',ad:'Rastgele tıklama (500 adım)'},
  tarama:{f:'tarama.js',ad:'Otomatik maç taraması (tüm kaptanlar, THE END kuleleri, leveller)',uzun:true},
  sunucu:{f:path.join(SRV,'test','test.mjs'),ad:'Sunucu (eşleştirme, düello, filo, boss, istatistik)',online:true,arg:[SUNUCU]},
  telemetri:{f:'telemetri.js',ad:'Telemetri uçtan uca',online:true},
  panel:{f:'panel.js',ad:'Yönetim paneli',online:true},
};
const SET={hizli:Object.keys(T).filter(k=>!T[k].uzun&&!T[k].online),online:Object.keys(T).filter(k=>T[k].online),tam:Object.keys(T)};
const args=process.argv.slice(2);let list=[];
for(const a of (args.length?args:['hizli'])){if(SET[a])list.push(...SET[a]);else if(T[a])list.push(a);else{console.error('Bilinmeyen test: '+a+'\nSeçenekler: '+Object.keys(SET).concat(Object.keys(T)).join(', '));process.exit(2);}}
list=[...new Set(list)];
const saglik=()=>new Promise(r=>{const q=http.get(SUNUCU+'/health',s=>{s.resume();r(s.statusCode===200);});q.on('error',()=>r(false));q.setTimeout(1500,()=>{q.destroy();r(false);});});
const bekle=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  let srv=null;
  if(list.some(k=>T[k].online)&&!(await saglik())){
    console.log('▶ Yerel sunucu açılıyor ('+SUNUCU+') …');
    spawnSync('node',['scripts/copy-game.mjs'],{cwd:SRV,stdio:'ignore'});
    srv=spawn('npx',['wrangler','dev','--local','--port',new URL(SUNUCU).port||'8787','--var','STATS_KEY:'+ANAHTAR],{cwd:SRV,stdio:'ignore',detached:true,env:{...process.env,WRANGLER_SEND_METRICS:'false'}});
    let ok=false;for(let i=0;i<90&&!ok;i++){await bekle(1000);ok=await saglik();}
    if(!ok){console.error('✘ Yerel sunucu açılamadı. Önce: cd ../server && npm install');try{process.kill(-srv.pid);}catch(e){}process.exit(2);}
  }
  const son=[];
  for(const k of list){const t=T[k],t0=Date.now();console.log('\n━━━ '+t.ad+' ━━━');
    const r=spawnSync('node',[path.isAbsolute(t.f)?t.f:path.join(__dirname,t.f),...(t.arg||[])],{cwd:__dirname,stdio:'inherit'});
    son.push([k,t.ad,r.status===0,Math.round((Date.now()-t0)/1000)]);}
  if(srv){try{process.kill(-srv.pid);}catch(e){}}
  console.log('\n━━━━━━━━ ÖZET ━━━━━━━━');for(const [k,ad,ok,sn] of son)console.log((ok?'✔':'✘')+' '+ad+'  ('+sn+' sn)');
  const kalan=son.filter(x=>!x[2]).length;console.log(kalan?'\n'+kalan+' TEST KALDI: '+son.filter(x=>!x[2]).map(x=>x[0]).join(', '):'\nHEPSİ GEÇTİ ('+son.length+' test)');process.exit(kalan?1:0);
})();
