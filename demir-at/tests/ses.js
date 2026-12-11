// Kayıtlı ses katmanı: sesler çözülüyor mu, her ses adı hatasız çalıyor mu, kayıt yoksa eski sentez ses devreye giriyor mu,
// eşzamanlı ses sınırı tutuyor mu, sesi açık kısa bir oyunda hata çıkıyor mu; kayıtlı müzik (MUS_DATA) çalıyor, parça değiştiriyor,
// yoksa eski sentez müzik sürüyor mu. SMP_DATA / MUS_DATA boşken de (hiç kayıt gömülmemişken) geçmeli.
const {GAME_URL}=require('./lib');
const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const errs=[];let kotu=0;
const ok=(c,m)=>{if(!c){kotu++;console.log('  ✘',m);}else console.log('  ✔',m);};
const p=await (await b.newContext({viewport:{width:1280,height:720}})).newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/net::|Failed to load resource/.test(m.text()))errs.push(m.text());});
await p.route('**/*workers.dev/**',r=>r.abort());await p.goto(GAME_URL);await p.waitForTimeout(900);
await p.evaluate(()=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.muted=false;save.ext.tut='done';save.level=25;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];
  window.__log=[];window.__syn=0;
  {const _p=smpPlay;smpPlay=function(n,a){const r=_p(n,a);__log.push([n,a,r]);return r;};}
  window.__go=[];{const _g=smpGo;smpGo=function(k,rate,dly,skip){const r=_g(k,rate,dly,skip);__go.push([k,rate||1,dly||0,skip||0,r]);return r;};}
  {const _t=tone;tone=function(){__syn++;return _t.apply(this,arguments);};const _n=noise;noise=function(){__syn++;return _n.apply(this,arguments);};}
  auInit();});
const N=await p.evaluate(()=>Object.keys(SMP_DATA).length);
await p.waitForFunction(()=>Object.keys(SMP.buf).length>=Object.keys(SMP_DATA).length,null,{timeout:20000}).catch(()=>{});
const st=await p.evaluate(()=>({n:Object.keys(SMP.buf).length,ctx:AU.ctx&&AU.ctx.state,eksik:Object.keys(SMP_DATA).filter(k=>!SMP.buf[k]),
  kotu:Object.entries(SMP.buf).filter(([k,s])=>!(s.g>0&&s.g<=1.3)||!(s.o>=0&&s.o<.3)||!(s.b.duration-s.o>.02)||!(s.m>=1)).map(([k,s])=>k+':g'+s.g+',o'+s.o.toFixed(3)+',d'+s.b.duration.toFixed(2)),
  sure:Object.values(SMP.buf).reduce((a,s)=>a+s.b.duration,0)}));
