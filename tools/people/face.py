"""Paints the faces, one for every person: colour, height and roughness.

Every pixel of a face knows its place on the reference head in metres, see
anatomy.Reference. All features are drawn there, so one line is the eyebrow of
everybody. The skin itself is photographed, see complexion.py; colours are
factors on its tint. Heights are millimetres while painting.
"""
import numpy as np
from scipy.ndimage import gaussian_filter, zoom
import atlas
import complexion
import eyes
from anatomy import ramp
from bake import raster

FINE = 2
# Pupils of the painted eyes further away, and what the irises of the pictures
# of MakeHuman are turned into: brown, blue, green, grey, dark brown, hazel.
IRIS = ((.135, .080, .048), (.140, .175, .215), (.140, .152, .105), (.160, .175, .185), (.080, .048, .032), (.180, .125, .065))
EYE = (('brownlight', (.30, .175, .105)), ('blue', (.29, .355, .41)), ('green', (.31, .335, .235)), ('grey', (.36, .39, .405)), ('brownlight', (.165, .095, .060)), ('brownlight', (.39, .28, .155)))
# Right half of the mouth: height of the line between the lips, of the upper
# edge of the upper lip and of the lower edge of the lower one.
MOUTH_X = (0, .005, .010, .016, .021, .0245)
MOUTH = (1.5667, 1.5671, 1.5668, 1.5668, 1.5665, 1.5660)
UPPER = (1.5747, 1.5764, 1.5752, 1.5722, 1.5690, 1.5662)
LOWER = (1.5541, 1.5543, 1.5552, 1.5580, 1.5620, 1.5656)
# The chart is wider in front than its cell believes, so slopes need more height.
STRETCH = 1.9


