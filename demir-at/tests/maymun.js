const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
// kullanım: node maymun.js [GENxYUK] [tr|en] [adım] [tohum]
// rastgele tıklama testi: görünür buton/sekme/kart + tuval
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const [w,h]=(process.argv[2]||'1280x720').split('x').map(Number),lang=process.argv[3]||'tr',N=+(process.argv[4]||500),seed=+(process.argv[5]||1);
const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w<700});const errs=[];let step=0,last='';
p.on('pageerror',e=>errs.push([step,last,String(e.stack||e).split('\n').slice(0,3).join(' | ').slice(0,400)]));p.on('console',m=>{if(m.type()==='error')errs.push([step,last,'console: '+m.text().slice(0,300)]);});
p.on('dialog',d=>d.dismiss());
await p.goto(GAME_URL);await p.evaluate(()=>{localStorage.clear();});await p.reload();await p.waitForTimeout(800);
await p.evaluate(lang=>{save.ext=save.ext||{};save.ext.tut='done';save.level=22;save.pearls=60000;save.keys=200;save.ext.stones=5;save.muted=true;const c=cfg();c.lang=lang;writeSave();try{localStorage.setItem('dmCfg',JSON.stringify(c));}catch(e){}},lang);
await p.reload();await p.waitForTimeout(1500);
let rs=seed;const rnd=()=>{rs=(rs*16807)%2147483647;return rs/2147483647;};
for(step=0;step<N;step++){
  const cands=await p.evaluate(()=>{const out=[];const vis=e=>{const r=e.getBoundingClientRect();if(r.width<4||r.height<4)return null;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<.05)return null;
      const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>innerWidth||y>innerHeight)return null;const top=document.elementFromPoint(x,y);if(!top||!(top===e||e.contains(top)||top.contains(e)))return null;return [x,y];};
    document.querySelectorAll('button,.tab,.ctab,.capc,.skin,.gtab,.gb,.gbtn,.crateBtn,.cab,.up,.szt,.chb,#gaCard,#szBar,.px,.ovl,[data-k],[data-tab],[data-t]').forEach(e=>{const v=vis(e);if(v)out.push([v[0],v[1],(e.id||e.className||e.tagName).toString().slice(0,30)+':'+(e.textContent||'').trim().slice(0,18)]);});return out;});
  let x,y;const r=rnd();
  if(cands.length&&r<.7){const c=cands[Math.floor(rnd()*cands.length)];x=c[0];y=c[1];last=c[2];}else{x=rnd()*w;y=rnd()*h;last='canvas '+(x|0)+','+(y|0);}
  try{if(rnd()<.12){await p.mouse.move(x,y);await p.mouse.down();await p.waitForTimeout(600);await p.mouse.up();last+=' (basılı)';}else await p.mouse.click(x,y);}catch(e){}
  if(rnd()<.05){await p.keyboard.press(['Escape','KeyQ','KeyW','KeyE','KeyR','Space','Digit1'][Math.floor(rnd()*7)]);}
  await p.waitForTimeout(40+Math.floor(rnd()*160));
  if(step%100===99){const st=await p.evaluate(()=>({mode:G.mode,ph:G.phase,cr:CR.on,lvl:save.level}));console.log('adım',step+1,JSON.stringify(st),'hata',errs.length);}}
const agg={};for(const e of errs){const k=e[2].slice(0,220);(agg[k]=agg[k]||[]).push(e[0]+'@'+e[1]);}
console.log(w+'x'+h,lang,'HATA:',errs.length);for(const k in agg)console.log(' ',k,'\n    ←',agg[k].slice(0,4).join(' ; '));await b.close();process.exit(errs.length?1:0);})();
