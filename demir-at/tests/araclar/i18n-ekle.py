"""İngilizce çevirileri oyuna ekler.

Kullanım: python3 araclar/i18n-ekle.py ceviri.json [baska.json ...]
JSON biçimi: {"Türkçe metin": "English text", ...}  → index.html içindeki I18N_DICT'e işlenir.
"""
import re,json,sys,os
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','index.html')
src=open(P,encoding='utf-8').read()
m=re.search(r"const I18N_DICT=(\{.*?\});\n",src,re.S);D=json.loads(m.group(1))
add={}
for f in sys.argv[1:]:add.update(json.load(open(f,encoding='utf-8')))
ch=0
for k,v in add.items():
  if D.get(k)!=v:D[k]=v;ch+=1
src=src[:m.start()]+'const I18N_DICT='+json.dumps(D,ensure_ascii=False,separators=(',',':'))+';\n'+src[m.end():]
open(P,'w',encoding='utf-8').write(src)
print('dict',len(D),'değişen',ch)
