#!/usr/bin/env python3
"""Kayıtlı ses efektlerini işleyip oyuna (index.html) gömer.

  python3 ses/gom.py                      # ses/kaynak/*.mp3 -> ../index.html
  python3 ses/gom.py --kaynak K --oyun F  # başka klasör / dosya (deneme için)

Her ses için: baştaki/sondaki sessizliği kırpar, tepeyi eşitler, gerekiyorsa kısaltır,
mono 64 kbps mp3'e çevirir, oyundaki eski sentez sesin yüksekliğine göre kazanç hesaplar
ve SMP_DATA tablosunu /*SMP-BEGIN*/ ... /*SMP-END*/ arasına yazar.
Ayarlar ses/sesler.json içinde. Gerekenler: python3, ffmpeg.
"""
import argparse,array,base64,json,math,os,re,subprocess,sys,tempfile
BURA=os.path.dirname(os.path.abspath(__file__));SR=44100
ap=argparse.ArgumentParser();ap.add_argument('--kaynak',default=os.path.join(BURA,'kaynak'));ap.add_argument('--oyun',default=os.path.join(BURA,'..','index.html'));ap.add_argument('--ayar',default=BURA,help='sesler.json ve muzik.json klasörü')
A=ap.parse_args()
AYAR=json.load(open(os.path.join(A.ayar,'sesler.json'),encoding='utf8'))
MP=os.path.join(A.ayar,'muzik.json');MAYAR=json.load(open(MP,encoding='utf8')) if os.path.exists(MP) else {}

def ff(*a):
    r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-y',*a],capture_output=True,text=True)
    if r.returncode:sys.exit('ffmpeg hatası: '+r.stderr[-400:])
    return r
def pcm(f):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout
    d=array.array('f');d.frombytes(raw);return d
def tepe_db(f,t=None):
    r=ff('-i',f,*(['-t',str(t)] if t else []),'-af','volumedetect','-f','null','-');m=re.search(r'max_volume: (-?[\d.]+) dB',r.stderr)
    return float(m.group(1)) if m else -91.0
def sure(f):
    try:return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
    except ValueError:return 0.0

tablo={};top=0;eksik=[]
with tempfile.TemporaryDirectory() as T:
    for k,a in AYAR.items():
        src=os.path.join(A.kaynak,k+'.mp3')
        if not os.path.exists(src):eksik.append(k);continue
        w=os.path.join(T,'a.wav');o=os.path.join(T,'a.mp3');p0=tepe_db(src);bas=['-ss',str(a['bas'])] if a.get('bas') else []
        ff(*bas,'-i',src,'-ac','1','-ar',str(SR),'-af',f'volume={-1.0-p0:.2f}dB,silenceremove=start_periods=1:start_threshold=-36dB:start_silence=0.004,areverse,silenceremove=start_periods=1:start_threshold=-44dB:start_silence=0.02,areverse',w)
        d1=sure(w)
        if d1<.03:ff(*bas,'-i',src,'-ac','1','-ar',str(SR),'-af',f'volume={-1.0-p0:.2f}dB',w);d1=sure(w)
        d2=min(d1,a['kap']) if a.get('kap') else d1
        fo=min(.06,d2*.3);mv=tepe_db(w,d2)
        ff('-i',w,'-t',str(d2),'-af',f'volume={-1.0-mv:.2f}dB,afade=t=in:d=0.002,afade=t=out:st={max(0,d2-fo):.3f}:d={fo:.3f}','-c:a','libmp3lame','-b:a','64k','-ac','1',o)
        # oyunun yapacağı gibi ölç: baştaki sessizliği at, en yüksek 60 ms'nin RMS'i
        d=pcm(o);pk=max(abs(x) for x in d);i=0
        while i<len(d) and abs(d[i])<pk*.02:i+=1
        z=len(d)-1
        while z>i and abs(d[z])<pk*.006:z-=1
        kisa=((z-i)/SR<1.0 or bool(a.get('sik'))) and not a.get('yavas')
        if kisa:
            t=i
            while t<z and abs(d[t])<pk*.15:t+=1
            i=max(i,t-int(SR*.0015))
        d=d[i:z+1];n=len(d);wn=int(SR*.06);best=acc=0.0
        for j in range(n):
            acc+=d[j]*d[j]
            if j>=wn:acc-=d[j-wn]*d[j-wn]
            if acc>best:best=acc
        rms=math.sqrt(best/min(wn,n));g=round(min(a['hedef']/rms,.95/pk)*a.get('kat',1),3)
        b=open(o,'rb').read();top+=len(b)
        tablo[k]=[g,base64.b64encode(b).decode(),1 if kisa else 0,a.get('oyna',0),a.get('ses',4)]
        print(f"{k:12} {n/SR:5.2f} sn  kazanç {g:5.3f}  {len(b):6d} bayt{'  (kısa)' if kisa else ''}")
