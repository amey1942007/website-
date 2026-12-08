"""Planet frames, cut from the three reference sign images in scripts/art/.

  earth-ref.webp   mossy dirt slab, fence, beacon, amber lamps
  mars-ref.webp    lava rock, bolted brackets, capsule lamps, hazard stripe
  neptune-ref.png  ice slab, scrollwork, crystals, gems, sparkles

Per planet this script
  1. keys the gradient backdrop out of the reference,
  2. paints the baked lettering and status plate out of the slab with a block
     texture sampled from that slab (labels stay real text),
  3. cuts a 9-slice at three sizes (xl titles, lg panels, sm buttons). The four
     corners are the reference's own corners; every edge is one long tile with
     the reference's real edge at its centre and mirrored strips running out to
     both sides, used with border-image-repeat: repeat (centred, clipped), so
     the top gem, the side lamps and the like appear exactly once at any size,
  4. cuts glow overlays (lamps, beacon, lava, crystals, sparkles) with the same
     geometry; CSS fades them with opacity only,
  5. cuts the status plate (hazard plate, stripe, gold pill) as a small 9-slice,
  6. writes the slab fill tile, the lettering texture and planet-frames-gen.css.

Run: python3 scripts/gen-frames-v3.py
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "scripts/art"
OUT = ROOT / "public/frames3"
CSS = ROOT / "src/app/planet-frames-gen.css"

# Geometry is measured on a preview of the keyed reference that is `f` times
# smaller than the file; every number below is in preview pixels.
PLANETS = {
    "earth": dict(
        file="earth-ref.webp", f=1.483, thr=40,
        box=(135, 885, 170, 610), thick=(80, 80, 50, 80),
        cut=(400, 620, 255, 400),                    # xa, xb, ya, yb
        plain=(370, 398),                            # rows of the side edge without a lamp (small size)
        text=[(285, 222, 772, 445), (275, 450, 775, 572)], keep_green=True,
        slab=(225, 250, 830, 575),
        plate=dict(rect=(277, 455, 770, 568), cap=48, band=30, run=(450, 560), fill=(46, 33, 24)),
        ink=(285, 235, 770, 365),
        lamps=[(150, 280, 190, 345), (828, 280, 872, 345)], lamp_hue="amber",
        flick=[(695, 60, 805, 125)], flick_hue="red", avoid=[],
        scale=dict(xl=0.30, lg=0.19, sm=0.105),
    ),
    "mars": dict(
        file="mars-ref.webp", f=1.321, thr=40,
        box=(125, 1160, 105, 630), thick=(95, 90, 95, 90),
        cut=(360, 950, 262, 447),
        plain=(268, 290),
        text=[(300, 215, 1010, 520)], keep_green=False,
        slab=(215, 205, 1075, 520),
        plate=dict(rect=(280, 505, 1030, 605), cap=78, band=50, run=(480, 700), fill=(86, 28, 30)),
        ink=(320, 228, 990, 400),
        lamps=[(120, 290, 215, 410), (1065, 290, 1160, 410)], lamp_hue="amber",
        flick=[(120, 100, 1165, 620)], flick_hue="lava", avoid=[(340, 520, 975, 610), (120, 290, 215, 410), (1065, 290, 1160, 410)],
        scale=dict(xl=0.235, lg=0.15, sm=0.083),
    ),
    "neptune": dict(
        file="neptune-ref.png", f=1.369, thr=60,
        box=(70, 955, 100, 730), thick=(60, 55, 60, 55),
        cut=(215, 810, 240, 575),
        plain=(250, 320),
        text=[(170, 205, 860, 495), (165, 510, 860, 645)], keep_green=False,
        slab=(130, 150, 900, 680),
        plate=dict(rect=(168, 513, 856, 642), cap=62, band=26, run=(400, 600), fill=(18, 36, 86)),
        ink=(185, 215, 850, 390),
        lamps=[], lamp_hue=None,
        flick=[], flick_hue="spark", avoid=[],
        scale=dict(xl=0.225, lg=0.145, sm=0.081),
    ),
}
EDGE = dict(xl=(760, 460), lg=(1100, 700), sm=(820, 260))   # long tile (h, v) in output px
BLOCK = 4  # slab fill block in output px


def key(path, thr):
    a = np.array(Image.open(path).convert("RGB")).astype(int)
    H, W, _ = a.shape
    bg = np.median(np.concatenate([a[:, :40], a[:, -40:]], 1), axis=1)
    near = np.abs(a - bg[:, None, :]).sum(2) <= thr
    seen = np.zeros_like(near)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if near[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if near[y, x] and not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and near[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    return np.dstack([a.astype(np.uint8), alpha])


def slab_field(h, w, block, palette, seed):
    """Blotchy block texture drawn from the slab's own colours."""
    rng = np.random.default_rng(seed)
    gh, gw = -(-h // block), -(-w // block)
    n = rng.random((gh, gw))
    for _ in range(2):
        n = (n + np.roll(n, 1, 0) + np.roll(n, -1, 0) + np.roll(n, 1, 1) + np.roll(n, -1, 1)) / 5
    n = n.argsort(None).argsort(None).reshape(n.shape) / (n.size - 1)
    idx = np.minimum((n * len(palette)).astype(int), len(palette) - 1)
    jit = rng.integers(-1, 2, idx.shape)
    idx = np.clip(idx + jit * max(1, len(palette) // 12), 0, len(palette) - 1)
    g = palette[idx]
    return np.kron(g, np.ones((block, block, 1), np.uint8))[:h, :w]


def slab_palette(img, g):
    f = g["f"]
    x0, y0, x1, y1 = [int(v * f) for v in g["slab"]]
    reg = img[y0:y1, x0:x1, :3].astype(int).copy()
    ok = np.ones(reg.shape[:2], bool)
    for tx0, ty0, tx1, ty1 in g["text"]:
        ok[max(0, int(ty0 * f) - y0 - 12):int(ty1 * f) - y0 + 12, max(0, int(tx0 * f) - x0 - 12):int(tx1 * f) - x0 + 12] = False
    px = reg[ok]
    med = np.median(px, 0)
    px = px[(np.abs(px - med).sum(1) < 75) & ~((px[:, 1] > px[:, 0] + 8) & (px[:, 1] > px[:, 2] + 8) & (med[1] < med[0] + 8))]
    lum = px @ np.array([0.3, 0.59, 0.11])
    px = px[np.argsort(lum)]
    take = np.linspace(0, len(px) - 1, 48).astype(int)
    return np.clip(med + (px[take] - med) * 0.85, 0, 255).astype(np.uint8)


def erase_text(k, g, palette):
    f = g["f"]
    k = k.copy()
    H, W = k.shape[:2]
    fill = slab_field(H, W, 7, palette, 3)
    rgb = k[..., :3].astype(int)
    for i, (x0, y0, x1, y1) in enumerate(g["text"]):
        x0, y0, x1, y1 = int(x0 * f), int(y0 * f), int(x1 * f), int(y1 * f)
        m = np.zeros((H, W), bool)
        m[y0:y1, x0:x1] = True
        if g["keep_green"]:
            green = (rgb[..., 1] > rgb[..., 0] + 18) & (rgb[..., 1] > rgb[..., 2] + 18)
            m &= ~green
        k[..., :3] = np.where(m[..., None], fill, k[..., :3])
    return k


def punch(k, g, palette):
    """Slab pixels inside the frame become transparent so CSS can lay the slab
    texture under them; frame art, lettering outlines and vines stay."""
    f = g["f"]
    x0, y0, x1, y1 = [int(v * f) for v in g["slab"]]
    rgb = k[..., :3].astype(int)
    med = np.median(palette.astype(int), 0)
    d = np.abs(rgb - med).sum(2)
    hole = np.zeros(d.shape, bool)
    hole[y0:y1, x0:x1] = d[y0:y1, x0:x1] < 64
    green = (rgb[..., 1] > rgb[..., 0] + 18) & (rgb[..., 1] > rgb[..., 2] + 18)
    if g["keep_green"]:
        hole &= ~green
    # only a clear run of slab counts, not single pixels of texture
    h2 = hole.copy()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        h2 &= np.roll(hole, (dy, dx), (0, 1))
    k = k.copy()
    k[..., 3] = np.where(h2, 0, k[..., 3])
    return k


def box_blur(a, r):
    im = Image.fromarray((a * 255).astype(np.uint8))
    return np.array(im.filter(ImageFilter.GaussianBlur(r))).astype(float) / 255


def label(mask):
    H, W = mask.shape
    lab = np.zeros((H, W), int); n = 0; comps = []
    for y, x in zip(*np.where(mask)):
        if lab[y, x]:
            continue
        n += 1; lab[y, x] = n; q = deque([(y, x)]); pts = [(y, x)]
        while q:
            cy, cx = q.popleft()
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n; q.append((ny, nx)); pts.append((ny, nx))
        comps.append(pts)
    return comps


def overlays(k, g):
    """Returns (base, pulse, flick): the frame with glowing parts dimmed, and two
    RGBA layers of the same size holding the bright version of those parts plus a
    soft halo. CSS fades the layers over the base."""
    f = g["f"]
    H, W = k.shape[:2]
    rgb = k[..., :3].astype(int)
    r, gg, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    a = k[..., 3] > 0

    def in_rects(rects):
        m = np.zeros((H, W), bool)
        for x0, y0, x1, y1 in rects:
            m[int(y0 * f):int(y1 * f), int(x0 * f):int(x1 * f)] = True
        return m

    avoid = in_rects(g["avoid"]) if g["avoid"] else np.zeros((H, W), bool)
    amber = (r > 190) & (gg > 100) & (b < 120) & (r - b > 110)
    red = (r > 170) & (gg < 140) & (b < 130) & (r - gg > 60)
    lava = (r > 215) & (gg > 100) & (b < 90) & (r - b > 140)
    pulse = np.zeros((H, W), bool); flick = np.zeros((H, W), bool)
    halo_p = (255, 205, 110); halo_f = (255, 90, 60)
    if g["lamp_hue"] == "amber":
        pulse = amber & in_rects(g["lamps"])
    if g["flick_hue"] == "red":
        flick = (red | amber) & in_rects(g["flick"])
    elif g["flick_hue"] == "lava":
        flick = lava & in_rects(g["flick"]) & ~avoid
        halo_f = (255, 150, 40)
    elif g["flick_hue"] == "spark":
        bright = (b > 200) & (gg > 170) & (r > 120) & a
        x0, x1, y0, y1 = g["box"]
        comps = label(bright)
        pm = np.zeros((H, W), bool); fm = np.zeros((H, W), bool)
        for i, pts in enumerate(comps):
            ys = [p[0] for p in pts]; xs = [p[1] for p in pts]
            cx, cy = np.mean(xs) / f, np.mean(ys) / f
            outside = not (x0 + 30 < cx < x1 - 30 and y0 + 30 < cy < y1 - 30)
            if len(pts) < 700 and outside:
                tgt = fm if i % 2 else pm
            elif len(pts) >= 40 and not (g["text"][0][0] < cx < g["text"][0][2] and g["text"][0][1] < cy < g["text"][1][3]):
                tgt = pm
            else:
                continue
            for y, x in pts:
                tgt[y, x] = True
        pulse, flick = pm, fm
        halo_p = (150, 230, 255); halo_f = (200, 245, 255)
    base = k.copy()
    layers = []
    for m, hue, boost in ((pulse, halo_p, 1.0), (flick, halo_f, 1.0)):
        o = np.zeros((H, W, 4), np.uint8)
        if m.any():
            bright = np.clip(rgb * 1.22 + 42, 0, 255)
            if g["flick_hue"] == "spark":
                bright = np.clip(rgb * 1.1 + 70, 0, 255)
            halo = box_blur(m.astype(float), 9) * 0.55
            halo = np.where(m, 0, halo)
            o[..., :3] = np.where(m[..., None], bright, np.array(hue)).astype(np.uint8)
            o[..., 3] = np.where(m, 255, (halo * 255).astype(np.uint8))
            # the base frame carries the dimmed version of the glowing parts
            base[..., :3] = np.where(m[..., None], np.clip(rgb * 0.74, 0, 255), base[..., :3]).astype(np.uint8)
        layers.append(o)
    return base, layers[0], layers[1]


def scale_img(arr, s):
    im = Image.fromarray(arr, "RGBA").convert("RGBa")
    w, h = max(1, round(arr.shape[1] * s)), max(1, round(arr.shape[0] * s))
    return np.array(im.resize((w, h), Image.BOX).convert("RGBA"))


def ext(strip, length, axis, flip_first):
    """Mirrored strips out to `length` px on one side. strip is the reference
    edge's end (axis 1 = columns), laid so its inner end touches the real edge."""
    n = strip.shape[axis]
    out = []; total = 0; flip = flip_first
    while total < length:
        out.append(np.flip(strip, axis) if flip else strip)
        flip = not flip; total += n
    return out


def build(img, g, s, size, plain_sides=False, bb=None):
    f = g["f"]
    xa, xb, ya, yb = [round(v * f * s) for v in g["cut"]]
    if bb is None:
        ys, xs = np.where(img[..., 3] > 0)
        bb = (xs.min(), xs.max() + 1, ys.min(), ys.max() + 1)
    bx0, bx1, by0, by1 = bb
    sc = scale_img(img, s)
    bx0, bx1, by0, by1 = [round(v * s) for v in (bx0, bx1, by0, by1)]
    cl, cr, ct, cb = xa - bx0, bx1 - xb, ya - by0, by1 - yb
    Eh, Ev = EDGE[size]
    W, H = cl + Eh + cr, ct + Ev + cb
    out = np.zeros((H, W, 4), np.uint8)

    def put(dst_x, dst_y, a):
        h, w = a.shape[:2]
        out[dst_y:dst_y + h, dst_x:dst_x + w] = a

    put(0, 0, sc[by0:ya, bx0:xa]); put(W - cr, 0, sc[by0:ya, xb:bx1])
    put(0, H - cb, sc[yb:by1, bx0:xa]); put(W - cr, H - cb, sc[yb:by1, xb:bx1])

    def hedge(rows):
        real = sc[rows[0]:rows[1], xa:xb]
        n = real.shape[1]
        pad = max(0, (Eh - n) // 2)
        sw = max(6, n // 4)
        left = np.concatenate(ext(real[:, :sw], pad + sw, 1, True)[::-1], 1)[:, -pad:] if pad else real[:, :0]
        right = np.concatenate(ext(real[:, -sw:], Eh - n - pad + sw, 1, True), 1)[:, :Eh - n - pad]
        # right strips start flipped so their inner column equals the real edge's last column
        row = np.concatenate([left, real, right], 1)
        return row[:, :Eh]

    def vedge(cols, plain):
        if plain:
            p0, p1 = [round(v * f * s) for v in g["plain"]]
            real = sc[p0:p1, cols[0]:cols[1]]
            n = real.shape[0]
            sh = max(4, n)
            up = np.concatenate(ext(real, Ev // 2 + sh, 0, True)[::-1], 0)[-(Ev // 2):]
            down = np.concatenate(ext(real, Ev - Ev // 2 + sh, 0, True), 0)[:Ev - Ev // 2]
            return np.concatenate([up, down], 0)[:Ev]
        real = sc[ya:yb, cols[0]:cols[1]]
        n = real.shape[0]
        pad = max(0, (Ev - n) // 2)
        sh = max(6, n // 4)
        up = np.concatenate(ext(real[:sh], pad + sh, 0, True)[::-1], 0)[-pad:] if pad else real[:0]
        down = np.concatenate(ext(real[-sh:], Ev - n - pad + sh, 0, True), 0)[:Ev - n - pad]
        return np.concatenate([up, real, down], 0)[:Ev]

    put(cl, 0, hedge((by0, ya)))
    put(cl, H - cb, hedge((yb, by1)))
    put(0, ct, vedge((bx0, xa), plain_sides))
    put(W - cr, ct, vedge((xb, bx1), plain_sides))
    bxl, bxr, byt, byb = [round(v * f * s) for v in (g["box"][0], g["box"][1], g["box"][2], g["box"][3])]
    outs = (round(byt - by0) if False else byt - by0, bx1 - bxr, by1 - byb, bxl - bx0)
    th = g["thick"]
    bw = tuple(max(2, round(v * f * s * 0.62)) for v in th)  # (t, r, b, l)
    return out, dict(slice=(ct, cr, cb, cl), out=outs, bw=bw, mw=bxr - bxl, mh=byb - byt, W=W, H=H)


def save(arr, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(arr, "RGBA").save(path, "WEBP", lossless=True, quality=100, method=6)


def slab_tile(palette, path, seed):
    h = 64
    t = slab_field(h, h, 1, palette, seed)  # one cell per block
    t = np.kron(t, np.ones((BLOCK, BLOCK, 1), np.uint8))
    full = t  # the field wraps, so the tile repeats without seams
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(full, "RGB").save(path, "WEBP", lossless=True, method=6)
    return full.shape[0]


def ink_tile(raw, g, path):
    x0, y0, x1, y1 = [int(v * g["f"]) for v in g["ink"]]
    r = raw[y0:y1, x0:x1, :3].astype(int)
    lum = r @ np.array([0.3, 0.59, 0.11])
    fill = lum > np.percentile(lum, 72)
    rows = np.where(fill.sum(1) > 6)[0]
    top, bot = rows.min(), rows.max() + 1
    rng = np.random.default_rng(7)
    TW, TH = 60, 48
    tile = np.zeros((TH, TW, 3), np.uint8)
    for ty in range(0, TH, 3):
        sy = top + int((ty + 1.5) / TH * (bot - top))
        band = r[max(top, sy - 3):sy + 4][fill[max(top, sy - 3):sy + 4]]
        if not len(band):
            band = r[fill]
        for tx in range(0, TW, 3):
            tile[ty:ty + 3, tx:tx + 3] = band[rng.integers(len(band))]
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(tile, "RGB").save(path, "WEBP", lossless=True, method=6)
    return tuple(int(v) for v in np.median(r[fill], 0))


def plate(k, g, s, path):
    """Status plate: a small 9-slice cut from the reference plate with the lettering
    replaced by flat slab colour."""
    f = g["f"]; p = g["plate"]
    x0, y0, x1, y1 = [int(v * f) for v in p["rect"]]
    cap, band = int(p["cap"] * f), int(p["band"] * f)
    sub = k[y0:y1, x0:x1].copy()
    rw0, rw1 = [int(v * f) - x0 for v in p["run"]]
    fill = np.array(p["fill"] + (255,), np.uint8)
    sc = lambda a: scale_img(np.ascontiguousarray(a), s)
    h, w = sub.shape[:2]
    mid = np.broadcast_to(fill, (h - 2 * band, rw1 - rw0, 4)).copy()
    parts = {
        "tl": sub[:band, :cap], "tr": sub[:band, w - cap:], "bl": sub[h - band:, :cap], "br": sub[h - band:, w - cap:],
        "t": sub[:band, rw0:rw1], "b": sub[h - band:, rw0:rw1],
        "l": sub[band:band + 24, :cap], "r": sub[band:band + 24, w - cap:], "m": mid,
    }
    P = {n: sc(a) for n, a in parts.items()}
    # side strips: keep the cap's own border column, then flat fill
    for n in ("l", "r"):
        a = P[n].copy()
        P[n] = a
    ct, cl, cr, cb = P["tl"].shape[0], P["tl"].shape[1], P["tr"].shape[1], P["bl"].shape[0]
    rw = P["t"].shape[1]
    sh = min(P["l"].shape[0], P["r"].shape[0])
    W = cl + 2 * rw + cr; H = ct + 2 * sh + cb
    out = np.zeros((H, W, 4), np.uint8)
    out[:ct, :cl] = P["tl"]; out[:ct, W - cr:] = P["tr"]; out[H - cb:, :cl] = P["bl"]; out[H - cb:, W - cr:] = P["br"]
    out[:ct, cl:cl + rw] = P["t"]; out[:ct, cl + rw:cl + 2 * rw] = P["t"][:, ::-1]
    out[H - cb:, cl:cl + rw] = P["b"]; out[H - cb:, cl + rw:cl + 2 * rw] = P["b"][:, ::-1]
    for xx, key_, wd in ((0, "l", cl), (W - cr, "r", cr)):
        a = P[key_][:sh, :wd]
        out[ct:ct + sh, xx:xx + a.shape[1]] = a
        out[ct + sh:ct + 2 * sh, xx:xx + a.shape[1]] = a[::-1]
    c = np.broadcast_to(fill, (2 * sh, 2 * rw, 4))
    out[ct:ct + 2 * sh, cl:cl + 2 * rw] = c
    save(out, path)
    return dict(slice=(ct, cr, cb, cl), W=W, H=H)


def main():
    css = ["/* Generated by scripts/gen-frames-v3.py. Do not edit. */"]
    for name, g in PLANETS.items():
        f = g["f"]
        raw = key(ART / g["file"], g["thr"])
        pal = slab_palette(raw, g)
        clean = erase_text(raw, g, pal)
        base, pulse, flick = overlays(punch(clean, g, pal), g)
        slab_tile(pal, OUT / name / "slab.webp", 11)
        ink = ink_tile(raw, g, OUT / name / "ink.webp")
        blk = [f'[data-world="{name}"]' + (", :root" if name == "earth" else "") + " {"]
        blk.append(f'  --pf-slab-tex: url("/frames3/{name}/slab.webp");')
        blk.append(f'  --pf-ink-tex: url("/frames3/{name}/ink.webp");')
        blk.append("  --pf-ink-rgb: %d, %d, %d;" % ink)
        for size, s in g["scale"].items():
            arr, m = build(base, g, s, size, plain_sides=(size == "sm"))
            bb = (lambda ys, xs: (xs.min(), xs.max() + 1, ys.min(), ys.max() + 1))(*np.where(base[..., 3] > 0))
            save(arr, OUT / name / f"{size}.webp")
            blk.append(f'  --pf-{size}: url("/frames3/{name}/{size}.webp");')
            if size != "sm":
                for tag, layer in (("pulse", pulse), ("flick", flick)):
                    la, _ = build(layer, g, s, size, bb=bb)
                    save(la, OUT / name / f"{size}-{tag}.webp")
                    blk.append(f'  --pf-{size}-{tag}: url("/frames3/{name}/{size}-{tag}.webp");')
            t, r, b, l = m["slice"]
            blk.append(f"  --pf-{size}-slice: {t} {r} {b} {l};")
            blk.append(f"  --pf-{size}-iw: {t}px {r}px {b}px {l}px;")
            blk.append(f"  --pf-{size}-out: {m['out'][0]}px {m['out'][1]}px {m['out'][2]}px {m['out'][3]}px;")
            bt, br, bb, bl = m["bw"]
            blk.append(f"  --pf-{size}-bw: {bt}px {br}px {bb}px {bl}px;")
            blk.append(f"  --pf-{size}-bt: {bt}px; --pf-{size}-br: {br}px; --pf-{size}-bb: {bb}px; --pf-{size}-bl: {bl}px;")
            blk.append(f"  --pf-{size}-ot: {m['out'][0]}px; --pf-{size}-ol: {m['out'][3]}px;")
            blk.append(f"  --pf-{size}-mw: {m['mw']}px; --pf-{size}-mh: {m['mh']}px;")
            print(name, size, "sprite", m["W"], "x", m["H"], "slice", m["slice"], "out", m["out"], "bw", m["bw"])
        pm = plate(clean, g, {"earth": 0.13, "mars": 0.17, "neptune": 0.13}[name], OUT / name / "plate.webp")
        t, r, b, l = pm["slice"]
        blk.append(f'  --pf-plate: url("/frames3/{name}/plate.webp");')
        blk.append(f"  --pf-plate-slice: {t} {r} {b} {l};")
        blk.append(f"  --pf-plate-iw: {t}px {r}px {b}px {l}px;")
        blk.append("}")
        css.extend(blk)
        # debug previews
        Image.fromarray(clean, "RGBA").save(f"/workspace/recruit-previews/earth-mars-signs/work/clean-{name}.png")
    CSS.write_text("\n".join(css) + "\n")


if __name__ == "__main__":
    main()
