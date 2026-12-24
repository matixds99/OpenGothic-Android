#!/usr/bin/env python3
"""Draws the panel of the statistics (common/ui/gamemenu.cpp, NbStatArt): the frame, the slate, the banner and the five shields.

They are drawn here from plain shapes, so that the application carries no pictures of the mod or of the game. The sizes and the
names are the ones that the code expects. Nothing is read but this file. Needs numpy and Pillow:

    python tools/nbstat_art.py      # writes android/assets/touch-icons/nbstat_*.png
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "android" / "assets" / "touch-icons"
SS = 3
STEEL = (92, 108, 118)
BRASS = (190, 152, 88)


def noise(w, h, seed, cells):
    """Soft noise -1..1 out of a few layers."""
    rnd = np.random.default_rng(seed)
    out = np.zeros((h, w), "float32")
    for cell, weight in cells:
        small = rnd.uniform(-1, 1, (h // cell + 2, w // cell + 2)).astype("float32")
        out += weight * np.asarray(Image.fromarray(small, "F").resize((w, h), Image.BICUBIC))
    return out


def stone(w, h, seed, color, light=0.25):
    """Dark stone, a little lighter in the upper middle."""
    y, x = np.mgrid[0:h, 0:w].astype("float32")
    d = np.sqrt(((x / w - 0.5) * 1.5) ** 2 + (y / h - 0.25) ** 2)
    k = 1 + light * np.clip(1 - d * 1.6, 0, 1) * 2 + 0.16 * noise(w, h, seed, ((90, 1.0), (24, 0.6), (5, 0.45), (2, 0.35)))
    return Image.fromarray(np.clip(np.array(color, "float32") * k[..., None], 0, 255).round().astype("uint8"), "RGB")


def metal(size, color, top=1.5, bottom=0.55):
    w, h = size
    k = np.linspace(top, bottom, h, dtype="float32")[:, None] * (1 + 0.05 * noise(w, h, 5, ((40, 1.0), (3, 0.8))))
    return Image.fromarray(np.clip(np.array(color, "float32") * k[..., None], 0, 255).round().astype("uint8"), "RGB")


def save(im, size, name):
    im.resize(size, Image.LANCZOS).save(OUT / name, optimize=True)


def slate():
    stone(897, 565, 11, (30, 37, 41)).save(OUT / "nbstat_slate.png", optimize=True)


def banner():
    """A black bar with a point on each side; the columns 152..212 are stretched by the code, so they are all the same."""
    w, h = 364 * SS, 78 * SS
    im = Image.new("RGBA", (w, h), (24, 24, 24, 0))
    d = ImageDraw.Draw(im)

    def bar(inset, color):
        a, b, m = (62 + inset) * SS, (302 - inset) * SS, h / 2
        t, u = (10 + inset) * SS, (68 - inset) * SS
        tip = (34 - inset * 1.4) * SS
        d.polygon([(a, t), (b, t), (b + tip * 0.45, m), (b, u), (a, u), (a - tip * 0.45, m)], fill=color + (255,))

    bar(0, (120, 100, 62))
    bar(1.6, (24, 24, 24))
    bar(4, (70, 62, 44))
    bar(5, (8, 9, 10))
    for s in (-1, 1):
        x = 182 * SS + s * 150 * SS
        r = 7 * SS
        d.polygon([(x - r, h / 2), (x, h / 2 - r), (x + r, h / 2), (x, h / 2 + r)], fill=(150, 124, 74, 255))
        d.line([(x + s * r, h / 2), (x + s * r * 3.2, h / 2)], fill=(120, 100, 62, 255), width=SS)
    a = np.asarray(im.resize((364, 78), Image.LANCZOS)).copy()
    a[:, 150:214] = a[:, 182:183]
    Image.fromarray(a).save(OUT / "nbstat_banner.png", optimize=True)


def frame():
    w, h = 1071, 868
    W, H = w * SS, h * SS
    # the field of the text, as in nbStatGeom
    x0, y0, x1, y1 = 0.0784 * W, 0.2798 * H, (0.0784 + 0.8375) * W, (0.2798 + 0.6511) * H
    m = 10 * SS

    def plate(box, radius):
        k = Image.new("L", (W, H), 0)
        ImageDraw.Draw(k).rounded_rectangle(box, radius, fill=255)
        return k

    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    body = stone(w, h, 13, (46, 55, 61), 0.15).resize((W, H), Image.BICUBIC)
    steel, brass = metal((W, H), STEEL), metal((W, H), BRASS, 1.25, 0.7)
    outer = [m, m, W - m, H - m]

    def ring(inset, width, radius, material):
        a = plate([outer[0] + inset, outer[1] + inset, outer[2] - inset, outer[3] - inset], radius)
        b = plate([outer[0] + inset + width, outer[1] + inset + width, outer[2] - inset - width, outer[3] - inset - width],
                  max(1, radius - width))
        out.paste(material, (0, 0), ImageChops.subtract(a, b))

    out.paste(body, (0, 0), plate(outer, 26 * SS))
    ring(0, 5 * SS, 26 * SS, steel)
    ring(9 * SS, 2 * SS, 18 * SS, brass)
    d = ImageDraw.Draw(out)

    # the head: a band of triangles
    t0, t1 = m + 18 * SS, 0.112 * H
    d.rectangle([m + 18 * SS, t0, W - m - 18 * SS, t1], fill=(16, 21, 25, 255))
    n = 14
    step = (W - 2 * (m + 18 * SS)) / n
    for i in range(n):
        a = m + 18 * SS + i * step
        up = i % 2 == 0
        pts = [(a, t1), (a + step / 2, t0), (a + step, t1)] if up else [(a, t0), (a + step / 2, t1), (a + step, t0)]
        k = 1 - abs((i + 0.5) / n - 0.5) * 1.5
        d.polygon(pts, fill=(int(38 + 42 * k), int(52 + 54 * k), int(62 + 62 * k), 255))
        d.line(pts + [pts[0]], fill=(112, 94, 58, 255), width=int(1.6 * SS))
    for y in (t0, t1):
        d.line([(m + 18 * SS, y), (W - m - 18 * SS, y)], fill=(150, 124, 74, 255), width=2 * SS)

    # the shelf behind the shields
    d.rectangle([x0, t1 + 8 * SS, x1, y0 - 2 * SS], fill=(20, 24, 27, 255))
    d.line([(x0, y0 - 4 * SS), (x1, y0 - 4 * SS)], fill=(150, 124, 74, 255), width=2 * SS)

    # the hole for the text with a bevel
    for grow, color in ((7, (12, 15, 17, 255)), (4, (104, 118, 126, 255)), (2, (14, 17, 19, 255))):
        d.rectangle([x0 - grow * SS, y0 - (grow * SS if grow < 4 else 0), x1 + grow * SS, y1 + grow * SS], fill=color)
    hole = Image.new("L", (W, H), 255)
    ImageDraw.Draw(hole).rectangle([x0 + 2 * SS, y0 + 1 * SS, x1 - 3 * SS, y1 - 3 * SS], fill=0)

    # rivets on the sides and square plates in the lower corners
    for i in range(7):
        y = y0 + (y1 - y0) * (i + 0.5) / 7
        for x in (m + 24 * SS + 13 * SS, W - m - 37 * SS):
            r = 6 * SS
            d.ellipse([x - r, y - r, x + r, y + r], fill=(18, 22, 25, 255))
            r = 4.4 * SS
            d.ellipse([x - r, y - r, x + r, y + r], fill=(138, 114, 70, 255))
            d.ellipse([x - r * 0.6, y - r * 0.7, x, y - r * 0.1], fill=(216, 190, 134, 255))
    for s in (0, 1):
        cx, cy = (m + 46 * SS, H - m - 46 * SS) if s == 0 else (W - m - 46 * SS, H - m - 46 * SS)
        for r, color in ((40, (14, 17, 19)), (37, (128, 106, 64)), (33, (30, 37, 42)), (20, (128, 106, 64)), (16, (18, 22, 26)), (7, (190, 160, 100))):
            r *= SS
            d.polygon([(cx - r, cy), (cx, cy - r), (cx + r, cy), (cx, cy + r)], fill=color + (255,))
    out.putalpha(ImageChops.multiply(out.getchannel("A"), hole))

    # the badge of the level, at 0.9545, 0.0492 with the radius 0.0434 of the width
    d = ImageDraw.Draw(out)
    cx, cy, r0 = 0.9545 * W, 0.0492 * H, 0.0434 * W * 0.92
    for k, color in ((1.0, (12, 15, 17)), (0.96, (190, 152, 88)), (0.84, (84, 66, 36)), (0.79, (10, 11, 12))):
        r = r0 * k
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (255,))
    save(out, (w, h), "nbstat_frame.png")


def symbol(kind, n):
    """The picture of a page in a square of n pixels: a scroll, two swords, a hammer over an anvil, a cuirass, a star in a wreath."""
    im = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(im)
    p = lambda pts: [(n * (0.5 + x), n * (0.5 + y)) for x, y in pts]

    def turned(pts, deg, cx=0.0, cy=0.0):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        return p([(cx + x * c - y * s, cy + x * s + y * c) for x, y in pts])

    if kind == 0:
        d.rectangle(p([(-0.26, -0.32), (0.26, 0.32)])[0] + p([(-0.26, -0.32), (0.26, 0.32)])[1], fill=255)
        for y in (-0.36, 0.36):
            d.rounded_rectangle(p([(-0.36, y - 0.07)])[0] + p([(0.36, y + 0.07)])[0], n * 0.07, fill=255)
        for i in range(5):
            y = -0.2 + i * 0.1
            d.rectangle(p([(-0.18, y - 0.016)])[0] + p([(0.18 if i < 4 else 0.04, y + 0.016)])[0], fill=0)
    elif kind == 1:
        for s in (-1, 1):
            for part in ([(-0.045, 0.22), (-0.045, -0.36), (0, -0.46), (0.045, -0.36), (0.045, 0.22)],
                         [(-0.15, 0.22), (0.15, 0.22), (0.15, 0.275), (-0.15, 0.275)], [(-0.03, 0.27), (0.03, 0.27), (0.03, 0.42), (-0.03, 0.42)]):
                wide = turned([(x * 1.6, y) for x, y in part], s * 42)
                if s == 1:
                    d.polygon(wide, fill=0)
                d.polygon(turned(part, s * 42), fill=255)
    elif kind == 2:
        d.polygon(p([(-0.42, 0.06), (0.36, 0.06), (0.36, 0.14), (0.14, 0.22), (0.12, 0.32), (0.24, 0.40), (-0.24, 0.40), (-0.12, 0.32),
                     (-0.14, 0.22), (-0.30, 0.17)]), fill=255)
        d.polygon(turned([(-0.03, -0.02), (0.03, -0.02), (0.03, 0.36), (-0.03, 0.36)], -52, -0.09, -0.21), fill=255)
        d.polygon(turned([(-0.16, -0.09), (0.16, -0.09), (0.16, 0.06), (-0.16, 0.06)], -52, -0.09, -0.21), fill=255)
    elif kind == 3:
        half = [(0.0, -0.24), (0.10, -0.30), (0.16, -0.38), (0.30, -0.34), (0.40, -0.20), (0.30, -0.08), (0.24, 0.06), (0.24, 0.36), (0.0, 0.42)]
        d.polygon(p(half + [(-x, y) for x, y in reversed(half)]), fill=255)
        d.line(p([(0, -0.2), (0, 0.4)]), fill=0, width=max(1, n // 40))
        for y in (0.10, 0.22):
            d.line(p([(-0.24, y), (0, y + 0.05), (0.24, y)]), fill=0, width=max(1, n // 45))
    else:
        star = []
        for i in range(10):
            r = 0.24 if i % 2 == 0 else 0.10
            a = math.radians(-90 + i * 36)
            star.append((r * math.cos(a), r * math.sin(a) - 0.06))
        d.polygon(p(star), fill=255)
        for s in (-1, 1):
            for i in range(6):
                a = math.radians(90 - s * (18 + i * 22))
                x, y = 0.38 * math.cos(a), 0.38 * math.sin(a)
                leaf = [(0, -0.085), (0.034, 0), (0, 0.085), (-0.034, 0)]
                d.polygon(turned(leaf, math.degrees(a) + 90 + s * 62, x, y), fill=255)
    return im


def shield(i, width, color):
    w, h = width, 186
    W, H = w * SS, h * SS

    def outline(k):
        k *= SS
        return [(6 * SS + k, 4 * SS + k), (W - 6 * SS - k, 4 * SS + k), (W - 6 * SS - k, 0.60 * H - k * 0.5), (W / 2, H - 5 * SS - k * 1.25),
                (6 * SS + k, 0.60 * H - k * 0.5)]

    def cut(k):
        m = Image.new("L", (W, H), 0)
        ImageDraw.Draw(m).polygon(outline(k), fill=255)
        return m

    y, x = np.mgrid[0:H, 0:W].astype("float32")
    light = np.clip(1.25 - np.sqrt(((x / W - 0.5) * 1.5) ** 2 + (y / H - 0.25) ** 2) * 1.5, 0.22, 1.25)[..., None]
    for on in (False, True):
        base = color if on else (58, 62, 64)
        field = Image.fromarray(np.clip(np.array(base, "float32") * light, 0, 255).round().astype("uint8"), "RGB")
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        out.paste((9, 11, 12), (0, 0), cut(0))
        out.paste(metal((W, H), BRASS if on else STEEL, 1.3 if on else 1.05, 0.6), (0, 0), cut(2))
        out.paste((12, 14, 15), (0, 0), cut(7))
        out.paste(field, (0, 0), cut(9))
        n = int(94 * SS)
        s = symbol(i, n)
        at = (W // 2 - n // 2, int(H * 0.42) - n // 2)
        dark = Image.new("L", (W, H), 0)
        dark.paste(s, (at[0] + 2 * SS, at[1] + 3 * SS))
        out.paste((6, 7, 8), (0, 0), dark.filter(ImageFilter.GaussianBlur(2 * SS)))
        out.paste(metal((n, n), (246, 234, 206) if on else (150, 154, 154), 1.05, 0.8), at, s)
        save(out, (w, h), f"nbstat_sh{i}_{'on' if on else 'off'}.png")


if __name__ == "__main__":
    slate()
    banner()
    frame()
    for number, (width_, color_) in enumerate(((183, (168, 146, 46)), (185, (166, 44, 38)), (186, (186, 104, 44)), (185, (36, 134, 138)), (188, (52, 136, 56)))):
        shield(number, width_, color_)
