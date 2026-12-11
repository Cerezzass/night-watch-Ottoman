// Kayıtlı ses katmanı: sesler çözülüyor mu, her ses adı hatasız çalıyor mu, kayıt yoksa eski sentez ses devreye giriyor mu,
// eşzamanlı ses sınırı tutuyor mu, sesi açık kısa bir oyunda hata çıkıyor mu. SMP_DATA boşken de (hiç kayıt gömülmemişken) geçmeli.
const {GAME_URL}=require('./lib');
const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const errs=[];let kotu=0;
const ok=(c,m)=>{if(!c){kotu++;console.log('  ✘',m);}else console.log('  ✔',m);};
const p=await (await b.newContext({viewport:{width:1280,height:720}})).newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load resource/.test(m.text()))errs.push(m.text());});
await p.route('**/*workers.dev/**',r=>r.abort());await p.goto(GAME_URL);await p.waitForTimeout(900);
await p.evaluate(()=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.muted=false;save.ext.tut='done';save.level=25;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];
  window.__log=[];window.__syn=0;
  {const _p=smpPlay;smpPlay=function(n,a){const r=_p(n,a);__log.push([n,a,r]);return r;};}
  {const _t=tone;tone=function(){__syn++;return _t.apply(this,arguments);};const _n=noise;noise=function(){__syn++;return _n.apply(this,arguments);};}
  auInit();});
const N=await p.evaluate(()=>Object.keys(SMP_DATA).length);
await p.waitForFunction(()=>Object.keys(SMP.buf).length>=Object.keys(SMP_DATA).length,null,{timeout:20000}).catch(()=>{});
const st=await p.evaluate(()=>({n:Object.keys(SMP.buf).length,ctx:AU.ctx&&AU.ctx.state,eksik:Object.keys(SMP_DATA).filter(k=>!SMP.buf[k]),
  kotu:Object.entries(SMP.buf).filter(([k,s])=>!(s.g>0&&s.g<=1.3)||!(s.o>=0&&s.o<.15)||!(s.b.duration-s.o>.02)||!(s.m>=1)).map(([k,s])=>k+':g'+s.g+',o'+s.o.toFixed(3)+',d'+s.b.duration.toFixed(2)),
  sure:Object.values(SMP.buf).reduce((a,s)=>a+s.b.duration,0)}));
