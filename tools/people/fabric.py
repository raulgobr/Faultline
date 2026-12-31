"""Cloth: weave, seams, pockets and buttons, painted in the place of the chart.
Every painter also makes a height in metres, from which the relief comes.

s runs around, t runs along. On trunks s is 0 behind and .5 in front, t is 0 at
1.50 m and 1 at the hem. On legs s is 0 inside, .25 in front, .5 outside. All
values are factors around 1 on neutral grey.
"""
import numpy as np
from PIL import Image, ImageDraw
import atlas


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Cloth:
    """One cell while it is painted, `fine` times larger than it will be."""

    def __init__(self, cell, fine=3, seed=1):
        self.cell, self.fine = cell, fine
        self.s, self.t = cell.grid(fine)
        self.rng = np.random.default_rng(seed)
        self.value = np.ones(self.s.shape + (3,))
        self.shape = self.s.shape
        self.height, self.rough = np.zeros(self.shape), np.zeros(self.shape)

    def times(self, factor):
        self.value *= factor if np.ndim(factor) == 3 else np.asarray(factor)[..., None]
        return self

    def noise(self, cells, amount, seed=0):
        from paint import noise
        return self.times(1 + amount * (noise(self.shape, cells, self.rng.integers(1 << 30) + seed) - .5) * 2)

    def weave(self, amount=.05):
        """Threads that are finer than a pixel of the result average to a tone."""
        return self.times(1 + amount * (self.rng.random(self.shape) - .5) * 2).noise((60, 60), amount * .8).noise((14, 14), amount * .9)

    def twill(self, amount=.05, pitch=.012):
        return self.times(1 + amount * np.sign(np.sin((self.s * 1.4 + self.t) / pitch * np.pi)))

    def distance(self, points, closed=False, wide=1.):
        """From every pixel to a line through points (s, t), in units of t.
        wide: how much of the height one full turn is."""
        p = np.array(points, float) * [wide, 1]
        if closed:
            p = np.concatenate([p, p[:1]])
        q = np.stack([self.s * wide, self.t], -1)
        best = np.full(self.shape, 9.)
        for a, b in zip(p[:-1], p[1:]):
            d = b - a
            k = np.clip(((q - a) @ d) / max(1e-12, d @ d), 0, 1)[..., None]
            best = np.minimum(best, np.linalg.norm(q - a - d * k, axis=-1))
        return best

    def seam(self, points, *, closed=False, wide=1., width=.004, dark=.32, light=.12, stitch=0.):
        """A seam: a dark line, a light ridge beside it, perhaps a stitch."""
        d = self.distance(points, closed, wide)
        self.times(1 - .62 * dark * np.exp(-(d / width) ** 2) + .5 * light * np.exp(-((d - width * 2.2) / width) ** 2))
        self.height += .0042 * light * np.exp(-((d - width * 2.0) / (width * 1.3)) ** 2) - .0034 * dark * np.exp(-(d / width) ** 2)
        # The thread pulls the cloth together in small steps.
        along = np.sin((self.s * wide * .8 + self.t) * 230 + 2 * np.sin(self.t * 31))
        self.height += .0011 * dark * along * np.exp(-((d - width * 2.4) / (width * 1.7)) ** 2)
        if stitch:
            dash = .5 + .5 * np.sign(np.sin((self.s * wide + self.t) * 420))
            ridge = np.exp(-((d - width * 2.6) / (width * .7)) ** 2) * dash
            self.times(1 + stitch * ridge)
            self.height += .0022 * stitch * ridge
        return self

    def creased(self, folds, places, scale=.5, shade=22., narrow=.85):
        """Folds of the close-up model again, finer, see folds.py. places: turn
        and height of a pixel from s and t. Valleys get a little shade."""
        s, t = self.s[::self.fine, ::self.fine], self.t[::self.fine, ::self.fine]
        turn, y = places(s, t)
        high = folds.at(turn, y, scale, narrow)
        self.height += larger(high, self.fine)
        return self.times(1 + np.clip(larger(high, self.fine) * shade, -.12, .05))

    def patch(self, points, *, wide=1., tone=.96, width=.004, dark=.34, lift=.10, stitch=0.):
        """A pocket: a field with a seam around it and shade below its edge."""
        inside = self.inside(points)
        self.times(np.where(inside, tone, 1))
        self.seam(points, closed=True, wide=wide, width=width, dark=dark, light=lift, stitch=stitch)
        self.height += np.where(inside, .0011, 0)
        below = np.roll(inside, max(1, int(.008 * self.shape[0])), 0) & ~inside
        return self.times(np.where(below, .88, 1))

    def inside(self, points):
        picture = Image.new('L', self.shape[::-1])
        c, k = self.cell, self.fine
        place = [((c.pad + s * (c.w - 2 * c.pad)) * k, (c.pad + t * (c.h - 2 * c.pad)) * k) for s, t in points]
        ImageDraw.Draw(picture).polygon(place, fill=255)
        return np.asarray(picture) > 127

    def button(self, s, t, *, wide=1., size=.010, tone=.45):
        d = np.hypot((self.s - s) * wide, self.t - t)
        self.times(1 - .35 * smooth(d, size * 1.7, size * .9) * (self.t > t - size * .3))
        inside = smooth(d, size, size * .75)[..., None]
        self.value = self.value * (1 - inside) + tone * (1 + .25 * np.sin(np.arctan2(self.t - t, self.s - s)))[..., None] * inside
        self.height += .0018 * inside[..., 0] * smooth(d, size * .25, size * .6)
        return self

    def rib(self, t0, t1, *, count=90, amount=.12):
        """Knitted edges: fine ribs along the cloth."""
        k = smooth(self.t, t0 - .004, t0 + .004) * smooth(self.t, t1 + .004, t1 - .004)
        wave = .5 + .5 * np.sin(self.s * count * 2 * np.pi)
        self.times(1 - amount * .7 * k * wave)
        self.height -= .0013 * k * wave + .0020 * np.exp(-((self.t - t0) / .006) ** 2)
        return self.times(1 - .16 * np.exp(-((self.t - t0) / .006) ** 2))

    def result(self):
        """Colour around .5, height in metres, roughness."""
        return self.value * .5, self.height, self.rough


