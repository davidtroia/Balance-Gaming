# Packs the rendered letters into one sheet, demo/img/letter-tiles.webp: 8 x 6
# cells of 200 x 300, first the alphabet and & in version a, then version b of
# the letters the game uses (B_SET, the same string as TILE_B in demo/app.js).
#   python3 finish.py /tmp/tiles demo/img/letter-tiles.webp
import sys, os
from PIL import Image, ImageEnhance
SRC, OUT = sys.argv[1], sys.argv[2]
A_SET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ&'; B_SET = 'ABCDEFGHILMNOPRSTWY&'
sheet = Image.new('RGBA', (1600, 1800), (0, 0, 0, 0)); missing = []
curve = [int(255 * min(1, max(0, (((i / 255) ** 1.12) * 1.10 - .02)))) for i in range(256)]
for k, (ch, v) in enumerate([(c, 'a') for c in A_SET] + [(c, 'b') for c in B_SET]):
    p = f'{SRC}/{"amp" if ch == "&" else ch}-{v}.png'
    if not os.path.exists(p): missing.append(os.path.basename(p)); continue
    t = Image.open(p).convert('RGBA'); a = t.getchannel('A')
    t = ImageEnhance.Color(t.convert('RGB').point(curve * 3)).enhance(1.12); t.putalpha(a)
    sheet.paste(t.resize((200, 300), Image.LANCZOS), (k % 8 * 200, k // 8 * 300))
sheet.save(OUT, quality=84, method=6); print(os.path.getsize(OUT), 'bytes; missing', missing)
