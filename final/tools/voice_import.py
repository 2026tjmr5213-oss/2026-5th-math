# 선생님이 만든 대사 녹음(WAV)을 게임에 넣어요
# python3 tools/voice_import.py <WAV 폴더>
#  - 파일 이름은 대사목록.csv의 '파일 이름'(예: hiro-003.wav)
#  - mp3로 줄여 assets/voice/lines/ 에 넣고 assets/voice/lines.json 을 새로 써요
import sys, os, json, subprocess, re
T=os.path.dirname(os.path.abspath(__file__)); A=T+'/../assets/voice/'
names=json.load(open(T+'/대사목록.json',encoding='utf-8'))
src=sys.argv[1]; m={}
os.makedirs(A+'lines',exist_ok=True)
for f in sorted(os.listdir(A+'lines')):           # 이미 넣어 둔 것도 목록에 남겨요
    n=f[:-4]
    if n in names: m[n.split('-')[0]+'|'+names[n]]=f
for f in sorted(os.listdir(src)):
    n=re.sub(r'\.(wav|mp3|m4a)$','',f,flags=re.I)
    if n not in names: print('목록에 없는 파일:',f); continue
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',os.path.join(src,f),'-ac','1','-ar','44100','-b:a','64k',A+'lines/'+n+'.mp3'],check=True)
    m[n.split('-')[0]+'|'+names[n]]=n+'.mp3'
json.dump(m,open(A+'lines.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
print('넣은 대사',len(m),'/',len(names))
