# 히로·견습 탐정이 말하는 고정 대사를 모아 녹음 목록을 만들어요
# python3 tools/voice_lines.py  → tools/대사목록.csv  (녹음 파일 이름, 목소리, 대사)
import re, csv, os, json
D=os.path.dirname(__file__)+'/../js/'
hiro=[]; player=[]
def add(lst,t):
    t=re.sub(r'\s+',' ',t).strip()
    if t and '${' not in t and '<' not in t and t not in lst: lst.append(t)
m=open(D+'main.js').read()
for w,t in re.findall(r"\{ who: '(hiro|player)', text: '([^']*)'",m): add(hiro if w=='hiro' else player,t)
for w,t in re.findall(r"\['(hiro|player)', '([^']*)'\]",m): add(hiro if w=='hiro' else player,t)
for t in re.findall(r"\btalk\('([^']*)'\)",m): add(hiro,t)
for t in re.findall(r"\bbad\('([^']*)'\)",m): add(hiro,t)
for t in re.findall(r"talk\(seen \? '([^']*)' : '([^']*)'\)",m): [add(hiro,x) for x in t]
for t in re.findall(r"talk\(f === 2 \? '([^']*)' : '([^']*)'\)",m): [add(hiro,x) for x in t]
for f in ['rooms.js','rooms2.js']:
    s=open(D+f).read()
    for k,q,t in re.findall(r"P\.(good|bad|say|close)\(\s*(['`])((?:(?!\2).)*)\2",s): add(player if k=='good' else hiro,t)
    for q,t in re.findall(r"kind: 'decoy', text: (['`])((?:(?!\1).)*)\1",s): add(player,t)
    for a,b in re.findall(r"text: L >= 2 \? '([^']*)' : '([^']*)'",s): add(player,a); add(player,b)
rows=[]
for i,t in enumerate(hiro,1): rows.append((f'hiro-{i:03d}','hiro (히로)',t))
for i,t in enumerate(player,1):
    rows.append((f'magnifier-{i:03d}','magnifier (돋보기 탐정)',t)); rows.append((f'notebook-{i:03d}','notebook (수첩 탐정)',t))
with open(os.path.dirname(__file__)+'/대사목록.csv','w',encoding='utf-8-sig',newline='') as fp:
    w=csv.writer(fp); w.writerow(['파일 이름','목소리','대사']); w.writerows(rows)
json.dump({r[0]:r[2] for r in rows},open(os.path.dirname(__file__)+'/대사목록.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
print('hiro',len(hiro),'player',len(player),'files',len(rows))
