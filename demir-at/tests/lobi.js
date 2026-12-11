// Lobi: 5 kapılı liman menüsü, kilitli kapılar, level ile açılan sistemler (PC + iPhone)
const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
const {chromium,devices}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
for(const [nm,opt] of [['pc',{viewport:{width:1280,height:720}}],['mob',devices['iPhone 13']]]){const p=await b.newPage(opt);p.on('pageerror',e=>errs.push(nm+' '+e.message));
await p.goto(GAME_URL);await p.waitForTimeout(1300);
const st=async(lv)=>{await p.evaluate(lv=>{const o=$('langOv');if(o)o.remove();achPop=function(){};save.ext.tut='done';save.level=lv;save.ext.maxLv=lv;save.pearls=500;save.keys=30;save.ext.unl=UNL.filter(u=>u.lv<=lv).map(u=>u.k);save.ext.unlNew=[];if(typeof dAutoKey==='function')save.ext.dAuto=dAutoKey();enterLobby();},lv);await p.waitForTimeout(500);};
await st(24);const out={};
const v=()=>p.evaluate(()=>[HB.v,getComputedStyle($('upPanel')).display]);
await p.click('#nv-gemi');out.gemi=await v();await p.click('#nv-gemi');out.gemiToggle=await v();
await p.click('#nv-tayfa');out.tayfa=await v();out.tayfaTab=await p.evaluate(()=>$('tabTayfa').style.display!=='none');
await p.click('#nv-modlar');out.modlar=await v();out.endlessVis=await p.isVisible('#bEndless');
await p.click('#nv-etkinlik');out.etk=await v();out.weeklyVis=await p.isVisible('#bWeekly');
await p.click('.lpx');out.close=await v();
await p.click('#lprof');await p.waitForTimeout(200);out.profBtns=await p.evaluate(()=>[...document.querySelectorAll('#lprofS button')].map(b=>b.textContent));
await p.evaluate(()=>[...document.querySelectorAll('#lprofS button')].find(b=>/Koleksiyon|Collection/.test(b.textContent)).click());await p.waitForTimeout(300);out.codexOpen=await p.evaluate(()=>[...document.querySelectorAll('.ovl.show,#codex.show,.show')].map(e=>e.id).filter(Boolean).slice(0,4));
await p.evaluate(()=>{document.querySelectorAll('.ovl.show').forEach(e=>e.classList.remove('show'));});
await p.click('#nv-modlar');await p.click('#bEndless');await p.waitForTimeout(300);out.endless=await p.evaluate(()=>[G.mode,G.endless]);
await st(24);await p.click('#nv-oyna',{force:true});await p.waitForTimeout(200);out.navOyna1=await p.evaluate(()=>G.mode);
await st(24);await p.click('#nv-oyna',{force:true});await p.waitForTimeout(200);out.navPlay=await p.evaluate(()=>G.mode);
// yeni oyuncu: kilitli kapı
await st(1);await p.click('#nv-modlar',{force:true});await p.waitForTimeout(200);out.locked=await p.evaluate(()=>[HB.v,$('toast').textContent]);
// level 6'ya geçince popup
await p.evaluate(()=>{save.level=6;enterLobby();});await p.waitForTimeout(900);out.unl6=await p.evaluate(()=>$('unlOv')&&$('unlOv').querySelector('h3').textContent);
console.log(nm,JSON.stringify(out));await p.close();}
console.log('hatalar',errs);await b.close();process.exit(errs.length?1:0);})();
