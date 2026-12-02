"""Original pixel-art textures for the drone farm. Not taken from any game."""

import math
import random
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "public" / "farm"
OUT.mkdir(parents=True, exist_ok=True)


def canvas(w, h):
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return im, im.load()


def blob(px, w, h, cx, cy, rx, ry, color):
    if rx < 0.4 or ry < 0.4:
        return
    x0 = max(0, int(cx - rx - 1))
    x1 = min(w, int(cx + rx + 2))
    y0 = max(0, int(cy - ry - 1))
    y1 = min(h, int(cy + ry + 2))
    for y in range(y0, y1):
        for x in range(x0, x1):
            if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                px[x, y] = color


def leaf(px, w, h, x0, y0, x1, y1, color, thick):
    steps = int(max(abs(x1 - x0), abs(y1 - y0), 1))
    for i in range(steps + 1):
        t = i / steps
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t
        rad = thick * math.sin(t * math.pi)
        blob(px, w, h, x, y, max(1.1, rad), max(0.8, rad * 0.55), color)


INK = (48, 36, 18, 255)
GOLD = (228, 176, 42, 255)
GOLD_DARK = (168, 112, 24, 255)
GOLD_LIGHT = (248, 214, 96, 255)
STEM = (62, 122, 40, 255)
LEAF = (48, 132, 44, 255)
LEAF_LIGHT = (96, 168, 58, 255)


def vline(px, w, h, x, y0, y1, color, thick=1):
    for y in range(int(y0), int(y1)):
        for dx in range(-thick, thick + 1):
            xx = int(x) + dx
            if 0 <= xx < w and 0 <= y < h:
                px[xx, y] = color


