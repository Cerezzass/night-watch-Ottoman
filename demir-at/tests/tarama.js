const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
// otomatik maçlar + tüm hataları yakala
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const errs=[];let cur='';
  const p=await b.newPage({viewport:{width:960,height:540}});
  p.on('pageerror',e=>errs.push([cur,'PAGE',String(e.stack||e).slice(0,400)]));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push([cur,m.type(),m.text().slice(0,400)]);});
  await p.goto(GAME_URL);await p.evaluate(()=>{localStorage.clear();});await p.reload();await p.waitForTimeout(800);
  await p.evaluate(()=>{save.muted=true;AU.ctx=null;save.ext=save.ext||{};save.ext.tut='done';});await p.addScriptTag({path:__dirname+'/simlib.js'});
  const caps=await p.evaluate(()=>CAPS.map(c=>c.id));const E=await p.evaluate(()=>TW_BY_R[6].slice());
  const cfgs=[];let s=1;
  for(const cap of caps)cfgs.push({name:'cap_'+cap,level:12,seed:s++,autoBuy:true,autoCap:true,crew:4,upDmg:14,upInc:8,shipHp:12,capAb:{top:3,tamir:3,kraken:3},cap,time:500,pet:['pasa','mimi','kor',null][s%4]});
  for(const t of E)cfgs.push({name:'end_'+t,level:22,seed:s++,autoBuy:true,autoCap:true,crew:4,upDmg:28,upInc:14,shipHp:18,capAb:{top:4,tamir:4,kraken:4},cap:'void',time:500,towers:[[t,3],[t,2],[t,1]]});
  for(const L of [5,10,15,20,25,30,35,40,45,50,55])cfgs.push({name:'lv_'+L,level:L,seed:s++,autoBuy:true,autoCap:true,crew:4,upDmg:20+L,upInc:10+L/3|0,shipHp:15+L/2|0,capAb:{top:5,tamir:5,kraken:5},cap:'gunes',time:700,towers:[[E[s%E.length],3]]});
  cfgs.push({name:'endless',level:1,endless:true,seed:s++,autoBuy:true,autoCap:true,crew:4,upDmg:30,upInc:12,shipHp:20,capAb:{top:4,tamir:4,kraken:4},cap:'adam',time:600});
  cfgs.push({name:'endless2',level:1,endless:true,seed:s++,autoBuy:true,autoCap:true,crew:4,upDmg:30,upInc:12,shipHp:20,capAb:{top:4,tamir:4,kraken:4},cap:'edward',time:600});
  const out=[];
  for(const c of cfgs){cur=c.name;let r;try{r=await p.evaluate(c=>{let n=0;c.tick=()=>{if(++n%4===0){try{render();}catch(e){console.error('RENDER',e&&e.stack||e);}}};return SIMLIB.run(c);},c);}catch(e){r={err:String(e).slice(0,300)};}out.push({name:c.name,res:r.res,wave:r.wave,t:r.t,err:r.err});
    if(out.length%12===0){await p.reload();await p.waitForTimeout(600);await p.evaluate(()=>{save.muted=true;AU.ctx=null;save.ext=save.ext||{};save.ext.tut='done';});await p.addScriptTag({path:__dirname+'/simlib.js'});}}
  fs.writeFileSync(OUT+'/tarama.json',JSON.stringify({out,errs},null,1));
  console.log(out.map(o=>`${o.name}:${o.res||'?'}/w${o.wave}${o.err?' ERR '+o.err:''}`).join('  '));
  const agg={};for(const e of errs){const k=e[1]+' '+e[2].split('\n')[0].slice(0,160);(agg[k]=agg[k]||new Set()).add(e[0]);}
  console.log('\nHATALAR:',errs.length);for(const k in agg)console.log(k,'←',[...agg[k]].slice(0,6).join(','));await b.close();process.exit(errs.length||out.some(o=>o.err)?1:0);})();