def rgb(text):
    return np.array([int(text[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def speckle(shape, cells, seed, power=1.):
    """Random dots, softened to the size of 1/cells of the picture."""
    rng = np.random.default_rng(seed)
    small = rng.random(cells)
    return np.clip(zoom(small, (shape[0] / cells[0], shape[1] / cells[1]), order=1, grid_mode=True, mode='grid-wrap')[:shape[0], :shape[1]], 0, 1) ** power


def cloud(shape, size, seed):
    """Soft noise around 0, about -2 to 2. size: of its spots, in pixels."""
    out = gaussian_filter(np.random.default_rng(seed).normal(size=shape), size, mode='wrap')
    return out / out.std()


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
        self.skins = complexion.Skins(ref.source, ref.outer, ref.chart, cell, wrap=True, fine=FINE, depth=lambda tris: behind(ref.points, tris))
        self.brows = complexion.Brows(ref.source, ref, cell, FINE)
        # Millimetres per pixel in the middle of the face.
        self.mm = 1e3 * float(np.median(np.abs(np.gradient(self.y, axis=0))[self.shape[0] // 3:self.shape[0] // 2, self.shape[1] // 2]))


def behind(points, tris):
    """1 for faces that look back at the skull: the back of the ears."""
    p = points[tris]
    normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    away = p.mean(1) - [0, 1.62, .046]
    return ((normal * away * [1, 0, 1]).sum(1) < 0).astype(int)


class Face:
    def __init__(self, ground, person, number):
        self.g, self.seed = ground, 100 + number * 17
        self.person = person
        self.look = person.get('face', {})
        self.skin = rgb(person['colors']['skin'])
        self.hair = rgb(person['colors']['hair'])
        self.age, self.woman = person['body']['age'], person['sex'] == 'female'
        # Blood shows less through dark skin.
        self.pale = float(np.clip((self.skin @ [.3, .6, .1] - .22) / .42, 0, 1))
        self.k = np.ones(ground.shape + (3,))
        self.h = np.zeros(ground.shape)
        self.r = np.zeros(ground.shape)

    def times(self, mask, colour):
        self.k *= 1 + np.clip(mask, 0, 1)[..., None] * (np.asarray(colour, float) - 1)

    def cover(self, mask, colour):
        """Lays a colour over the skin, whatever the tint. The game can only double
        a tint, so what would be brighter gets darker and not yellow."""
        m = np.clip(mask, 0, 1)[..., None]
        part = np.asarray(colour) / self.skin
        self.k = self.k * (1 - m) + m * part / np.maximum(part.max(-1, keepdims=True) / 1.9, 1)

    def spot(self, x, y, wide, high, z=.05):
        g = self.g
        return np.exp(-((g.a - x) / wide) ** 2 - ((g.y - y) / high) ** 2) * (g.z > z)

    def line(self, points, half, soft=.0006):
        """A line on both halves of the face, thinner towards its ends."""
        d, t, _ = to_line(points, self.g.a, self.g.y)
        return ramp(d, half * (.35 + .65 * np.sin(np.pi * np.clip(t, .02, .98))) + soft, 0) * self.g.front

    def crease(self, points, half, deep, colour=(.90, .82, .80), share=1.):
        """A wrinkle: a valley with a soft bulge beside it, hardly any colour."""
        self.h -= deep * share * (self.line(points, half) - .30 * self.line(points, half * 3.2, .0012))
        self.times(self.line(points, half * .8) * share, colour)

    # ------------------------------------------------------------- the skin

    def photo(self):
        """The photographed skin as factors on its own middle tone. Its fine
        dark lines are pores and wrinkles, so they become depth as well."""
        g = self.g
        picture = g.skins.mixed(self.look.get('skins') or recipe(self.person))
        cheek = (g.z > .06) & (g.y > 1.585) & (g.y < 1.70) & (g.a < .055) & (g.lid > .014) & (g.eye < .1)
        tone = np.median(picture[cheek], 0)
        k = self.even(np.clip(picture / tone, .05, 1.9))
        # Smooth skin where the pictures have shaved hair and nobody wears any.
        if self.look.get('bald'):
            top = ramp(g.y, 1.690, 1.712) * (1 - .25 * ramp(g.turn, 1.5, 2.2))
            k = k * (1 - top[..., None]) + top[..., None] * (1 + .05 * np.clip(k - gaussian_filter(k, (6, 6, 0)), -.3, .3))
        self.k *= k
        light = k @ [.3, .6, .1]
        size = 1 / g.mm
        fine = light - gaussian_filter(light, 1.0 * size, mode='wrap')
        broad = gaussian_filter(light, .6 * size, mode='wrap') - gaussian_filter(light, 3.2 * size, mode='wrap')
        calm = 1 - np.clip(ramp(g.y, 1.695, 1.715) + ramp(g.turn, 1.25, 1.45) * ramp(g.y, 1.60, 1.64), 0, 1) * .8
        old = ramp(self.age, .60, .86)
        self.h += np.clip(fine * 1.5, -.12, .12) * calm + np.clip(broad * (1.3 + 1.6 * old), -.35, .25) * calm * g.front
        pores = np.clip(speckle(g.shape, (g.shape[0] // 2, g.shape[1] // 2), self.seed + 30) - .62, 0, 1) * 2.4
        where = self.spot(0, 1.60, .022, .022, .10) + self.spot(.030, 1.605, .020, .018) * .8 + self.spot(0, 1.69, .04, .014) * .6 + .25
        self.h -= pores * np.clip(where, 0, 1) * .055
        oily = self.spot(0, 1.602, .012, .026, .11) + .7 * self.spot(0, 1.690, .034, .016) + .5 * self.spot(.034, 1.617, .013, .009) + .4 * self.spot(0, 1.542, .012, .008)
        self.r += .05 - .16 * np.clip(oily, 0, 1) + .05 * (speckle(g.shape, (70, 80), self.seed + 31) - .5)

    def even(self, k):
        """The pictures are lit from the front and pieced together at temple and
        jaw. The broad tone goes there, pores and features stay."""
        g = self.g
        light = k @ [.3, .6, .1]
        skin = ramp(light, .42, .62) * ramp(light, 1.75, 1.5) * (g.eye < .05) * ramp(g.lid, .006, .012)
        skin = skin * (1 - self.spot(0, 1.5667, .027, .009) * g.front)
        size = 7.5 / g.mm
        soft = lambda x: gaussian_filter(x, size, mode=('nearest', 'wrap'))
        much = soft(skin) + 1e-3
        broad = np.stack([soft(k[..., i] * skin) for i in range(3)], -1) + 1e-3
        broad = np.clip(broad / much[..., None], .4, 1.7)
        inner = ramp(g.a, .060, .044) * ramp(g.y, 1.538, 1.556) * ramp(g.z, .055, .080)
        share = (.95 - .60 * inner) * np.clip(much * 4, 0, 1)
        return k / broad ** share[..., None]

    def blood(self):
        g, p, ruddy = self.g, .30 + .55 * self.pale, self.look.get('ruddy', 0.)
        mottled = cloud(g.shape, 11, self.seed)
        self.k *= (1 + .012 * mottled * .6)[..., None]
        self.k[..., 1:] *= (1 - (.014 + .018 * ruddy) * np.clip(mottled, -1, 2) * p)[..., None]
        much = p * (.62 + .9 * ruddy)
        self.times(self.spot(.041, 1.604, .018, .016) * much, (1.03, .89, .87))
        self.times(self.spot(0, 1.601, .014, .012, .12) * much, (1.03, .87, .85))
        self.times(self.spot(0, 1.538, .016, .011) * p * .6, (1.02, .92, .91))
        ear = ramp(g.turn, 1.35, 1.5) * ramp(g.turn, 2.1, 1.9) * ramp(np.abs(g.y - 1.62), .045, .03)
        self.times(ear * p, (1.02, .93, .915))
        if ruddy:
            # Broken veins on cheeks and nose.
            veins = ramp(np.abs(cloud(g.shape, 2.2, self.seed + 40)), .16, .02) * (self.spot(.036, 1.606, .015, .012) + self.spot(0, 1.603, .011, .009, .12))
            self.times(veins * ruddy * .55, (1.0, .72, .70))
        # The sun reaches the forehead, not what lies below chin and collar.
        self.times(ramp(g.y, 1.53, 1.505) * .5 * ramp(g.z, .0, .05), (.965, .94, .925))
        self.times(self.spot(.017, 1.637, .0050, .010) * .4, (.90, .84, .86))

    def marks(self):
        """Freckles, moles, spots of age, a scar, and skin that is not calm yet."""
        g, look = self.g, self.look
        rng = np.random.default_rng(self.seed + 50)

        def dots(count, low, high, size, dark, where, soft=.45):
            """Round spots of random size at random places of the face."""
            field = np.zeros(g.shape)
            x, y = rng.uniform(-.066, .066, count), rng.uniform(low, high, count)
            keep = rng.random(count) < where(np.abs(x), y)
            for px, py, s, d in zip(x[keep], y[keep], rng.uniform(*size, count)[keep], rng.uniform(.45, 1, count)[keep]):
                row = np.abs(g.y - py) < s * 2
                near = np.hypot(g.x[row] - px, (g.y[row] - py) * rng.uniform(.85, 1.2))
                close = np.where(g.z[row] > .05, near, 9.)
                if not close.size:
                    continue
                near = np.hypot(near, g.z[row] - g.z[row][np.argmin(close)])
                field[row] = np.maximum(field[row], ramp(near, s, s * soft) * d * (g.z[row] > .05))
            self.times(field, dark)
            return field
        cheeks = lambda x, y: np.exp(-((y - 1.612) / .020) ** 2) * (.35 + .65 * np.exp(-((x - .024) / .024) ** 2)) + .12
        if look.get('freckles'):
            much = look['freckles']
            dots(int(760 * much), 1.56, 1.70, (.0005, .0011), (.84, .72, .61), cheeks, .3)
            dots(int(120 * much), 1.57, 1.69, (.0010, .0017), (.89, .79, .69), cheeks, .2)
        if look.get('spots'):
            dots(int(60 * look['spots']), 1.56, 1.735, (.0011, .0036), (.82, .70, .60), lambda x, y: .25 + .75 * (x > .034), .2)
        if look.get('marks'):
            field = dots(int(34 * look['marks']), 1.53, 1.61, (.0010, .0021), (1.0, .72, .70), lambda x, y: .3 + .7 * (x > .018))
            self.h += field * .16
        dots(5, 1.53, 1.69, (.0005, .0009), (.58, .48, .43), lambda x, y: .8 * (x < .046))
        for x, y, s in look.get('moles', ()):
            near = np.hypot(g.x - x, g.y - y) + (g.z < .05)
            self.times(ramp(near, s * 1.25, s * .6), (.38, .27, .23))
            self.h += .45 * ramp(near, s * 1.2, 0)
        if look.get('scar'):
            d, t, _ = to_line(look['scar'], g.x, g.y)
            line = ramp(d, .0011, .0003) * g.front
            self.times(line, (1.16, 1.12, 1.12))
            self.h -= line * .28 - .12 * ramp(d, .0026, .0011) * g.front
            self.scar = line

    # ------------------------------------------------------------ features

    def eyes(self):
        """The socket, the fold of the lid and the lashes."""
        g = self.g
        skin = 1 - g.eye
        tired = ramp(self.age, .55, .85)
        self.times(ramp(g.lid, .012, .001) * g.over * skin * .55, (.90, .80, .79))
        self.times(ramp(g.lid, .011, .002) * (1 - g.over) * skin * (.30 + .40 * tired), (.88, .79, .80))
        fold = np.exp(-((g.lid - .0046) / .0010) ** 2) * g.over * ramp(g.a, .018, .024) * skin
        self.times(fold * .7, (.74, .62, .60))
        self.h -= fold * .35
        bag = np.exp(-((g.lid - .0085) / .0015) ** 2) * (1 - g.over) * ramp(g.a, .049, .040) * skin
        self.times(bag * (.15 + .45 * tired), (.82, .74, .74))
        self.h -= bag * (.10 + .35 * tired)
        liner = self.look.get('liner', 0.)
        if liner:
            self.times(ramp(g.lid, .013, .003) * g.over * skin * liner * .6, (.72, .62, .62))
        # The edge of the lids is dark with the roots of the lashes and moist.
        thick = .0014 + .0010 * liner + .0003 * self.woman
        dark = (.20, .15, .14) if self.woman else (.40, .31, .29)
        self.times(ramp(g.lid, thick, .0003) * g.over * skin, dark)
        self.times(ramp(g.lid, .0011 + .0004 * liner, .0002) * (1 - g.over) * skin * (.55 + .35 * liner), (.55, .40, .38))
        wing = self.line([(g.corner[0] - .003, g.corner[1] + .0012), (g.corner[0] + .003, g.corner[1] + .0014 + .0012 * liner)], .0007)
        self.times(wing * (.35 + .5 * liner) * skin, (.40, .32, .30))
        self.r -= ramp(g.lid, .004, .0005) * .12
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
        name, thick = self.look.get('brows', ('eyebrow001' if self.woman else 'eyebrow011', 1.))
        rng = np.random.default_rng(self.seed + 3)
        mask = g.brows.mask(name, thick=thick, up=rng.uniform(-.0008, .0008), turn=rng.uniform(-.0008, .0012), out=rng.uniform(-.0006, .0008))
        if hasattr(self, 'scar'):
            mask = mask * (1 - .9 * np.clip(self.scar * 1.5, 0, 1))
        tone = rgb(self.look['brow_tone']) if 'brow_tone' in self.look else self.hair
        grey = ramp(self.age, .74, .86)
        # Darker than the hair on the head, never lighter than the skin allows.
        colour = np.minimum(tone * (.62 + .25 * grey), self.skin * .72)
        soft = gaussian_filter(mask, .9 / g.mm)
        self.cover(np.clip(soft * .42 + mask * .80, 0, .93), colour)
        self.h += mask * .30 - soft * .05
        self.r += soft * .12

    def mouth(self):
        g = self.g
        middle, upper, lower = (np.interp(g.a, MOUTH_X, v) for v in (MOUTH, UPPER, LOWER))
        wide = ramp(g.a, .0252, .0228) * g.front
        body = ramp(g.y, upper + .0008, upper - .0006) * ramp(g.y, lower - .0009, lower + .0009) * wide
        faded = 1 - .45 * ramp(self.age, .65, .9)
        natural = np.array([.97, .82, .82]) * self.pale + np.array([.94, .84, .84]) * (1 - self.pale)
        self.times(body * faded, natural)
        amount, colour = self.look.get('lips', (0., '#a05050'))
        if amount:
            # Lipstick lies on the relief of the lips and keeps their light and dark.
            light = np.clip(gaussian_filter(self.k @ [.3, .6, .1], .7), .3, 1.3)
            self.cover(body * amount, rgb(colour)[None, None] * (light / max(.3, np.median(light[body > .9])))[..., None])
        above = ramp(g.y, middle - .0004, middle + .0004)
        self.times(body * above * .7, (.90, .86, .86))
        lines = speckle(g.shape, (10, g.shape[1] // 3), self.seed + 4) - .5
        self.k *= (1 + body * lines * .12)[..., None]
        self.h += body * lines * .30 + body * .10
        # A small valley around the lips, a pit in the corners and under them.
        edge = np.exp(-((g.y - upper - .0006) / .0009) ** 2) * wide
        self.h += edge * .16
        self.r -= body * (.10 + .12 * amount)
        gap = np.exp(-((g.y - middle) / .0009) ** 2) * ramp(g.a, .0262, .0235) * g.front
        self.times(gap, (.40, .25, .24))
        # Lips meet softly: neither the relief nor the shine crosses their line.
        near = np.exp(-((g.y - middle) / .0018) ** 2) * wide
        self.h *= 1 - near
        self.r += near * .35
        self.times(self.spot(.0252, 1.5655, .0030, .0024), (.78, .68, .68))
        self.times(self.spot(0, 1.5503, .014, .0030) * .5, (.88, .83, .82))

    def nose(self):
        self.times(self.spot(.0080, 1.5945, .0040, .0025, .11) * .8, (.40, .28, .27))
        self.times(self.line([(.0135, 1.6085), (.0182, 1.6035), (.0190, 1.5975), (.0155, 1.5935)], .0012, .0012) * .55, (.80, .70, .69))

    def lines(self):
        """What the years leave. A faint fold beside the mouth has everybody."""
        g, old = self.g, ramp(self.age, .57, .84) * self.look.get('folds', .7)
        self.crease([(.0195, 1.6010), (.0255, 1.5920), (.0305, 1.5800), (.0325, 1.5690)], .0015, .55, (.84, .75, .74), .20 + .80 * old)
        if old < .05:
            return
        rng = np.random.default_rng(self.seed + 60)
        for y, bend in ((1.6780, .0010), (1.6855, .0016), (1.6935, .0020), (1.7010, .0016)):
            y = y + rng.uniform(-.0012, .0012)
            self.crease([(0, y), (.015, y + bend), (.032, y + bend * .4), (.044, y - .0015)], .0009, .42, share=old * rng.uniform(.55, 1))
        x, y = g.corner[0] + .0035, g.corner[1]
        for up in (-.0062, -.0030, .0005, .0040, .0070):
            self.crease([(x, y + up * .3), (x + .010 + rng.uniform(0, .004), y + up * 1.4)], .0006, .32, share=old * rng.uniform(.6, 1))
        self.crease([(.0050, 1.6480), (.0042, 1.6560), (.0052, 1.6620)], .0009, .45, share=old)
        self.crease([(.0268, 1.5610), (.0290, 1.5520), (.0275, 1.5440)], .0012, .50, share=old)
        # Above the lips, below the eyes, across the neck.
        for px in (.003, .0075, .012, .0165):
            self.crease([(px, 1.5775), (px * 1.12, 1.5835)], .0004, .20, share=ramp(old, .4, 1) * 1.)
        for low, share in ((.0060, .8), (.0115, .6)):
            self.crease([(.020, 1.630 - low), (.032, 1.6275 - low), (.044, 1.6305 - low * .8)], .0006, .25, share=old * share)
        for y in (1.505, 1.488, 1.472):
            ring = np.exp(-((g.y - y - .008 * np.cos(g.turn * 1.6) + .008) / .0014) ** 2) * ramp(g.turn, 1.5, 1.0)
            self.h -= ring * .5 * old
            self.times(ring * old * .6, (.90, .82, .80))

    # --------------------------------------------------------------- beards

    def beard(self, kind, amount):
        g = self.g
        rough = (speckle(g.shape, (70, 70), self.seed + 8) - .5) * .007
        edge = np.interp(g.turn, [0, .22, .34, .62, 1.05, 1.32], [1.5905, 1.5890, 1.5760, 1.5800, 1.6010, 1.6300])
        under = np.interp(g.turn, [0, .7, 1.2, 1.5], [1.508, 1.516, 1.545, 1.575])
        if kind == 'short':
            edge = edge - .003
            under = under + .006
        cheek = ramp(g.y + rough, edge + .0040, edge - .0030)
        low = ramp(g.y + rough, under - .006, under + .007)
        whole = cheek * low * ramp(g.turn, 1.42, 1.28)
        # A moustache begins under the nose and falls towards the corners of the mouth.
        top = np.interp(g.a, [0, .007, .015, .024, .031, .036], [1.5872, 1.5886, 1.5868, 1.5785, 1.5690, 1.5600])
        foot = np.interp(g.a, [0, .010, .020, .0255, .030, .036], [1.5752, 1.5752, 1.5702, 1.5650, 1.5600, 1.5560])
        lip = ramp(g.y + rough * .45, top + .0014, top - .0022) * ramp(g.y + rough * .3, foot - .0012, foot + .0012) * ramp(g.a, .0355, .0290) * g.front
        # In the groove under the nose it is thinner.
        lip = lip * (1 - .45 * self.spot(0, 1.5850, .0026, .0060))
        chin = ramp(g.a + rough * .5, .0275, .0205) * ramp(g.y, 1.5530, 1.5490) * low
        # A narrow bridge joins both beside the mouth.
        bridge = ramp(np.abs(g.a - .0290 + rough * .2), .0042, .0022) * ramp(g.y, 1.5480, 1.5530) * ramp(g.y, 1.5700, 1.5640) * g.front
        chin = np.maximum(chin, bridge * .85)
        field = {'moustache': lip, 'goatee': np.maximum(lip, chin)}.get(kind, whole)
        middle, upper, lower = (np.interp(g.a, MOUTH_X, v) for v in (MOUTH, UPPER, LOWER))
        lips = ramp(g.y, lower - .0018, lower - .0002) * ramp(g.y, upper + .0018, upper + .0004) * ramp(g.a, .0275, .0245) * g.front
        nose = self.spot(0, 1.5935, .012, .0042, .10)
        thin = 1 - .35 * self.spot(.0165, 1.5490, .0050, .0060)
        field = field * (1 - lips) * (1 - np.clip(nose * 1.2, 0, 1)) * thin
        tone = rgb(self.look['beard_tone']) if 'beard_tone' in self.look else self.hair
        dots = speckle(g.shape, (g.shape[0] // 2, g.shape[1] // 2), self.seed + 9)
        if kind == 'stubble':
            # Shadow of hair below the skin, bluish on the pale, and its tips.
            shadow = np.array([.70, .74, .80]) * self.pale + np.array([.66, .68, .72]) * (1 - self.pale)
            self.times(field * amount * .75, shadow)
            tips = ramp(dots, .52, .86) * field
            self.cover(tips * amount * .62, np.minimum(tone * .8, self.skin * .6))
            self.h += tips * .14 * amount
            self.r += field * .10
            return
        # Longer hair lies in strands that run down and outwards.
        strand = speckle(g.shape, (46, g.shape[1] // 3), self.seed + 10) * .55 + speckle(g.shape, (90, g.shape[1] // 2), self.seed + 11) * .45
        clump = speckle(g.shape, (26, 80), self.seed + 12)
        full = np.clip(field * (.55 + 1.0 * amount) + (strand - .5) * .9 * field, 0, 1)
        light = np.clip(.36 + .72 * strand + .45 * (clump - .5), .25, 1.35)
        self.cover(np.clip(full, 0, .95), (tone * .86)[None, None] * light[..., None])
        self.h += full * ((strand - .5) * 1.1 + (clump - .5) * .9 + .3)
        self.r += full * .16

    def roots(self, field, strong=.86):
        """Short hair and shade on the skin along the hairline. field: distance to it."""
        big = zoom(field, FINE, order=1, mode='nearest', grid_mode=True)
        rough = speckle(self.g.shape, (60, self.g.shape[1] // 3), self.seed + 11) - .5
        thin = speckle(self.g.shape, (100, self.g.shape[1] // 2), self.seed + 12)
        mask = ramp(big + rough * .011, -.0075, .0070)
        self.cover(mask * strong * np.clip(.45 + thin, 0, 1), np.minimum(self.hair * .55, self.skin * .62))
        self.h += mask * thin * .25
        self.r += mask * .12

    def makeup(self):
        blush = self.look.get('blush', 0.)
        if blush:
            d, _, _ = to_line([(.040, 1.603), (.058, 1.617)], self.g.a, self.g.y)
            self.times(ramp(d, .019, .001) * blush * .55 * self.g.front, (1.03, .80, .80))

    def result(self, shade=None):
        if shade is not None:
            self.k *= warm(.18 + .82 * zoom(shade, FINE, order=1, mode='nearest', grid_mode=True))
        # The neck ends in plain skin, that is where the body goes on.
        plain = ramp(self.g.y, 1.450, 1.420)
        colour = np.clip((self.k * (1 - plain[..., None]) + plain[..., None]) * .5, 0, 1)
        return colour, self.h * (1 - plain) * STRETCH * 1e-3, np.clip(self.r, -.4, .4) * (1 - plain)


def recipe(person):
    """Which photographed skins suit a person without a choice of its own."""
    age, race = person['body']['age'], person['body'].get('race') or {'caucasian': 1}
    years = 'young' if age < .60 else 'middleage' if age < .78 else 'old'
    out = {f"{years}_{name}_{person['sex']}": share for name, share in race.items() if share > .24}
    # Two of three skins would blur each other.
    best = max(out, key=out.get)
    return {name: share if name == best else share * .5 for name, share in out.items()}


def paint(ground, person, number, shade=None, field=None):
    """Colour, height in metres and roughness of one face."""
    face = Face(ground, person, number)
    face.photo()
    face.blood()
    face.marks()
    face.lines()
    face.nose()
    face.makeup()
    face.mouth()
    face.eyes()
    if not face.woman:
        kind, amount = face.look.get('beard') or ('stubble', person.get('beard', .10))
        face.beard(kind, amount)
    face.brows()
    if field is not None:
        face.roots(field)
    return face.result(shade)


def pictures(canvas, dark):
    """What faces share. The faces themselves are painted one by one with paint()."""
    for cell, (name, tone) in zip(atlas.EYE, EYE):
        if canvas.wants(cell):
            canvas.put(cell, eyes.paint_eye(complexion.iris(complexion.data_folder(), name, cell.w * 3), tone, cell.w * 3))
    if canvas.wants(atlas.LASH):
        canvas.put(atlas.LASH, *eyes.paint_lashes(atlas.LASH))
    if canvas.wants(atlas.TEETH):
        canvas.put(atlas.MOUTH, eyes.paint_mouth(atlas.MOUTH))
        canvas.put(atlas.TEETH, *eyes.paint_teeth(atlas.TEETH))
