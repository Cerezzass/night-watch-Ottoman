const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
// Yönetim paneli: örnek 14 günlük veriyle (sayfa yerel sunucudan, /stats sahte) açık/koyu × masaüstü/telefon
// Taşma yok, sunucudan gelen yazılar HTML olarak çalışmıyor (kaçış), boş veride hata yok.
// Önce yerel sunucu açık olmalı: cd ../server && npm run dev   (ya da: node calistir.js online)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const D=OUT+'/';const errs=[];let kotu=0;
const today=new Date().toISOString().slice(0,10).replace(/-/g,'');const dd=i=>new Date(Date.now()-i*864e5).toISOString().slice(0,10).replace(/-/g,'');
let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647;const days={};
for(let i=0;i<14;i++){const act=Math.round(40+(13-i)*18+R()*30),nw=Math.round(act*.35),boot=Math.round(act*2.3);const o={day:act,new:nw,boot,['D'+dd(i)+'/coh']:nw,__nw:nw,'play:1m':Math.round(boot*.82),'play:3m':Math.round(boot*.66),'play:10m':Math.round(boot*.41),'play:30m':Math.round(boot*.14),'play:60m':Math.round(boot*.04),
  'dev:m':Math.round(boot*.58),'dev:d':Math.round(boot*.42),'lang:tr':Math.round(boot*.3),'lang:en':Math.round(boot*.7),'plat:cg':Math.round(boot*.85),'plat:web':Math.round(boot*.15),'ver:133':Math.round(boot*.9),'ver:132':Math.round(boot*.1),'q:high':boot,
  'tut:start':nw,'tut:s1':Math.round(nw*.97),'tut:s2':Math.round(nw*.9),'tut:s3':Math.round(nw*.84),'tut:s4':Math.round(nw*.8),'tut:s5':Math.round(nw*.71),'tut:s6':Math.round(nw*.66),'tut:done':Math.round(nw*.6),'tut:skip':Math.round(nw*.12),
  'crate:0':boot*14,'crate:1':boot*5,'crate:2':boot*2,'crate:6':Math.round(boot*.2),'crew:wep':Math.round(boot*.3),'crew:skill':Math.round(boot*.2),'crew:style':Math.round(boot*.1),'rar:0':boot*12,'rar:1':boot*5,'rar:2':boot*3,'rar:3':boot,'rar:4':Math.round(boot*.2),'rar:5':Math.round(boot*.03),'rar:6':i%5===0?1:0,
  'ad:rewarded:req':Math.round(boot*.4),'ad:rewarded:ok':Math.round(boot*.31),'ad:rewarded:no':Math.round(boot*.05),'ad:midgame:req':Math.round(boot*.6),'ad:midgame:ok':Math.round(boot*.5),
  'ui:codex':Math.round(boot*.5),'ui:cfg':Math.round(boot*.2),'ui:daily':Math.round(boot*.7),'ui:weekly':Math.round(boot*.1),'ui:sefer':Math.round(boot*.15),'ui:gacha':Math.round(boot*.25),'ui:clan':Math.round(boot*.08),'ui:mp':Math.round(boot*.06),'ui:wb':Math.round(boot*.09),
  'mode:endless':Math.round(boot*.3),'mwin:endless':0,'mlose:endless':Math.round(boot*.28),'mode:sefer':Math.round(boot*.1),'mwin:sefer':Math.round(boot*.06),'mlose:sefer':Math.round(boot*.04),'mode:duel':Math.round(boot*.05),'mwin:duel':Math.round(boot*.02),'mlose:duel':Math.round(boot*.03),
  'fps:m:lt20':Math.round(boot*.03),'fps:m:20':Math.round(boot*.08),'fps:m:30':Math.round(boot*.15),'fps:m:45':Math.round(boot*.12),'fps:m:55':Math.round(boot*.2),'fps:d:30':Math.round(boot*.02),'fps:d:45':Math.round(boot*.05),'fps:d:55':Math.round(boot*.35),
  err:Math.round(R()*6),'err:ext':Math.round(R()*3),'err:v133':2};
  o.__r=[.32+R()*.08,.18+R()*.05,.09+R()*.04];
  for(let L=1;L<=34;L++){const lb=L<=30?(L<10?'0':'')+L:'31-40';const s=Math.round(act*3*Math.pow(.86,L-1))+1,wr=L===7?.28:L===15?.5:Math.max(.45,.95-L*.012),w=Math.round(s*wr*.92),l=Math.round(s*(1-wr)*.85),q=s-w-l;
   o['lv:start:'+lb]=(o['lv:start:'+lb]||0)+s;o['lv:win:'+lb]=(o['lv:win:'+lb]||0)+w;o['lv:lose:'+lb]=(o['lv:lose:'+lb]||0)+l;if(q>0)o['lv:quit:'+lb]=(o['lv:quit:'+lb]||0)+q;if(L<=30&&l>0){o['lw:'+L+':'+(L===7?5:3)]=Math.ceil(l*.6);o['lw:'+L+':8']=Math.floor(l*.4);}
   const lv=L<=30?lb:'31-40';o['lvl:'+lv]=(o['lvl:'+lv]||0)+Math.max(0,Math.round(act*Math.pow(.84,L-1)*.2));}
  o['lvl:41-50']=3;o['lvl:101p']=1;days[dd(i)]=o;}