def ear(px, w, h, cx, top, length, half):
    """Upright segmented wheat ear with a one-pixel dark outline."""
    bot = int(top + length)
    top = int(top)
    for y in range(top, bot):
        t = (y - top) / max(1, bot - top)
        width = half * (0.42 + 0.58 * math.sin(math.pi * t) ** 0.85)
        for x in range(int(cx - width - 1), int(cx + width + 2)):
            if not (0 <= x < w):
                continue
            edge = abs(x - cx) >= width - 0.6
            band = ((y - top) // 3) % 2 == 0
            if edge:
                px[x, y] = INK
            elif band:
                px[x, y] = GOLD_DARK if (x + y) % 2 == 0 else GOLD
            else:
                px[x, y] = GOLD_LIGHT if abs(x - cx) < width * 0.35 else GOLD
    for k, lean in ((-1.2, -0.35), (0, 0), (1.2, 0.35)):
        for step in range(6):
            xx = int(cx + k + lean * step)
            yy = top - 1 - step
            if 0 <= xx < w and 0 <= yy < h:
                px[xx, yy] = INK if step > 3 else GOLD_LIGHT


def sheaf_leaf(px, w, h, x0, y0, x1, y1):
    steps = int(max(abs(x1 - x0), abs(y1 - y0), 1))
    for i in range(steps + 1):
        t = i / steps
        x = x0 + (x1 - x0) * t
        y = y0 + (y1 - y0) * t + math.sin(t * math.pi) * 3
        rad = 2.4 * math.sin(t * math.pi)
        blob(px, w, h, x, y, rad + 1.1, rad * 0.55 + 0.8, INK)
        blob(px, w, h, x, y, max(0.8, rad), max(0.6, rad * 0.4), LEAF_LIGHT if t < 0.45 else LEAF)


def wheat(stage):
    w, h = 80, 96
    im, px = canvas(w, h)
    foot = 92
    if stage == 0:
        ears = [(40, 58, 22, 3.2), (32, 64, 16, 2.6), (48, 66, 15, 2.6)]
    elif stage == 1:
        ears = [(40, 28, 40, 3.6), (30, 38, 32, 3.1), (50, 36, 34, 3.1), (22, 48, 24, 2.6)]
    else:
        ears = [
            (40, 8, 58, 4.0),
            (28, 16, 50, 3.4),
            (52, 14, 52, 3.4),
            (18, 26, 40, 2.8),
            (62, 24, 42, 2.8),
        ]
    for cx, top, length, half in ears:
        vline(px, w, h, cx, top + length - 2, foot, INK, 1)
        vline(px, w, h, cx, top + length - 1, foot - 1, STEM, 0)
        ear(px, w, h, cx, top, length, half)
    sheaf_leaf(px, w, h, 40, foot - 4, 6, foot - 16)
    sheaf_leaf(px, w, h, 40, foot - 4, 74, foot - 14)
    if stage > 0:
        sheaf_leaf(px, w, h, 36, foot - 6, 14, foot - 28)
        sheaf_leaf(px, w, h, 44, foot - 6, 68, foot - 26)
    im.save(OUT / f"wheat-{stage}.png")


def bush():
    w, h = 96, 80
    im, px = canvas(w, h)
    clumps = [
        (48, 50, 22, 18, (62, 158, 58, 255)),
        (30, 54, 16, 14, (48, 132, 46, 255)),
        (66, 56, 15, 13, (78, 170, 64, 255)),
        (46, 40, 12, 10, (104, 188, 78, 255)),
        (58, 46, 10, 8, (150, 206, 102, 255)),
    ]
    for cx, cy, rx, ry, color in clumps:
        blob(px, w, h, cx, cy, rx, ry, color)
    blob(px, w, h, 40, 42, 6, 4, (186, 220, 130, 255))
    im.save(OUT / "bush.png")


def pumpkin():
    w, h = 112, 96
    im, px = canvas(w, h)
    blob(px, w, h, 56, 58, 40, 32, (214, 112, 32, 255))
    for i, shade in enumerate([(176, 78, 22, 255), (232, 140, 48, 255), (160, 64, 18, 255), (240, 156, 64, 255)]):
        blob(px, w, h, 28 + i * 16, 58, 7, 28, shade)
    blob(px, w, h, 70, 46, 10, 8, (240, 176, 90, 255))
    blob(px, w, h, 56, 22, 6, 8, (46, 120, 40, 255))
    blob(px, w, h, 64, 18, 10, 4, (70, 150, 52, 255))
    im.save(OUT / "pumpkin.png")


def carrot():
    w, h = 80, 112
    im, px = canvas(w, h)
    for i in range(52):
        t = i / 52
        y = 40 + i
        rx = 14 * (1 - t * 0.92)
        blob(px, w, h, 40, y, rx, 1.4, (230, 120, 36, 255) if i % 4 else (186, 78, 24, 255))
    blob(px, w, h, 36, 48, 4, 10, (250, 176, 80, 255))
    leaf(px, w, h, 40, 42, 14, 10, (48, 140, 46, 255), 6)
    leaf(px, w, h, 40, 42, 66, 8, (72, 164, 58, 255), 6)
    leaf(px, w, h, 40, 40, 28, 6, (120, 186, 72, 255), 4)
    leaf(px, w, h, 40, 40, 54, 4, (40, 112, 36, 255), 4)
    im.save(OUT / "carrot.png")


def tree():
    w, h = 128, 160
    im, px = canvas(w, h)
    for y in range(78, 150):
        blob(px, w, h, 64, y, 7, 1.2, (110, 72, 40, 255) if y % 5 else (78, 50, 30, 255))
    blob(px, w, h, 64, 70, 40, 34, (48, 130, 46, 255))
    blob(px, w, h, 40, 78, 24, 22, (36, 104, 38, 255))
    blob(px, w, h, 90, 74, 26, 24, (62, 150, 54, 255))
    blob(px, w, h, 64, 48, 22, 18, (96, 176, 70, 255))
    blob(px, w, h, 52, 58, 10, 8, (150, 204, 102, 255))
    im.save(OUT / "tree.png")


def cactus():
    w, h = 80, 128
    im, px = canvas(w, h)
    blob(px, w, h, 40, 78, 14, 42, (58, 150, 62, 255))
    blob(px, w, h, 40, 70, 8, 28, (96, 184, 90, 255))
    blob(px, w, h, 18, 70, 8, 16, (48, 132, 54, 255))
    blob(px, w, h, 62, 64, 8, 14, (72, 164, 70, 255))
    for y in range(40, 116, 7):
        blob(px, w, h, 34, y, 2.2, 1.2, (30, 90, 36, 255))
    im.save(OUT / "cactus.png")


def sunflower():
    w, h = 112, 160
    im, px = canvas(w, h)
    for y in range(70, 150):
        blob(px, w, h, 56, y, 3.2, 1.1, (70, 130, 42, 255))
    leaf(px, w, h, 56, 120, 18, 96, (48, 128, 40, 255), 8)
    leaf(px, w, h, 56, 108, 98, 88, (72, 154, 52, 255), 8)
    for k in range(12):
        ang = k / 12 * math.tau
        blob(px, w, h, 56 + math.cos(ang) * 22, 48 + math.sin(ang) * 18, 10, 8, (240, 186, 48, 255))
    blob(px, w, h, 56, 48, 14, 12, (92, 58, 28, 255))
    blob(px, w, h, 52, 44, 5, 4, (140, 90, 40, 255))
    im.save(OUT / "sunflower.png")


def grass():
    n = 64
    im = Image.new("RGBA", (n, n), (0, 0, 0, 255))
    px = im.load()
    rng = random.Random(7)
    tones = [
        (126, 190, 64),
        (112, 176, 54),
        (146, 206, 78),
        (98, 162, 48),
        (134, 198, 70),
        (118, 184, 58),
    ]
    for y in range(n):
        for x in range(n):
            edge = min(x, y, n - 1 - x, n - 1 - y)
            if edge == 0:
                c = (48, 96, 32)
            elif edge == 1:
                c = (78, 140, 44)
            else:
                c = rng.choice(tones)
                if (x * 5 + y * 3) % 11 == 0:
                    c = (168, 214, 96)
                if (x + y * 2) % 13 == 0:
                    c = (86, 146, 42)
            px[x, y] = (*c, 255)
    im.save(OUT / "grass.png")


def soil():
    w, h = 160, 64
    im = Image.new("RGBA", (w, h), (0, 0, 0, 255))
    px = im.load()
    rng = random.Random(4)
    for y in range(h):
        for x in range(w):
            c = rng.choice([(154, 104, 58), (138, 90, 48), (170, 118, 68), (122, 78, 42), (148, 98, 54)])
            px[x, y] = (*c, 255)
    stones = [
        (18, 36, 10, 8, (92, 78, 66)),
        (46, 28, 7, 6, (168, 150, 128)),
        (74, 40, 12, 9, (74, 62, 52)),
        (108, 30, 8, 7, (186, 168, 142)),
        (136, 42, 11, 8, (110, 92, 76)),
    ]
    for cx, cy, rx, ry, color in stones:
        blob(px, w, h, cx, cy, rx, ry, (*color, 255))
        blob(px, w, h, cx - 2, cy - 2, rx * 0.35, ry * 0.3, (210, 198, 180, 255))
    im.save(OUT / "soil.png")


def icon_hay():
    w, h = 48, 48
    im, px = canvas(w, h)
    for cx, top, length, half in ((24, 6, 28, 3.2), (16, 12, 20, 2.4), (32, 12, 20, 2.4)):
        vline(px, w, h, cx, top + length, 44, STEM, 0)
        ear(px, w, h, cx, top, length, half)
    sheaf_leaf(px, w, h, 24, 42, 6, 34)
    sheaf_leaf(px, w, h, 24, 42, 42, 34)
    im.save(OUT / "icon-hay.png")


def icon_wood():
    w, h = 48, 48
    im, px = canvas(w, h)
    blob(px, w, h, 26, 26, 16, 9, (122, 74, 36, 255))
    blob(px, w, h, 26, 24, 16, 4, (168, 112, 58, 255))
    blob(px, w, h, 12, 26, 7, 9, (186, 138, 78, 255))
    blob(px, w, h, 12, 26, 4, 5, (214, 176, 120, 255))
    blob(px, w, h, 12, 26, 2, 2, (110, 68, 36, 255))
    im.save(OUT / "icon-wood.png")


if __name__ == "__main__":
    for stage in (0, 1, 2):
        wheat(stage)
    bush()
    pumpkin()
    carrot()
    tree()
    cactus()
    sunflower()
    grass()
    soil()
    icon_hay()
    icon_wood()
    print("painted", OUT)