def larger(picture, k):
    from scipy.ndimage import zoom
    return picture if k == 1 else zoom(picture, k, order=1, mode='nearest', grid_mode=True)


def height(hem, top=1.50):
    """t of a height in metres for a garment that ends at `hem`."""
    return lambda y: (top - y) / (top - hem)


def suit(cell):
    y = height(.80)
    c = Cloth(cell, seed=11).weave(.045).twill(.025, .010)
    front = [(.505, y(1.10)), (.508, y(.96)), (.512, y(.88)), (.535, y(.80))]
    c.seam(front, wide=1.5, width=.004, dark=.45)
    for h in (1.055, .955):
        c.button(.490, y(h), wide=1.5, size=.011, tone=.34)
    for side in (-1, 1):
        c.patch([(.5 + side * a, y(h)) for a, h in ((.075, .935), (.205, .945), (.205, .890), (.075, .880))], wide=1.5, tone=1.02, width=.0035)
        c.seam([(.5 + side * .27, y(1.36)), (.5 + side * .285, y(1.05)), (.5 + side * .27, y(.80))], wide=1.5, width=.003, dark=.20, light=.06)
        c.seam([(.5 + side * .115, y(1.20)), (.5 + side * .110, y(.95))], wide=1.5, width=.003, dark=.13, light=.05)
    c.patch([(.590, y(1.285)), (.675, y(1.292)), (.675, y(1.272)), (.590, y(1.265))], wide=1.5, tone=.95, width=.003)
    for s in (0, 1):
        c.seam([(s, y(1.46)), (s, y(.99))], wide=1.5, width=.003, dark=.18, light=.05)
        c.seam([(s, y(.99)), (s, y(.80))], wide=1.5, width=.004, dark=.50)
    return c.times(1 - .16 * smooth(c.t, .985, .995)).result()


