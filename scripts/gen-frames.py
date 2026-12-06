"""Pixel-art frame sprites for the planet frames (moss stone, red rock, frosted stone).

Writes public/frames/<planet>/*.png and public/frames/slab-*.png at native pixel size.
CSS scales them by 2 with image-rendering: pixelated. Deterministic (seeded).
Run: python3 scripts/gen-frames.py
"""
import os, random
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "frames")
T = (0, 0, 0, 0)

def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

P = {
    "earth": dict(
        ol="#0b0a08", st=["#b2afa5", "#8a877e", "#66635c", "#47443f"], mort="#2c2a26",
        lip=["#a8ea62", "#63b83c", "#357f2b", "#1f5321"],          # moss: hi, mid, dark, deepest
        rock=["#c4c1b6", "#97948a", "#6c6961", "#46433e"],
        body=["#2e2017", "#261a12", "#1f150e", "#150d08"],          # dark earth for panel bodies
        well=["#0f0b08", "#1a130d", "#5b5852", "#2b2925"],
    ),
    "mars": dict(
        ol="#120604", st=["#d8946a", "#b0623e", "#844228", "#5c2a19"], mort="#3c1910",
        lip=["#f2c08e", "#d9935c", "#a8603a", "#6e3520"],          # dust drifts
        rock=["#e0a47a", "#bb6f48", "#8c4a2d", "#5e2c1a"],
        body=["#2f1610", "#27120c", "#200e09", "#150805"],
        well=["#120705", "#1f0d09", "#7a4430", "#3a1a12"],
    ),
    "neptune": dict(
        ol="#060b14", st=["#d3e4f4", "#9bb4cf", "#6c87a8", "#4a6385"], mort="#2c405c",
        lip=["#ffffff", "#e4f1ff", "#b9d3ee", "#7f9fc4"],          # snow cap
        rock=["#e2eef9", "#aac1da", "#7a95b6", "#526d90"],
        body=["#142338", "#111d2f", "#0d1726", "#08101b"],
        well=["#060b13", "#0d1624", "#5f7a9c", "#2c3d58"],
    ),
}
SLABS = {  # hi, mid, dark, crack  (mids kept dark so cream lettering stays above 4.5:1)
    "earth":   ["#8f5f38", "#6e4527", "#55341c", "#331e0f"],
    "mars":    ["#a24a30", "#7f3520", "#632817", "#3a140a"],
    "neptune": ["#3f6a99", "#2d5079", "#223f62", "#132842"],
    "gold":    ["#a27b22", "#7a5810", "#5e430b", "#352405"],
    "go":      ["#3f7f2e", "#2c5f20", "#224c18", "#11290b"],
    "stop":    ["#a2392d", "#7f281f", "#631e17", "#3a0d09"],
    "info":    ["#3f69a6", "#2c4d82", "#223d68", "#11223f"],
    "slate":   ["#566173", "#3f4858", "#313846", "#1a1f28"],
}

def img(w, h):
    return Image.new("RGBA", (w, h), T)

