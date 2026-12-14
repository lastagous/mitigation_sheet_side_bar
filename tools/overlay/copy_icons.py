"""SaintCoinach の書き出し（ui/icon）から、オーバーレイで使うアイコンをコピーする。

- スキル：軽減表の Skill タブ（46 列目 Icon Path の番号）に載っているもの全部
- ジョブ：062100＋ジョブ番号（枠とロール色の背景が付いた版）

書き出しは版ごとのフォルダ（例 2026.11.25.0000.0000）に分かれていて、新しい版には一部しか入っていない。
新しい版から順に探す。高解像度版（_hr1）があればそちらを使う。
SaintCoinach が読み損ねて崩れた画像を書き出している版があるので、いちばん古い版と絵が大きく違う版は飛ばす。

使い方: python tools/copy_icons.py <books/xxx.json> [--sc F:/SaintCoinach.Cmd] [--out icons]
"""
import argparse, json, os, re, shutil
import numpy as np
from PIL import Image

# ジョブ番号（ClassJob の ID）
JOBS = {
    'ナイト': 19, '戦士': 21, '暗黒騎士': 32, 'ガンブレイカー': 37,
    '白魔道士': 24, '学者': 28, '占星術師': 33, '賢者': 40,
    'モンク': 20, '竜騎士': 22, '忍者': 30, '侍': 34, 'リーパー': 39, 'ヴァイパー': 41,
    '吟遊詩人': 23, '機工士': 31, '踊り子': 38,
    '黒魔道士': 25, '召喚士': 27, '赤魔道士': 35, 'ピクトマンサー': 42,
}

ap = argparse.ArgumentParser()
ap.add_argument('book', nargs='+')
ap.add_argument('--sc', default='F:/SaintCoinach.Cmd')
ap.add_argument('--out', default='icons')
a = ap.parse_args()

versions = sorted((d for d in os.listdir(a.sc) if re.fullmatch(r'\d{4}\.\d{2}\.\d{2}\.\d{4}\.\d{4}', d)), reverse=True)

def candidates(icon_id):
    """新しい版から順に、見つかったファイル（_hr1 を優先）を返す"""
    folder = f'{icon_id // 1000 * 1000:06d}'
    out = []
    for v in versions:
        for name in (f'{icon_id:06d}_hr1.png', f'{icon_id:06d}.png'):
            p = os.path.join(a.sc, v, 'ui', 'icon', folder, name)
            if os.path.isfile(p):
                out.append(p)
                break
    return out

def pixels(p):
    return np.asarray(Image.open(p).convert('RGB').resize((32, 32)), dtype=float)

suspicious = []
def find(icon_id):
    """新しい版を使う。ただし SaintCoinach が読み損ねて崩れた画像を書き出している版がある
    （2026.07.16 のジョブアイコンなど）。古い版と絵が大きく違うときは、古い版のほうを使う"""
    c = candidates(icon_id)
    if not c:
        return None
    if len(c) > 1:
        old = c[-1]
        for p in c[:-1]:
            if np.abs(pixels(p) - pixels(old)).mean() <= 25:
                return p
        suspicious.append(f'{icon_id:06d}（新しい版の絵が古い版と違うので {old} を使用）')
        return old
    return c[0]

# 「Icon Path」の列は見出しで探す（マスターと公開シートで 1 列ずれている）
skill_ids = set()
for path in a.book:
    book = json.load(open(path, encoding='utf-8'))
    skill = next((t for t in book['tabs'] if t['name'] == 'Skill'), None)
    if not skill:
        continue
    rows = skill['rows']
    head = next((i for i, r in enumerate(rows[:3]) if 'Icon Path' in r), None)
    if head is None:
        continue
    col = rows[head].index('Icon Path')
    for r in rows[head + 1:]:
        if len(r) > col and isinstance(r[col], str):
            m = re.search(r'/(\d{6})\.png$', r[col])
            if m:
                skill_ids.add(int(m.group(1)))

missing = []
os.makedirs(os.path.join(a.out, 'action'), exist_ok=True)
os.makedirs(os.path.join(a.out, 'job'), exist_ok=True)
for i in sorted(skill_ids):
    p = find(i)
    if p:
        shutil.copy2(p, os.path.join(a.out, 'action', f'{i:06d}.png'))
    else:
        missing.append(f'action {i:06d}')
for name, jid in JOBS.items():
    p = find(62100 + jid)
    if p:
        shutil.copy2(p, os.path.join(a.out, 'job', f'{jid}.png'))
    else:
        missing.append(f'job {name} {62100 + jid}')
# フェーズタブのロールの列（「タンク」など）用。062581 タンク、062582 ヒーラー、062583 DPS（近接の絵）
for name, rid in {'tank': 62581, 'healer': 62582, 'dps': 62583}.items():
    p = find(rid)
    if p:
        shutil.copy2(p, os.path.join(a.out, 'job', f'{name}.png'))
    else:
        missing.append(f'job {name} {rid}')

print(f'スキル {len(skill_ids) - sum(m.startswith("action") for m in missing)}/{len(skill_ids)}、'
      f'ジョブ {len(JOBS) - sum(m.startswith("job") for m in missing)}/{len(JOBS)}')
for m in missing:
    print('見つからない:', m)
for s in suspicious:
    print('要確認:', s)