def coat(cell):
    y = height(.47)
    c = Cloth(cell, seed=12).weave(.06).noise((90, 90), .035)
    c.seam([(.512, y(1.13)), (.512, y(.47))], wide=1.05, width=.0032, dark=.45)
    for h in (1.10, .98, .86, .74):
        c.button(.480, y(h), wide=1.05, size=.0105, tone=.36)
    for side in (-1, 1):
        c.patch([(.5 + side * a, y(h)) for a, h in ((.115, .93), (.165, .955), (.185, .80), (.135, .775))], wide=1.05, tone=1.03, width=.003)
        c.seam([(.5 + side * .26, y(1.36)), (.5 + side * .26, y(.47))], wide=1.05, width=.0026, dark=.20, light=.06)
    for s in (0, 1):
        c.seam([(s, y(1.46)), (s, y(.80))], wide=1.05, width=.0026, dark=.2, light=.05)
        c.seam([(s, y(.80)), (s, y(.47))], wide=1.05, width=.0035, dark=.5)
    return c.times(1 - .18 * smooth(c.t, .985, .994)).result()


def hoodie(cell):
    y = height(.90)
    c = Cloth(cell, seed=13).weave(.075).noise((120, 160), .05)
    pocket = [(.415, y(1.125)), (.585, y(1.125)), (.655, y(1.045)), (.655, y(.955)), (.345, y(.955)), (.345, y(1.045))]
    c.patch(pocket, wide=1.7, tone=1.03, width=.005, dark=.36, stitch=.10)
    for side in (-1, 1):
        c.seam([(.5 + side * .155, y(1.045)), (.5 + side * .085, y(1.125))], wide=1.7, width=.007, dark=.34)
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.95))], wide=1.7, width=.004, dark=.16)
    return c.rib(y(.952), 1.05, count=120, amount=.16).result()


def jacket(cell):
    y = height(.93)
    c = Cloth(cell, seed=14).weave(.05)
    for side in (-1, 1):
        c.seam([(.5 + side * .058, y(1.46)), (.5 + side * .052, y(1.1)), (.5 + side * .052, y(.93))], wide=1.7, width=.005, dark=.30, stitch=.12)
        c.patch([(.5 + side * a, y(h)) for a, h in ((.115, 1.10), (.135, 1.107), (.190, 1.005), (.170, .997))], wide=1.7, tone=.92, width=.004, dark=.42)
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.98))], wide=1.7, width=.004, dark=.20)
        c.seam([(.5 + side * .06, y(1.30)), (.5 + side * .24, y(1.315))], wide=1.7, width=.004, dark=.22, stitch=.08)
    c.seam([(0, y(1.33)), (.24, y(1.315))], wide=1.7, width=.004, dark=.22).seam([(.76, y(1.315)), (1, y(1.33))], wide=1.7, width=.004, dark=.22)
    return c.rib(y(.982), 1.05, count=110, amount=.20).result()


def shirt(cell):
    y = height(.985)
    c = Cloth(cell, seed=15).weave(.04)
    c.times(np.where(np.abs(c.s - .5) < .017, 1.035, 1))
    for side in (-1, 1):
        c.seam([(.5 + side * .017, y(1.45)), (.5 + side * .017, y(.98))], wide=2., width=.0045, dark=.24, light=.05)
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.98))], wide=2., width=.004, dark=.15)
    for h in np.arange(1.40, 1.0, -.085):
        c.button(.5, y(h), wide=2., size=.0095, tone=.62)
    c.patch([(.575, y(1.295)), (.685, y(1.295)), (.685, y(1.185)), (.63, y(1.170)), (.575, y(1.185))], wide=2., tone=1.015, width=.004, dark=.22)
    c.seam([(0, y(1.375)), (.23, y(1.390))], wide=2., width=.004, dark=.20).seam([(.77, y(1.390)), (1, y(1.375))], wide=2., width=.004, dark=.20)
    return c.result()


