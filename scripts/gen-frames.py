"""Carved input wells for the planet frames (the frames themselves come from
scripts/gen-frames-v3.py, cut from the reference sign art).

Writes public/frames/<planet>/well.png at native pixel size (12x12, 9-sliced by CSS).
Run: python3 scripts/gen-frames.py
"""
import os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "frames")
T = (0, 0, 0, 0)


def hexc(h, a=255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


P = {  # outline, then well: deep, dark, lit stone, mid
    "earth": dict(ol="#0b0a08", well=["#0f0b08", "#1a130d", "#5b5852", "#2b2925"]),
    "mars": dict(ol="#120604", well=["#120705", "#1f0d09", "#7a4430", "#3a1a12"]),
    "neptune": dict(ol="#060b14", well=["#060b13", "#0d1624", "#5f7a9c", "#2c3d58"]),
}


def well(planet):
    """Carved recess for inputs and editors: dark lip top-left, lit stone bottom-right."""
    d0, d1, lit, mid = [hexc(c) for c in P[planet]["well"]]
    S = 12
    im = Image.new("RGBA", (S, S), T)
    ol = hexc(P[planet]["ol"])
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


def main():
    for planet in P:
        p = os.path.join(OUT, planet, "well.png")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        well(planet).save(p, optimize=True)


if __name__ == "__main__":
    main()
