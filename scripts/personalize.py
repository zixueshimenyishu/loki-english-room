"""Make a portable local room shortcut. No network, account or API key."""
import argparse,json,html
from pathlib import Path
from urllib.parse import urlencode
root=Path(__file__).resolve().parents[1]/'formal'
catalog=json.loads((root/'catalog.js').read_text().split('=',1)[1].strip().rstrip(';'))
topics=sorted({t for c in catalog for t in c['interests']})
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--level',required=True,choices=['起步','基础','进阶','挑战'])
parser.add_argument('--minutes',type=int,required=True)
parser.add_argument('--like',action='append',default=[],choices=topics)
parser.add_argument('--avoid',action='append',default=[],choices=topics)
parser.add_argument('--goal',default='听准细节',choices=['听准细节','跟读表达','长句突破'])
parser.add_argument('--output',type=Path)
a=parser.parse_args()
if not 5<=a.minutes<=180:parser.error('每天 5 到 180 分钟')
if set(a.like)&set(a.avoid):parser.error('兴趣和排除项冲突')
if not any(not set(c['interests'])&set(a.avoid) for c in catalog):parser.error('请减少排除项')
url=(root/'library.html').as_uri()+'?'+urlencode({k:v for k,v in vars(a).items() if k!='output'},doseq=True)
if a.output:
 if a.output.suffix!='.html':parser.error('请指定新的 html 文件')
 with a.output.open('x',encoding='utf8') as f:
  f.write('<!doctype html><meta charset="utf-8"><title>我的精听计划</title><meta http-equiv="refresh" content="0;url='+html.escape(url)+'"><a href="'+html.escape(url)+'">打开我的练习室</a>')
 print(a.output.resolve())
print(url)