def plain(cell):
    """T-shirts and dresses share this one: no more than a soft knit."""
    return Cloth(cell, seed=16).weave(.045).noise((30, 40), .02).result()


def printed(cell):
    """A dress with a small print and a seam at the waist."""
    y = height(.50)
    c = Cloth(cell, seed=18).weave(.04)
    a, b = c.s * 26, c.t * 26
    row = np.floor(b)
    a = a + .5 * (row % 2)
    d = np.hypot(a % 1 - .5, b % 1 - .5)
    leaf = .24 + .07 * np.sin(np.arctan2(b % 1 - .5, a % 1 - .5) * 5 + row)
    c.times(1 + .42 * smooth(d, leaf, leaf - .10) - .30 * smooth(d, .09, .05))
    c.seam([(0, y(1.07)), (1, y(1.07))], width=.0035, dark=.34)
    for s in (.25, .75):
        c.seam([(s, y(1.34)), (s, y(.50))], width=.003, dark=.16)
    return c.result()


def work(cell):
    """Heavy jackets of rescuers: a covered zip, pockets with flaps."""
    y = height(.80)
    c = Cloth(cell, seed=17).weave(.06).twill(.03, .008)
    for s in (.470, .535):
        c.seam([(s, y(1.46)), (s, y(.79))], wide=1.5, width=.004, dark=.38, stitch=.10)
    for h in (1.36, 1.24, 1.08, .94):
        c.patch([(.476, y(h + .012)), (.529, y(h + .012)), (.529, y(h - .012)), (.476, y(h - .012))], wide=1.5, tone=.70, width=.003, dark=.3)
    for side in (-1, 1):
        c.patch([(.5 + side * a, y(h)) for a, h in ((.085, .985), (.205, .985), (.205, .870), (.085, .870))], wide=1.5, tone=1.02, width=.004, stitch=.10)
        c.patch([(.5 + side * a, y(h)) for a, h in ((.080, .993), (.210, .993), (.210, .955), (.080, .955))], wide=1.5, tone=1.05, width=.004)
        c.patch([(.5 + side * a, y(h)) for a, h in ((.095, 1.340), (.185, 1.340), (.185, 1.245), (.095, 1.245))], wide=1.5, tone=1.02, width=.004)
        c.seam([(.5 + side * .26, y(1.36)), (.5 + side * .26, y(.79))], wide=1.5, width=.004, dark=.22, stitch=.08)
    return c.result()


CAMO = np.array([(142, 134, 104), (98, 104, 72), (84, 72, 54), (52, 54, 42)]) / 255


def camouflage(cell, seed, wide, high):
    """Blots of four colours, broken up at their edges. wide, high: how many
    metres of cloth the cell covers, so that all blots have the same size."""
    from paint import noise
    c = Cloth(cell, seed=seed)
    h, w = c.shape
    rows, columns = high / .075, wide / .085
    grid = lambda k, n: noise((h, w), (max(2, round(rows * k)), max(2, round(columns * k))), seed * 10 + n)
    rough = (grid(5, 1) - .5) * .20 + (grid(11, 2) - .5) * .12
    out = np.broadcast_to(CAMO[0], (h, w, 3)).copy()
    for n, (tone, cut) in enumerate(zip(CAMO[1:], (.50, .60, .69))):
        mask = smooth(grid(1 + .3 * n, 5 + n) * .72 + grid(2.2, 9 + n) * .28 + rough, cut - .012, cut + .012)[..., None]
        out = out * (1 - mask) + tone * mask
    return c, out


