# Makes demo/opening/shatter.mp4 and shatter.mp3 from David's 3D logo animation.
#   python3 tools/opening/film.py BalanceDigital3D.mp4 demo/opening
# It trims the logo animation, softens the frame edge, and hides the stray
# small letters that show up in the middle of the debris after 1.9 s.
import subprocess, sys
import cv2
import numpy as np

src, out = sys.argv[1:3]
N = 63    # frames kept, at 24 a second
S = 944   # source size
k=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
d=np.minimum(np.arange(S),np.arange(S)[::-1]).astype(np.float32); e=np.clip(d/40,0,1); edge=(e*e*(3-2*e)); edge=np.outer(edge,edge)
key=[(1.85,300,660,455,575),(2.0,290,665,455,580),(2.25,250,690,425,635),(2.5,265,750,430,690),(2.7,250,770,430,730)]
def box(t): return [float(np.interp(t,[q[0] for q in key],[q[i] for q in key])) for i in (1,2,3,4)]
cap=cv2.VideoCapture(src)
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{S}x{S}','-r','24','-i','-','-vf','scale=800:800:flags=lanczos','-c:v','libx264','-preset','slow','-profile:v','high','-crf','25','-pix_fmt','yuv420p','-g','24','-movflags','+faststart','-an',f'{out}/shatter.mp4'],stdin=subprocess.PIPE)
for i in range(N):
    ok,f=cap.read(); t=i/24
    g=f
    if t>1.8:
        a=min(1,(t-1.8)/.15); x0,x1,y0,y1=box(t)
        m=np.zeros((S,S),np.uint8); cv2.ellipse(m,(int((x0+x1)/2),int((y0+y1)/2)),(int((x1-x0)*.62),int((y1-y0)*.68)),0,0,360,255,-1)
        m=cv2.GaussianBlur(m,(0,0),24).astype(np.float32)/255
        big=cv2.morphologyEx((f.max(2)>38).astype(np.uint8),cv2.MORPH_OPEN,k(19))
        n,l,s,_=cv2.connectedComponentsWithStats(big)
        for j in range(1,n):
            if s[j,4]<1500: big[l==j]=0
        big=cv2.GaussianBlur(cv2.dilate(big,k(9))*255,(0,0),1.5).astype(np.float32)/255
        dim=1-a*.93*m*(1-big)
    else: dim=1
    g=(f*(edge*dim)[...,None]).astype(np.uint8)
    enc.stdin.write(g[...,::-1].tobytes())
enc.stdin.close();enc.wait()
subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-t','3.6','-vn','-af','afade=t=out:st=2.2:d=1.4','-ac','1','-b:a','96k',f'{out}/shatter.mp3'],check=True)