def put(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height:
        im.putpixel((x, y), c)

def stone(im, x0, y0, w, h, pal, rnd, crater=False):
    """One chunky block: lit top-left, shaded bottom-right, a few speckles."""
    hi, mid, dk, dd = [hexc(c) for c in pal]
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            c = mid
            if y == y0 or x == x0: c = hi
            if y == y0 + h - 1 or x == x0 + w - 1: c = dk
            put(im, x, y, c)
    put(im, x0, y0, mid); put(im, x0 + w - 1, y0 + h - 1, dd)
    for _ in range(max(1, w * h // 14)):
        sx, sy = rnd.randint(x0 + 1, x0 + w - 2), rnd.randint(y0 + 1, y0 + h - 2)
        if w > 2 and h > 2: put(im, sx, sy, dk if rnd.random() < 0.6 else hi)
    if crater and w >= 5 and h >= 4:
        cx, cy = rnd.randint(x0 + 1, x0 + w - 4), rnd.randint(y0 + 1, y0 + h - 3)
        put(im, cx, cy, dd); put(im, cx + 1, cy, dk); put(im, cx + 1, cy + 1, hi)

def course_h(im, x0, y0, length, h, pal, rnd, crater=False, lo=4, hi_=8):
    x = x0
    while x < x0 + length:
        w = rnd.randint(lo, hi_)
        if x0 + length - (x + w) < lo: w = x0 + length - x
        stone(im, x, y0, w, h, pal, rnd, crater and rnd.random() < 0.35)
        x += w

def course_v(im, x0, y0, length, w, pal, rnd, crater=False, lo=4, hi_=7):
    y = y0
    while y < y0 + length:
        h = rnd.randint(lo, hi_)
        if y0 + length - (y + h) < lo: h = y0 + length - y
        stone(im, x0, y, w, h, pal, rnd, crater and rnd.random() < 0.35)
        y += h

def blob(im, cx, cy, rx, ry, cols, outline=None):
    """Rounded pixel clump: cols = [hi, mid, dark]. Light from top-left."""
    hi, mid, dk = [hexc(c) for c in cols]
    pts = []
    for y in range(cy - ry, cy + ry + 1):
        for x in range(cx - rx, cx + rx + 1):
            dx, dy = (x - cx) / (rx + 0.5), (y - cy) / (ry + 0.5)
            if dx * dx + dy * dy <= 1.0:
                pts.append((x, y, dx, dy))
    if outline:
        oc = hexc(outline)
        s = {(x, y) for x, y, _, _ in pts}
        for x, y, _, _ in pts:
            for nx, ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                if (nx, ny) not in s and 0 <= nx < im.width and 0 <= ny < im.height and im.getpixel((nx, ny))[3] == 0:
                    put(im, nx, ny, oc)
    for x, y, dx, dy in pts:
        d = dx * 0.7 + dy * 0.7
        put(im, x, y, hi if d < -0.45 else dk if d > 0.35 else mid)

def boulder(im, cx, cy, rx, ry, pal, ol):
    hi, mid, dk, dd = pal
    blob(im, cx, cy, rx, ry, [hi, mid, dk], outline=ol)
    put(im, cx - rx // 2, cy - ry // 2, hexc("#ffffff", 150))

def lip_top(im, x0, y, length, planet, rnd, big=True):
    """Moss clumps / dust drifts / snow cap along a top edge (rows y-2 .. y+3). Stays inside x0..x0+length."""
    c = P[planet]["lip"]
    hi, mid, dk, dd = [hexc(v) for v in c]
    x1 = x0 + length
    def inside(x): return x0 <= x < x1
    if planet == "neptune":
        for x in range(x0, x1):  # continuous snow cap with soft lumps
            put(im, x, y, mid); put(im, x, y + 1, hexc(c[2]))
        x = x0 + rnd.randint(0, 2)
        while x < x1 - 2:
            w = rnd.randint(2, 5 if big else 3)
            for i in range(w):
                if inside(x + i): put(im, x + i, y - 1, hi); put(im, x + i, y, hi)
            if inside(x + w // 2) and w > 3: put(im, x + w // 2, y - 2, hi)
            x += w + rnd.randint(1, 4)
        return
    if planet == "mars":
        for x in range(x0, x1):  # thin dust layer, then drifts of uneven width
            put(im, x, y, mid if rnd.random() < 0.7 else dk)
        x = x0 + rnd.randint(0, 3)
        while x < x1 - 2:
            w = rnd.randint(3, 7 if big else 4)
            hgt = 2 if (big and w > 4) else 1
            for i in range(w):
                if not inside(x + i): continue
                edge = i == 0 or i == w - 1
                for k in range(hgt + (0 if edge else 1)):
                    put(im, x + i, y - k, hi if k == hgt - (0 if edge else -1) - 1 or k == hgt else mid)
                put(im, x + i, y + 1, dk)
            x += w + rnd.randint(2, 7)
        return
    # earth: irregular moss clumps with tufts, plus moss creeping onto the stone below
    x = x0 + rnd.randint(0, 2)
    while x < x1 - 2:
        w = rnd.randint(3, 8 if big else 5)
        if x + w > x1: w = x1 - x
        if w < 3: break
        peak = rnd.randint(1, 2) if big else 1
        for i in range(w):
            xx = x + i
            top = y - (peak if 0 < i < w - 1 else 0) - (1 if big and rnd.random() < 0.25 else 0)
            for yy in range(top, y + 2):
                col = mid
                if yy == top: col = hi
                elif yy == y + 1: col = dk
                elif rnd.random() < 0.18: col = hi
                put(im, xx, yy, col)
            put(im, xx, top - 1, hexc(c[3])) if rnd.random() < 0.0 else None
            if rnd.random() < 0.4: put(im, xx, y + 2, dk)          # creeping moss
            if rnd.random() < 0.15: put(im, xx, y + 3, dd)
        x += w + rnd.randint(1, 5)

def drips_bottom(im, x0, y, length, planet, rnd):
    c = P[planet]["lip"]
    x = x0 + rnd.randint(1, 3)
    while x < x0 + length - 2:
        if planet == "neptune":
            L = rnd.randint(1, 2)
            for i in range(L): put(im, x, y + i, hexc("#e8f6ff" if i == 0 else "#9fd0f2"))
        elif planet == "earth":
            put(im, x, y, hexc(c[2])); put(im, x + 1, y, hexc(c[1]))
            if rnd.random() < 0.5: put(im, x, y + 1, hexc(c[2]))
        else:
            put(im, x, y, hexc(c[2])); put(im, x + 1, y, hexc(c[1])); put(im, x + 2, y, hexc(c[2]))
        x += rnd.randint(4, 8)

def frame(planet, b, seg, top_extra, bot_extra, seed, boulders=True, lip_big=True):
    """9-slice frame. b = border thickness (native px). Corners b x (b+extra); edge segments `seg` long."""
    rnd = random.Random(seed)
    pal = P[planet]
    W = b * 2 + seg; H = b * 2 + seg + top_extra + bot_extra
    im = img(W, H)
    ol = hexc(pal["ol"]); mort = hexc(pal["mort"])
    y0 = top_extra; y1 = top_extra + b * 2 + seg  # stone ring spans y0..y1-1
    inner = b - 2  # stone thickness inside the outline and inner shadow line
    # outline ring
    for x in range(W):
        put(im, x, y0, ol); put(im, x, y1 - 1, ol)
    for y in range(y0, y1):
        put(im, 0, y, ol); put(im, W - 1, y, ol)
    crater = planet == "mars"
    rows = [inner] if inner <= 5 else [inner // 2, inner - inner // 2]
    def hband(ytop):
        yy = ytop
        for h in rows:
            course_h(im, 1, yy, W - 2, h, pal["st"], rnd, crater, lo=3 if b <= 6 else 4, hi_=6 if b <= 6 else 8)
            yy += h
    hband(y0 + 1)
    hband(y1 - 1 - inner)
    cols = rows
    xx = 1
    for w in cols:
        course_v(im, xx, y0 + 1 + inner, y1 - y0 - 2 - 2 * inner, w, pal["st"], rnd, crater, lo=3 if b <= 6 else 4)
        xx += w
    xx = W - 1 - inner
    for w in cols:
        course_v(im, xx, y0 + 1 + inner, y1 - y0 - 2 - 2 * inner, w, pal["st"], rnd, crater, lo=3 if b <= 6 else 4)
        xx += w
    # inner shadow line (mortar) around the opening
    for x in range(b - 1, W - b + 1):
        put(im, x, y0 + b - 1, mort); put(im, x, y1 - b, mort)
    for y in range(y0 + b - 1, y1 - b + 1):
        put(im, b - 1, y, mort); put(im, W - b, y, mort)
    # top lip across corners and segment: corner parts and segment drawn separately so the segment tiles
    lip_top(im, b, y0, seg, planet, rnd, lip_big)
    lip_top(im, 0, y0, b, planet, rnd, lip_big)
    lip_top(im, W - b, y0, b, planet, rnd, lip_big)
    if bot_extra:
        drips_bottom(im, b, y1, seg, planet, rnd)
        if planet == "earth":
            lip_top(im, b + 2, y1 - 2, seg - 4, planet, random.Random(seed + 7), False)
    if boulders:
        rk = [hexc(c) for c in pal["rock"]]
        rx = max(2, b // 2); ry = max(2, b // 2 - 1)
        boulder(im, rx, y1 - ry - 1, rx, ry, [pal["rock"][0], pal["rock"][1], pal["rock"][2], pal["rock"][3]], pal["ol"])
        boulder(im, W - rx - 1, y1 - ry - 1, rx, ry, [pal["rock"][0], pal["rock"][1], pal["rock"][2], pal["rock"][3]], pal["ol"])
    return im

def slab(name, size=16, seed=3):
    """Tileable slab: mottled fill with a couple of dark crack lines."""
    rnd = random.Random(seed)
    hi, mid, dk, cr = [hexc(c) for c in SLABS[name]]
    im = img(size, size)
    for y in range(size):
        for x in range(size):
            r = rnd.random()
            im.putpixel((x, y), dk if r < 0.16 else hi if r < 0.24 else mid)
    # cracks (wrap so the tile stays seamless)
    for _ in range(2):
        x, y = rnd.randrange(size), rnd.randrange(size)
        for _ in range(rnd.randint(4, 7)):
            im.putpixel((x % size, y % size), cr)
            im.putpixel(((x + 1) % size, (y + 1) % size), hi if rnd.random() < 0.3 else im.getpixel(((x + 1) % size, (y + 1) % size)))
            x += rnd.choice((1, 1, 0)); y += rnd.choice((0, 1, 1, -1))
    return im

def body(planet, size=24, seed=9):
    """Dark panel body: low contrast so paragraphs stay readable."""
    rnd = random.Random(seed)
    a, b_, c, cr = [hexc(x) for x in P[planet]["body"]]
    im = img(size, size)
    for y in range(size):
        for x in range(size):
            r = rnd.random()
            im.putpixel((x, y), c if r < 0.18 else a if r < 0.26 else b_)
    x, y = rnd.randrange(size), rnd.randrange(size)
    for _ in range(9):
        im.putpixel((x % size, y % size), cr); x += rnd.choice((1, 1, 0)); y += rnd.choice((0, 1, 1, -1))
    return im

def well(planet):
    """Carved recess for inputs and editors: dark lip top-left, lit stone bottom-right."""
    d0, d1, lit, mid = [hexc(c) for c in P[planet]["well"]]
    S = 12; im = img(S, S); ol = hexc(P[planet]["ol"])
    for y in range(S):
        for x in range(S):
            c = T
            if x == 0 or y == 0 or x == S - 1 or y == S - 1: c = ol
            elif x == 1 or y == 1: c = d0
            elif x == S - 2 or y == S - 2: c = lit
            elif x == 2 or y == 2: c = d1
            elif x == S - 3 or y == S - 3: c = mid
            im.putpixel((x, y), c)
    return im

LEAF = {"hi": "#a8ea62", "mid": "#58ad3a", "dk": "#2c6f2a", "ol": "#173d18", "stem": "#2f5a1c"}

def leaf(im, cx, cy, rx, ry):
    blob(im, cx, cy, rx, ry, [LEAF["hi"], LEAF["mid"], LEAF["dk"]], outline=LEAF["ol"])

def vine(w, h, seed, flower=False, side="l"):
    """Hanging vine: a 2px stem that wanders, big rounded leaves alternating."""
    rnd = random.Random(seed)
    im = img(w, h)
    x = w // 2
    pts = []
    for y in range(h - 4):
        if y % 5 == 0 and y > 3: x += rnd.choice((-1, 0, 0, 1))
        x = max(6, min(w - 7, x)); pts.append((x, y))
        put(im, x, y, hexc(LEAF["stem"])); put(im, x + 1, y, hexc("#1f4a17"))
    flip = 1 if side == "l" else -1
    for i, (sx, sy) in enumerate(pts):
        if sy % 6 == 3:
            r = rnd.choice((3, 3, 4)) if sy < h * 0.7 else rnd.choice((2, 3))
            leaf(im, sx + flip * (r + 1), sy + 1, r, r - 1)
            flip = -flip
    sx, sy = pts[-1]
    leaf(im, sx, sy + 2, 2, 2)
    if flower:
        fx, fy = (w // 2 + 4, 5)
        for dx, dy in ((0, -2), (-2, 0), (2, 0), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1), (0, -1), (-1, 0), (1, 0), (0, 1)):
            put(im, fx + dx, fy + dy, hexc("#f8f6ee"))
        for dx, dy in ((0, -3), (-3, 0), (3, 0), (0, 3), (-2, -2), (2, -2), (-2, 2), (2, 2)):
            put(im, fx + dx, fy + dy, hexc("#2a2a22"))
        put(im, fx + 1, fy + 2, hexc("#d9d2c0")); put(im, fx + 2, fy + 1, hexc("#d9d2c0"))
        put(im, fx, fy, hexc("#ffd23a")); put(im, fx + 1, fy, hexc("#d79a1a")); put(im, fx, fy + 1, hexc("#d79a1a")); put(im, fx - 1, fy - 1, hexc("#fff6c8"))
    return im

def flower():
    im = img(9, 9); fx, fy = 4, 4
    for dx, dy in ((0, -2), (-2, 0), (2, 0), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1), (0, -1), (-1, 0), (1, 0), (0, 1)):
        put(im, fx + dx, fy + dy, hexc("#f8f6ee"))
    for dx, dy in ((0, -3), (-3, 0), (3, 0), (0, 3), (-2, -2), (2, -2), (-2, 2), (2, 2)):
        put(im, fx + dx, fy + dy, hexc("#2a2a22"))
    put(im, fx + 1, fy + 2, hexc("#d9d2c0")); put(im, fx + 2, fy + 1, hexc("#d9d2c0"))
    put(im, fx, fy, hexc("#ffd23a")); put(im, fx + 1, fy, hexc("#d79a1a")); put(im, fx, fy + 1, hexc("#d79a1a"))
    return im

def sprig(seed=5):
    """Small leaf cluster for buttons: a stub of vine with three leaves."""
    rnd = random.Random(seed); im = img(12, 12)
    for y in range(0, 7): put(im, 5 + (1 if y > 3 else 0), y, hexc(LEAF["stem"]))
    leaf(im, 3, 4, 2, 2); leaf(im, 8, 6, 2, 1); leaf(im, 5, 9, 2, 2)
    return im

def dust(w, h, seed, dense=1.0):
    rnd = random.Random(seed); im = img(w, h)
    for _ in range(int(w * h * 0.03 * dense)):
        x, y = rnd.randrange(w), rnd.randrange(h)
        c = rnd.choice(("#f2c08e", "#d9935c", "#e8b48a"))
        put(im, x, y, hexc(c, rnd.choice((150, 200, 255))))
        if rnd.random() < 0.3: put(im, x + 1, y, hexc(c, 140))
    return im

def pebbles(seed=4):
    rnd = random.Random(seed); im = img(14, 8); pal = P["mars"]["rock"]
    blob(im, 4, 4, 3, 2, pal[:3], outline=P["mars"]["ol"]); blob(im, 10, 5, 2, 2, pal[:3], outline=P["mars"]["ol"])
    put(im, 2, 3, hexc("#ffffff", 120))
    return im

def icicles(w, h, seed, small=False):
    rnd = random.Random(seed); im = img(w, h)
    x = rnd.randint(0, 2)
    while x < w - 2:
        L = rnd.randint(2, h) if not small else rnd.randint(1, h)
        wid = 3 if L > 4 and not small else 2
        for y in range(L):
            span = wid if y < L * 0.4 else (2 if y < L * 0.75 else 1)
            for i in range(span):
                c = "#e8f6ff" if i == 0 else "#9fd0f2"
                if y == L - 1: c = "#5f9fd0"
                put(im, x + i, y, hexc(c, 235))
        x += wid + rnd.randint(1, 4)
    return im

def snow(w, h, seed):
    rnd = random.Random(seed); im = img(w, h)
    for _ in range(int(w * h * 0.012)):
        x, y = rnd.randrange(1, w - 1), rnd.randrange(1, h - 1)
        if rnd.random() < 0.35:
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): put(im, x + dx, y + dy, hexc("#ffffff", 210 if (dx, dy) == (0, 0) else 120))
        else:
            put(im, x, y, hexc("#ffffff", 200))
    return im

def save(im, *parts):
    p = os.path.join(OUT, *parts)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, optimize=True)

def main():
    for i, planet in enumerate(("earth", "mars", "neptune")):
        save(frame(planet, 10, 20, 2, 2, 100 + i), planet, "panel.png")   # slice 12 10 12 10
        save(frame(planet, 6, 12, 2, 1, 200 + i, boulders=False, lip_big=False), planet, "btn.png")  # slice 8 6 7 6
        save(frame(planet, 5, 10, 1, 0, 300 + i, boulders=False, lip_big=False), planet, "card.png")  # slice 6 5 5 5
        save(body(planet), planet, "body.png")
        save(well(planet), planet, "well.png")
        save(slab(planet, 16, 30 + i), f"slab-{planet}.png")
    for j, name in enumerate(("gold", "go", "stop", "info", "slate")):
        save(slab(name, 16, 50 + j), f"slab-{name}.png")
    save(vine(22, 54, 11, flower=True), "earth", "vine-l.png")
    save(vine(20, 42, 12, side="r"), "earth", "vine-r.png")
    save(flower(), "earth", "flower.png")
    save(sprig(), "earth", "sprig.png")
    save(dust(48, 14, 21), "mars", "dust-a.png")
    save(dust(40, 12, 22, 0.8), "mars", "dust-b.png")
    save(pebbles(), "mars", "pebbles.png")
    save(dust(16, 6, 23, 1.6), "mars", "puff.png")
    save(icicles(24, 9, 31), "neptune", "icicles.png")
    save(icicles(12, 4, 32, small=True), "neptune", "icicles-s.png")
    save(snow(48, 40, 33), "neptune", "snow.png")

if __name__ == "__main__":
    main()
