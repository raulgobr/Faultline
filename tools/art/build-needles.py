#!/usr/bin/env python3
"""Paint the twigs of the forest trees: public/art/pbr/needles-color.webp and needles-detail.webp.

usage: python3 -I tools/art/build-needles.py [--out folder] [--preview file.png]

Everything is drawn here, needle by needle, so there is no source to name. The picture is one more layer of the
photographed surfaces: its alpha is the leaf. The places of the sprites are those of CELLS in src/game/forest-atlas.js.
Every sprite has its stem end at the bottom and covers a real width in metres. The small ones at the end are whole
boughs for trees further away, put together from the large ones, so that a tree keeps its colour when it comes closer.
"""
import argparse
from pathlib import Path

import numpy as np
import scipy.ndimage as nd
from PIL import Image, ImageDraw

SIZE, SS = 1024, 4
OUT = Path(__file__).resolve().parents[2] / 'public' / 'art' / 'pbr'
# name: x, y, width and height in texels, width in metres
CELLS = {
    'spruce': (0, 0, 256, 512, .46), 'fringe': (256, 0, 256, 512, .46),
    'larch': (512, 0, 256, 512, .46), 'birch': (768, 0, 256, 512, .46),
    'pine': (0, 512, 256, 256, .36), 'pine2': (256, 512, 256, 256, .52),
    'beech': (512, 512, 256, 256, .50), 'beech2': (768, 512, 256, 256, .50),
    'bare': (0, 768, 256, 256, .90), 'beard': (256, 768, 256, 256, .90),
    'spruceBough': (512, 768, 128, 128, 2.2), 'pineBough': (640, 768, 128, 128, 1.7),
    'larchBough': (768, 768, 128, 128, 2.2), 'birchBough': (896, 768, 128, 128, 1.9),
    'beechBough': (512, 896, 128, 128, 1.9), 'bareBough': (640, 896, 128, 128, 2.2),
    'spruceSkirt': (768, 896, 128, 128, 2.6), 'pineCap': (896, 896, 128, 128, 2.2),
}


def rgb(r, g, b):
    return np.array([r, g, b], float)


class Sprite:
    """A picture in metres: x to both sides of the stem, y up from its foot."""

    def __init__(self, name, ss=SS):
        _, _, self.w, self.h, self.metres = CELLS[name]
        self.k = self.w * ss / self.metres
        self.ss = ss
        size = self.w * ss, self.h * ss
        self.image, self.mask = Image.new('RGB', size), Image.new('L', size)
        self.ink, self.cut = ImageDraw.Draw(self.image), ImageDraw.Draw(self.mask)

    def at(self, p):
        return self.w * self.ss * .5 + p[0] * self.k, self.h * self.ss - p[1] * self.k

    def line(self, points, width, colour):
        pts, w = [self.at(p) for p in points], max(1, round(width * self.k))
        self.ink.line(pts, tuple(int(max(0, min(255, c))) for c in colour), w, joint='curve')
        self.cut.line(pts, 255, w, joint='curve')

    def shape(self, points, colour):
        pts = [self.at(p) for p in points]
        self.ink.polygon(pts, tuple(int(max(0, min(255, c))) for c in colour))
        self.cut.polygon(pts, 255)

    def shade(self, dark):
        """What lies below gets darker before the next layer goes on top."""
        self.image = self.image.point(lambda v: int(v * dark))
        self.ink = ImageDraw.Draw(self.image)

    def done(self):
        """Reduced to its texels, with the colours of the leaves carried out into the empty part."""
        a = np.asarray(self.mask, float) / 255
        c = np.asarray(self.image, float) * a[..., None]
        n = self.ss
        a = a.reshape(self.h, n, self.w, n).mean((1, 3))
        c = c.reshape(self.h, n, self.w, n, 3).mean((1, 3))
        a[:3], a[-1:], a[:, :3], a[:, -3:] = 0, 0, 0, 0
        return spread(c, a)


def spread(c, a):
    """Colour times cover in, plain colour and cover out."""
    out, weight = c.copy(), a.copy()
    for sigma in (1.2, 3, 8, 24):
        soft = np.dstack([nd.gaussian_filter(c[..., i], sigma) for i in range(3)])
        cover = nd.gaussian_filter(a, sigma)
        gap = weight < .04
        out[gap] = (soft[gap] / np.maximum(cover[gap], 1e-6)[..., None]) * .04
        weight[gap] = np.where(cover[gap] > 1e-5, .04, 0)
    colour = out / np.maximum(weight, 1e-4)[..., None]
    colour[weight < .01] = c.sum((0, 1)) / a.sum()
    return np.clip(colour, 0, 255), a


