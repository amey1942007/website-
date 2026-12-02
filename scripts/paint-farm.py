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


def stalk(px, w, h, cx, foot, head_cy, hw, hh, lean, palette, grains=7):
    top = head_cy + hh * 0.15
    steps = max(1, int(foot - top))
    for i in range(steps):
        t = i / steps
        x = cx + lean * (1 - t) * hh * 0.15
        y = foot - i
        stem = palette["stem"] if i % 3 else palette["stem_dark"]
        blob(px, w, h, x, y, 1.35, 1.05, stem)
    blob(px, w, h, cx + lean * 2, head_cy, hw, hh, palette["head"])
    blob(px, w, h, cx + lean * 2 - hw * 0.38, head_cy + hh * 0.08, hw * 0.42, hh * 0.82, palette["head_dark"])
    blob(px, w, h, cx + lean * 2 + hw * 0.28, head_cy - hh * 0.18, hw * 0.28, hh * 0.42, palette["head_light"])
    for k in range(grains):
        col = k % 3
        row = k // 3
        gx = cx + lean * 2 + (col - 1) * hw * 0.42
        gy = head_cy - hh * 0.45 + row * hh * 0.32 + (col % 2) * 1.5
        blob(px, w, h, gx, gy, max(0.8, hw * 0.1), max(0.9, hh * 0.055), palette["grain"])
    for k in range(5):
        ax = cx + lean * 2 + (k - 2) * hw * 0.38
        for t in range(int(hh * 0.45)):
            yy = head_cy - hh - t
            xx = ax + (k - 2) * 0.35 * t * 0.15
            if 0 <= int(xx) < w and 0 <= int(yy) < h:
                px[int(xx), int(yy)] = palette["awn"]


def wheat(stage):
    w, h = 128, 176
    im, px = canvas(w, h)
    if stage == 0:
        palette = {
            "stem": (78, 150, 52, 255),
            "stem_dark": (52, 112, 40, 255),
            "head": (118, 176, 62, 255),
            "head_dark": (72, 132, 44, 255),
            "head_light": (168, 210, 96, 255),
            "grain": (90, 140, 48, 255),
            "awn": (186, 214, 110, 255),
            "leaf": (64, 148, 48, 255),
            "leaf_dark": (42, 108, 36, 255),
            "leaf_light": (132, 190, 78, 255),
        }
        specs = [
            (64, 168, 118, 7, 16, 0.1),
            (50, 166, 128, 6, 13, -0.3),
            (78, 166, 132, 6, 12, 0.35),
        ]
    elif stage == 1:
        palette = {
            "stem": (96, 154, 52, 255),
            "stem_dark": (64, 118, 40, 255),
            "head": (214, 186, 72, 255),
            "head_dark": (168, 132, 42, 255),
            "head_light": (240, 220, 120, 255),
            "grain": (140, 96, 36, 255),
            "awn": (232, 206, 110, 255),
            "leaf": (58, 142, 46, 255),
            "leaf_dark": (40, 104, 34, 255),
            "leaf_light": (122, 184, 70, 255),
        }
        specs = [
            (64, 170, 78, 11, 28, 0.05),
            (46, 168, 96, 9, 22, -0.35),
            (84, 168, 100, 9, 22, 0.4),
            (56, 168, 112, 8, 18, -0.1),
        ]
    else:
        palette = {
            "stem": (92, 148, 48, 255),
            "stem_dark": (58, 110, 36, 255),
            "head": (242, 196, 58, 255),
            "head_dark": (196, 132, 32, 255),
            "head_light": (255, 230, 120, 255),
            "grain": (214, 156, 48, 255),
            "awn": (255, 220, 110, 255),
            "leaf": (54, 138, 44, 255),
            "leaf_dark": (36, 98, 32, 255),
            "leaf_light": (118, 182, 66, 255),
        }
        specs = [
            (64, 172, 46, 18, 46, 0.0),
            (40, 170, 62, 15, 40, -0.28),
            (90, 170, 58, 16, 42, 0.26),
            (28, 168, 84, 13, 32, -0.45),
            (102, 168, 80, 13, 32, 0.42),
            (52, 170, 78, 14, 34, -0.12),
            (78, 170, 86, 13, 30, 0.14),
            (64, 170, 100, 12, 24, 0.02),
        ]
    foot = 168
    for cx, foot_y, head_cy, hw, hh, lean in specs:
        stalk(px, w, h, cx, foot_y, head_cy, hw, hh, lean, palette, grains=8 if stage == 2 else 5)
    leaf(px, w, h, 64, foot - 6, 14, foot - 22, palette["leaf_dark"], 11)
    leaf(px, w, h, 64, foot - 4, 116, foot - 20, palette["leaf"], 11)
    leaf(px, w, h, 58, foot - 2, 6, foot - 12, palette["leaf_light"], 8)
    leaf(px, w, h, 70, foot - 2, 122, foot - 10, palette["leaf"], 8)
    leaf(px, w, h, 46, foot - 10, 24, foot - 32, palette["leaf_light"], 7)
    leaf(px, w, h, 82, foot - 10, 110, foot - 30, palette["leaf_dark"], 7)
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
    palette = {
        "stem": (214, 170, 54, 255),
        "stem_dark": (168, 120, 36, 255),
        "head": (236, 196, 72, 255),
        "head_dark": (190, 140, 42, 255),
        "head_light": (255, 232, 150, 255),
        "grain": (210, 160, 60, 255),
        "awn": (250, 220, 120, 255),
    }
    for cx, foot, head, hw, hh, lean in ((24, 44, 16, 7, 14, 0), (15, 42, 20, 5, 11, -0.2), (33, 42, 21, 5, 11, 0.2)):
        stalk(px, w, h, cx, foot, head, hw, hh, lean, palette, grains=3)
    blob(px, w, h, 24, 40, 10, 3, (196, 150, 48, 255))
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
