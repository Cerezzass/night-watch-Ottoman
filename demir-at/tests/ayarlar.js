// Ayarlar → Gizlilik satırı: 5 ekran boyutu × TR/EN; kutuya sığıyor mu, yazı düğmeyle çakışıyor mu, çeviri eksik mi
const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];const D=OUT+'/ayar_';let kotu=0;
const V=[['pc',1280,720],['ip',844,390],['and',640,360],['kucuk',568,320],['dik',390,844]];
for(const lang of (process.argv[2]||'tr,en').split(','))for(const [n,w,h] of V){
 const p=await (await b.newContext({viewport:{width:w,height:h},hasTouch:n!=='pc',isMobile:n!=='pc'})).newPage();p.on('pageerror',e=>errs.push(n+':'+e.message));
 await p.route('**/*workers.dev/**',r=>r.abort());await p.goto(GAME_URL);await p.waitForTimeout(900);if(lang==='en'){await p.evaluate(()=>{const o=$('langOv');if(o)o.remove();save.ext.tut='done';cfg().lang='en';writeSave();});await p.reload();await p.waitForTimeout(900);}
 await p.evaluate(l=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.muted=true;save.ext.tut='done';save.level=25;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];enterLobby();for(const o of document.querySelectorAll('.ovl.show'))o.classList.remove('show');openCfg();},lang);
 await p.waitForTimeout(350);
 const m=await p.evaluate(()=>{const el=$('cTel'),row=el.closest('.cfr'),sec=el.closest('.cfs'),box=document.querySelector('#cfgOv .cfgin');
  // kaydırılabilir kabı bul
  let sc=row;while(sc&&sc!==document.body){const cs=getComputedStyle(sc);if(/(auto|scroll)/.test(cs.overflowY)&&sc.scrollHeight>sc.clientHeight+2)break;sc=sc.parentElement;}
  if(sc&&sc!==document.body)sc.scrollTop=sc.scrollHeight;else row.scrollIntoView({block:'end'});
  const r=row.getBoundingClientRect(),br=el.getBoundingClientRect(),bx=box.getBoundingClientRect(),sp=row.querySelector('span').getBoundingClientRect(),sm=row.querySelector('small');
  const prev=sec.previousElementSibling.querySelector('.cfr .tg');const pr=prev?prev.getBoundingClientRect():null;
  return {row:[r.left,r.top,r.right,r.bottom].map(Math.round),btn:[br.left,br.top,br.width,br.height].map(Math.round),prevBtn:pr&&[pr.left,pr.top,pr.width,pr.height].map(Math.round),box:[bx.left,bx.top,bx.right,bx.bottom].map(Math.round),
   inBox:r.left>=bx.left-1&&r.right<=bx.right+1&&r.bottom<=bx.bottom+1,inView:br.right<=innerWidth&&br.bottom<=innerHeight&&br.top>=0,overlap:sp.right>br.left+1,
   small:sm&&sm.textContent,smallW:sm&&Math.round(sm.getBoundingClientRect().width),smallH:sm&&Math.round(sm.getBoundingClientRect().height),h4:sec.querySelector('h4').textContent,scroll:sc&&sc!==document.body?sc.className:'yok',hScroll:box.scrollWidth>box.clientWidth+1};});
 if(!m.inBox||!m.inView||m.overlap||m.hScroll){kotu++;console.log('  ✘ DÜZEN BOZUK');}
 console.log(lang,n,JSON.stringify(m));await p.screenshot({path:D+lang+'_'+n+'.png'});
 if(lang==='tr'&&n==='ip'){await p.tap('#cTel');await p.waitForTimeout(200);await p.screenshot({path:D+'tr_ip_kapali.png'});console.log('  kapalı:',await p.evaluate(()=>!$('cTel').classList.contains('on')&&cfg().tel===false));}
 const miss=await p.evaluate(()=>typeof I18N!=='undefined'&&I18N.miss?[...I18N.miss].filter(x=>/GİZL|Anonim|kimliksiz/.test(x)):[]);if(miss.length){kotu++;console.log('  ÇEVİRİ EKSİK',miss);}
 await p.context().close();}
console.log('hatalar',errs,'düzen sorunu',kotu);await b.close();process.exit(errs.length||kotu?1:0);})();
