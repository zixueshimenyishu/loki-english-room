"""Validate the offline formal lessons and compile the file:// course catalog."""
from pathlib import Path
import array
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1] / 'formal'
LEVELS = ('起步', '基础', '进阶', '挑战')
BASE = dict(id='challenger', level='挑战', interests=['太空探索', '公共演讲'],
            summary='挑战者号事故当晚，里根分别向家属、学童和航天工作者致辞。原速表达中有专名、长句和文学引用。')

def build(path):
    m = json.loads(path.read_text())
    if path.parent == ROOT / 'material':
        m.update(BASE, dictionaryUrl='material/word-notes.html')
    if not re.fullmatch('[a-z0-9]+(?:-[a-z0-9]+)*', m['id']) or m['level'] not in LEVELS:
        raise ValueError(f'课程编号或难度有误：{path}')
    if not m.get('summary') or not m.get('interests') or not m.get('source'):
        raise ValueError(f'课程说明不全：{path}')
    if (path.parent/'word-notes.html').is_file():
        m['dictionaryUrl']=(path.parent/'word-notes.html').relative_to(ROOT).as_posix()
    audio = path.parent / m['fullAudio']
    duration = float(subprocess.check_output(['ffprobe', '-v', 'error', '-of', 'csv=p=0',
                     '-show_entries', 'format=duration', str(audio)]))
    cursor = 0
    for seg in m['segments']:
        if abs(seg['start']-cursor) > .06 or not seg['text'].strip() or seg['end'] <= seg['start']:
            raise ValueError(f'时间轴不连续或原文为空：{path} {cursor}')
        cursor = seg['end']
    if abs(cursor-duration) > .12:
        raise ValueError(f'完整原声与末段终点不符：{path} ({cursor}, {duration})')
    raw = array.array('h')
    raw.frombytes(subprocess.check_output(['ffmpeg','-v','error','-i',str(audio),
                  '-f','s16le','-ar','8000','-ac','1','-']))
    words=sum(len(x['text'].split()) for x in m['segments'])
    m.update(wpm=round(60*words/duration),meanWords=round(words/len(m['segments'])))
    m.update(duration=duration, segmentCount=len(m['segments']), audioUrl=audio.relative_to(ROOT).as_posix())
    m['wave'] = [round(100*(sum((v/32768)**2 for v in chunk)/len(chunk))**.35)
                 for i in range(0,len(raw),200) if (chunk:=raw[i:i+200])]
    m['sourceUrl']=(path.parent/('来源与校对.md' if m['id']=='challenger' else '来源.md')).relative_to(ROOT).as_posix()
    if not (ROOT/m['sourceUrl']).exists(): raise ValueError('缺少素材来源：'+m['id'])
    (path.parent/'原文.txt').write_text(m['title']+'\n'+m['source']+'\n\n'+'\n'.join(s['text'] for s in m['segments'])+'\n')
    return m

def main():
    paths=[ROOT/'material/manifest.json',*sorted((ROOT/'library').glob('*/manifest.json'))]
    lessons=sorted((build(p) for p in paths), key=lambda c:(LEVELS.index(c['level']),0 if c['level']=='起步' and '日常生活' in c['interests'] else 1,c['duration']))
    if len({c['id'] for c in lessons})!=len(lessons): raise ValueError('课程编号重复')
    output=ROOT/'catalog.js'
    tmp=output.with_suffix('.tmp')
    tmp.write_text('window.COURSE_CATALOG = '+json.dumps(lessons,ensure_ascii=False,separators=(',',':'))+';\n')
    tmp.replace(output)
    for c in lessons:print(c['id'], c['level'], c['title'], round(c['duration']), c['segmentCount'])

if __name__=='__main__':main()
