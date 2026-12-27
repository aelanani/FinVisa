#!/usr/bin/env python3
"""شغّله بعد أي تعديل على ملفات الـ js :  python3 build.py
بيحسب نسخة (hash) لكل ملف ويحدّث روابطه في index.html وقائمة الكاش في sw.js."""
import hashlib, re, pathlib
root = pathlib.Path(__file__).parent
NAMES = ['release','app-main','theme-ui','i18n-full','tabs-enhance','ux-layer','quick-add','certs-debts-extras','i18n-extra','sync-status','ui-text','polish','early-boot']
def h(p): return hashlib.sha1(p.read_bytes()).hexdigest()[:8]
# app-main.js و index.html بيتجمّعوا من src/ (عدّل هناك مش في الناتج)
stamp = root/'src'/'.built'
digest = lambda b: hashlib.sha1(b).hexdigest()
old = stamp.read_text().split() if stamp.exists() else []
outputs = {'app-main.js': 'app', 'index.html': 'html'}
built = {o: b''.join(f.read_bytes() for f in sorted((root/'src'/d).iterdir())) for o, d in outputs.items()}
for i, o in enumerate(outputs):
    cur = (root/o).read_bytes()
    if old and digest(cur) != old[i] and cur != built[o]:
        raise SystemExit(f'{o} اتعدّل مباشرة. انقل التعديل لـ src/{outputs[o]}/ الأول.')
for o, b in built.items():
    (root/o).write_bytes(b)
vers = {n: h(root/f'{n}.js') for n in NAMES}
idx = root/'index.html'; s = idx.read_text(encoding='utf-8')
s = re.sub(r'src="([\w-]+)\.js\?v=[\w-]+"', lambda m: f'src="{m.group(1)}.js?v={vers.get(m.group(1), "x")}"', s)
css = h(root/'style.css')
pol = h(root/'polish.css')
s = re.sub(r'href="style\.css(\?v=[\w-]+)?"', f'href="style.css?v={css}"', s)
s = re.sub(r'href="polish\.css(\?v=[\w-]+)?"', f'href="polish.css?v={pol}"', s)
idx.write_text(s, encoding='utf-8')
sw = root/'sw.js'; t = sw.read_text(encoding='utf-8')
t = re.sub(r"'\./style\.css(\?v=[\w-]+)?',\n(  '\./polish\.css(\?v=[\w-]+)?',\n)?", f"'./style.css?v={css}',\n  './polish.css?v={pol}',\n", t)
lst = ',\n'.join(f"  './{n}.js?v={v}'" for n, v in vers.items())
t = re.sub(r'// BEGIN-JS-PRECACHE\n[\s\S]*?// END-JS-PRECACHE', lambda m: f'// BEGIN-JS-PRECACHE\n{lst}\n  // END-JS-PRECACHE', t)
total = hashlib.sha1((''.join(vers.values()) + css + pol + h(idx) + h(root/'manifest.json') + ''.join(h(f) for f in sorted(root.glob('*.png')) + sorted(root.glob('*.svg')))).encode()).hexdigest()[:6]
t = re.sub(r"const CACHE_NAME = '[^']*';", f"const CACHE_NAME = 'vault-{total}';", t)
sw.write_text(t, encoding='utf-8')
stamp.write_text(' '.join(digest((root/o).read_bytes()) for o in outputs))
print('updated', len(vers), 'files; cache =', f'vault-{total}')