def camo_top(cell):
    c, out = camouflage(cell, 21, 1.1, .62)
    y = height(.88)
    c.weave(.05).seam([(.5, y(1.46)), (.5, y(.88))], wide=1.7, width=.006, dark=.36)
    for side in (-1, 1):
        c.patch([(.5 + side * a, y(h)) for a, h in ((.075, 1.33), (.20, 1.345), (.20, 1.22), (.075, 1.205))], wide=1.7, width=.004)
    return out * c.value


def jeans(cell):
    c = Cloth(cell, seed=31).weave(.07).twill(.03, .006).noise((26, 12), .05)
    worn = np.exp(-((c.s - .26) / .10) ** 2) * (np.exp(-((c.t - .30) / .16) ** 2) + .8 * np.exp(-((c.t - .53) / .07) ** 2)) + .6 * np.exp(-((c.s - .74) / .10) ** 2) * np.exp(-((c.t - .24) / .08) ** 2)
    c.times(1 + .26 * worn)
    for k in range(7):
        a = .15 + .012 * k
        c.times(1 + .07 * np.exp(-((c.t - a - .10 * np.abs(c.s - .22) - .004 * k) / .0035) ** 2) * np.exp(-((c.s - .27) / .08) ** 2))
    legs(c)
    c.patch([(.63, .115), (.86, .115), (.86, .205), (.745, .225), (.63, .205)], wide=.55, tone=1.04, width=.0032, dark=.34, stitch=.20)
    c.seam([(.33, .045), (.36, .085), (.47, .105)], wide=.55, width=.0032, dark=.42, stitch=.18)
    c.seam([(.04, .05), (.05, .15)], wide=.55, width=.0032, dark=.34, stitch=.14)
    return c.times(1 - .22 * np.exp(-((c.t - .977) / .003) ** 2)).result()


def legs(c, dark=.30):
    for s in (0, 1):
        c.seam([(s, .16), (s, 1)], wide=.55, width=.0035, dark=dark)
    c.seam([(.5, .04), (.5, 1)], wide=.55, width=.0030, dark=dark, light=.10)
    c.seam([(0, .040), (1, .040)], wide=.55, width=.0025, dark=.30)
    return c


def suit_legs(cell):
    c = legs(Cloth(cell, seed=32).weave(.045).twill(.02, .006), .18)
    for s in (.25, .75):
        c.times(1 + .10 * np.exp(-((c.s - s) / .010) ** 2) * smooth(c.t, .10, .22) - .05 * np.exp(-((c.s - s - .028) / .014) ** 2) * smooth(c.t, .10, .22))
    return c.seam([(.40, .045), (.47, .16)], wide=.55, width=.003, dark=.34).result()


def cargo(c):
    legs(c, .26)
    c.patch([(.40, .42), (.64, .42), (.64, .575), (.40, .575)], wide=.55, tone=1.03, width=.0032, dark=.36, stitch=.08)
    c.patch([(.39, .412), (.65, .412), (.65, .452), (.39, .452)], wide=.55, tone=1.05, width=.0032, dark=.36)
    c.patch([(.10, .47), (.40, .47), (.40, .63), (.10, .63)], wide=.55, tone=.93, width=.0030, dark=.20)
    return c.seam([(.36, .045), (.44, .12)], wide=.55, width=.003, dark=.32)


def camo_legs(cell):
    c, out = camouflage(cell, 22, .52, .98)
    return out * cargo(c.weave(.05)).value


def work_legs(cell):
    return cargo(Cloth(cell, seed=33).weave(.06).twill(.03, .006)).result()


def sleeve(cell):
    c = Cloth(cell, seed=41).weave(.045).twill(.02, .012)
    c.seam([(0, 0), (0, 1)], width=.007, dark=.16).seam([(1, 0), (1, 1)], width=.007, dark=.16)
    c.seam([(0, .925), (1, .925)], width=.006, dark=.18)
    return c.button(.78, .945, size=.014, tone=.50).result()


