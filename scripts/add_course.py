"""Append a prepared, aligned offline lesson to a writable copy of the studio."""
import argparse
import hashlib
import json
import os
import shutil
import tempfile
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("manifest", type=Path, help="UTF-8 JSON course manifest")
parser.add_argument("--studio", type=Path, default=Path(__file__).resolve().parents[1] / "studio")
args = parser.parse_args()
manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
catalog = args.studio / "courses.js"
prefix = "const COURSES = "
courses = json.loads(catalog.read_text(encoding="utf-8").removeprefix(prefix).strip().removesuffix(";"))
for field in ("id", "title", "source"):
    if not isinstance(manifest.get(field), str) or not manifest[field].strip():
        parser.error(f"缺少 {field}")
if any(c["id"] == manifest["id"] for c in courses):
    parser.error("课程 ID 已存在")
parts = manifest.get("segments")
if not isinstance(parts, list) or not parts:
    parser.error("需要至少一个带音频和准确原文的片段")
if any(s.get("whole") for s in parts[:-1]) or (len(parts)==1 and parts[0].get("whole")):
    parser.error("整篇复述可选，需置于所有普通片段之后")
course = {key: manifest[key] for key in ("id", "title", "source")}
course["segments"] = []
files = {}
existing = {s["id"] for c in courses for s in c["segments"]}
for index, part in enumerate(parts, 1):
    audio = args.manifest.parent / part["audio"]
    transcript = part["text"].strip()
    if not transcript or not audio.is_file() or not audio.stat().st_size:
        parser.error(f"第 {index} 段缺少音频或原文")
    if audio.suffix.lower() not in {".mp3", ".wav", ".m4a", ".ogg", ".flac"}:
        parser.error(f"第 {index} 段音频格式不支持")
    name = hashlib.sha256(audio.read_bytes()).hexdigest() + audio.suffix.lower()
    sid = f'{course["id"]}-{index}'
    if sid in existing:
        parser.error("片段编号冲突")
    files[name] = audio
    course["segments"].append(dict(id=sid, audio="media/"+name, text=transcript, whole=bool(part.get("whole"))))
for name, src in files.items():
    shutil.copyfile(src, args.studio / "media" / name)
with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=args.studio,delete=False) as out:
    out.write(prefix+json.dumps(courses+[course],ensure_ascii=False)+";\n")
os.replace(out.name,catalog)
print(f'已加入 {course["title"]}，共 {len(parts)} 段。')