for(let i=0;i<14;i++){const o=days[dd(i)];[1,3,7].forEach((n,j)=>{if(i-n>=0)days[dd(i-n)]['D'+dd(i)+'/ret:'+n]=Math.round(o.__nw*o.__r[j]);});}for(const d in days){delete days[d].__nw;delete days[d].__r;}
const now=Date.now();const errsD=[
 {h:'a1',m:"TypeError: Cannot read properties of undefined (reading 'tower')",s:"TypeError: Cannot read properties of undefined (reading 'tower')\n    at updTower (:10422:31)\n    at updatePlay (:11340:9)\n    at update (:12011:5)\n    at loop (:12980:3)",n:41,first:now-5*864e5,last:now-36e5,v0:132,v1:133,ua:'Mozilla/5.0 (Linux; Android 13; SM-A536B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',cx:'play wave L12 W4 high en 780x360'},
 {h:'b2',m:'Promise: QuotaExceededError: The quota has been exceeded.',s:'',n:7,first:now-2*864e5,last:now-9e6,v0:133,v1:133,ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',cx:'lobby L3 W0 high tr 844x390'},
 {h:'c3',m:'<img src=x onerror=alert(1)> kaçış testi "tırnak" & işaret çok uzun bir hata iletisi çok uzun bir hata iletisi çok uzun bir hata iletisi çok uzun bir hata iletisi çok uzun bir hata iletisi',s:'<script>alert(1)</script>\n    at aVeryLongFunctionNameWithoutAnySpacesThatCouldOverflowTheContainerOnNarrowPhonesAndBreakTheLayoutCompletely (:1:1)',n:1,first:now-3e6,last:now-3e6,v0:133,v1:133,ua:'<b>ua</b>',cx:'<i>cx</i>'}];
const data={today,from:dd(13),days,errs:errsD,now};
for(const [n,w,h,scheme] of [['pc_acik',1280,900,'light'],['pc_koyu',1280,900,'dark'],['tel_acik',390,844,'light'],['tel_koyu',390,844,'dark']]){
 const p=await (await b.newContext({viewport:{width:w,height:h},colorScheme:scheme,deviceScaleFactor:1})).newPage();p.on('pageerror',e=>errs.push(n+':'+e.message));p.on('dialog',d=>d.dismiss());
 let alerted=false;p.on('dialog',()=>{alerted=true;});
 await p.route('**/stats?**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)}));
 await p.goto(SUNUCU+'/panel?k='+ANAHTAR);await p.waitForTimeout(700);
 const m=await p.evaluate(()=>{const de=document.documentElement;const over=[];for(const el of document.querySelectorAll('#app section, #app .tile, #app .err, header, .tiles'))if(el.getBoundingClientRect().right>innerWidth+1)over.push(el.className||el.tagName);
  return {hScroll:de.scrollWidth>de.clientWidth+1,sw:de.scrollWidth,cw:de.clientWidth,h:de.scrollHeight,over:over.slice(0,6),sections:document.querySelectorAll('#app section').length,injected:!!document.querySelector('#app img, #app script, #app b, #app i'),bg:getComputedStyle(document.body).backgroundColor,fg:getComputedStyle(document.body).color};});
 if(m.hScroll||m.over.length||m.injected||m.sections<15){kotu++;console.log('  ✘ PANEL BOZUK');}
 console.log(n,JSON.stringify(m));await p.screenshot({path:D+'panel_'+n+'.png',fullPage:true});
 if(n==='pc_acik'){await p.click('#per button[data-n="7"]');await p.waitForTimeout(400);console.log('  7 gün:',await p.evaluate(()=>document.getElementById('upd').textContent+' | satır '+document.querySelector('#app section table tbody').rows.length));
  await p.goto(SUNUCU+'/panel?k='+ANAHTAR+'&days=14');await p.unroute('**/stats?**');await p.route('**/stats?**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({today,from:today,days:{},errs:[],now})}));await p.reload();await p.waitForTimeout(500);await p.screenshot({path:D+'panel_bos.png',fullPage:true});console.log('  boş veri hata yok:',errs.length===0);}
 await p.context().close();}
console.log('hatalar',errs,'düzen sorunu',kotu);await b.close();process.exit(errs.length||kotu?1:0);})();
