const {GAME,GAME_URL,OUT,SUNUCU,ANAHTAR}=require('./lib');
// 5 yeni efsanevi kule: davranış testleri (kare kare)
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const errs=[];
const p=await (await b.newContext({viewport:{width:1280,height:720}})).newPage();p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n').slice(0,3).join(' | ')));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push('console: '+m.text().slice(0,300));});
await p.route('**/*workers.dev/**',r=>r.abort());
await p.goto(GAME_URL);await p.waitForTimeout(1000);
await p.evaluate(()=>{const o=$('langOv');if(o)o.remove();achPop=function(){};achPop.q=[];save.muted=true;save.ext.tut='done';save.level=25;save.ext.unl=UNL.map(u=>u.k);save.ext.unlNew=[];enterLobby();startLevel();});
await p.waitForTimeout(700);
const R=await p.evaluate(()=>{const out={},chk=[];const ok=(n,c,v)=>chk.push([n,!!c,v]);
  // test düşmanları rastgele elit olmasın (+%45 can / kalkan ölçümleri bozar); sondaki karışık oyunda geri açılır
  const _mk0=mkEnemy;mkEnemy=function(){const e=_mk0.apply(this,arguments);e.noElite=1;return e;};
  const sim=sec=>{const n=Math.round(sec*60);for(let i=0;i<n;i++){G.vt+=1/60;updatePlay(1/60);}};
  const reset=()=>{G.paused=true;G.queue=[];G.enemies=[];G.boats=[];G.divers=[];G.lg=[];G.lgX=[];G.phase='wave';for(const s of G.slots)s.tower=null;G.allies=[];G.hp=1e7;G.hpMax=1e7;
    const d=mkEnemy('tayfa',-1,-4000,SEA_Y+6,'swim');d.spd=0;d.invuln=true;d.dummy=1;G.enemies.push(d);};
  const put=(k,slot,star)=>{const t=LEG_IDX[k];G.slots[slot].tower={t,r:TW[t].r,star:star||1,stun:0,cd:.2,ang:-1,rec:0,flash:0,drop:1,heat:0,acc:0,accT:.3,sCd:1.5,mergeT:0,id:++TID,beamT:null,last:null};return G.slots[slot].tower;};
  const swim=(x,hp,side)=>{const e=mkEnemy('tayfa',side||-1,x,SEA_Y+6,'swim');if(hp){e.hp=e.maxHp=hp;}G.enemies.push(e);return e;};
  ok('HEAD sayısı = TW sayısı',HEAD.length===TW.length,[HEAD.length,TW.length]);
  ok('5 efsanevi kule eklendi',['hook','reef','piggy','tmap','parrots'].every(k=>TW[LEG_IDX[k]]&&TW[LEG_IDX[k]].r===3&&TW_BY_R[3].includes(LEG_IDX[k])));
  ok('yetenekler tanımlı',LEG5.every(d=>SKL[d.name]&&SKL[d.name].length===2));
  ok('statLine/dpsOf çalışıyor',LEG5.every(d=>{const t=TW.indexOf(d);const s=statLine(t);return s&&s.length>10&&isFinite(dpsOf(mkTw(t,1)))&&dpsOf(mkTw(t,1))>0;}),LEG5.map(d=>Math.round(dpsOf(mkTw(TW.indexOf(d),1)))));
  // çizimler
  {let bad=0;const cv2=document.createElement('canvas');cv2.width=300;cv2.height=300;const x=cv2.getContext('2d');for(const d of LEG5){const t=TW.indexOf(d);for(const st of [1,2,3])for(const o of [undefined,{charge:0},{charge:.5},{charge:1},{charge:-.6},{charge:.3}]){try{x.save();x.translate(150,250);drawTower(x,t,st,1.3,-.5,0,o);x.restore();}catch(e){bad++;out.drawErr=e.message;}}}ok('tüm kule çizimleri hatasız',bad===0,bad);}
  // ---------- ZIPKINCI ----------
  reset();let tw=put('hook',0);const e1=swim(EDGE_L-60,1e6),e2=swim(EDGE_L-230,1e6),e3=swim(EDGE_L-250,1e6);e1.spd=0;e2.spd=0;e3.spd=0;
  G.paused=false;let fl=false,x0=e1.x,minX=1e9,stn=0;for(let i=0;i<240;i++){G.vt+=1/60;updatePlay(1/60);if(G.lg.some(q=>q.k==='fling'))fl=true;if(e1.state==='swim')minX=Math.min(minX,e1.x);stn=Math.max(stn,e2.stunV||0,e3.stunV||0);}
  ok('zıpkın düşmanı yakalayıp fırlattı',fl);ok('fırlatılan düşman geriye, denize düştü',minX<x0-120,[Math.round(x0),Math.round(minX)]);
  ok('çarpışılan düşmanlar sersemledi',stn>0,stn);
  // güvertedeki düşman denize atılır
  reset();tw=put('hook',3);const dk=mkEnemy('tayfa',1,900,DECK_Y,'deck');dk.deckX=900;dk.hp=dk.maxHp=1e6;G.enemies.push(dk);let sw=null;for(let i=0;i<180&&!sw;i++){G.vt+=1/60;updatePlay(1/60);if(dk.state==='swim')sw=Math.round(dk.x);}
  ok('güvertedeki düşman denize fırlatıldı',sw>EDGE_R,[sw]);
  // boss / balina fırlatılmaz
  reset();tw=put('hook',0);const wh=mkEnemy('obur',-1,EDGE_L-150,SEA_Y+6,'swim');wh.hp=wh.maxHp=1e6;wh.spd=0;G.enemies.push(wh);sim(3);ok('balina fırlatılmadı',wh.state==='swim'&&!wh.lgFl);
  // ---------- MERCAN ----------
  reset();tw=put('reef',1);G.wave=2;sim(.1);const g0=tw.grow||0;G.wave=5;sim(.1);ok('her dalga mercan büyüdü',tw.grow===g0+3,[g0,tw.grow]);G.wave=40;sim(.1);ok('büyüme 12\'de durur',tw.grow===12,tw.grow);
  const f1=swim(EDGE_L-200,1e6);f1.spd=0;const f2=swim(EDGE_L-300,1e6);f2.spd=0;const h0=f1.hp+f2.hp;sim(3);ok('mercan dikenleri vurdu',f1.hp+f2.hp<h0,Math.round(h0-f1.hp-f2.hp));
  ok('dikenler yavaşlattı',f1.slowT>0||f2.slowT>0);
  // ---------- KUMBARA ----------
  reset();tw=put('piggy',2);sim(.1);ok('kumbara ateş etmiyor',!G.projs.length);
  for(let i=0;i<10;i++){const k=swim(EDGE_L-100-i*10,5);k.spd=0;dealDamage(k,999,{});}ok('öldürmeler barut doldurdu',tw.pw>.3,tw.pw);
  const v1=swim(EDGE_L-200,1e6);v1.spd=0;const v2=mkEnemy('tayfa',1,EDGE_R+300,SEA_Y+6,'swim');v2.hp=v2.maxHp=1e6;v2.spd=0;G.enemies.push(v2);
  // dokunma ile patlat
  G.paused=false;const sb=w2s(...lgBub(G.slots[2]));const pw0=tw.pw,hp1=v1.hp;cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:sb.x,clientY:sb.y,bubbles:true,pointerId:1}));G.paused=true;
  ok('balona dokununca patladı',tw.pw===0&&tw.brk>0&&v1.hp<hp1,[pw0,tw.pw,Math.round(hp1-v1.hp)]);ok('patlama karşı taraftakini de vurdu',v2.hp<v2.maxHp);ok('kule popup açılmadı',G.popIdx!==2);
  tw.brk=0;tw.pw=.999;sim(.2);ok('dolunca kendiliğinden patladı',tw.pw<.1,tw.pw);
  // %25 altındayken dokunmak popup açar (balon pasif)
  tw.brk=0;tw.pw=.1;G.paused=false;cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:sb.x,clientY:sb.y,bubbles:true,pointerId:1}));G.paused=true;ok('%25 altında patlamadı',tw.pw>=.1);closePop();
  // ---------- HARİTA ----------
  reset();tw=put('tmap',0);const m1=swim(EDGE_L-250,1e6);m1.spd=0;sim(1.5);ok('X işareti kondu',G.lgX.length>=1,G.lgX.map(X=>Math.round(X.x)));
  const X=G.lgX[0];const t1=swim(X.x,1e6);t1.spd=0;sim(.05);ok('X içindeki düşman işaretlendi',t1.lgXT>0);
  const hb=t1.hp;dealDamage(t1,100,{crit:false});ok('X içinde +%30 hasar',Math.abs((hb-t1.hp)-130)<2,hb-t1.hp);
  for(let i=0;i<4;i++){const k=swim(X.x+rand(-30,30),5);k.spd=0;sim(.02);dealDamage(k,999,{});}ok('X\'te ölenler sandık bıraktı',X.ch===4,X.ch);
  const gb=G.gold;G.paused=false;const sx=w2s(X.x,X.y);cv.dispatchEvent(new PointerEvent('pointerdown',{clientX:sx.x,clientY:sx.y,bubbles:true,pointerId:1}));G.paused=true;
  ok('X\'e dokununca hazine kazıldı',G.gold>gb&&X.dig>=0,G.gold-gb);
  sim(3);const X2=G.lgX.find(q=>q.dig<0);if(X2){X2.ch=3;}const gb2=G.gold;G.phase='prep';sim(.1);ok('dalga bitince kazılmamış hazine otomatik toplandı',!X2||G.gold>gb2,[!!X2,G.gold-gb2]);G.phase='wave';
  // ---------- PAPAĞAN ----------
  reset();tw=put('parrots',4);const pa=mkEnemy('tayfa',1,EDGE_R+200,SEA_Y+6,'swim');pa.hp=pa.maxHp=1e6;pa.spd=0;G.enemies.push(pa);sim(.1);
  ok('papağan sayısı 3',tw.par&&tw.par.length===3);sim(3);ok('papağanlar uçtu ve gagaladı',pa.hp<pa.maxHp&&tw.par.some(q=>q.st==='peck'),tw.par.map(q=>q.st));ok('şapka kapıldı (sersemledi)',pa.lgHat===1);
  const weak=mkEnemy('tayfa',1,EDGE_R+120,SEA_Y+6,'swim');weak.hp=weak.maxHp=40;weak.spd=0;G.enemies.push(weak);pa.alive=false;const gp=G.gold;sim(4);ok('papağan öldürdü, altın taşıdı',!weak.alive&&G.gold>gp,G.gold-gp);
  G.phase='prep';sim(3);ok('dalga dışında papağanlar tüneğe döndü',tw.par.every(q=>q.st==='perch'));G.phase='wave';
  // ---------- YETENEKLER (★3) ----------
  const res={};for(const d of LEG5){reset();const t3=put(d.kind,1,3);for(let i=0;i<6;i++){const e=swim(EDGE_L-120-i*60,1e5);e.spd=0;}for(let i=0;i<4;i++){const e=mkEnemy('tayfa',1,EDGE_R+120+i*60,SEA_Y+6,'swim');e.hp=e.maxHp=1e5;e.spd=0;G.enemies.push(e);}
    const dk2=mkEnemy('tayfa',1,880,DECK_Y,'deck');dk2.deckX=880;dk2.hp=dk2.maxHp=1e5;G.enemies.push(dk2);sim(1.5);
    if(d.kind==='tmap'){for(const X of G.lgX)X.ch=2;}const st=towerStats(t3),mx=G.slots[1].x,my=lgMuz(G.slots[1],t3,d);
    res[d.name]=SKL[d.name].map(S=>{let r;try{r=S.f(t3,st,mx,my,d);}catch(e){r='HATA '+e.message;}return r;});sim(4);}
  ok('tüm yetenekler çalıştı',Object.values(res).every(a=>a.every(x=>x===true)),res);
  // ---------- uzun karışık oyun ----------
  mkEnemy=_mk0;reset();put('hook',0,2);put('reef',1,1);put('piggy',2,3);put('tmap',3,2);put('parrots',4,3);G.enemies=[];G.queue=buildWave(25,3,10);G.phase='wave';G.paused=false;
  let maxLg=0;for(let i=0;i<60*40;i++){G.vt+=1/60;updatePlay(1/60);maxLg=Math.max(maxLg,G.lg.length);if(i%17===0)render();}
  ok('40 sn karışık oyun hatasız',true,{maxLg,kills:G.kills,lgX:G.lgX.length});
  return {chk,out};});
let bad=0;for(const [n,c,v] of R.chk){if(!c)bad++;console.log((c?'✔':'✘')+' '+n+(v!==undefined?'  '+JSON.stringify(v):''));}
console.log(JSON.stringify(R.out));console.log('BAŞARISIZ:',bad,'/',R.chk.length);console.log('hatalar',errs);await b.close();process.exit(bad||errs.length?1:0);})();
