# Puts the raw renders on the parade-night ground with a gold halo and writes
# demo/img/royal-*.webp.  python3 compose.py [rawDir]
import random, sys, os
RAW = sys.argv[1] if len(sys.argv) > 1 else '/tmp/royals'
IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../demo/img')
NAME = {'Q': 'royal-q', 'J': 'royal-j', 'T': 'royal-10'}
from PIL import Image, ImageDraw, ImageFilter, ImageChops
S=1024
def bg(seed):
    # parade-night ground matched to the painted tiles: violet center, near-black edge
    im=Image.new('RGB',(S,S)); px=[]
    g=Image.radial_gradient('L').resize((S,S))  # 0 center ->255 edge
    c0=Image.new('RGB',(S,S),(74,26,110)); c1=Image.new('RGB',(S,S),(16,3,28))
    im=Image.composite(c1,c0,g)
    small=Image.new('L',(S//4,S//4),0); d=ImageDraw.Draw(small)
    rnd=random.Random(seed)
    spark=Image.new('RGB',(S,S),(0,0,0)); sd=ImageDraw.Draw(spark)
    for _ in range(90):
        x,y=rnd.randrange(S),rnd.randrange(S); r=rnd.choice([1,1,2,2,3,4])
        b=rnd.randint(90,230); sd.ellipse((x-r,y-r,x+r,y+r),fill=(b,int(b*.8),int(b*.35)))
    glow=spark.resize((S//4,S//4)).filter(ImageFilter.GaussianBlur(3)).resize((S,S))
    im=ImageChops.add(im,spark); im=ImageChops.add(im,glow)
    return im
for i,s in enumerate('QJT'):
    fg=Image.open(f'{RAW}/raw-{s}.png').convert('RGBA').resize((S,S),Image.LANCZOS)
    base=bg(i+5).convert('RGBA')
    a=fg.split()[3]
    halo=a.resize((S//4,S//4)).filter(ImageFilter.GaussianBlur(10)).resize((S,S))
    gl=Image.new('RGBA',(S,S),(255,200,90,0)); gl.putalpha(halo.point(lambda v:int(v*.55)))
    base=Image.alpha_composite(base,gl)
    sh=a.resize((S//4,S//4)).filter(ImageFilter.GaussianBlur(4)).resize((S,S))
    shl=Image.new('RGBA',(S,S),(0,0,0,0)); shl.putalpha(sh.point(lambda v:int(v*.6)))
    base.alpha_composite(shl,(0,14))
    base=Image.alpha_composite(base,fg).convert('RGB')
    base.resize((288,288),Image.LANCZOS).save(f'{IMG}/{NAME[s]}.webp',quality=90,method=6)
