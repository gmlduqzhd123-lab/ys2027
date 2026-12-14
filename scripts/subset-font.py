"""Pretendard 부분 글꼴 만들기 (두 조각 + css/fonts.css).

- fonts/pretendard-core.woff2 : 앱 화면에 쓰인 글자 + 영문·숫자·기본 기호 (첫 화면에 필요한 것만, 약 0.1MB)
- fonts/pretendard-ext.woff2  : 나머지 자주 쓰는 한글 2,350자(KS X 1001)와 기호
  → 브라우저는 unicode-range를 보고, 화면에 그 글자가 나올 때만 ext를 받는다.
- 굵기는 앱이 쓰는 400~800만 남긴 가변 글꼴, 글꼴 기능도 화면에 쓰는 것만 남긴다.
- css/fonts.css(@font-face 두 개)를 함께 다시 쓴다.

앱 문구에 새 글자가 들어가면 다시 실행한다(안 해도 ext 글꼴로 보이지만 첫 화면이 조금 느려진다).
CSS에서 400~800 밖의 굵기를 쓰면 이 범위도 넓혀야 한다(테스트가 알려 준다).

준비:  python3 -m venv .venv && .venv/bin/pip install fonttools brotli
       npm pack pretendard@1.3.9 && tar xzf pretendard-1.3.9.tgz
실행:  .venv/bin/python scripts/subset-font.py . package/dist/web/variable/woff2/PretendardVariable.woff2
"""
import io
import pathlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

repo = pathlib.Path(sys.argv[1])
src = sys.argv[2]
WEIGHT = (400, 800)
FEATURES = ["kern", "ccmp", "locl", "mark", "mkmk", "tnum", "calt", "liga"]

common = set()
# KS X 1001 한글 2,350자
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF):
        try:
            common.add(bytes([hi, lo]).decode("euc-kr"))
        except Exception:
            pass
ranges = [(0x20, 0x7E), (0xA0, 0xFF), (0x2010, 0x2027), (0x2030, 0x205E), (0x3131, 0x318E), (0x3000, 0x3011), (0x2190, 0x21FF),
          (0x2460, 0x24FF), (0x2500, 0x257F), (0x25A0, 0x25FF), (0x2600, 0x26FF), (0xFF01, 0xFF5E), (0x20A9, 0x20A9), (0x2100, 0x214F)]
for a, b in ranges:
    for c in range(a, b + 1):
        common.add(chr(c))

files = [repo / "index.html", repo / "review.html", repo / "manifest.json", repo / "ys-install.js", *repo.glob("js/**/*.js")]
used = set()
for f in files:
    used |= set(f.read_text(encoding="utf-8"))
used = {c for c in used if ord(c) >= 0x20}

source = TTFont(src)
cmap = source.getBestCmap()
core = sorted({u for u in range(0x20, 0x7F)} | {ord(c) for c in used if ord(c) in cmap})
ext = sorted({ord(c) for c in common if ord(c) in cmap} - set(core))


def build(unicodes, out):
    font = TTFont(src)
    opts = subset.Options()
    opts.layout_features = FEATURES
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=unicodes)
    s.subset(font)
    buf = io.BytesIO()
    font.save(buf)
    buf.seek(0)
    font = instancer.instantiateVariableFont(TTFont(buf), {"wght": WEIGHT})
    font.flavor = "woff2"
    font.save(out)
    return pathlib.Path(out).stat().st_size


def unicode_range(cps):
    parts, start, prev = [], None, None
    for cp in cps + [None]:
        if start is None:
            start = prev = cp
        elif cp is not None and cp == prev + 1:
            prev = cp
        else:
            parts.append(f"U+{start:X}" if start == prev else f"U+{start:X}-{prev:X}")
            start = prev = cp
    return ", ".join(parts)


core_size = build(core, repo / "fonts/pretendard-core.woff2")
ext_size = build(ext, repo / "fonts/pretendard-ext.woff2")

face = """@font-face {{
  font-family: 'Pretendard Variable';
  font-style: normal;
  font-weight: {w0} {w1};
  font-display: swap;
  src: url('../fonts/{name}.woff2') format('woff2-variations'),
       url('../fonts/{name}.woff2') format('woff2');
  unicode-range: {ur};
}}
"""
css = (
    "/* 자동 생성: scripts/subset-font.py (직접 고치지 마세요)\n"
    "   Pretendard 1.3.9 가변 글꼴(SIL OFL, fonts/OFL-Pretendard.txt), 굵기 400~800.\n"
    "   core = 앱 화면 글자(첫 화면에 바로 받음), ext = 나머지 자주 쓰는 한글(그 글자가 나올 때만 받음). */\n"
    + face.format(w0=WEIGHT[0], w1=WEIGHT[1], name="pretendard-core", ur=unicode_range(core))
    + face.format(w0=WEIGHT[0], w1=WEIGHT[1], name="pretendard-ext", ur=unicode_range(ext))
)
(repo / "css/fonts.css").write_text(css, encoding="utf-8")

missing = sorted({c for c in used if ord(c) not in cmap})
print(f"core {len(core)}자 {core_size // 1024}KB · ext {len(ext)}자 {ext_size // 1024}KB")
print("글꼴에 없어 시스템 글꼴로 보이는 글자:", "".join(missing))
