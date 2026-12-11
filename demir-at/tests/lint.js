// statik: tanımsız global kullanımları (acorn ile kaba tarama), aynı isimli top-level const/let/function
const fs=require('fs'),acorn=require('acorn'),walk=require('acorn-walk');
const html=fs.readFileSync(require('./lib').GAME,'utf8');
const src=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n;\n');
const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script',locations:true});
const decl=new Set(),top=new Map();
for(const n of ast.body){if(n.type==='FunctionDeclaration'){top.set(n.id.name,(top.get(n.id.name)||0)+1);}
  if(n.type==='VariableDeclaration')for(const d of n.declarations)if(d.id.type==='Identifier')top.set(d.id.name,(top.get(d.id.name)||0)+1);}
walk.full(ast,n=>{if(n.type==='FunctionDeclaration'&&n.id)decl.add(n.id.name);if(n.type==='VariableDeclarator'){const add=p=>{if(!p)return;if(p.type==='Identifier')decl.add(p.name);else if(p.type==='ObjectPattern')p.properties.forEach(q=>add(q.value||q.argument));else if(p.type==='ArrayPattern')p.elements.forEach(add);else if(p.type==='AssignmentPattern')add(p.left);else if(p.type==='RestElement')add(p.argument);};add(n.id);}
  if((n.type==='FunctionDeclaration'||n.type==='FunctionExpression'||n.type==='ArrowFunctionExpression')){const add=p=>{if(!p)return;if(p.type==='Identifier')decl.add(p.name);else if(p.type==='ObjectPattern')p.properties.forEach(q=>add(q.value||q.argument));else if(p.type==='ArrayPattern')p.elements.forEach(add);else if(p.type==='AssignmentPattern')add(p.left);else if(p.type==='RestElement')add(p.argument);};n.params.forEach(add);}
  if(n.type==='CatchClause'&&n.param&&n.param.type==='Identifier')decl.add(n.param.name);if(n.type==='ClassDeclaration'&&n.id)decl.add(n.id.name);});
const dup=[...top].filter(([k,v])=>v>1);console.log('top-level tekrar:',dup);
// atanmış ama hiç bildirilmemiş (örtük global) adlar
const imp=new Map();walk.full(ast,n=>{if(n.type==='AssignmentExpression'&&n.left.type==='Identifier'&&!decl.has(n.left.name))imp.set(n.left.name,(imp.get(n.left.name)||0)+1);});
console.log('örtük global atama:',[...imp].slice(0,40));
// kullanılan ama bildirilmeyen tanımlayıcılar (window/DOM hariç kaba)
const G=new Set(Object.getOwnPropertyNames(globalThis).concat(['window','document','navigator','localStorage','sessionStorage','performance','requestAnimationFrame','cancelAnimationFrame','Image','AudioContext','webkitAudioContext','innerWidth','innerHeight','devicePixelRatio','location','getComputedStyle','addEventListener','removeEventListener','HTMLCanvasElement','Path2D','OffscreenCanvas','alert','confirm','prompt','screen','matchMedia','visualViewport','NodeFilter','ResizeObserver','MutationObserver','DOMParser','Blob','FileReader','URL','fetch','Notification','CanvasRenderingContext2D','scrollTo','open','close','history','crypto','btoa','atob','event','Event','CustomEvent','KeyboardEvent','PointerEvent','Element','HTMLElement','Node','top','self','parent','frames','name','status','origin','onerror','print','focus','blur','getSelection','speechSynthesis','SpeechSynthesisUtterance','indexedDB','caches','Intl','vibrate','arguments','undefined','TextEncoder','TextDecoder']));
const und=new Map();
walk.fullAncestor(ast,(n,anc)=>{if(n.type!=='Identifier')return;const p=anc[anc.length-2];if(!p)return;
  if((p.type==='MemberExpression'&&p.property===n&&!p.computed)||(p.type==='Property'&&p.key===n&&!p.computed&&!p.shorthand)||(p.type==='MethodDefinition'&&p.key===n)||(p.type==='LabeledStatement')||(p.type==='BreakStatement')||(p.type==='ContinueStatement'))return;
  if(!decl.has(n.name)&&!G.has(n.name))und.set(n.name,(und.get(n.name)||0)+1);});
console.log('bildirilmemiş kullanım:',[...und].slice(0,60));

// bilinen taban: bunların dışındaki her şey yeni sorundur
const TABAN={tekrar:['mixHex'],bildirilmemis:['claude']};
const yeni=[...dup.map(d=>d[0]).filter(x=>!TABAN.tekrar.includes(x)).map(x=>'aynı isim iki kez: '+x),...[...imp.keys()].map(x=>'örtük global atama: '+x),...[...und.keys()].filter(x=>!TABAN.bildirilmemis.includes(x)).map(x=>'bildirilmemiş kullanım: '+x)];
if(yeni.length){console.log('YENİ SORUN:',yeni);process.exit(1);}console.log('lint temiz (bilinen taban dışında sorun yok)');
