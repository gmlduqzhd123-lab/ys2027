"""Pretendard 부분 글꼴 만들기.

앱에 들어 있는 글자 + 자주 쓰는 한글 2,350자(KS X 1001) + 기본 기호만 남긴
가변 글꼴(woff2)을 만든다. 앱 문구에 새 글자가 들어가면 다시 실행한다.

준비:  python3 -m venv .venv && .venv/bin/pip install fonttools brotli
       npm pack pretendard@1.3.9 && tar xzf pretendard-1.3.9.tgz
실행:  .venv/bin/python scripts/subset-font.py . package/dist/web/variable/woff2/PretendardVariable.woff2 fonts/pretendard-subset.woff2
"""
import sys, glob, pathlib
repo = pathlib.Path(sys.argv[1]); src = sys.argv[2]; out = sys.argv[3]
chars = set()
# KS X 1001 Hangul 2,350 syllables
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF):
        try: chars.add(bytes([hi, lo]).decode('euc-kr'))
        except Exception: pass
ranges = [(0x20,0x7E),(0xA0,0xFF),(0x2010,0x2027),(0x2030,0x205E),(0x3131,0x318E),(0x3000,0x3011),(0x2190,0x21FF),(0x2460,0x24FF),(0x2500,0x257F),(0x25A0,0x25FF),(0x2600,0x26FF),(0xFF01,0xFF5E),(0x20A9,0x20A9),(0x2100,0x214F)]
for a,b in ranges:
    for c in range(a,b+1): chars.add(chr(c))
files = [repo/'index.html', *repo.glob('js/**/*.js'), repo/'manifest.json']
used = set()
for f in files: used |= set(f.read_text(encoding='utf-8'))
chars |= {c for c in used if ord(c) >= 0x20}
from fontTools import subset
from fontTools.ttLib import TTFont
font = TTFont(src)
cmap = font.getBestCmap()
keep = sorted(ord(c) for c in chars if ord(c) in cmap)
opts = subset.Options(); opts.flavor='woff2'; opts.layout_features=['*']; opts.name_IDs=['*']; opts.name_languages=['*']; opts.notdef_outline=True
s = subset.Subsetter(opts); s.populate(unicodes=keep); s.subset(font); font.flavor='woff2'; font.save(out)
missing = sorted({c for c in used if ord(c)>=0x20 and ord(c) not in cmap})
print('담은 글자 수:', len(keep), '/ 글꼴에 없어 시스템 글꼴로 보이는 글자:', ''.join(missing))
