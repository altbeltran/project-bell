# Puts the layers of art/logo.py together: ink lines, shadows, a dark plate behind the letters, sparks.
#   python art/logo_ink.py <folder with layers.npz> <folder for the finished pictures>      needs numpy, scipy and pillow
# android-back.png and android-front.png are the same icon in two layers. Android cuts any shape out of them, and shows the middle two thirds
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, distance_transform_edt as far, gaussian_filter as blur

SRC, OUT = sys.argv[1], sys.argv[2]
L = dict(np.load(os.path.join(SRC, "layers.npz"))); H, W = L["top"].shape[:2]; U = W / 752
rgb = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
INK = rgb("#2b1628")

class Sheet:
    def __init__(self): self.c = np.zeros((H, W, 3), np.float32); self.a = np.zeros((H, W), np.float32)
    def lay(self, color, alpha):
        """One layer over the others. Colours are kept as they are and not multiplied by how much they cover."""
        color = np.broadcast_to(color, self.c.shape); a = alpha + self.a * (1 - alpha); k = np.where(a > 0, alpha / np.maximum(a, 1e-6), 0)[..., None]; self.c = self.c * (1 - k) + color * k; self.a = a; return self
    def picture(self): return Image.fromarray((np.dstack([self.c, self.a]).clip(0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
def grown(a, by):
    """A shape with a line around it, `by` units wide."""
    return np.clip(by * U + 0.5 - far(a < 0.5), 0, 1).astype(np.float32)
def closed(a, by):
    """Fills narrow gaps and bays."""
    m = int(by * U) + 4; g = grown(np.pad(a, m), by); return np.clip(far(g > 0.5) - by * U + 0.5, 0, 1).astype(np.float32)[m:-m, m:-m]
def moved(a, x, y): return np.roll(a, (round(y * U), round(x * U)), (0, 1))
def union(*n): return np.max([L[k][..., 3] for k in n], 0)

def gear(s):
    for name, line in (("katana", 4), ("scroll", 4.5)):
        a = L[name][..., 3]; s.lay(INK, grown(a, line)); s.lay(L[name][..., :3], a)
        # The words throw their shadow on everything behind them
    shade = blur(moved(plate(), 3, 9), 6 * U) * 0.6 * (s.a > 0.5); s.lay(rgb("#1a0b22"), shade); return s
def plate():
    """The dark ground of the letters, without holes, so that they can be read in front of anything."""
    p = np.maximum(grown(closed(union("top", "low", "ring"), 30), 9), grown(union("bell"), 6)); return np.maximum(p, binary_fill_holes(p > 0.5))
def glint(s, x, y, r):
    """A spark of light with four points."""
    yy, xx = np.mgrid[0:H, 0:W] / U; d = (np.abs(xx - x) / r) ** 0.5 + (np.abs(yy - y) / r) ** 0.5; s.lay(np.ones(3, np.float32), np.clip((1 - d) * r * 0.5 * U + 0.5, 0, 1)); return s
def words(s):
    s.lay(INK, plate())
    for name, line in (("ring", 3), ("low", 5), ("top", 5), ("star", 5), ("bell", 3.5)):
        a = L[name][..., 3]
        if line: s.lay(INK, grown(a, line))
        s.lay(L[name][..., :3], a)
    return glint(s, 356, 246, 15)
def banner(s):
    # No slivers of the background between the words and the cloth
    p = closed(np.maximum(plate(), L["banner"][..., 3]), 12); s.lay(INK, np.maximum(p, binary_fill_holes(p > 0.5)) * (1 - plate()))
    for name in ("tails", "banner"): a = L[name][..., 3]; s.lay(INK, grown(a, 5)); s.lay(L[name][..., :3], a)
    a = L["line"][..., 3]; s.lay(rgb("#7a1426"), moved(a, 1.4, 1.8)); s.lay(L["line"][..., :3], a); return s

def icon(size, wide=1.09, left=0.42, top=0.19, layers=False):
    """The square for the home screen: both words in front of a full moon. Phones round its corners themselves."""
    rng, k = np.random.default_rng(5), size / 512; yy, xx = np.mgrid[0:size, 0:size] / k; t = (yy / 512)[..., None]; cloud = lambda n, sx, sy: blur(rng.random((size, size)).astype(np.float32), (sy * k, sx * k)) if n else None
    sky = rgb("#1b1140") * (1 - t) + rgb("#7a2456") * t; d = np.hypot(xx - 258, yy - 214); glow = np.exp(-np.maximum(d - 190, 0) / 70)[..., None] * 0.62; sky = sky * (1 - glow) + rgb("#ff8a52") * glow
    moon = np.clip((204 - d) * k + 0.5, 0, 1)[..., None]; face = rgb("#fff2c4") * (1 - t) + rgb("#ffb25a") * t; sky = sky * (1 - moon) + face * moon
    for seed, tone, high in ((1, "#ffdf9a", 0.5), (2, "#34174e", 0.9)):
        # Long clouds, laid on with a flat brush
        n = cloud(1, 46, 7); n = (n - n.min()) / (n.max() - n.min()); a = np.clip((n - (0.66 if seed == 1 else 0.58)) * 40, 0, 1) * high * (np.clip((yy - 330) / 60, 0, 1) if seed == 2 else moon[..., 0]); sky = sky * (1 - a[..., None]) + rgb(tone) * a[..., None]
    for _ in range(46):
        x, y, r, turn = rng.uniform(0, 512), rng.uniform(0, 512), rng.uniform(1.2, 4.2), rng.uniform(-1.1, -0.5); u, v = (xx - x) * np.cos(turn) + (yy - y) * np.sin(turn), -(xx - x) * np.sin(turn) + (yy - y) * np.cos(turn); e = np.hypot(u / 2.4, v); a = np.clip((r - e) * k, 0, 1) + 0.35 * np.exp(-((e / (r * 2.6)) ** 2)); a = np.clip(a, 0, 1)[..., None]; sky = sky * (1 - a) + rgb("#ffb347" if rng.random() < 0.7 else "#ff6a3a") * a
    back = Image.fromarray((sky.clip(0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA"); im = words(gear(Sheet())).picture(); wide = round(size * wide); im = im.resize((wide, round(wide * H / W)), Image.LANCZOS)
    dark = Image.fromarray((blur(np.asarray(im)[..., 3] / 255.0, 9 * k) * 150).astype(np.uint8), "L"); at = (round((size - wide) * left), round(size * top) if top else (size - im.height) // 2); night = Image.new("RGBA", im.size, (20, 8, 30, 0)); night.putalpha(dark)
    front = Image.new("RGBA", back.size); front.paste(night, (at[0], at[1] + round(9 * k))); layer = Image.new("RGBA", back.size); layer.paste(im, at); front.alpha_composite(layer)
    if layers: return back.convert("RGB"), front
    back.alpha_composite(front); return back.convert("RGB")

def save(im, name, **how):
    path = os.path.join(OUT, name); im.save(path, **how); print(name, im.size, round(os.path.getsize(path) / 1000), "KB")
def sized(im, wide): return im.resize((wide, round(wide * im.height / im.width)), Image.LANCZOS)
os.makedirs(OUT, exist_ok=True); full, short = banner(words(gear(Sheet()))).picture(), words(gear(Sheet())).picture()
# The full logo in two formats: the first is smaller, the second is for older phones
save(sized(full, 1128), "logo.avif", quality=58, speed=2); save(sized(full, 1128), "logo.webp", quality=70, method=6); save(sized(short, 420), "name.webp", quality=78, method=6)
big = icon(1024); save(big, "app-icon-1024.png", optimize=True); save(big.resize((180, 180), Image.LANCZOS), "app-icon.png", optimize=True)
back, front = icon(1024, 0.67, 0.5, None, True); save(back, "android-back.png", optimize=True); save(front, "android-front.png", optimize=True)
