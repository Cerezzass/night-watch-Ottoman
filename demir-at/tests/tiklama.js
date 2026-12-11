// Tıklama sesi düğmeye BASILDIĞI anda çalmalı (bırakmayı beklememeli), bırakınca ikinci kez çalmamalı.
// Fare + dokunma; dokunmatikte kaydırılabilir listedeki düğme eskisi gibi bırakınca çalar; ses kapalıyken hiç çalmaz.
const {GAME_URL}=require('./lib');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const errs=[];let kotu=0;
const bad=(m)=>{kotu++;console.log('  ✘',m);};
for(const touch of [false,true]){const ctx=await b.newContext({viewport:{width:1280,height:720},hasTouch:touch});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.route('**/*workers.dev/**',r=>r.abort());
 await p.goto(GAME_URL);await p.waitForTimeout(1000);
 await p.evaluate(()=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.muted=false;save.ext.tut='done';save.level=25;save.ext.maxLv=25;save.pearls=5000;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];if(typeof dAutoKey==='function')save.ext.dAuto=dAutoKey();auInit();enterLobby();document.querySelectorAll('.ovl.show').forEach(e=>e.classList.remove('show'));
  window.__L=[];const g=smpGo;smpGo=function(k){const r=g.apply(this,arguments);if(r)__L.push(['smp:'+k,performance.now()]);return r;};
  addEventListener('pointerdown',e=>__L.push(['down',performance.now()]),true);addEventListener('pointerup',e=>__L.push(['up',performance.now()]),true);});
 await p.waitForTimeout(2500);
 if(await p.evaluate(()=>AU.ctx.state!=='running'||!SMP.buf.click)){console.log('ses bağlamı çalışmıyor / click kaydı yok');kotu++;}
 const press=async(sel,hold=140)=>{await p.evaluate(()=>{__L.length=0;});const r=await p.evaluate(s=>{const e=typeof s==='string'?document.querySelector(s):null;if(!e)return null;e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2];},sel);if(!r)return null;
  if(touch){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r[0],y:r[1]}]});await p.waitForTimeout(hold);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();}
  else{await p.mouse.move(r[0],r[1]);await p.mouse.down();await p.waitForTimeout(hold);await p.mouse.up();}
  await p.waitForTimeout(400);const L=await p.evaluate(()=>__L.slice());const d=L.find(x=>x[0]==='down'),u=L.find(x=>x[0]==='up');return {tut:Math.round(u[1]-d[1]),ses:L.filter(x=>x[0]==='smp:click').map(x=>Math.round(x[1]-d[1]))};};
 const nm=touch?'dokunma':'fare';
 for(const s of ['#nv-gemi','#nv-tayfa','#nv-modlar','#nv-etkinlik','.lpx','#lprof','#bCfg2','#cfgX']){const r=await press(s);if(!r){bad(nm+' '+s+' bulunamadı');continue;}
  const ok=r.ses.length===1&&r.ses[0]<=20;console.log(nm,s.padEnd(13),'basılı',r.tut,'ms · tıklama sesi',JSON.stringify(r.ses),'ms');if(!ok)bad(nm+' '+s+': basışta tek ses bekleniyordu');}
 // uzun basış: bırakınca ikinci ses çıkmamalı
 {const r=await press('#nv-gemi',700);console.log(nm,'uzun basış 700 ms → ',JSON.stringify(r.ses));if(!(r.ses.length===1&&r.ses[0]<=20))bad(nm+' uzun basış');await press('.lpx');}
 // kaydırılabilir listenin içindeki düğme
 await p.evaluate(()=>{openCodex();});await p.waitForTimeout(400);
 {const r=await press('#codex .cxbody .cxc');if(!r)bad(nm+' kodeks kartı bulunamadı');else{console.log(nm,'kodeks kartı (kaydırılabilir liste) → ',JSON.stringify(r.ses),'basılı',r.tut);
   if(touch){if(!(r.ses.length===1&&r.ses[0]>=r.tut-5))bad('dokunmada liste içi düğme bırakınca çalmalıydı');}
   else{if(r.ses.length!==1)bad('farede liste içi düğme: tek ses bekleniyordu');   // ilk basışta öğrenilir (işleyici adlı işlev üzerinden çalıyorsa), ikincide basışta çalmalı
    await p.evaluate(()=>{const i=$('isheet');if(i)i.classList.remove('show');});const r2=await press('#codex .cxbody .cxc');console.log(nm,'kodeks kartı 2. basış → ',JSON.stringify(r2.ses));if(!(r2.ses.length===1&&r2.ses[0]<=20))bad('farede liste içi düğme ikinci basışta anında çalmalıydı');}}}
 // ses kapalı: hiç çalmamalı
 await p.evaluate(()=>{document.querySelectorAll('.ovl.show,#isheet.show').forEach(e=>e.classList.remove('show'));const i=$('isheet');if(i)i.classList.remove('show');save.muted=true;});
 {const r=await press('#nv-gemi');console.log(nm,'ses kapalı → ',JSON.stringify(r&&r.ses));if(!r||r.ses.length)bad(nm+' ses kapalıyken çaldı');}
 await ctx.close();}
console.log('hatalar',errs,'sorun',kotu);await b.close();process.exit(errs.length||kotu?1:0);})();
