// Telemetri uçtan uca: oyun -> (üretim adresi YEREL sunucuya yönlendirilir, canlıya hiçbir şey gitmez) -> /t, /e
// Önce yerel sunucu açık olmalı: cd ../server && npm run dev   (ya da: node calistir.js online)
const {chromium}=require('playwright');const fs=require('fs');
const {GAME,SUNUCU:LOCAL}=require('./lib');
const SURUM=+(/__tel=\{v:(\d+)/.exec(require('fs').readFileSync(GAME,'utf8'))||[])[1];   // sürüm numarası oyundan okunur
let fails=0;const ok=(c,m)=>{console.log((c?'  ✔ ':'  ✘ ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch();
async function mk(opts={}){const ctx=await b.newContext({viewport:{width:1280,height:720}});const sent={t:[],e:[],other:[]},errs=[];
  if(!opts.keepWebdriver)await ctx.addInitScript(()=>{Object.defineProperty(navigator,'webdriver',{get:()=>false});});
  await ctx.route('http://game.test/**',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fs.readFileSync(GAME)}));
  await ctx.route('**/*workers.dev/**',async r=>{const u=new URL(r.request().url());
    if(r.request().method()==='POST'&&(u.pathname==='/t'||u.pathname==='/e')){const body=r.request().postData()||'';sent[u.pathname.slice(1)].push({body,ct:r.request().headers()['content-type']||''});
      try{const resp=await r.fetch({url:LOCAL+u.pathname});await r.fulfill({response:resp});}catch(e){await r.abort();}}
    else{sent.other.push(u.pathname);await r.abort();}});
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));return {ctx,p,sent,errs};}
const keys=S=>{const o={};for(const x of S.t){const j=JSON.parse(x.body);for(const k in j.e)o[k]=(o[k]||0)+j.e[k];}return o;};
const day=new Date().toISOString().slice(0,10).replace(/-/g,'');

console.log('1) İlk kurulum');
let A=await mk();await A.p.goto('http://game.test/oyna/');await A.p.waitForTimeout(5500);
let k=keys(A.sent);console.log('   ',JSON.stringify(k));
ok(await A.p.evaluate(()=>window.__tel.off===false),'gerçek adreste açık');
ok(k.boot===1&&k['ver:'+SURUM]===1&&k['dev:d']===1&&k['plat:web']===1&&(k['q:high']||k['q:low'])===1,'açılış sayaçları');
ok(k.day===1&&k['lvl:01']===1&&k.new===1&&k['D'+day+'/coh']===1,'gün + yeni oyuncu + kohort');
ok(A.sent.t.every(x=>/^text\/plain/.test(x.ct)),'düz metin (ön istek yok)');
ok(A.sent.t.every(x=>!/id|uid|name|token/i.test(Object.keys(JSON.parse(x.body)).join())),'gövdede kimlik alanı yok: '+Object.keys(JSON.parse(A.sent.t[0].body)).join());

console.log('2) Maç, sandık, sonuç');
await A.p.evaluate(()=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.muted=true;save.ext.tut='done';save.level=25;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];enterLobby();startLevel();});
await A.p.waitForTimeout(700);
const r2=await A.p.evaluate(()=>{G.gold=1e6;const c0=save.st.crates||0;openCrate(0);return {opened:(save.st.crates||0)-c0,win:CR.win,on:CR.on};});
await A.p.waitForTimeout(300);
await A.p.evaluate(()=>{try{closeCrate();}catch(e){}G.wave=4;G.hp=0;showResult(false);showResult(false);});
await A.p.waitForTimeout(2200);k=keys(A.sent);console.log('   ',JSON.stringify(r2),JSON.stringify(k));
ok(k['lv:start:25']===1,'bölüm başlangıcı');ok(k['crate:0']===1&&k['rar:'+r2.win]===1,'sandık + nadirlik');
ok(k['lv:lose:25']===1&&k['lw:25:4']===1,'kayıp + dalga (çift çağrı tek sayıldı)');
// çıkış
await A.p.evaluate(()=>{$('result')&&$('result').classList.remove('show');enterLobby();startLevel();});await A.p.waitForTimeout(300);
await A.p.evaluate(()=>{G.paused=true;$('pQuit').onclick();});await A.p.waitForTimeout(2200);k=keys(A.sent);
console.log('   quit:',k['lv:quit:25'],'start:',k['lv:start:25'],'lose:',k['lv:lose:25']);
ok(k['lv:quit:25']===1&&k['lv:lose:25']===1,'bırakma ayrı sayıldı');
// sonsuz mod
await A.p.evaluate(()=>{enterLobby();startEndless();});await A.p.waitForTimeout(300);
await A.p.evaluate(()=>{G.ecl=23;showResult(false);});await A.p.waitForTimeout(2200);k=keys(A.sent);
ok(k['mode:endless']===1&&k['mlose:endless']===1&&k['ew:20']===1,'sonsuz mod: '+['mode:endless','mlose:endless','ew:20'].map(x=>x+'='+k[x]).join(' '));
// ekranlar
await A.p.evaluate(()=>{enterLobby();openCfg();});await A.p.waitForTimeout(1300);await A.p.evaluate(()=>{closeCfg();telFlush();});await A.p.waitForTimeout(600);k=keys(A.sent);
ok(k['ui:cfg']===1,'açılan ekran sayıldı');

