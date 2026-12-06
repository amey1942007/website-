"""Planet sign frames, cut from the hand-drawn reference animation.

Source: scripts/art/planet-signs.gif (720x237, 9 frames at 180 ms). Frames 0-2
are the Earth sign, 3-5 Mars, 6-8 Neptune; each planet's three frames are its
"boil" loop. For every planet this script:

  1. keys out the near-black background,
  2. paints the baked planet name out of the slab (labels stay real text),
  3. cuts a 9-slice source per frame: corners as drawn, edges and centre
     made seamless by pairing each run with its mirror image,
  4. writes it at two sizes: lg (1/2 scale, signs and panels) and sm
     (1/3 scale, side growth trimmed, buttons and cards),
  5. writes src/app/planet-frames-gen.css with the slice geometry.

Run: python3 scripts/gen-frames-v2.py [--out-scale-1 DIR]
"""
import sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
GIF = ROOT / "scripts/art/planet-signs.gif"
OUT = ROOT / "public/frames2"
CSS = ROOT / "src/app/planet-frames-gen.css"
BG = np.array([[15, 14, 22], [13, 12, 20]])

# Geometry in reference pixels. mid = column the sign is split at; sm_lr =
# corner cut lines for the small size; box = outer edge
# of the stone (x0, x1, y0, y1); slab = inner slab edge; sm = x-range kept for
# the small size; text = baked lettering rect; band = clean slab rows used to
# repaint it.
PLANETS = {
    "earth": dict(frames=(0, 1, 2), mid=392, sm_lr=(250, 535), box=(193, 612, 54, 199),
                  slab=(230, 592, 86, 175), sm=(190, 618), text=(266, 524, 92, 157), band=(155, 166)),
    "mars": dict(frames=(3, 4, 5), mid=392, sm_lr=(265, 515), split=118, box=(160, 625, 48, 190),
                 slab=(215, 572, 76, 165), sm=(150, 640), text=(284, 494, 86, 146), band=(146, 160)),
    "neptune": dict(frames=(6, 7, 8), mid=380, sm_lr=(255, 495), box=(170, 615, 52, 200),
                    slab=(202, 588, 88, 168), sm=(160, 625), text=(204, 566, 90, 154), band=(154, 166)),
}
SIZES = {"xl": 1.0, "lg": 1 / 2, "sm": 1 / 3}  # xl: planet titles at the reference's own size



def load_frames():
    im = Image.open(GIF)
    out = []
    for i in range(im.n_frames):
        im.seek(i)
        out.append(np.array(im.convert("RGB")).astype(int))
    return out


def key(a):
    d = np.min([np.abs(a - c).sum(2) for c in BG], axis=0)
    near = d <= 9
    H, W = near.shape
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
    alpha = np.where(seen | (d <= 3), 0, 255)
    return np.dstack([a, alpha]).astype(np.uint8)


def strip_text(a, g):
    a = a.copy()
    x0, x1, y0, y1 = g["text"]; b0, b1 = g["band"]
    band = a[b0:b1, x0:x1].copy(); h = b1 - b0
    rgb = band[..., :3].astype(int)
    med = np.median(rgb, axis=1, keepdims=True)
    odd = np.abs(rgb - med).sum(2) > 60
    for _ in range(2):
        odd = odd | np.roll(odd, 1, 1) | np.roll(odd, -1, 1)
    band[..., :3] = np.where(odd[..., None], np.broadcast_to(med, rgb.shape), rgb).astype(np.uint8)
    tile = np.concatenate([band[::-1], band], 0)
    for y in range(y0, y1):
        a[y, x0:x1] = tile[(y1 - 1 - y) % (2 * h)]
    return a


def resize(arr, w, h):
    im = Image.fromarray(arr, "RGBA").convert("RGBa")
    return np.array(im.resize((max(1, w), max(1, h)), Image.BOX).convert("RGBA"))


def split_row(keyed, g, bbox):
    """Row to split the sign at: where the least corner growth crosses the
    sides, so stretching a panel cuts through as little art as possible."""
    st = np.stack([k[..., 3] > 0 for k in keyed]).any(0)
    bx0, bx1, by0, by1 = g["box"]
    sy0, sy1 = g["slab"][2], g["slab"][3]
    best = None
    if "split" in g:
        return g["split"]
    for y in range(sy0 + 25, sy1 - 10):
        c = st[y, :bx0].sum() + st[y, bx1:].sum()
        if best is None or c < best[0]:
            best = (c, y)
    return best[1]