def path(start, angle, length, bend, n=10):
    """Angles from straight up, positive to the right."""
    pts, p = [np.array(start, float)], np.array(start, float)
    for i in range(n):
        a = angle + bend * i / n
        p = p + np.array([np.sin(a), np.cos(a)]) * length / n
        pts.append(p)
    return pts


def along(pts, t):
    f = min(max(t, 0), .9999) * (len(pts) - 1)
    i = int(f)
    d = pts[i + 1] - pts[i]
    return pts[i] + d * (f - i), np.arctan2(d[0], d[1])


def needled(s, pts, rng, long, gap, tone, lift=0., width=.0014, flat=1.05, young=0.):
    """A shoot with needles to both sides and some that point at the eye."""
    total = sum(np.linalg.norm(pts[i + 1] - pts[i]) for i in range(len(pts) - 1))
    for i in range(int(total / gap)):
        t = (i + rng.random()) * gap / total
        p, a = along(pts, t)
        size = long * (1 - .45 * max(0, t - .75) / .25) * rng.uniform(.8, 1.12)
        for side in (-1, 1, rng.choice((-1, 1))):
            b = a + side * rng.uniform(.35, 1) * flat
            colour = tone * rng.uniform(.62, 1.22) * (1 + lift) * (1 + young * t * np.array([.55, .36, .1]))
            s.line([p, p + np.array([np.sin(b), np.cos(b)]) * size], width * rng.uniform(.8, 1.2), colour)
    s.line(pts, .0022, rgb(92, 70, 46) * (.8 + lift))


SPRUCE = rgb(58, 86, 47)


def spruce(name, rng, open_=0., reach=.205, pairs=23):
    s = Sprite(name)
    high = s.h / s.w * s.metres
    axis = path((0, 0), rng.uniform(-.05, .05), high * .93, rng.uniform(-.12, .12), 14)
    for layer, (dark, lift) in enumerate(((.55, -.25), (.62, 0), (1, .22))):
        for i in range(pairs):
            u = (i + rng.uniform(.1, .9)) / pairs
            if rng.random() < open_:
                continue
            for side in (-1, 1):
                p, a = along(axis, u * .97)
                wide = reach * (1 - u) ** .72 * min(1, .5 + u * 4) * rng.uniform(.72, 1.08) + .035
                if layer == 0:
                    wide *= 1.02
                if layer == 2:
                    wide *= .72
                twig = path(p, a + side * rng.uniform(.82, 1.12), wide, -side * rng.uniform(.2, .55), 6)
                needled(s, twig, rng, .0165, .0030, SPRUCE, lift, young=1. if layer else .4)
                if wide > .12 and layer < 2:
                    for v in (.35, .55, .75):
                        q, b = along(twig, v)
                        for way in (-1, 1):
                            needled(s, path(q, b + way * .85, wide * .30 * rng.uniform(.7, 1.1), -way * .3, 4), rng, .0145,
                                    .0032, SPRUCE, lift, young=.8)
        if layer < 2:
            s.shade(dark)
    needled(s, axis, rng, .017, .0028, SPRUCE, .15, young=.6)
    s.line(axis[:9], .0048, rgb(96, 74, 50))
    return s.done()


def fringe(name, rng):
    """Twigs that hang from a bough, side by side."""
    s = Sprite(name)
    high = s.h / s.w * s.metres
    for layer, (count, dark, lift) in enumerate(((7, .6, -.25), (6, .7, -.02), (5, 1, .2))):
        for i in range(count):
            x = ((i + .5) / count - .5) * s.metres * .74 + rng.uniform(-.02, .02)
            long = high * rng.uniform(.52, .93) * (1 - 1.1 * abs(x) / s.metres * .8)
            twig = path((x * .55, 0), x * .55, long, rng.uniform(-.2, .2) - x * .6, 12)
            for j in range(int(long / .055)):
                p, a = along(twig, (j + rng.random()) * .055 / long)
                for side in (-1, 1):
                    if rng.random() < .8:
                        needled(s, path(p, a + side * rng.uniform(.5, .9), rng.uniform(.03, .075) * (1.2 - j * .055 / long),
                                        -side * .4, 4), rng, .0155, .0033, SPRUCE, lift, young=.9)
            needled(s, twig, rng, .0165, .0031, SPRUCE, lift, young=.7)
        if layer < 2:
            s.shade(dark)
    return s.done()


