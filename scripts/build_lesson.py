"""Build an offline lesson with its original audio and matching transcript."""
import argparse
import base64
import hashlib
import html
import json
import mimetypes
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("audio", type=Path)
parser.add_argument("transcript", type=Path)
parser.add_argument("title")
parser.add_argument("output", type=Path)
args = parser.parse_args()
audio = args.audio.read_bytes()
script = args.transcript.read_text(encoding="utf-8").strip()
if not audio or not script:
    parser.error("音频和原文不能为空")
template = Path(__file__).with_name("lesson.html").read_text(encoding="utf-8")
fields = {
    "@TITLE@": html.escape(args.title),
    "@TEXT@": html.escape(script),
    "@KEY@": hashlib.sha256(audio + script.encode()).hexdigest(),
    "@AUDIO@": "data:" + (mimetypes.guess_type(args.audio.name)[0] or "audio/mpeg") + ";base64," + base64.b64encode(audio).decode(),
}
import re
args.output.write_text(re.sub("@[A-Z]+@", lambda m: fields[m.group()], template), encoding="utf-8")