def fit_cols(keyed, g, bbox, L, R):
    """For the small size: nudge L/R so column L matches column R (the mirrored
    edge tiles end on L, so that is the seam the right corner sits against)."""
    st = np.stack([k.astype(int) for k in keyed])
    y0, y1 = bbox[2], bbox[3]
    return min(((np.abs(st[:, y0:y1, l] - st[:, y0:y1, r]).mean(), l, r)
                for l in range(L - 6, L + 7) for r in range(R - 10, R + 11)))[1:]


def side_tile(a, g, bbox, w, x_box, S, h, M, side):
    """A side run made from the top ledge turned on its side, for panels taller
    than the sign; the slab continues behind it."""
    by0 = bbox[2]
    sy0 = g["slab"][2]
    band = a[by0:sy0, M:M + h]                     # top ledge, growth side up
    lip = g["box"][2] - by0                        # rows of growth above the stone
    rot = np.rot90(band, 1 if side == "l" else -1)
    rw = rot.shape[1]
    x = x_box - lip if side == "l" else x_box + lip - rw
    out = np.zeros((h, w, 4), np.uint8)
    run = a[S:S + h, M - 90:M + 90]               # plain slab from the middle
    slab = np.concatenate([run, run[:, ::-1]] * (w // (2 * run.shape[1]) + 1), 1)[:, :w]
    mid = x + rw // 2
    if side == "l":
        out[:, max(0, mid):] = slab[:, max(0, mid):]
    else:
        out[:, :max(0, mid)] = slab[:, :max(0, mid)]
    x0, x1 = max(0, x), min(w, x + rw)
    piece = rot[:, x0 - x:x1 - x]
    out[:, x0:x1] = np.where(piece[..., 3:4] > 0, piece, out[:, x0:x1])
    return out


def nine(a, g, bbox, cx, s, M, S, cols_lr=None, seg=(100, 24)):
    """Return the scaled 9-slice source and its slice sizes (t, r, b, l).

    lg: the sign is split once at column M and row S, so at its own size the
    frame is the reference unchanged; extra width/height repeats a run taken
    from M / S (mirrored, so it tiles without seams)."""
    cx0, cx1 = cx
    _, _, by0, by1 = bbox
    bx0, bx1 = g["box"][0], g["box"][1]
    L, R = cols_lr if cols_lr else (M, M)
    wseg, hseg = seg
    cols = [(cx0, L), (L, L + wseg), (R, cx1)]
    rows = [(by0, S), (S, S + hseg), (S, by1)]
    sw = [round((c1 - c0) * s) for c0, c1 in cols]
    sh = [round((r1 - r0) * s) for r0, r1 in rows]
    W = sw[0] + 2 * sw[1] + sw[2]
    H = sh[0] + 2 * sh[1] + sh[2]
    out = np.zeros((H, W, 4), np.uint8)
    ys = [0, sh[0], sh[0] + 2 * sh[1]]
    xs = [0, sw[0], sw[0] + 2 * sw[1]]
    for ri, (r0, r1) in enumerate(rows):
        for ci, (c0, c1) in enumerate(cols):
            if ri == 1 and ci == 0:
                src = side_tile(a, g, bbox, L - cx0, bx0 - cx0, S, hseg, L, "l")
            elif ri == 1 and ci == 2:
                src = side_tile(a, g, bbox, cx1 - R, bx1 - R, S, hseg, L, "r")
            else:
                src = a[r0:r1, c0:c1]
            p = resize(np.ascontiguousarray(src), sw[ci], sh[ri])
            if ci == 1:
                p = np.concatenate([p, p[:, ::-1]], 1)
            if ri == 1:
                p = np.concatenate([p, p[::-1]], 0)
            out[ys[ri]:ys[ri] + p.shape[0], xs[ci]:xs[ci] + p.shape[1]] = p
    return out, (sh[0], sw[2], sh[2], sw[0])


INK = [(236, 217, 189), (246, 220, 182), (134, 217, 246)]  # earth, mars, neptune letter fill


def ink_tile(raw, g, path):
    """The sign lettering's own stone texture: a 3px-block tile drawn from the
    reference letters' colours, row by row, so the label keeps the cream body,
    the bright top edge and the warm lower half (used with background-clip: text)."""
    x0, x1, y0, y1 = g["text"]
    r = raw[y0:y1, x0:x1]
    ink = np.array(INK[g["frames"][0] // 3])
    fill = np.abs(r - ink).sum(-1) < 110            # letter body, not rim or slab
    rows = np.where(fill.any(1))[0]
    top, bot = rows.min(), rows.max() + 1
    rng = np.random.default_rng(7)
    TW, TH = 60, 48
    tile = np.zeros((TH, TW, 4), np.uint8)
    for ty in range(0, TH, 3):
        sy = top + int((ty + 1.5) / TH * (bot - top))
        band = r[max(top, sy - 1):sy + 2][fill[max(top, sy - 1):sy + 2]]
        for tx in range(0, TW, 3):
            tile[ty:ty + 3, tx:tx + 3, :3] = band[rng.integers(len(band))]
            tile[ty:ty + 3, tx:tx + 3, 3] = 255
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(tile, "RGBA").convert("RGB").save(path, "WEBP", lossless=True, method=6)


def save(arr, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    # 256-colour palette (the reference GIF has ~120), then lossless WebP
    im = Image.fromarray(arr, "RGBA").quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    im.convert("RGBA").save(path, "WEBP", lossless=True, quality=100, method=6)


def main():
    frames = load_frames()
    css = ["/* Generated by scripts/gen-frames-v2.py. Do not edit. */"]
    scale1 = None
    if "--out-scale-1" in sys.argv:
        scale1 = Path(sys.argv[sys.argv.index("--out-scale-1") + 1])
    for name, g in PLANETS.items():
        keyed = [strip_text(key(frames[i]), g) for i in g["frames"]]
        if not scale1:
            ink_tile(frames[g["frames"][0]], g, OUT / name / "ink.webp")
        al = np.any([k[..., 3] > 0 for k in keyed], axis=0)
        ys, xs = np.where(al)
        bbox = (xs.min(), xs.max() + 1, ys.min(), ys.max() + 1)
        S = split_row(keyed, g, bbox)
        M = g["mid"]
        lr = fit_cols(keyed, g, bbox, *g["sm_lr"])
        print(name, "split row", S, "small cols", lr)
        bx0, bx1, by0, by1 = g["box"]
        sx0, sx1, sy0, sy1 = g["slab"]
        sizes = dict(SIZES)
        if scale1:
            sizes = {"xl": 1.0}
        block = [f'[data-world="{name}"]' + (", :root" if name == "earth" else "") + " {"]
        block.append(f'  --pf-ink-tex: url("/frames2/{name}/ink.webp");')
        for size, s in sizes.items():
            cx = (bbox[0], bbox[1]) if size != "sm" else g["sm"]
            slices = None
            for k, a in enumerate(keyed):
                if size == "sm":
                    src, slices = nine(a, g, bbox, cx, s, M, S, lr, (66, 24))
                else:
                    src, slices = nine(a, g, bbox, cx, s, M, S)
                path = (scale1 or OUT) / name / f"{size}-{k}.webp"
                save(src, path)
                base = "/__pf/xl" if scale1 else "/frames2"
                block.append(f'  --pf-{size}-{k}: url("{base}/{name}/{size}-{k}.webp");')
            t, r, b, l = slices
            out = (round((by0 - bbox[2]) * s), round((cx[1] - bx1) * s), round((bbox[3] - by1) * s), round((bx0 - cx[0]) * s))
            # symmetric insets keep the label centred on the stone box, as on the reference
            v = round(((sy0 - by0) + (by1 - sy1)) / 2 * s); h = round(((sx0 - bx0) + (bx1 - sx1)) / 2 * s)
            bw = (v, h, v, h)
            block.append(f"  --pf-{size}-slice: {t} {r} {b} {l} fill;")
            block.append(f"  --pf-{size}-iw: {t}px {r}px {b}px {l}px;")
            block.append(f"  --pf-{size}-out: {out[0]}px {out[1]}px {out[2]}px {out[3]}px;")
            block.append(f"  --pf-{size}-bw: {bw[0]}px {bw[1]}px {bw[2]}px {bw[3]}px;")
            block.append(f"  --pf-{size}-ot: {out[0]}px; --pf-{size}-ol: {out[3]}px;")
            # the sign's own size: smaller boxes would squeeze the corner art
            block.append(f"  --pf-{size}-mw: {round((bx1 - bx0) * s)}px; --pf-{size}-mh: {round((by1 - by0) * s)}px;")
        block.append("}")
        css.extend(block)
        print(name, "bbox", bbox)
    if not scale1:
        CSS.write_text("\n".join(css) + "\n")
    else:
        (scale1 / "xl.css").write_text("\n".join(css) + "\n")


if __name__ == "__main__":
    main()