PINE = rgb(84, 106, 74)


def tuft(s, rng, foot, angle, long, lift, count=150, size=.055):
    shoot = path(foot, angle, long, rng.uniform(-.3, .3), 8)
    s.line(shoot, .0055, rgb(122, 88, 58) * (.8 + lift))
    for i in range(count):
        t = rng.random() ** .72
        p, a = along(shoot, .18 + .82 * t)
        b = a + rng.normal(0, .62) * (1.25 - .5 * t)
        bend, l = rng.uniform(-.25, .25), size * rng.uniform(.72, 1.15)
        way = np.array([np.sin(b), np.cos(b)])
        tone = PINE * rng.uniform(.66, 1.3) * (1 + lift) * rgb(1 + rng.uniform(-.06, .12), 1, 1 + rng.uniform(-.1, .1))
        s.line([p, p + way * l * .5, p + way * l + np.array([way[1], -way[0]]) * bend * l * .4], .0015, tone)


def pine(name, rng, shoots):
    s = Sprite(name)
    for layer, (dark, lift) in enumerate(((.55, -.25), (.62, 0), (1, .2))):
        for foot, angle, long, size in shoots:
            tuft(s, rng, (foot[0] + rng.uniform(-.004, .004), foot[1]), angle + rng.uniform(-.1, .1), long, lift, 170, size)
        if layer < 2:
            s.shade(dark)
    return s.done()


def larch(name, rng):
    s = Sprite(name)
    high = s.h / s.w * s.metres
    axis = path((0, 0), 0, high * .92, rng.uniform(-.15, .15), 14)
    twigs = [(axis, .0040)]
    for i in range(15):
        u, side = (i + rng.uniform(.1, .8)) / 15, 1 if i % 2 else -1
        p, a = along(axis, u * .95)
        twigs.append((path(p, a + side * rng.uniform(.7, 1.1), .22 * (1 - u) ** .7 + .04, side * rng.uniform(-.1, .6), 8), .0024))
    tone = rgb(134, 150, 66)
    for dark, lift in ((.6, -.2), (1, .12)):
        for pts, w in twigs:
            total = sum(np.linalg.norm(pts[i + 1] - pts[i]) for i in range(len(pts) - 1))
            s.line(pts, w, rgb(150, 116, 74) * (.8 + lift))
            for i in range(int(total / .0155)):
                p, a = along(pts, (i + rng.random()) * .0155 / total)
                turn, mine = rng.uniform(0, 6.3), tone * rng.uniform(.78, 1.2)
                for n in range(13):
                    b = turn + n * .4833
                    l = rng.uniform(.012, .024)
                    s.line([p, p + np.array([np.sin(b), np.cos(b)]) * l], .0014, mine * rng.uniform(.8, 1.2) * (1 + lift))
        if dark < 1:
            s.shade(dark)
    return s.done()


def leaf(s, foot, angle, long, wide, tone, rng, veins=6, point=1.):
    """A blade with its rib. Half of it lies in the shade of the fold."""
    c, n = np.array([np.sin(angle), np.cos(angle)]), np.array([np.cos(angle), -np.sin(angle)])
    ts = np.linspace(0, 1, 13)
    edge = np.sin(np.pi * ts ** (.72 * point)) ** .8 * wide * .5
    left = [foot + c * long * t + n * e for t, e in zip(ts, edge)]
    right = [foot + c * long * t - n * e for t, e in zip(ts, edge)]
    s.shape(left + right[::-1], tone)
    s.shape(left + [foot + c * long * t for t in ts[::-1]], tone * rng.uniform(.74, .9))
    for i in range(veins):
        t = .12 + .7 * i / veins
        p = foot + c * long * t
        for way in (-1, 1):
            e = np.interp(min(1, t + .14), ts, edge)
            s.line([p, foot + c * long * min(1, t + .14) + n * way * e * .9], .0009, tone * .82)
    s.line([foot - c * long * .16, foot + c * long * .94], .0013, tone * 1.22 + 14)