console.log('gömülü kayıt:',N,'| çözülen:',st.n,'| toplam',st.sure.toFixed(1),'sn | ses bağlamı:',st.ctx);
ok(st.n===N,'bütün kayıtlar çözüldü'+(st.eksik.length?' — eksik: '+st.eksik:''));
ok(st.kotu.length===0,'kazanç / başlangıç / süre değerleri makul '+st.kotu.join(' '));
// 0) oyunda çağrılan her ses adının bir tanımı var (yoksa o an sessiz geçer)
{const ad=[...new Set([...require('fs').readFileSync(require('./lib').GAME,'utf8').matchAll(/sfx\('([A-Za-z0-9_]+)'/g)].map(m=>m[1]))];
 const yok=await p.evaluate(ns=>ns.filter(n=>typeof SFX[n]!=='function'),ad);ok(yok.length===0,'çağrılan '+ad.length+' ses adının hepsi tanımlı '+yok.join(' '));}
// 1) her ses adı hatasız çalıyor; kaydı olanlar kayıttan, olmayanlar sentezden
const r1=await p.evaluate(()=>{const out={hata:[],kayit:[],sentez:[],sessiz:[]};
  for(const n of Object.keys(SFX)){for(const a of n==='reveal'?[0,1,2,3,4,5,6]:n==='choir'?[4,5]:n==='augPick'?[0,1,2]:n==='tick'?[undefined,-900,600]:n==='riser'?[.5]:[undefined]){
    AU.last={};__log.length=0;__syn=0;try{SFX[n](a);}catch(e){out.hata.push(n+':'+e.message);continue;}
    const hit=__log.some(l=>l[0]===n&&l[2]);(hit?out.kayit:__syn?out.sentez:out.sessiz).push(n+(a===undefined?'':'('+a+')'));}}
  return out;});
ok(r1.hata.length===0,'hiçbir ses hata vermiyor '+r1.hata.join(' | '));
ok(r1.sessiz.length===0,'sessiz kalan ses yok '+r1.sessiz.join(' '));
console.log('    kayıttan çalan:',r1.kayit.length,'| sentezden çalan:',r1.sentez.length);
const bek=await p.evaluate(()=>{const s=new Set();Object.keys(SMP_DATA).forEach(k=>{if(k.indexOf('reveal_')===0)return;s.add(k);});return [...s];});
ok(bek.every(k=>r1.kayit.some(x=>x===k||x.indexOf(k+'(')===0)),'kaydı gömülü her ses kayıttan çalıyor');
ok(r1.sentez.includes('reveal(6)'),'reveal(6) (THE END) sentezde kalıyor');
// 2) kayıt henüz çözülmemişken eski ses çalar
const r2=await p.evaluate(()=>{const k=SMP.buf;SMP.buf={};__syn=0;AU.last={};sfx('click');sfx('cannon');sfx('reveal',3);const n=__syn;SMP.buf=k;return n;});
ok(r2>=3,'kayıt yokken sentez ses devrede ('+r2+' ses düğümü)');
// 3) sfx() üzerinden: sessize alınınca çalmaz, GAP art arda tetiklemeyi keser
const r3=await p.evaluate(()=>{__log.length=0;__syn=0;save.muted=true;sfx('click');const m=__log.length+__syn;save.muted=false;AU.last={};__log.length=0;__syn=0;for(let i=0;i<5;i++)sfx('cannon');return {m,c:__log.length||__syn};});
ok(r3.m===0,'sessizde ses çalmıyor');ok(r3.c>=1&&r3.c<=2,'art arda tetikleme sınırı çalışıyor ('+r3.c+')');
// 4) eşzamanlı ses sınırı
if(N){const r4=await p.evaluate(()=>{const o=[];for(const k of Object.keys(SMP.buf)){if(k.indexOf('reveal_')===0)continue;for(let i=0;i<12;i++)smpPlay(k);const s=SMP.buf[k];if(s.live.length>s.m)o.push(k+':'+s.live.length+'>'+s.m);}return o;});
  ok(r4.length===0,'eşzamanlı ses sınırı aşılmıyor '+r4.join(' '));}
// 5) sesi açık kısa oyun
await p.evaluate(()=>{__log.length=0;enterLobby();for(const o of document.querySelectorAll('.ovl.show'))o.classList.remove('show');startLevel();});
await p.waitForTimeout(600);
const r5=await p.evaluate(async()=>{let fr=0;const t0=performance.now();
  // güverteyi her türden kuleyle doldur ki atış sesleri de çalsın
  try{G.hp=G.hpMax=1e7;G.slots.forEach((sl,i)=>{const t=i%TW.length;sl.tower={t,r:TW[t].r,star:1+i%3,stun:0,cd:.2,ang:-1,rec:0,flash:0,drop:1,heat:0,acc:0,accT:.3,sCd:1.5,mergeT:0,id:++TID,beamT:null,last:null};});}catch(e){return {hata:'kule yerleştirme: '+e.message};}
  // yapay zamanla hızlı ilerlet: 40 sn oyun
  for(let i=0;i<2400;i++){try{update(1/60);}catch(e){return {hata:e.message+' @'+i};}fr++;if(i%300===0)await new Promise(r=>setTimeout(r,0));}
  return {fr,ms:Math.round(performance.now()-t0),mode:G.mode,kule:G.slots.filter(x=>x.tower).length,cal:__log.filter(l=>l[2]).length,ad:[...new Set(__log.filter(l=>l[2]).map(l=>l[0]))],canli:Object.values(SMP.buf).reduce((a,s)=>a+s.live.length,0)};});
ok(!r5.hata,'sesi açık 40 sn oyun hatasız '+(r5.hata||''));
console.log('    '+(r5.kule||0)+' kuleyle oyunda kayıttan çalınan ses:',r5.cal,'kez,',(r5.ad||[]).join(' '),'| hesap süresi',r5.ms,'ms');
ok(errs.length===0,'sayfa hatası yok '+errs.slice(0,3).join(' | '));
console.log(kotu?('BAŞARISIZ: '+kotu):'ses: hepsi geçti');await b.close();process.exit(kotu?1:0);})();
