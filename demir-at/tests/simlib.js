// Denge simülasyonu: oyunu çizmeden, sabit rastgelelikle çalıştırır
window.SIMLIB=(()=>{
  const R0=Math.random;let seed=1;
  function rng(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;}
  // otomatik akış: güçlendirme/tüccar/hava/mini boss/tung kapalı
  openAug=function(){G.augPicked=true;};if(typeof rwAvail==='function')rwAvail=function(){return false;};if(typeof offShow==='function')offShow=function(){};if(typeof wpvDur==='function')wpvDur=function(){return .05;};openMerchant=function(){G.merchant=0;};rollWeather=function(){G.weather=null;G.wxT=3;G.tsu=null;};rollMiniBoss=function(){};spawnTung=function(){};
  const ST={dealt:{},src:null};
  const wrapSrc=(name,tag)=>{const o=window[name];window[name]=function(...a){const p=ST.src;ST.src=tag;try{return o.apply(this,a);}finally{ST.src=p;}};};
  ['crewHit','crewShot','crewOnHit','castSkill','updCrewFx','updCrew3','crewThrow','spawnGhostCrew'].forEach(n=>{if(window[n])wrapSrc(n,'crew');});
  ['updPet'].forEach(n=>wrapSrc(n,'pet'));['useCap','capFireAt','sunSpearAt','updCapSpecial','updCapPerks'].forEach(n=>{if(window[n])wrapSrc(n,'captain');});
  const dd=dealDamage;dealDamage=function(e,amt,o){const h0=e&&e.alive?Math.max(0,e.hp):0;const r=dd(e,amt,o);if(r>0){const k=ST.src||'tower';ST.dealt[k]=(ST.dealt[k]||0)+r;ST.eff=(ST.eff||0)+Math.min(r,h0);}return r;};
  const ad=allyDie;let deaths=0;allyDie=function(a){if(a.alive&&!a.summon)deaths++;return ad(a);};
  const cs=calcSets;calcSets=function(){cs();if(ST.noSets){for(const k in G.setL)G.setL[k]=0;}};
  function mkTower(t,star,i){const x=G.slots[i].x;return Object.assign(mkTw(t,star),{stun:0,cd:.4,ang:x<640?-2.4:-.7,rec:0,flash:0,drop:1,heat:0,acc:0,accT:.3,sCd:1.5,mergeT:0,id:++TID,beamT:null,last:null});}
  function autoBuy(){if(G.placing||!canOpen())return;const empty=G.slots.findIndex(s=>!s.tower);let k=-1;
    if(G.gold>=crateCost(2)||G.m.freeE>0)k=2;else if(G.gold>=crateCost(1)&&empty<0)k=1;else if(empty>=0&&G.gold>=crateCost(0))k=0;if(k<0)return;
    const C=CRATES[k],cost=crateCost(k);if(k===0&&G.m.free>0)G.m.free--;else if(k===2&&G.m.freeE>0)G.m.freeE--;else G.gold-=cost;const r=rollRarity(C.mult,C.min,C.boost),t=pickTw(r);stInc('crates');
    G.placing=mkTw(t,1);let idx=G.slots.findIndex((s,i)=>s.tower&&s.tower.t===t&&dropKind(i)!=='max'&&dropKind(i)!=='busy');
    if(idx<0)idx=G.slots.findIndex(s=>!s.tower);
    if(idx<0){let w=-1,wr=99;G.slots.forEach((s,i)=>{const v=s.tower.r*3+s.tower.star;if(s.tower.drop>=1&&!(s.tower.mergeT>0)&&v<wr){wr=v;w=i;}});if(w>=0&&r*3+1>wr)idx=w;}
    if(idx>=0&&!(G.slots[idx].tower&&(G.slots[idx].tower.drop<1||G.slots[idx].tower.mergeT>0)))placeTower(idx);if(G.placing){G.gold+=sellVal(G.placing);G.placing=null;}}
  function run(c){seed=c.seed||1;Math.random=rng;ST.dealt={};ST.eff=0;deaths=0;ST.noSets=!!c.noSets;
    try{
      save.ext=save.ext||{};save.ext.tut='done';save.level=c.level||10;save.ship.hp=c.shipHp??10;save.ship.crew=c.crew??0;save.up.damage=c.upDmg??10;save.up.income=c.upInc??5;save.up.luck=c.upLuck??0;
      save.cap.sel=c.cap||'klasik';save.cap.own=CAPS.map(x=>x.id);save.cap.ab=Object.assign({top:0,tamir:0,kraken:0},c.capAb||{});
      save.crewEq={wep:c.wep||null,skill:c.skill||null,style:c.style||null};save.crewInv=CREW_ITEMS.map(x=>x.name);
      save.ext.pets=save.ext.pets||{own:[],sel:null};save.ext.pets.sel=c.pet||null;
      startLevel();if(c.endless){G.endless=true;G.level=1;G.waves=Infinity;}
      if(c.waves)G.waves=c.waves;
      (c.towers||[]).forEach((T,i)=>{if(T){const t=typeof T[0]==='string'?TW_BY_NAME[T[0]]:T[0];G.slots[i].tower=mkTower(t,T[1]||1,i);if(T[2])G.slots[i].tower.awk=true;}});
      for(const nm of (c.augs||[])){const i=AUGS.findIndex(a=>a.name===nm);if(i>=0){AUGS[i].ap(G.m);G.augs.push(i);G.augHp+=AUG_T[AUGS[i].t].hp;}}
      if(c.setB)G.m.setB=Object.assign({},c.setB);
      if(c.spawnCrew){for(let i=0;i<c.spawnCrew;i++)spawnCrew();}
      if(c.pre)c.pre();
      let t=0,healed=0,taken=0,prev=G.hp,prevMax=G.hpMax,minHp=G.hp,waveTime=0;const dt=.05,lim=c.time||900;
      while(t<lim){
        if(c.arena){G.hp=G.hpMax;}
        if(c.autoCap&&G.phase==='wave'&&G.cab){for(const k of ['ozel','top','tamir','kraken']){if((k==='ozel'?curCap().sk:save.cap.ab[k])&&!(G.cab[k]>0)){if(k==='top'){const e=skClus(skAll(640,400,3000),100);if(e){G.cab.top=0;capFireAt(e.tx,e.ty);}}else if(k==='ozel'&&save.cap.sel==='gunes'){const e=skBoss()||skClus(skAll(640,400,3000),100);if(e)sunSpearAt(e.tx,e.ty);}else if(k!=='tamir'||G.hp<G.hpMax*.6)useCap(k);}}}
        if(c.tick)c.tick(t);if(c.autoBuy&&(G.phase==='wave'||G.phase==='cleared'||G.phase==='sail'))autoBuy();
        update(dt);t+=dt;if(G.phase==='wave')waveTime+=dt;
        if(G.hpMax!==prevMax){prev+=G.hpMax-prevMax;prevMax=G.hpMax;}
        const d=G.hp-prev;if(d>0)healed+=d;else taken-=d;prev=G.hp;minHp=Math.min(minHp,G.hp);
        if(G.phase==='victory'||G.phase==='defeat')break;}
      const tot=Object.values(ST.dealt).reduce((a,b)=>a+b,0);
      return {res:G.phase==='victory'?'WIN':G.phase==='defeat'?'LOSE':'TIME',wave:G.wave,t:Math.round(t),wt:Math.round(waveTime),taken:Math.round(taken),healed:Math.round(healed),hpMax:Math.round(G.hpMax),hpEnd:Math.round(Math.max(0,G.hp)),minHpPct:Math.round(minHp/G.hpMax*100),
        dealt:Object.fromEntries(Object.entries(ST.dealt).map(([k,v])=>[k,Math.round(v)])),tot:Math.round(tot),eff:Math.round(ST.eff||0),deaths,kills:G.kills,bossHp:window.__bh,bossK:window.__bk,crew:G.allies.filter(a=>a.alive&&!a.summon).length};
    }finally{Math.random=R0;}}
  return {run,mkTower,ST};})();