def knit_sleeve(cell):
    c = Cloth(cell, seed=42).weave(.07).noise((60, 80), .05)
    c.seam([(0, 0), (0, 1)], width=.007, dark=.14).seam([(1, 0), (1, 1)], width=.007, dark=.14)
    return c.rib(.900, 1.1, count=34, amount=.18).result()


def camo_sleeve(cell):
    c, out = camouflage(cell, 23, .38, .73)
    return out * c.weave(.05).seam([(0, .93), (1, .93)], width=.007, dark=.25).value


def work_sleeve(cell):
    return Cloth(cell, seed=43).weave(.06).twill(.03, .012).seam([(0, .945), (1, .945)], width=.008, dark=.30).result()


def leather(cell):
    """Laced shoe. s runs from heel to toe, t from the opening to the sole."""
    c = Cloth(cell, seed=51).noise((20, 20), .03)
    c.seam([(.70, -.05), (.74, .5), (.76, 1.05)], width=.010, dark=.42, light=.16)
    c.seam([(.30, -.05), (.36, .35), (.42, 1.05)], width=.009, dark=.34)
    lace = (c.s > .44) & (c.s < .66) & (c.t < .30)
    c.times(np.where(lace, .72 + .55 * (.5 + .5 * np.sin(c.s * 200)), 1))
    return c.times(1 - .32 * smooth(c.t, .88, 1)).times(1 + .16 * smooth(c.s, .72, .95) * smooth(c.t, .8, .3)).result()


def sneaker(cell):
    c = Cloth(cell, seed=52).noise((30, 30), .02)
    c.seam([(.74, -.05), (.72, .45), (.80, 1.05)], width=.010, dark=.24, light=.06)
    c.seam([(.18, -.05), (.24, .5), (.22, 1.05)], width=.010, dark=.24)
    for k in range(3):
        c.times(1 - .55 * np.exp(-((c.s - .40 - .055 * k - .10 * c.t) / .010) ** 2) * smooth(c.t, .28, .36) * smooth(c.t, .92, .84))
    lace = (c.s > .45) & (c.s < .70) & (c.t < .30)
    c.times(np.where(lace, .80 + .25 * (.5 + .5 * np.sin(c.s * 190)), 1))
    return c.times(1 - .20 * smooth(c.t, .9, 1)).result()


def boot(cell):
    c = Cloth(cell, seed=53).noise((24, 24), .05)
    c.seam([(.74, .5), (.78, .75), (.80, 1.05)], width=.010, dark=.36, light=.12)
    c.seam([(.10, .55), (.32, .62), (.36, 1.05)], width=.010, dark=.32)
    lace = (c.s > .50) & (c.s < .72) & (c.t < .72)
    c.times(np.where(lace, .70 + .50 * (.5 + .5 * np.sin((c.t + c.s * .3) * 150)), 1))
    return c.times(1 - .30 * smooth(c.t, .88, 1)).times(1 - .25 * np.exp(-((c.t - .03) / .02) ** 2)).result()


def webbing(cell):
    """A carrier with rows of loops. The upper half is the front."""
    c = Cloth(cell, seed=61).weave(.08).noise((40, 40), .05)
    t = (c.t * 2) % 1
    row = (t * 7.5) % 1
    c.times(np.where(row < .55, 1.12, .84)).times(1 - .30 * np.exp(-((row - .55) / .06) ** 2) + .10 * np.exp(-(row / .08) ** 2))
    c.times(1 - .22 * np.exp(-((((c.s * 9) % 1) - .5) / .07) ** 2) * (row < .55))
    edge = np.minimum(np.minimum(t, 1 - t) * 1.1, np.minimum(c.s, 1 - c.s))
    return c.times(1 - .38 * np.exp(-(edge / .025) ** 2)).result()[0]


def belt(cell):
    c = Cloth(cell, seed=62).noise((4, 60), .05)
    return c.result()[0] * .32


