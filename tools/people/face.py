"""Paints the faces, one for every person.

Every pixel of a face knows its place on the reference head in metres, see
anatomy.Reference. All features are drawn there, so one line is the eyebrow of
everybody. Colours are factors on the tint of the skin.
"""
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
from anatomy import ramp
from bake import raster

FINE = 3
IRIS = ((.135, .080, .048), (.140, .175, .215), (.140, .152, .105), (.160, .175, .185))
# Right half of the mouth: height of the line between the lips, of the upper
# edge of the upper lip and of the lower edge of the lower one.
MOUTH_X = (0, .005, .010, .016, .021, .0245)
MOUTH = (1.5667, 1.5671, 1.5668, 1.5668, 1.5665, 1.5660)
UPPER = (1.5747, 1.5764, 1.5752, 1.5722, 1.5690, 1.5662)
LOWER = (1.5541, 1.5543, 1.5552, 1.5580, 1.5620, 1.5656)


def rgb(text):
    return np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def speckle(shape, cells, seed, power=1.):
    """Random dots, softened to the size of 1/cells of the picture."""
    rng = np.random.default_rng(seed)
    small = rng.random(cells)
    return np.clip(zoom(small, (shape[0] / cells[0], shape[1] / cells[1]), order=1, grid_mode=True, mode='grid-wrap')[:shape[0], :shape[1]], 0, 1) ** power


def warm(shade):
    """Light that went through skin is red, so its shades are never grey."""
    return np.maximum(shade, .05)[..., None] ** np.array([.80, 1.10, 1.16])


def to_line(line, x, y):
    """Distance to a line of points, how far along it (0 to 1) and which side."""
    line = np.asarray(line, float)
    a, b = line[:-1], line[1:]
    step = np.linalg.norm(b - a, axis=1)
    start = np.concatenate([[0], np.cumsum(step)])
    best, along, side = np.full(x.shape, 9.), np.zeros(x.shape), np.zeros(x.shape)
    for k in range(len(a)):
        d = (b[k] - a[k]) / step[k]
        px, py = x - a[k, 0], y - a[k, 1]
        t = np.clip(px * d[0] + py * d[1], 0, step[k])
        away = np.hypot(px - t * d[0], py - t * d[1])
        near = away < best
        best = np.where(near, away, best)
        along = np.where(near, (start[k] + t) / start[-1], along)
        side = np.where(near, np.sign(py * d[0] - px * d[1]), side)
    return best, along, side


class Ground:
    """What all faces share: the place of every pixel on the reference head."""

    def __init__(self, ref, cell):
        self.shape = (cell.h * FINE, cell.w * FINE)
        tris, points, chart = ref.unrolled()
        corners = chart[tris].copy()
        corners[:, :, 0] -= np.round(corners[:, :, 0] - corners[:, :1, 0])
        patch = np.arange(len(tris)) >= ref.outer_count
        values = np.concatenate([points[tris], np.repeat(patch[:, None, None] * 1., 3, 1)], 2)
        picture, _ = raster(cell, corners, values, FINE, wrap=True)
        self.x, self.y, self.z, self.eye = np.moveaxis(picture, -1, 0)
        self.a = np.abs(self.x)
        self.turn = np.abs(np.arctan2(self.x, self.z - .046 - (self.y - 1.62) * .24))
        self.front = ramp(self.z, .05, .08)
        ring = ref.lids[0]
        ring = np.concatenate([ring, ring[:1]])
        near = (np.abs(self.y - 1.637) < .035) & (self.a < .075) & (self.z > .06)
        self.lid, self.over = np.full(self.shape, .05), np.zeros(self.shape)
        inner, outer = ring[np.argmin(ring[:, 0])], ring[np.argmax(ring[:, 0])]
        d, along, _ = to_line(ring[:, :2], self.a[near], self.y[near])
        self.lid[near] = d
        corners = np.interp(self.a[near], [inner[0], outer[0]], [inner[1], outer[1]])
        self.over[near] = self.y[near] > corners
        self.corner = outer
        self.tear = inner


