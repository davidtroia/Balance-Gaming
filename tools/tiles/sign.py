# Builds the sign the letter tiles hang on, from David's own art:
#   sign-night.webp  the painted French Quarter street, graded to deep purple
#   sign-crest.webp  the jeweled fleur-de-lis from the painted reel frame, cut out
#   sign-rail.webp   the gold rail of the bead kit's panel, mitred into a 9-slice frame
#   grout.webp       sanded mortar for the bed under the tiles
#   python3 sign.py <art dir> <out dir>      (art dir holds painted/ and ui-kit/)
import sys, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance, ImageOps
ART, OUT = sys.argv[1], sys.argv[2]

# --- night ---
s = Image.open(f'{ART}/painted/street-landscape.png').convert('RGB')
w, h = s.size
s = s.crop((int(w * .10), int(h * .16), int(w * .90), int(h * .76))).resize((960, 405), Image.LANCZOS)
g = ImageOps.autocontrast(ImageOps.grayscale(s), cutoff=1)
duo = ImageOps.colorize(g, (9, 2, 20), (226, 170, 255), mid=(74, 22, 122), blackpoint=10, midpoint=120, whitepoint=250)
warm = ImageEnhance.Color(s).enhance(1.15)               # keep the lamps and windows warm
r, gg, b = s.split()
mask = ImageChops.subtract(r, b).point(lambda v: max(0, min(255, int((v - 70) * 2.0)))).filter(ImageFilter.GaussianBlur(1.5))
n = Image.composite(warm, duo, mask)
n = ImageEnhance.Brightness(n).enhance(.92)
v = Image.new('L', n.size, 0); ImageDraw.Draw(v).ellipse((-150, -110, n.width + 150, n.height + 110), fill=255)
n = Image.composite(n, Image.new('RGB', n.size, (10, 2, 22)), v.filter(ImageFilter.GaussianBlur(80)))
n.save(f'{OUT}/sign-night.webp', quality=82, method=6)

# --- crest ---
a = Image.open(f'{ART}/painted/reel-frame.png').convert('RGB'); W = a.width // 2; S = 4
c = a.crop((W - 170, 0, W + 170, 232)).resize((340 * S, 232 * S), Image.LANCZOS)
# left half traced round the scrolls and gems (origin W-260, doubled), mirrored for the right
L = [(520, 0), (470, 40), (440, 90), (440, 135), (400, 132), (350, 125), (300, 125), (240, 160), (236, 195), (205, 205), (192, 238), (201, 262), (222, 262),
     (236, 252), (262, 259), (300, 285), (330, 302), (318, 325), (314, 355), (330, 382), (352, 392), (378, 412), (440, 416), (462, 392), (500, 440), (520, 455)]
at = lambda x, y: ((x / 2 - 90) * S, y / 2 * S)
m = Image.new('L', c.size, 0); ImageDraw.Draw(m).polygon([at(*p) for p in L + [(1040 - x, y) for x, y in reversed(L)]], fill=255)
hi = ImageChops.lighter(ImageChops.lighter(*c.split()[:2]), c.split()[2]).point(lambda v: max(0, min(255, (v - 26) * 6)))
hi = hi.filter(ImageFilter.MaxFilter(5))
d = ImageDraw.Draw(hi)                                    # the gems and enamel are solid even where they are dark
for x, y, q in [(412, 365, 30), (628, 365, 30), (349, 340, 20), (691, 340, 20), (519, 265, 20)]:
    p, o = at(x - q, y - q), at(x + q, y + q); d.ellipse((*p, *o), fill=255)
for poly in ([(520, 312), (572, 378), (520, 445), (466, 378)], [(520, 45), (570, 95), (545, 180), (520, 240), (495, 180), (470, 95)]): d.polygon([at(*p) for p in poly], fill=255)
c.putalpha(ImageChops.multiply(m.filter(ImageFilter.GaussianBlur(3)), hi.filter(ImageFilter.GaussianBlur(2))))
c = c.crop(c.getchannel('A').getbbox()); c.thumbnail((560, 560), Image.LANCZOS)
c.save(f'{OUT}/sign-crest.webp', quality=88, method=6)

# --- rail ---
k = Image.open(f'{ART}/ui-kit/panel_wide.png').convert('RGBA'); T = 60; N = 360
top = k.crop((560, 52, 560 + N, 52 + 75)); box = top.getchannel('A').getbbox()
top = k.crop((560, 52 + box[1], 560 + N, 52 + box[1] + 62)).resize((N, T), Image.LANCZOS)
f = Image.new('RGBA', (N, N), (0, 0, 0, 0))
for turn, tri in ((0, [(0, 0), (N, 0), (N - T, T), (T, T)]), (90, [(0, 0), (T, T), (T, N - T), (0, N)]), (180, [(0, N), (T, N - T), (N - T, N - T), (N, N)]), (270, [(N, 0), (N, N), (N - T, N - T), (N - T, T)])):
    side = Image.new('RGBA', (N, N), (0, 0, 0, 0)); side.paste(top if turn != 180 else ImageOps.mirror(top), (0, 0)); side = side.rotate(turn)
    side = ImageEnhance.Brightness(side).enhance({0: 1.08, 90: 1.0, 180: .82, 270: .86}[turn])   # light falls from the upper left
    t = Image.new('L', (N, N), 0); ImageDraw.Draw(t).polygon(tri, fill=255); f.paste(side, (0, 0), t)
f.resize((180, 180), Image.LANCZOS).save(f'{OUT}/sign-rail.webp', quality=90, method=6)

# --- grout ---
random.seed(8); z = 200
sand = Image.effect_noise((z, z), 46).filter(ImageFilter.GaussianBlur(.7)); lump = Image.effect_noise((z // 10, z // 10), 60).resize((z, z), Image.BICUBIC)
ImageOps.colorize(Image.blend(sand, lump, .3), (38, 32, 34), (150, 138, 124), mid=(92, 82, 76)).save(f'{OUT}/grout.webp', quality=70, method=6)