def beech(name, rng, twigs):
    s = Sprite(name)
    for layer, (dark, lift) in enumerate(((.58, -.22), (.66, 0), (1, .16))):
        for foot, angle, long in twigs:
            axis = path(foot, angle + rng.uniform(-.08, .08), long, rng.uniform(-.3, .3), 9)
            s.line(axis, .0036, rgb(104, 88, 70) * (.85 + lift))
            count = int(long / .034)
            for i in range(count):
                p, a = along(axis, (i + .6) / count)
                side = 1 if (i + layer) % 2 else -1
                tone = rgb(98, 122, 50) * rng.uniform(.78, 1.2) * (1 + lift) * rgb(1 + rng.uniform(-.1, .22), 1, .95)
                leaf(s, p, a + side * rng.uniform(.5, 1.15), rng.uniform(.058, .082), rng.uniform(.030, .046), tone, rng)
            p, a = along(axis, 1)
            leaf(s, p, a, .07, .042, rgb(108, 132, 54) * (1 + lift), rng)
        if layer < 2:
            s.shade(dark)
    return s.done()


def birch(name, rng):
    """Thin twigs that hang down side by side, with small pointed leaves."""
    s = Sprite(name)
    high = s.h / s.w * s.metres
    for layer, (count, dark, lift) in enumerate(((4, .6, -.2), (4, .72, 0), (3, 1, .16))):
        for i in range(count):
            x = ((i + rng.uniform(.2, .8)) / count - .5) * s.metres * .62
            long = high * rng.uniform(.62, .94)
            twig = path((x * .2, 0), x * 1.7, long, -x * 2.1 + rng.uniform(-.12, .12), 14)
            s.line(twig, .0024, rgb(104, 72, 58) * (.9 + lift))
            for j in range(int(long / .021)):
                p, a = along(twig, (j + rng.random()) * .021 / long)
                side = 1 if j % 2 else -1
                tone = rgb(126, 142, 54) * rng.uniform(.74, 1.22) * (1 + lift) * rgb(1 + rng.uniform(-.12, .2), 1, .9)
                b = a + side * rng.uniform(.35, 1.2)
                foot = p + np.array([np.sin(b), np.cos(b)]) * .010
                leaf(s, foot, b * .8, rng.uniform(.026, .038), rng.uniform(.018, .026), tone, rng, 0, .72)
        if layer < 2:
            s.shade(dark)
    return s.done()


def bare(name, rng, beard=False):
    s = Sprite(name)

    def grow(p, a, long, w, depth):
        pts = path(p, a, long, rng.uniform(-.5, .5), 8)
        tone = rgb(118, 104, 88) * rng.uniform(.75, 1.15)
        s.line(pts, w, tone * .7)
        s.line([q + np.array([-w * .2, 0]) for q in pts], w * .5, tone * 1.15)
        if beard and depth < 4:
            for _ in range(int(long / .012)):
                q, _a = along(pts, rng.random())
                l, x = rng.uniform(.02, .09), rng.uniform(-.012, .012)
                s.line([q, q + (x, -l * .5), q + (x * .4, -l)], .0016, rgb(148, 156, 122) * rng.uniform(.7, 1.15))
        if depth >= 4:
            return
        for i in range(5 if depth else 9):
            q, b = along(pts, .16 + .82 * (i + rng.random()) / (5 if depth else 9))
            side = 1 if i % 2 else -1
            grow(q, b + side * rng.uniform(.55, 1.05), long * rng.uniform(.34, .52) * (1 - .3 * i / 9), w * .55, depth + 1)

    grow((0, 0), 0, .80, .013, 0)
    return s.done()