class Face:
    def __init__(self, ground, person, number):
        self.g, self.seed = ground, 100 + number * 17
        self.person = person
        self.skin = rgb(person['colors']['skin'])
        self.hair = rgb(person['colors']['hair'])
        self.age, self.woman = person['body']['age'], person['sex'] == 'female'
        # Blood shows less through dark skin.
        self.pale = float(np.clip((self.skin @ [.3, .6, .1] - .22) / .42, 0, 1))
        self.k = np.ones(ground.shape + (3,))

    def times(self, mask, colour):
        self.k *= 1 + np.clip(mask, 0, 1)[..., None] * (np.asarray(colour, float) - 1)

    def cover(self, mask, colour):
        """Lays a colour over the skin, whatever the tint."""
        m = np.clip(mask, 0, 1)[..., None]
        self.k = self.k * (1 - m) + m * np.asarray(colour) / self.skin

    def spot(self, x, y, wide, high, z=.05):
        g = self.g
        return np.exp(-((g.a - x) / wide) ** 2 - ((g.y - y) / high) ** 2) * (g.z > z)

    def line(self, points, half, soft=.0006):
        """A line on both halves of the face, thinner towards its ends."""
        d, t, _ = to_line(points, self.g.a, self.g.y)
        return ramp(d, half * (.35 + .65 * np.sin(np.pi * np.clip(t, .02, .98))) + soft, 0) * self.g.front

    def blood(self):
        g, p = self.g, .35 + .65 * self.pale
        mottled = gaussian_filter(np.random.default_rng(self.seed).normal(size=g.shape), 16, mode='wrap')
        mottled /= mottled.std()
        fine = gaussian_filter(np.random.default_rng(self.seed + 1).normal(size=g.shape), 1.1, mode='wrap')
        fine /= fine.std()
        self.k *= (1 + .018 * mottled * [.5, 1.2, 1.1][0] + .016 * fine)[..., None]
        self.k[..., 1:] *= (1 - .016 * np.clip(mottled, -1, 2) * p)[..., None]
        self.times(self.spot(.041, 1.606, .019, .016) * p, (1.03, .91, .90))
        self.times(self.spot(0, 1.601, .015, .012, .12) * p, (1.03, .90, .89))
        self.times(self.spot(0, 1.538, .016, .011) * p, (1.02, .92, .91))
        ear = ramp(g.turn, 1.35, 1.5) * ramp(g.turn, 2.1, 1.9) * ramp(np.abs(g.y - 1.62), .045, .03)
        self.times(ear * p, (1.05, .84, .82))
        self.times(ramp(g.y, 1.52, 1.50) * .5, (.97, .95, .94))

    def eyes(self):
        """The socket, the fold of the lid and the lashes."""
        g = self.g
        skin = 1 - g.eye
        tired = ramp(self.age, .55, .85)
        self.times(ramp(g.lid, .013, .001) * g.over * skin, (.84, .76, .76))
        self.times(ramp(g.lid, .011, .002) * (1 - g.over) * skin * (.55 + .45 * tired), (.86, .78, .80))
        self.times(self.spot(.017, 1.6375, .0045, .008) * skin, (.82, .74, .74))
        fold = np.exp(-((g.lid - .0046) / .0011) ** 2) * g.over * ramp(g.a, .018, .024) * skin
        self.times(fold, (.68, .58, .57))
        bag = np.exp(-((g.lid - .0085) / .0016) ** 2) * (1 - g.over) * ramp(g.a, .049, .040) * skin
        self.times(bag * (.35 + .65 * tired), (.80, .72, .73))
        dark = (.16, .12, .11) if self.woman else (.34, .27, .25)
        self.times(ramp(g.lid, .0022 if self.woman else .0017, .0004) * g.over, dark)
        self.times(ramp(g.lid, .0013, .0002) * (1 - g.over) * .8, (.50, .38, .36))
        wing = self.line([(g.corner[0] - .003, g.corner[1] + .0012), (g.corner[0] + .003, g.corner[1] + .0014)], .0009)
        self.times(wing * (.8 if self.woman else .4) * skin, (.30, .24, .23))
        self.eyeball()

    def eyeball(self):
        """For the far levels, whose faces have no eyes of their own."""
        g, person = self.g, self.person
        r = np.hypot(g.a - .0312, g.y - 1.6368)
        white = np.array([.68, .645, .615]) * (1 - .45 * ramp(g.lid * g.over, .004, 0) * g.over)[..., None]
        ball = np.where((r < .0061)[..., None], np.array(IRIS[person['eyes']]) * .85, white)
        ball = np.where((r < .0028)[..., None], .03, ball)
        inside = ramp(g.eye, .3, .7)[..., None]
        self.k = self.k * (1 - inside) + inside * ball / self.skin

    def brows(self):
        g = self.g
        if self.woman:
            line, thick, strong = [(.0135, 1.6520), (.025, 1.6560), (.039, 1.6596), (.047, 1.6582), (.0555, 1.6528)], (.0028, .0026, .0008), .80
        else:
            line, thick, strong = [(.0125, 1.6506), (.024, 1.6538), (.038, 1.6568), (.047, 1.6556), (.0560, 1.6508)], (.0038, .0038, .0012), .86
        heavy = self.person.get('brow', 1.)
        d, t, side = to_line(line, g.a, g.y)
        rough = speckle(g.shape, (200, 150), self.seed + 3) - .5
        half = np.interp(t, [0, .55, 1], np.array(thick) * heavy)
        hairs = np.clip(.72 + .6 * (speckle(g.shape, (110, 330), self.seed + 2) - .35), .45, 1)
        mask = ramp(d + rough * .0007, half + .0011, half - .0012) * ramp(t, 0, .06) * hairs
        # Darker than the skin, whatever tint the hair gets in the game.
        grey = ramp(self.age, .72, .84)
        colour = np.array([.21, .17, .16]) * (1 - grey) + np.array([.56, .54, .56]) * grey
        self.times(mask * strong * g.front, colour)

    def mouth(self):
        g = self.g
        middle, upper, lower = (np.interp(g.a, MOUTH_X, v) for v in (MOUTH, UPPER, LOWER))
        wide = ramp(g.a, .0252, .0228) * g.front
        body = ramp(g.y, upper + .0009, upper - .0007) * ramp(g.y, lower - .0010, lower + .0010) * wide
        faded = 1 - .45 * ramp(self.age, .65, .9)
        made_up = self.person.get('lips', .0)
        natural = np.array([.93, .69, .69]) * self.pale + np.array([.86, .70, .71]) * (1 - self.pale)
        self.times(body * faded, natural * (1 - made_up) + np.array([.86, .40, .43]) * made_up)
        above = ramp(g.y, middle - .0004, middle + .0004)
        self.times(body * above, (.86, .82, .82))
        creases = speckle(g.shape, (12, 230), self.seed + 4) - .5
        self.k *= (1 + body * creases * .16)[..., None]
        shine = np.exp(-((g.y - (middle * .45 + lower * .55)) / .0022) ** 2 - (g.x / .012) ** 2) * g.front
        self.times(shine * .8, (1.10, 1.12, 1.12))
        gap = np.exp(-((g.y - middle) / .00095) ** 2) * ramp(g.a, .0262, .0235) * g.front
        self.times(gap, (.34, .22, .22))
        self.times(self.spot(.0252, 1.5655, .0030, .0024), (.74, .64, .64))
        self.times(self.spot(0, 1.5503, .014, .0030), (.85, .80, .79))
        self.times(self.spot(0, 1.5835, .0026, .005) * .5, (.92, .88, .88))

    def nose(self):
        self.times(self.spot(.0080, 1.5945, .0042, .0026, .11), (.36, .25, .24))
        self.times(self.line([(.0135, 1.6085), (.0182, 1.6035), (.0190, 1.5975), (.0155, 1.5935)], .0012, .0012) * .9, (.80, .70, .69))

    def lines(self):
        """What the years leave. A faint fold beside the mouth has everybody."""
        g, old = self.g, ramp(self.age, .60, .86)
        fold = [(.0195, 1.6010), (.0255, 1.5920), (.0305, 1.5800), (.0325, 1.5690)]
        self.times(self.line(fold, .0014, .0022) * (.22 + .78 * old), (.80, .71, .70))
        if old < .05:
            return
        for y, bend in ((1.6780, .0010), (1.6855, .0016), (1.6935, .0020)):
            self.times(self.line([(0, y), (.015, y + bend), (.032, y + bend * .4), (.044, y - .0015)], .0007, .0010) * old, (.84, .77, .76))
        x, y = g.corner[0] + .0035, g.corner[1]
        for up in (-.0045, .0005, .0055):
            self.times(self.line([(x, y + up * .3), (x + .010, y + up * 1.3)], .0005, .0009) * old, (.82, .74, .73))
        self.times(self.line([(.0050, 1.6480), (.0042, 1.6560), (.0052, 1.6620)], .0007, .0010) * old, (.84, .77, .76))
        self.times(self.line([(.0268, 1.5610), (.0290, 1.5520), (.0275, 1.5440)], .0010, .0018) * old, (.84, .76, .75))
        spots = speckle(g.shape, (60, 60), self.seed + 6) * speckle(g.shape, (90, 90), self.seed + 7)
        self.times(ramp(spots, .62, .74) * old * ramp(g.y, 1.60, 1.64) * .5, (.84, .72, .66))

    def beard(self, amount):
        g = self.g
        edge = np.interp(g.turn, [0, .22, .34, .62, 1.05, 1.32], [1.5905, 1.5890, 1.5760, 1.5800, 1.6010, 1.6300])
        rough = (speckle(g.shape, (90, 90), self.seed + 8) - .5) * .008
        under = np.interp(g.turn, [0, .7, 1.2, 1.5], [1.512, 1.518, 1.545, 1.575])
        cheek = ramp(g.y + rough, edge + .0045, edge - .0035)
        low = ramp(g.y + rough, under - .006, under + .008)
        ear = ramp(g.turn, 1.42, 1.28)
        middle, upper, lower = (np.interp(g.a, MOUTH_X, v) for v in (MOUTH, UPPER, LOWER))
        lips = ramp(g.y, lower - .0022, lower - .0002) * ramp(g.y, upper + .0024, upper + .0006) * ramp(g.a, .0275, .0245) * g.front
        nose = self.spot(0, 1.5925, .013, .0045, .10)
        # Hair is thin between chin and mouth corners.
        thin = 1 - .45 * self.spot(.0165, 1.5490, .0050, .0060)
        field = cheek * low * ear * (1 - lips) * (1 - np.clip(nose * 1.2, 0, 1)) * thin
        dots = speckle(g.shape, (330, 330), self.seed + 9) * .6 + speckle(g.shape, (170, 170), self.seed + 10) * .4
        full = ramp(np.array(amount), .45, .8)
        grain = (.55 + .9 * (dots - .3)) * (1 - full) + (.80 + .45 * (dots - .5)) * full
        self.times(field * np.clip(grain, 0, 1) * amount ** .75, (.34, .32, .34))

    def roots(self, field, strong=.86):
        """Short hair and shade on the skin along the hairline. field: distance to it."""
        big = zoom(field, FINE, order=1, mode='nearest', grid_mode=True)
        rough = speckle(self.g.shape, (75, 330), self.seed + 11) - .5
        thin = speckle(self.g.shape, (120, 420), self.seed + 12)
        mask = ramp(big + rough * .011, -.0075, .0070)
        grey = ramp(self.age, .72, .84) * .45
        self.times(mask * strong * np.clip(.55 + thin, 0, 1), np.array([.36, .30, .29]) * (1 - grey) + .8 * grey)

    def result(self, shade=None):
        if shade is not None:
            self.k *= warm(zoom(shade, FINE, order=1, mode='nearest', grid_mode=True))
        # The neck ends in plain skin, that is where the body goes on.
        plain = ramp(self.g.y, 1.455, 1.425)[..., None]
        return np.clip((self.k * (1 - plain) + plain) * .5, 0, 1)


def paint(ground, person, number, shade=None, field=None):
    face = Face(ground, person, number)
    face.blood()
    face.lines()
    face.nose()
    face.mouth()
    face.eyes()
    if not face.woman:
        face.beard(person.get('beard', .06))
    face.brows()
    if field is not None:
        face.roots(field)
    return face.result(shade)