s=open(A.oyun,encoding='utf8').read()
m=re.search(r'/\*SMP-BEGIN\*/.*?/\*SMP-END\*/',s,re.S)
if not m or len(re.findall(r'/\*SMP-BEGIN\*/',s))!=1:sys.exit('index.html içinde SMP-BEGIN/SMP-END işareti bulunamadı (ya da birden fazla)')
yeni='/*SMP-BEGIN*/const SMP_DATA='+json.dumps(tablo,separators=(',',':'))+';/*SMP-END*/'
s=s[:m.start()]+yeni+s[m.end():]
# ---- müzik: ses/kaynak/muz_<ad>.mp3 -> MUS_DATA (mono 64 kbps; kazanç = hedef / parçanın genel RMS'i) ----
mtab={};mtop=0
with tempfile.TemporaryDirectory() as T:
    for k,a in MAYAR.items():
        src=os.path.join(A.kaynak,'muz_'+k+'.mp3')
        if not os.path.exists(src):continue
        w=os.path.join(T,'m.wav');o=os.path.join(T,'m.mp3');p0=tepe_db(src)
        ff('-i',src,'-ac','1','-ar',str(SR),'-af',f'volume={-1.0-p0:.2f}dB,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.01,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse',w)
        d2=min(sure(w),a['kap']) if a.get('kap') else sure(w)
        son=f",afade=t=out:st={max(0,d2-a['son']):.2f}:d={a['son']:.2f}" if a.get('son') else ''
        ff('-i',w,'-t',f'{d2:.3f}','-af','volume=0dB'+son,'-c:a','libmp3lame','-b:a',a.get('bit','64k'),'-ac','1',o)
        d=pcm(o);pk=max(abs(x) for x in d);rms=math.sqrt(sum(x*x for x in d)/len(d));g=round(min(a['hedef']/rms,.95/pk)*a.get('kat',1),3)
        b=open(o,'rb').read();mtop+=len(b);mtab[k]=[g,base64.b64encode(b).decode()]
        print(f"müzik {k:9} {len(d)/SR:5.1f} sn  kazanç {g:5.3f}  {len(b):7d} bayt")
mm=re.search(r'/\*MUS-BEGIN\*/.*?/\*MUS-END\*/',s,re.S)
if mm and len(re.findall(r'/\*MUS-BEGIN\*/',s))==1:
    s=s[:mm.start()]+'/*MUS-BEGIN*/const MUS_DATA='+json.dumps(mtab,separators=(',',':'))+';/*MUS-END*/'+s[mm.end():]
elif mtab:sys.exit('index.html içinde MUS-BEGIN/MUS-END işareti bulunamadı')
open(A.oyun,'w',encoding='utf8').write(s)
print(f'{len(mtab)} müzik parçası gömüldü, toplam {mtop} bayt mp3.')
print(f'{len(tablo)} ses gömüldü, toplam {top} bayt mp3 ({len(yeni)} bayt metin).'+(f' Kaynağı olmayanlar (eski ses çalar): {", ".join(eksik)}' if eksik else ''))
