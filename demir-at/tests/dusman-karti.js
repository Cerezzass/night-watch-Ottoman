const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
// Yeni düşman kartı: farklı ekranlarda görünüm + çakışma kontrolü (TR/EN, online paneli açıkken)
const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
const L=[['pc',{viewport:{width:1280,height:720}}],['pc_kucuk',{viewport:{width:1024,height:600}}],['ip13',devices['iPhone 13']],['ip13_yatay',devices['iPhone 13 landscape']],['android',{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2}]];
for(const [nm,opt] of L)for(const lang of ['tr','en'])for(const mp of [false,true]){if(mp&&lang==='en')continue;
  const p=await (await b.newContext(opt)).newPage();p.on('pageerror',e=>errs.push(nm+' '+e.message));await p.route('**/*workers.dev/**',r=>r.abort());
  await p.goto(GAME_URL);await p.waitForTimeout(1000);
  await p.evaluate(([lang,mp])=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.ext.tut='done';save.level=12;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];if(lang==='en'){cfg().lang='en';i18nOn();}enterLobby();startLevel();save.seenE=Object.keys(EN);
    if(mp){MP.on=true;MP.mode='duel';MP.opp={name:'Rakip',lv:12};MP.oppSt={hp:80,hpMax:100,wave:3,kills:20};document.body.classList.add('mp');mpHud();}},[lang,mp]);
  await p.waitForTimeout(2500);await p.evaluate(()=>{if(typeof wpvShow==='function'){G.prep=8;wpvShow();}save.seenE=save.seenE.filter(t=>t!=='kanca'&&t!=='davul');seeEnemy('kanca');seeEnemy('davul');});
  await p.waitForTimeout(800);
  const R=await p.evaluate(()=>{const c=$('enCard').getBoundingClientRect(),out=[];const vis=el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>4&&r.height>4&&cs.display!=='none'&&cs.visibility!=='hidden'&&+cs.opacity>0.05;};
    for(const el of document.querySelectorAll('body *')){if(el===$('enCard')||$('enCard').contains(el)||el.contains($('enCard')))continue;const cs=getComputedStyle(el);if(!['fixed','absolute'].includes(cs.position))continue;if(!vis(el))continue;const r=el.getBoundingClientRect();
      if(r.width>window.innerWidth*.9&&r.height>window.innerHeight*.9)continue;const ix=Math.min(c.right,r.right)-Math.max(c.left,r.left),iy=Math.min(c.bottom,r.bottom)-Math.max(c.top,r.top);if(ix>2&&iy>2)out.push((el.id||el.className||el.tagName).toString().slice(0,30)+` ${Math.round(ix)}x${Math.round(iy)}`);}
    return {rect:[c.left,c.top,c.width,c.height].map(Math.round),vw:innerWidth,vh:innerHeight,overlap:out.slice(0,8),txt:$('enCard').innerText.replace(/\n/g,' | '),show:$('enCard').classList.contains('show')};});
  console.log(`${nm} ${lang}${mp?' online':''}:`,JSON.stringify(R));await p.screenshot({path:`${OUT}/encard_${nm}_${lang}${mp?'_mp':''}.png`});
  // sıradaki kart geliyor mu
  if(nm==='pc'&&lang==='tr'&&!mp){await p.waitForTimeout(3600);console.log('  2. kart:',await p.evaluate(()=>[$('enCard').classList.contains('show'),$('enCard').querySelector('.ecn').textContent]));await p.waitForTimeout(4200);console.log('  sonra:',await p.evaluate(()=>[$('enCard').classList.contains('show'),ENC.busy,ENC.q.length]));}
  await p.close();}
console.log('hatalar',errs);await b.close();process.exit(errs.length?1:0);})();
