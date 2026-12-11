// Testlerin ortak ayarları. GAME=baska.html ile başka bir dosya, SUNUCU=... ile başka bir yerel sunucu denenebilir.
const path=require('path'),fs=require('fs'),url=require('url');
const GAME=process.env.GAME?path.resolve(process.env.GAME):path.resolve(__dirname,'..','index.html');
const OUT=path.join(__dirname,'cikti');fs.mkdirSync(OUT,{recursive:true});
module.exports={GAME,GAME_URL:url.pathToFileURL(GAME).href,OUT,SUNUCU:process.env.SUNUCU||'http://localhost:8787',ANAHTAR:process.env.STATS_KEY||'testkey'};
