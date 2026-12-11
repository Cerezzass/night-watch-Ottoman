// Otomatik satış (♻️): buton yeri, panel sığması, kayıt (6 ekran, TR/EN)
const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
const L=[['pc',{viewport:{width:1280,height:720}}],['pc_kucuk',{viewport:{width:1024,height:600}}],['ip13',devices['iPhone 13']],['ip13_yatay',devices['iPhone 13 landscape']],['android',{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2}],['ipad',devices['iPad (gen 7)']]];
for(const [nm,opt] of L)for(const lang of ['tr','en']){if(lang==='en'&&!['pc','ip13'].includes(nm))continue;
  const p=await (await b.newContext(opt)).newPage();p.on('pageerror',e=>errs.push(nm+' '+e.message));await p.route('**/*workers.dev/**',r=>r.abort());await p.goto(GAME_URL);await p.waitForTimeout(900);
  const lobbyVis=await p.evaluate(lang=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.ext.tut='done';save.level=12;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];save.seenT=TW.map((_,i)=>i).filter(i=>TW[i].r<5||i%3===0);save.ext.as={r:[0],t:['Zıpkın']};if(lang==='en'){cfg().lang='en';i18nOn();}enterLobby();asPlace();return getComputedStyle($('asBtn')).display;},lang);
  await p.evaluate(()=>startLevel());await p.waitForTimeout(1500);
  const R=await p.evaluate(()=>{const c=$('asBtn').getBoundingClientRect(),out=[];for(const el of document.querySelectorAll('body *')){if(el===$('asBtn')||$('asBtn').contains(el)||el.contains($('asBtn')))continue;const cs=getComputedStyle(el);if(!['fixed','absolute'].includes(cs.position)||cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<.05)continue;const r=el.getBoundingClientRect();if(r.width<4||r.height<4||(r.width>innerWidth*.9&&r.height>innerHeight*.5))continue;
      const ix=Math.min(c.right,r.right)-Math.max(c.left,r.left),iy=Math.min(c.bottom,r.bottom)-Math.max(c.top,r.top);if(ix>1&&iy>1)out.push((el.id||el.className||el.tagName).toString().slice(0,24)+` ${Math.round(ix)}x${Math.round(iy)}`);}
    return {btn:[c.left,c.top,c.width,c.height].map(Math.round),badge:$('asBtn').querySelector('i').textContent,on:$('asBtn').classList.contains('on'),overlap:out};});
  await p.screenshot({path:`${OUT}/as_${nm}_${lang}.png`});
  await p.click('#asBtn');await p.waitForTimeout(400);
  const P=await p.evaluate(()=>{const o=$('asOv').querySelector('.ovin').getBoundingClientRect(),bb=$('asB');return {panel:[o.left,o.top,o.width,o.height].map(Math.round),fits:o.left>=0&&o.top>=0&&o.right<=innerWidth&&o.bottom<=innerHeight,scroll:bb.scrollHeight>bb.clientHeight,paused:G.paused,chips:$('asB').querySelectorAll('.asc').length,on:$('asB').querySelectorAll('.asc.on').length,title:$('asT').textContent};});
  await p.screenshot({path:`${OUT}/aspanel_${nm}_${lang}.png`});
  // bir türü aç/kapat, kapat → oyun devam
  await p.evaluate(()=>{const el=[...$('asB').querySelectorAll('[data-t]')].find(x=>!x.classList.contains('dis'));el.click();});await p.click('#asOk');await p.waitForTimeout(200);
  const after=await p.evaluate(()=>({paused:G.paused,badge:$('asBtn').querySelector('i').textContent,saved:JSON.stringify(save.ext.as)}));
  console.log(`${nm} ${lang}: lobide buton=${lobbyVis}`,JSON.stringify(R),JSON.stringify(P),JSON.stringify(after));await p.close();}
console.log('hatalar',errs);await b.close();process.exit(errs.length?1:0);})();