await A.p.evaluate(()=>{for(const o of document.querySelectorAll('.ovl.show'))o.classList.remove('show');save.keys=50;openCrewChest('wep');});await A.p.waitForTimeout(400);
await A.p.evaluate(()=>{try{CR.on=false;document.getElementById('fx')&&0;}catch(e){}telFlush();});await A.p.waitForTimeout(500);k=keys(A.sent);ok(k['crew:wep']===1&&!k['crate:3'],'tayfa sandığı sayıldı');
console.log('3) Hata yakalama');
await A.p.evaluate(()=>{setTimeout(()=>{throw new Error('test boom 42');},0);setTimeout(()=>{throw new Error('test boom 42');},20);Promise.reject(new Error('rej boom'));
  setTimeout(()=>window.dispatchEvent(new ErrorEvent('error',{message:'Script error.'})),30);setTimeout(()=>{Promise.reject(new TypeError('Failed to fetch'));},40);});
await A.p.waitForTimeout(900);await A.p.evaluate(()=>telFlush());await A.p.waitForTimeout(500);
const E=A.sent.e.map(x=>JSON.parse(x.body));console.log('   ',JSON.stringify(E.map(x=>({m:x.m,cx:x.cx,s:(x.s||'').slice(0,60)}))));
ok(E.length===2&&E.some(x=>/test boom 42/.test(x.m))&&E.some(x=>/^Promise: rej boom/.test(x.m)),'hata + reddedilen söz gönderildi, tekrar gönderilmedi');
ok(E.every(x=>x.v===SURUM&&/menu|lobby|play/.test(x.cx)&&/\d+x\d+/.test(x.cx)),'bağlam bilgisi var');
k=keys(A.sent);ok(k['err:ext']===1&&k['err:net']===1,'dış/ağ hataları yalnızca sayıldı');
await A.p.evaluate(()=>{for(let i=0;i<12;i++)setTimeout(()=>{throw new Error('farkli hata '+String.fromCharCode(97+i));},i*5);});await A.p.waitForTimeout(700);
ok(A.sent.e.length===6,'oturum başına en fazla 6 hata raporu ('+A.sent.e.length+')');

console.log('4) Sekme gizlenince gönderim');
const n0=A.sent.t.length;
await A.p.evaluate(()=>{tel('ui:test');Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));});
await A.p.waitForTimeout(700);ok(A.sent.t.length===n0+1&&/ui:test/.test(A.sent.t[n0].body),'beacon ile gönderildi ('+(A.sent.t[n0]&&A.sent.t[n0].ct)+')');
await A.p.evaluate(()=>{delete document.hidden;});

