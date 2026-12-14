"""試験用：画像を RGBA の生データ（.raw）と寸法（.json）に書き出す。
使い方: python tools/dump_raw.py <出力フォルダ> <画像>... [--game WxH]
--game を付けると、配信画面の左上 1157x651 をゲーム画面とみなして切り出し、WxH に拡大した版も出す。
"""
import cv2, json, os, sys
args = sys.argv[1:]
games = []
while '--game' in args:
    i = args.index('--game'); games.append(tuple(map(int, args[i + 1].split('x')))); del args[i:i + 2]
out, files = args[0], args[1:]
def dump(name, im):
    rgba = cv2.cvtColor(im, cv2.COLOR_BGR2RGBA)
    rgba.tofile(os.path.join(out, name + '.raw'))
    json.dump({'w': im.shape[1], 'h': im.shape[0]}, open(os.path.join(out, name + '.json'), 'w'))
for f in files:
    im = cv2.imread(f); n = os.path.splitext(os.path.basename(f))[0]
    dump(n, im)
    for w, h in games:
        dump(f'{n}_game{h}', cv2.resize(im[0:651, 0:1157], (w, h), interpolation=cv2.INTER_CUBIC))
