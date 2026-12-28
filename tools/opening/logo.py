# Cuts the still 3D logo out of the first half second of David's animation.
#   python3 tools/opening/logo.py BalanceDigital3D.mp4 demo/img/balance-digital.webp
import sys
import cv2
import numpy as np
from PIL import Image

src, out = sys.argv[1:3]
cap = cv2.VideoCapture(src)
frames = [cap.read()[1].astype(np.float32) for _ in range(12)]   # the logo is still here; averaging clears video noise
a = np.mean(frames, 0)[201:715, 174:808]
m = a.max(2)
kernel = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

# Solid body: close the dark seams inside the metal rings, but keep the small letters open.
lit = (m > 16).astype(np.uint8)
body = cv2.morphologyEx(lit, cv2.MORPH_CLOSE, kernel(11))
body[325:] = cv2.morphologyEx(lit, cv2.MORPH_CLOSE, kernel(3))[325:]
n, labels, stats, _ = cv2.connectedComponentsWithStats(body)
for i in range(1, n):
    if stats[i, 4] < 30:
        body[labels == i] = 0

inner = cv2.erode(body, kernel(3)) > 0
soft = np.clip((m - 5) / 40, 0, 1) * (cv2.dilate(body, kernel(3)) > 0)
alpha = np.where(inner, 1, soft)
rgb = np.where(inner[..., None], a, np.clip(a / np.maximum(alpha, .12)[..., None], 0, 255))
im = Image.fromarray(np.dstack([rgb[..., ::-1], alpha * 255]).round().astype(np.uint8), 'RGBA')
im.save(out, **({'quality': 90, 'method': 6} if out.endswith('.webp') else {}))