def bough(name, sprites, rng, layout):
    """A whole bough out of the twigs above, each at its true size, then shrunk until all of it is in the cell."""
    _, _, w, h, metres = CELLS[name]
    n = 4
    size = w * n * 2
    metres *= 2
    colour, cover = np.zeros((size, size, 3)), np.zeros((size, size))
    k = size / metres
    for which, x, y, angle, scale, light in layout(rng):
        rgb_, a = sprites[which]
        _, _, sw, sh, sm = CELLS[which]
        wide = max(2, int(sm * scale * k))
        tall = max(2, int(wide * sh / sw))
        sheet = Image.fromarray(np.dstack([np.clip(rgb_ * light, 0, 255), a * 255]).astype(np.uint8), 'RGBA')
        sheet = sheet.resize((wide, tall), Image.LANCZOS)
        # Turned about the foot of the twig.
        pad = Image.new('RGBA', (tall * 2 + 4, tall * 2 + 4))
        pad.paste(sheet, (tall + 2 - wide // 2, 2))
        pad = np.asarray(pad.rotate(-np.degrees(angle), Image.BICUBIC), float)
        px, py = int(size / 2 + x * k) - tall - 2, int(size - y * k) - tall - 2
        x0, y0, x1, y1 = max(0, px), max(0, py), min(size, px + pad.shape[1]), min(size, py + pad.shape[0])
        if x1 <= x0 or y1 <= y0:
            continue
        part = pad[y0 - py:y1 - py, x0 - px:x1 - px]
        a = part[..., 3:] / 255
        view = np.s_[y0:y1, x0:x1]
        soft = nd.gaussian_filter(a[..., 0], 3)[..., None]
        colour[view] = colour[view] * (1 - .3 * soft) * (1 - a) + part[..., :3] * a
        cover[view] = cover[view] * (1 - a[..., 0]) + a[..., 0]
    # The foot stays in the middle of the lower edge.
    rows, columns = np.where(cover > .3)
    half = max(size / 2 - columns.min(), columns.max() - size / 2, (size - rows.min()) / 2) + n
    box = int(size / 2 - half), int(size - 2 * half), int(size / 2 + half), size
    inner = w - 6, h - 4

    def fit(sheet):
        small = np.asarray(Image.fromarray(sheet.astype(np.float32)).crop(box).resize(inner, Image.BOX), float)
        full = np.zeros((h, w))
        full[3:3 + inner[1], 3:3 + inner[0]] = small
        return full

    return spread(np.dstack([fit(colour[..., i]) for i in range(3)]), fit(cover))


def fronds(which, long, wide, count, tip=.95):
    """Twigs to both sides of an axis that points up, the longest near its foot."""

    def layout(rng):
        for light in (.62, .82, 1.04):
            for i in range(count):
                u = (i + rng.random()) / count
                side = 1 if i % 2 else -1
                yield which, side * .02, u * long * .8 + .03, side * rng.uniform(.75, 1.25) * (1 - .5 * u), wide * (1 - .55 * u) * rng.uniform(.85, 1.1), light * rng.uniform(.9, 1.1)
            yield which, 0, long * .55, rng.uniform(-.1, .1), wide * tip * .8, light

    return layout


def clump(which, across, up, count, size, spin=1.1):
    """A cushion of tufts that stand up and out."""

    def layout(rng):
        for n in range(count):
            # Two numbers that never leave a hole.
            x, r = ((n * .754878) % 1) * 2 - 1, (n * .569840) % 1
            y = up * r * np.sqrt(max(0, 1 - x * x))
            yield which[n % len(which)], x * across, .12 + y, x * spin + rng.uniform(-.35, .35), size * rng.uniform(.85, 1.15), .58 + .5 * (n / count) * rng.uniform(.85, 1.1)

    return layout


def curtain(which, across, up, count, size):
    """Twigs that hang side by side, the lower ones over the upper ones."""

    def layout(rng):
        for n in range(count):
            x, r = ((n * .754878) % 1) * 2 - 1, n / count
            yield which, x * across, (1 - r) * up * (1 - .55 * x * x), x * .22 + rng.uniform(-.1, .1), size * rng.uniform(.8, 1.2), .60 + .46 * r * rng.uniform(.85, 1.1)

    return layout


# Mean colour of the leaves, linear: `mean` of LOOK in src/game/forest-models.js divided by PAINTED in
# src/render/materials/forest.js. Near twigs and whole boughs are brought to the same one.
MEANS = {
    'spruce': (.0186, .0300, .0092), 'fringe': (.0186, .0300, .0092), 'pine': (.0280, .0411, .0215), 'larch': (.0780, .0972, .0230),
    'birch': (.0534, .0620, .0150), 'beech': (.0411, .0585, .0142), 'bare': (.0570, .0432, .0306), 'beard': (.0570, .0500, .0330),
}
PAINTED = .6


def balanced(name, sprite):
    c, a = sprite
    want = next(v for k, v in MEANS.items() if name.startswith(k))
    linear = np.where(c <= 10.31, c / 3294.6, ((c / 255 + .055) / 1.055) ** 2.4)
    mean = (linear * a[..., None]).sum((0, 1)) / a.sum()
    linear = np.clip(linear * (np.array(want) / PAINTED / mean), 0, 1)
    return np.clip(np.where(linear <= .0031308, linear * 12.92, 1.055 * np.maximum(linear, 1e-9) ** (1 / 2.4) - .055), 0, 1) * 255, a


def paint():
    rng = np.random.default_rng(20270101)
    out = {
        'spruce': spruce('spruce', rng), 'fringe': fringe('fringe', rng), 'larch': larch('larch', rng), 'birch': birch('birch', rng),
        'pine': pine('pine', rng, [((0, 0), 0, .24, .062), ((.012, .10), .75, .11, .052), ((-.012, .08), -.8, .11, .052)]),
        'pine2': pine('pine2', rng, [((0, 0), .05, .37, .058), ((0, .10), .85, .20, .056), ((0, .15), -.8, .20, .056),
                                     ((0, .24), .6, .15, .054), ((0, .28), -.55, .13, .054)]),
        'beech': beech('beech', rng, [((0, 0), 0, .40), ((0, .09), .85, .22), ((0, .14), -.85, .23), ((0, .23), .7, .16), ((0, .27), -.65, .14)]),
        'beech2': beech('beech2', rng, [((0, 0), .12, .38), ((0, .06), -.9, .22), ((0, .12), .95, .24), ((.03, .22), -.6, .17), ((.05, .29), .75, .11)]),
        'bare': bare('bare', rng), 'beard': bare('beard', rng, True),
    }
    out['spruceBough'] = bough('spruceBough', out, rng, fronds('spruce', 2.1, 1.12, 15))
    out['larchBough'] = bough('larchBough', out, rng, fronds('larch', 2.05, .95, 13))
    out['bareBough'] = bough('bareBough', out, rng, fronds('bare', 2.1, 1.1, 7))
    out['pineBough'] = bough('pineBough', out, rng, clump(('pine2', 'pine'), .50, .92, 80, .95))
    out['pineCap'] = bough('pineCap', out, rng, clump(('pine2', 'pine'), .80, 1.25, 130, 1.0, .9))
    out['beechBough'] = bough('beechBough', out, rng, clump(('beech', 'beech2'), .62, 1.15, 84, .95, 1.))
    out['birchBough'] = bough('birchBough', out, rng, curtain('birch', .62, .95, 34, .95))

    def skirt(rng):
        # What hangs from the front of a tier of boughs, seen from the side.
        for light in (.6, .82, 1.02):
            for i in range(9):
                x = (i + rng.uniform(.2, .8)) / 9 - .5
                yield 'fringe', x * 1.9, .10 + rng.uniform(0, .5), x * 1.1, 1.15 * rng.uniform(.85, 1.2), light * rng.uniform(.9, 1.1)
                yield 'spruce', x * 1.3, .02, x * 2.0, 1.5 * rng.uniform(.85, 1.1), light * rng.uniform(.85, 1.05)

    out['spruceSkirt'] = bough('spruceSkirt', out, rng, skirt)
    return {name: balanced(name, sprite) for name, sprite in out.items()}


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--out', type=Path, default=OUT)
    args.add_argument('--preview', type=Path)
    args.add_argument('--quality', type=int, default=60)
    o = args.parse_args()
    colour, alpha = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE))
    sprites = paint()
    for name, (x, y, w, h, _) in CELLS.items():
        c, a = sprites[name]
        colour[y:y + h, x:x + w], alpha[y:y + h, x:x + w] = c, a
        print(name.ljust(12), 'cover', round(float(a.mean()), 3), 'mean', [int(v) for v in (c * a[..., None]).sum((0, 1)) / a.sum()])
    # The outline is sharp, what is inside of it need not be: this saves a third of the file.
    colour = np.dstack([nd.gaussian_filter(colour[..., i], .55) for i in range(3)])
    # Five steps of cover are enough for the card to filter, and half the size of 256.
    alpha = np.round(alpha * 4) / 4
    picture = Image.fromarray(np.dstack([colour, alpha * 255]).round().astype(np.uint8), 'RGBA')
    picture.save(o.out / 'needles-color.webp', quality=o.quality, method=6, exact=True)
    # Flat: the light on the needles is in the picture. Roughness .74.
    Image.new('RGB', (SIZE, SIZE), (128, 128, 189)).save(o.out / 'needles-detail.webp', lossless=True, method=6)
    for name in ('color', 'detail'):
        print(name, (o.out / f'needles-{name}.webp').stat().st_size // 1024, 'KB')
    if o.preview:
        back = Image.new('RGBA', picture.size, (150, 170, 190, 255))
        back.alpha_composite(picture)
        back.convert('RGB').save(o.preview)


if __name__ == '__main__':
    main()