console.log('gömülü kayıt:',N,'| çözülen:',st.n,'| toplam',st.sure.toFixed(1),'sn | ses bağlamı:',st.ctx);
ok(st.n===N,'bütün kayıtlar çözüldü'+(st.eksik.length?' — eksik: '+st.eksik:''));
ok(st.kotu.length===0,'kazanç / başlangıç / süre değerleri makul '+st.kotu.join(' '));
// 0) oyunda çağrılan her ses adının bir tanımı var (yoksa o an sessiz geçer)
{const ad=[...new Set([...require('fs').readFileSync(require('./lib').GAME,'utf8').matchAll(/sfx\('([A-Za-z0-9_]+)'/g)].map(m=>m[1]))];
 const yok=await p.evaluate(ns=>ns.filter(n=>typeof SFX[n]!=='function'),ad);ok(yok.length===0,'çağrılan '+ad.length+' ses adının hepsi tanımlı '+yok.join(' '));}
// 1) her ses adı hatasız çalıyor; kaydı olanlar kayıttan, olmayanlar sentezden
const r1=await p.evaluate(()=>{const out={hata:[],kayit:[],sentez:[],sessiz:[]};
  for(const n of Object.keys(SFX)){for(const a of n==='reveal'?[0,1,2,3,4,5,6]:n==='choir'?[4,5]:n==='augPick'?[0,1,2]:n==='tick'?[undefined,-900,600]:n==='riser'?[.5,2.6]:[undefined]){
    AU.last={};__log.length=0;__syn=0;try{SFX[n](a);}catch(e){out.hata.push(n+':'+e.message);continue;}
    const hit=__log.some(l=>l[0]===n&&l[2]);(hit?out.kayit:__syn?out.sentez:out.sessiz).push(n+(a===undefined?'':'('+a+')'));}}
  return out;});
ok(r1.hata.length===0,'hiçbir ses hata vermiyor '+r1.hata.join(' | '));
ok(r1.sessiz.length===0,'sessiz kalan ses yok '+r1.sessiz.join(' '));
console.log('    kayıttan çalan:',r1.kayit.length,'| sentezden çalan:',r1.sentez.length);
const bek=await p.evaluate(()=>{const s=new Set();Object.keys(SMP_DATA).forEach(k=>{if(k.indexOf('reveal_')===0||k==='choir_dark')return;s.add(k);});return [...s];});
ok(bek.every(k=>r1.kayit.some(x=>x===k||x.indexOf(k+'(')===0)),'kaydı gömülü her ses kayıttan çalıyor');
const ozel=await p.evaluate(()=>({end:!!SMP.buf.reveal_end,dark:!!SMP.buf.choir_dark&&!!SMP.buf.choir,tung:!!SMP.buf.tung,riser:SMP.buf.riser?SMP.buf.riser.b.duration-SMP.buf.riser.o:0,aug:!!SMP.buf.augPick}));
if(ozel.end)ok(r1.kayit.includes('reveal(6)'),'reveal(6) (THE END) kayıttan çalıyor');else ok(r1.sentez.includes('reveal(6)'),'reveal(6) (THE END) kaydı yokken sentezde kalıyor');
// 1b) özel durumlar: süreye göre riser, üç vuruşlu tung3, perdesi yükselen augPick, karanlık koro
if(ozel.riser){const r=await p.evaluate(()=>{const o={};__go.length=0;SFX.riser(.6);o.kisa=__go[0];__go.length=0;SFX.riser(9);o.uzun=__go[0];return o;});
  ok(Math.abs(r.kisa[3]-(ozel.riser-.6))<.02&&r.kisa[2]===0,'kısa riser sondan çalınıyor (atlanan '+r.kisa[3].toFixed(2)+' sn)');ok(Math.abs(r.uzun[1]-.7)<.01&&Math.abs(r.uzun[2]-(9-ozel.riser/.7))<.03&&r.uzun[3]===0,'uzun riser yavaşlatılıp gecikmeli başlıyor (hız '+r.uzun[1].toFixed(2)+', gecikme '+r.uzun[2].toFixed(2)+' sn)');
  const o2=await p.evaluate(L=>{__go.length=0;SFX.riser(L*1.2);return __go[0];},ozel.riser);ok(Math.abs(o2[1]-1/1.2)<.01&&o2[2]<.01,'biraz uzun riser yalnızca yavaşlatılıyor (hız '+o2[1].toFixed(2)+')');}
if(ozel.tung){const r=await p.evaluate(()=>{__go.length=0;SFX.tung3();return __go.map(g=>g[0]+'@'+g[2]);});ok(r.join(' ')==='tung@0 tung@0.26 tung@0.52','tung3 = üç kütük vuruşu');}
if(ozel.aug){const r=await p.evaluate(async()=>{__go.length=0;__log.length=0;AU.last={};SFX.augPick(2);const rate=__go[0][1];await new Promise(r=>setTimeout(r,60));return {rate,riser:__log.some(l=>l[0]==='riser')||__syn>0};});
  ok(Math.abs(r.rate-1.26)<.01&&r.riser,'en nadir güçlendirme: tiz perde + riser');}
if(ozel.dark){const r=await p.evaluate(()=>{__go.length=0;SFX.choir(5);SFX.choir(4);return __go.map(g=>g[0]).join(' ');});ok(r==='choir_dark choir','choir(5) karanlık koroyu çalıyor');}
// 2) kayıt henüz çözülmemişken eski ses çalar
const r2=await p.evaluate(()=>{const k=SMP.buf;SMP.buf={};__syn=0;AU.last={};sfx('click');sfx('cannon');sfx('reveal',3);const n=__syn;SMP.buf=k;return n;});
ok(r2>=3,'kayıt yokken sentez ses devrede ('+r2+' ses düğümü)');
// 3) sfx() üzerinden: sessize alınınca çalmaz, GAP art arda tetiklemeyi keser
const r3=await p.evaluate(()=>{__log.length=0;__syn=0;save.muted=true;sfx('click');const m=__log.length+__syn;save.muted=false;AU.last={};__log.length=0;__syn=0;for(let i=0;i<5;i++)sfx('cannon');return {m,c:__log.length||__syn};});
ok(r3.m===0,'sessizde ses çalmıyor');ok(r3.c>=1&&r3.c<=2,'art arda tetikleme sınırı çalışıyor ('+r3.c+')');
// 4) eşzamanlı ses sınırı
if(N){const r4=await p.evaluate(()=>{const o=[];for(const k of Object.keys(SMP.buf)){if(k.indexOf('reveal_')===0)continue;for(let i=0;i<12;i++)smpPlay(k);const s=SMP.buf[k];if(s.live.length>s.m)o.push(k+':'+s.live.length+'>'+s.m);}return o;});
  ok(r4.length===0,'eşzamanlı ses sınırı aşılmıyor '+r4.join(' '));}
// 4b) müzik
{const M=await p.evaluate(()=>Object.keys(MUS_DATA));
 if(M.includes('ana')){
  const t0=Date.now();await p.waitForFunction(()=>MUS.cur&&MUS.cur.k==='ana',null,{timeout:20000}).catch(()=>{});
  const m1=await p.evaluate(async()=>{__syn=0;await new Promise(r=>setTimeout(r,700));const b=MUS.buf.ana;return {cur:MUS.cur&&MUS.cur.k,dur:b?b.duration:0,loop:MUS.cur&&MUS.cur.s.loop,syn:__syn,g:MUS_DATA.ana[0],
    dikis:b?Math.abs(b.getChannelData(0)[0]-b.getChannelData(0)[b.length-1]):9};});
  console.log('    müzik parçaları:',M.join(' '),'| ana tema',m1.dur.toFixed(1),'sn, ilk çalma',Date.now()-t0,'ms');
  ok(m1.cur==='ana'&&m1.dur>15&&m1.loop,'kayıtlı ana tema döngüde çalıyor');ok(m1.syn===0,'kayıtlı müzik çalarken sentez müzik susuyor');ok(m1.g>0&&m1.g<=1&&m1.dikis<.2,'müzik kazancı ve döngü dikişi makul (fark '+m1.dikis.toFixed(3)+')');
  const gec=async(set,k)=>{await p.evaluate(set);await p.waitForFunction(k=>MUS.cur&&MUS.cur.k===k,k,{timeout:15000}).catch(()=>{});return p.evaluate(()=>MUS.cur&&MUS.cur.k);};
  await p.evaluate(()=>{window.__g={boss:G.boss,dm:G.darkMusic,mode:G.mode};});
  if(M.includes('boss'))ok(await gec(()=>{G.boss={alive:true};},'boss')==='boss','boss gelince boss müziğine geçiyor');
  if(M.includes('karanlik'))ok(await gec(()=>{G.boss=null;G.darkMusic=true;G.mode='play';},'karanlik')==='karanlik','karanlık bölümde karanlık müziğe geçiyor');
  ok(await gec(()=>{G.boss=__g.boss;G.darkMusic=__g.dm;G.mode=__g.mode;},'ana')==='ana','sonra ana temaya dönüyor');
  if(M.includes('vals')){const v=await p.evaluate(async()=>{const bek=ms=>new Promise(r=>setTimeout(r,ms));const eski=GSK.cc;GSK.cc={t:0,T:99,m:1,gm:null,notes:[],beat:0,ice:[]};ccMusic(5.5);const o={q:!!MUS.vq};
    for(let i=0;i<60&&!(MUS.vq&&MUS.vq.s);i++)await bek(100);o.basladi=!!(MUS.vq&&MUS.vq.s);await bek(2600);o.kisik=MUS.trk.gain.value;
    for(let i=0;i<80&&MUS.vq;i++)await bek(100);o.bitti=!MUS.vq;await bek(2300);o.geri=MUS.trk.gain.value;GSK.cc=eski;return o;});
   ok(v.q&&v.basladi,'Orkestra valsi kayıttan başlıyor');ok(v.kisik<.05,'vals çalarken asıl müzik susuyor ('+v.kisik.toFixed(2)+')');ok(v.bitti&&v.geri>.95,'vals bitince müzik geri geliyor ('+v.geri.toFixed(2)+')');}
  const fb=await p.evaluate(async()=>{const e=MUS.st.ana;MUS.st.ana=3;__syn=0;await new Promise(r=>setTimeout(r,900));const n=__syn;MUS.st.ana=e;return n;});
  ok(fb>0&&fb<60,'kayıt çözülemezse sentez müzik devreye giriyor ('+fb+' ses düğümü)');
 }else{const n=await p.evaluate(async()=>{__syn=0;await new Promise(r=>setTimeout(r,900));return __syn;});ok(n>0,'kayıtlı müzik gömülü değilken sentez müzik çalıyor ('+n+' ses düğümü)');}}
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