console.log('5) Kapatma düğmesi');
await A.p.evaluate(()=>{for(const o of document.querySelectorAll('.ovl.show'))o.classList.remove('show');tel('ui:pre');openCfg();});await A.p.waitForTimeout(200);
const st0=await A.p.evaluate(()=>({on:$('cTel').classList.contains('on'),txt:$('cTel').textContent}));
await A.p.click('#cTel');await A.p.waitForTimeout(500);
const st1=await A.p.evaluate(()=>({on:$('cTel').classList.contains('on'),cfg:cfg().tel,opt:window.__tel.opt}));console.log('   ',JSON.stringify(st0),JSON.stringify(st1));
ok(st0.on&&!st1.on&&st1.cfg===false&&st1.opt===false,'düğme kapandı');
ok(/ui:pre/.test(A.sent.t[A.sent.t.length-1].body),'kapatmadan önce bekleyenler gönderildi');
const n1=A.sent.t.length,e1=A.sent.e.length;
await A.p.evaluate(()=>{window.__tel.n=0;tel('ui:after');telFlush();setTimeout(()=>{throw new Error('kapaliyken hata');},0);closeCfg();});await A.p.waitForTimeout(600);
ok(A.sent.t.length===n1&&A.sent.e.length===e1&&await A.p.evaluate(()=>TEL.n===0),'kapalıyken hiçbir şey gitmiyor');
await A.p.reload();await A.p.waitForTimeout(5500);
ok(A.sent.t.length===n1&&await A.p.evaluate(()=>cfg().tel===false),'yeniden açılışta kapalı kaldı, açılış sayacı gitmedi');
await A.p.evaluate(()=>{setTimeout(()=>{throw new Error('yeniden acilis hata');},0);});await A.p.waitForTimeout(500);ok(A.sent.e.length===e1,'kapalıyken hata raporu yok');
await A.p.evaluate(()=>{const o=$('langOv');if(o)o.remove();for(const o of document.querySelectorAll('.ovl.show'))o.classList.remove('show');openCfg();});await A.p.waitForTimeout(200);await A.p.click('#cTel');await A.p.waitForTimeout(200);
ok(await A.p.evaluate(()=>cfg().tel===true&&window.__tel.opt===true&&$('cTel').classList.contains('on')),'tekrar açılabiliyor');
await A.p.evaluate(()=>{closeCfg();tel('ui:back');telFlush();});await A.p.waitForTimeout(500);ok(A.sent.t.length===n1+1,'açınca yeniden gönderiyor');
console.log('   sayfa hataları (kasıtlı olanlar hariç):',A.errs.filter(x=>!/boom|farkli hata|kapaliyken|yeniden acilis|Failed to fetch/.test(x)));
ok(A.errs.filter(x=>!/boom|farkli hata|kapaliyken|yeniden acilis|Failed to fetch/.test(x)).length===0,'beklenmeyen sayfa hatası yok');
ok(A.sent.other.every(x=>!/^\/(t|e)$/.test(x)),'başka istek türü yok: '+[...new Set(A.sent.other)].join(','));
await A.ctx.close();

console.log('6) İkinci gün (elde tutma)');
let B=await mk();await B.p.goto('http://game.test/oyna/');await B.p.waitForTimeout(1500);
await B.p.evaluate(()=>{const d=new Date(Date.now()-3*864e5).toISOString().slice(0,10).replace(/-/g,'');save.ext.telD0=d;save.ext.telDay=d;writeSave();window.__d0=d;});
await B.p.evaluate(()=>{telFlush();});await B.p.waitForTimeout(300);const nb=B.sent.t.length;
await B.p.evaluate(()=>{telDay();telDay();telFlush();});await B.p.waitForTimeout(500);
const kb={};for(const x of B.sent.t.slice(nb)){const j=JSON.parse(x.body);for(const q in j.e)kb[q]=(kb[q]||0)+j.e[q];}const d0=await B.p.evaluate(()=>window.__d0);console.log('   ',JSON.stringify(kb));
ok(kb['D'+d0+'/ret:3']===1&&kb.day===1&&!kb.new&&!Object.keys(kb).some(q=>/coh/.test(q)),'3. gün dönüşü kurulum gününe yazıldı, tek kez');
await B.ctx.close();

console.log('7) Varsayılan kapalı ortamlar');
let C=await mk({keepWebdriver:true});await C.p.goto('http://game.test/oyna/');await C.p.waitForTimeout(5000);
await C.p.evaluate(()=>{setTimeout(()=>{throw new Error('bot hata');},0);tel('x');telFlush();});await C.p.waitForTimeout(400);
ok(await C.p.evaluate(()=>window.__tel.off===true)&&C.sent.t.length===0&&C.sent.e.length===0,'otomasyon tarayıcısında kapalı');await C.ctx.close();
let D=await mk();await D.p.goto('file://'+GAME);await D.p.waitForTimeout(5000);
ok(await D.p.evaluate(()=>window.__tel.off===true)&&D.sent.t.length===0,'dosyadan açılınca kapalı');await D.ctx.close();
console.log(fails?('\n'+fails+' KALDI'):'\nHEPSİ GEÇTİ');await b.close();process.exit(fails?1:0);})();