def stripes(cell):
    c = Cloth(cell, seed=63)
    a = ((c.s * .8 + c.t * 1.6) * 5) % 1
    base = np.where((a < .16)[..., None], (.70, .66, .58), (.34, .07, .09))
    base = np.where(((a > .20) & (a < .25))[..., None], (.16, .10, .20), base)
    return base * (1 + .06 * (c.rng.random(c.shape) - .5))[..., None]


SWATCH = dict(white=(.86, .86, .85), black=(.085, .085, .09), metal=(.62, .61, .59), web=(.44, .44, .44), green=(.30, .34, .22), yellow=(.86, .70, .10), rubber=(.10, .10, .10),
              glass=(.07, .08, .10), gold=(.74, .58, .25), tan=(.44, .31, .20), red=(.50, .13, .13), navy=(.115, .135, .20), camo=(.40, .39, .28), cream=(.82, .78, .70), blue=(.16, .34, .62))


def swatch(cell, name, seed):
    c = Cloth(cell, seed=seed)
    if name == 'silver':
        # Reflective tape: silver between two bright edges.
        k = np.abs(c.t - .5)
        tape = np.array([.76, .77, .78]) * (.95 + .10 * np.sign(np.sin(c.s * 90) * np.sin(c.t * 60)))[..., None]
        return np.where((k > .30)[..., None], np.array([.80, .84, .16]), tape)
    return np.array(SWATCH[name]) * (1 + .10 * (c.rng.random(c.shape) - .5))[..., None]


STROKES = dict(P='00 06|00 30 41 42 33 03', O='10 30 41 45 36 16 05 01 10', L='00 06 46', I='20 26', C='41 30 10 01 05 16 36 45', E='40 00 06 46|03 33',
               F='40 00 06|03 33', R='00 06|00 30 41 42 33 03|23 46', M='06 00 23 40 46', D='00 06 26 45 41 20 00')


def lettering(cell, word, ink, ground, scale=4):
    """Block letters drawn as strokes, so that no font is needed."""
    w, h = cell.w * scale, cell.h * scale
    picture = Image.new('L', (w, h))
    pen = ImageDraw.Draw(picture)
    high = h * .56
    unit_, gap = high / 6, high / 6 * 1.55
    left = (w - len(word) * unit_ * 4 - (len(word) - 1) * gap * 1.15) / 2
    thick = int(unit_ * 1.35)
    for k, letter in enumerate(word):
        x0, y0 = left + k * (unit_ * 4 + gap * 1.15), (h - high) / 2
        for stroke in STROKES[letter].split('|'):
            p = [(x0 + int(q[0]) * unit_, y0 + int(q[1]) * unit_) for q in stroke.split()]
            pen.line(p, fill=255, width=thick, joint='curve')
            for a, b in p:
                pen.rectangle((a - thick / 2, b - thick / 2, a + thick / 2, b + thick / 2), fill=255)
    mask = np.asarray(picture, float)[..., None] / 255
    noise = 1 + .06 * (np.random.default_rng(7).random((h, w, 1)) - .5)
    return (np.array(ground) * (1 - mask) + np.array(ink) * mask) * noise


TOPS = dict(suit=suit, coat=coat, hoodie=hoodie, jacket=jacket, shirt=shirt, tee=plain, dress=printed, knit=hoodie, puffer=jacket, denim=jacket)
LEGS = dict(jeans=jeans, suit=suit_legs, chino=suit_legs, knit=suit_legs)
SLEEVES = dict(suit=sleeve, knit=knit_sleeve, plain=sleeve, puffer=sleeve)
SHOE = dict(leather=leather, sneaker=sneaker, boot=boot, heel=leather)
WORDS = dict(police=('POLICE', (.88, .88, .86), (.07, .075, .09)), fire=('FIRE', (.90, .86, .20), (.10, .09, .08)), medic=('MEDIC', (.92, .92, .92), (.10, .16, .30)))


def pictures(canvas, dark):
    """The cells of CLOTHES are painted in textile.py."""
    import textile
    textile.pictures(canvas, dark)
