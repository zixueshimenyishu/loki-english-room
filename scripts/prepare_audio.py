"""Offline first. Accept only local audio/video the learner may process."""
import argparse,json,subprocess,shutil,re,os
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('input',type=Path)
p.add_argument('folder',type=Path)
p.add_argument('--subtitle',type=Path)
p.add_argument('--model',type=Path,default=Path.home()/'.cache/whisper/base.pt')
a=p.parse_args()
if not a.input.is_file() or not shutil.which('ffmpeg'):p.error('需要本地文件和 ffmpeg')
if not a.subtitle and not a.model.is_file():p.error('请提供 --subtitle 字幕，或安装本地 openai-whisper 与 base.pt 后再转写。不会上传文件。')
a.folder.mkdir(parents=True,exist_ok=False)
mp=a.folder/'audio.mp3'
subprocess.run(['ffmpeg','-v','error','-nostdin','-protocol_whitelist','file,pipe','-i',str(a.input.resolve()),'-map','0:a:0','-vn','-ar','16000','-ac','1','-b:a','64k',str(mp)],check=True)
if a.subtitle:
 if a.subtitle.suffix.lower() not in ['.srt','.vtt']:p.error('仅支持 SRT 或 VTT')
 shutil.copyfile(a.subtitle,a.folder/('review'+a.subtitle.suffix));print('请复核字幕后在网页导入',a.folder);quit()
import torch,whisper
torch.set_num_threads(min(4,os.cpu_count() or 1))
m=whisper.load_model(str(a.model),device='cpu')
r=m.transcribe(str(mp),language='en',fp16=False,temperature=0,condition_on_previous_text=False,word_timestamps=True)
def stamp(t):
 sec,ms=divmod(round(t*1000),1000);hour,sec=divmod(sec,3600);minute,sec=divmod(sec,60)
 return f'{hour:02}:{minute:02}:{sec:02},{ms:03}'
rows=[];pending=[]
for s in r['segments']:
 for w in s['words']:
  pending.append(w)
  if len(pending)>=16 or w['end']-pending[0]['start']>=8 or re.search(r'[.?!;]$',w['word'].strip()) or (w is s['words'][-1] and len(pending)>=5):
   rows.append(pending);pending=[]
if pending:rows.append(pending)
if not rows:p.error('没识别到语音，试试提供字幕。')
sus=[];end=0;n=0
with (a.folder/'review.srt').open('w') as f:
 for i,g in enumerate(rows,1):
  st=max(end,g[0]['start']);end=max(st+.01,g[-1]['end']);t=''.join(x['word'] for x in g).strip()
  n+=len(g)
  if any(x['probability']<.55 for x in g):sus.append(str(i))
  f.write(f'{i}\n{stamp(st)} --> {stamp(end)}\n{t}\n\n')
wpm=round(n*60/end)
grade=['起步','基础','进阶','挑战'][sum(wpm>v or n/len(rows)>l for v,l in [(110,7),(135,12),(165,20)])]
(a.folder/'先校对.txt').write_text(f'机器初稿，需复听。建议{grade}，约 {wpm} 词/分。重点复核第 {", ".join(sus) or "无特别标记"} 段。确认后在练习室选“导入自己的音频”，配对 audio.mp3 和 review.srt。')
print(a.folder,len(rows),grade)
