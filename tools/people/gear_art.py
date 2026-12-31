"""Pictures of uniforms and equipment: cloth with sewn pockets, webbing with its
stitches, worn metal, camouflage, emblems. Colour and height in metres."""
import numpy as np
import atlas
from fabric import CAMO, smooth


class Sheet:
    """One cell while it is painted: colour around 1 and the relief in metres.
    Places are given in metres from the left and from the top."""

    def __init__(self, cell, fine=2, seed=1, metres=None):
        self.cell, self.fine = cell, fine
        s, t = cell.grid(fine)
        self.wide, self.high = metres or cell.metres
        self.s, self.t = s, t
        self.x, self.y = s * self.wide, t * self.high
        self.shape = s.shape
        self.rng = np.random.default_rng(seed)
        self.tone = np.ones(self.shape)
        self.height = np.zeros(self.shape)
        self.rough = np.zeros(self.shape)

    def noise(self, size, stretch=1.):
        """Smooth noise from 0 to 1 with bumps of about `size` metres."""
        from paint import noise
        rows, columns = max(2, round(self.high / size)), max(2, round(self.wide / size / stretch))
        return noise(self.shape, (rows, columns), int(self.rng.integers(1 << 30)))

    def cloth(self, tone=.05, folds=.0006, slub=.00012):
        """Uneven dye, soft creases and a thread that is thicker here and there."""
        self.tone *= 1 + tone * (self.noise(.09) - .5) * 2 + tone * .6 * (self.noise(.02) - .5) * 2
        crease = 1 - np.abs(self.noise(.05, 1.7) - .5) * 2
        self.height += folds * (crease ** 3 - .3) + folds * .8 * (self.noise(.03, .7) - .5) + slub * (self.noise(.006) - .5)
        return self

    def distance(self, points, closed=False):
        p = np.array(points, float)
        if closed:
            p = np.concatenate([p, p[:1]])
        best, along, run = np.full(self.shape, 9.), np.zeros(self.shape), 0.
        for a, b in zip(p[:-1], p[1:]):
            d = b - a
            long = max(1e-9, float(np.hypot(*d)))
            k = np.clip(((self.x - a[0]) * d[0] + (self.y - a[1]) * d[1]) / long ** 2, 0, 1)
            gap = np.hypot(self.x - a[0] - d[0] * k, self.y - a[1] - d[1] * k)
            near = gap < best
            best, along = np.where(near, gap, best), np.where(near, run + k * long, along)
            run += long
        return best, along

    def seam(self, points, *, closed=False, deep=.0011, ridge=.0007, width=.0022, stitch=True, double=False, puckers=.0003):
        """A sewn line: a groove, a welt beside it and one or two rows of thread."""
        d, along = self.distance(points, closed)
        self.height += ridge * np.exp(-((d - width * 1.8) / (width * 1.6)) ** 2) - deep * np.exp(-(d / width) ** 2)
        self.height += puckers * np.sin(along / .009 * 2 * np.pi + 2 * np.sin(along * 40)) * np.exp(-(d / .010) ** 2)
        self.tone *= 1 - .22 * np.exp(-(d / (width * .8)) ** 2) + .05 * np.exp(-((d - width * 2) / width) ** 2)
        for off in ((.0050, .0110) if double else (.0050,)) if stitch else ():
            self.thread(d - off, along)
        return self

    def thread(self, d, along, pitch=.0042, wide=.0009, tone=.18):
        dash = smooth(np.abs((along / pitch) % 1 - .5), .36, .28)
        line = np.exp(-(d / wide) ** 2)
        self.height += (.0005 * dash - .0003 * (1 - dash)) * line
        self.tone *= 1 + (tone * dash - tone * 1.2 * (1 - dash)) * line

    def inside(self, points):
        from PIL import Image, ImageDraw
        picture = Image.new('L', self.shape[::-1])
        c, k = self.cell, self.fine
        place = [((c.pad + x / self.wide * (c.w - 2 * c.pad)) * k, (c.pad + y / self.high * (c.h - 2 * c.pad)) * k) for x, y in points]
        ImageDraw.Draw(picture).polygon(place, fill=255)
        return np.asarray(picture) > 127

    def pocket(self, points, *, thick=.0022, tone=1.0, double=True):
        """A patch sewn on all around: it stands up and throws a little shade."""
        inside = self.inside(points)
        d, along = self.distance(points, closed=True)
        self.height += thick * np.where(inside, smooth(d, 0, .0030), 0)
        self.tone *= np.where(inside, tone, 1 - .30 * np.exp(-(d / .0045) ** 2))
        for off in (.0040, .0100) if double else (.0040,):
            self.thread(np.where(inside, d - off, 9), along)
        return self

    def button(self, x, y, r=.0058, *, tone=.55, lift=.0026):
        d = np.hypot(self.x - x, self.y - y)
        on = smooth(d, r, r * .86)
        self.height += on * lift * (1 - .35 * smooth(d, r * .8, r * .3))
        for a in np.arange(4) * np.pi / 2 + .78:
            self.height -= .0012 * np.exp(-(np.hypot(self.x - x - np.cos(a) * r * .28, self.y - y - np.sin(a) * r * .28) / (r * .14)) ** 2)
        self.tone = self.tone * (1 - on) + tone * on
        self.tone *= 1 - .25 * np.exp(-((d - r * 1.15) / (r * .25)) ** 2)
        return self

    def bartack(self, x, y, wide=.012, high=.0026):
        k = smooth(np.abs(self.x - x), wide / 2, wide / 2 - .001) * smooth(np.abs(self.y - y), high / 2, high / 2 - .0008)
        self.height += .0007 * k * (.6 + .4 * np.sin(self.x / .0011 * np.pi))
        self.tone *= 1 - .20 * k
        return self

    def result(self, colour=.5):
        colour = np.asarray(colour, float)
        colour = colour * np.ones(3) if colour.ndim < 2 else colour
        return colour * self.tone[..., None], self.height, self.rough


def body(cell, hem, seed):
    """A trunk: x counts from the middle of the front to the left of the wearer,
    y is the height on the body."""
    c = Sheet(cell, 2, seed, metres=(1.1, 1.50 - hem))
    at = lambda points: [(.55 + x, 1.50 - y) for x, y in points]
    return c, at


def camouflage(c, seed):
    """The pattern of the city guard, our own: leaning strokes in four tones that
    break up into chips at their ends."""
    lean = .55
    u, v = c.x + lean * c.y, c.y - lean * .35 * c.x

    def field(size, stretch, n):
        rng = np.random.default_rng(seed * 100 + n)
        table = rng.random((64, 64))
        a, b = (u / (size * stretch)) % 64, (v / size) % 64
        i, j = np.floor(a).astype(int), np.floor(b).astype(int)
        f, g = a - i, b - j
        f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g)
        at = lambda p, q: table[(i + p) % 64, (j + q) % 64]
        return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g
    out = np.broadcast_to(CAMO[0], c.shape + (3,)).copy()
    chips = field(.0062, 1.7, 50) - .5
    for n, (tone, size, stretch, cut, broken) in enumerate(((CAMO[1], .042, 2.3, .50, .30), (CAMO[2], .034, 2.9, .60, .36), (CAMO[3], .021, 3.4, .69, .34), (CAMO[0] * 1.12, .012, 2.6, .79, .20))):
        k = field(size, stretch, n * 3) * .66 + field(size * .45, stretch * .8, n * 3 + 1) * .34 + chips * broken * .5
        mask = smooth(k, cut - .010, cut + .010)[..., None]
        out = out * (1 - mask) + np.clip(tone, 0, 1) * mask
    # A grid of tear-stop threads is woven into the cloth.
    grid = np.maximum(np.exp(-((c.x / .006 % 1 - .5) / .09) ** 2), np.exp(-((c.y / .006 % 1 - .5) / .09) ** 2))
    c.height += .00010 * grid
    c.tone *= 1 + .035 * grid
    return out


def camo_top(cell):
    c, at = body(cell, .88, 21)
    paint = camouflage(c, 21)
    c.cloth(.04, .0009)
    c.seam(at([(.012, 1.47), (.012, .88)]), double=True)
    for side in (-1, 1):
        c.seam(at([(side * .27, 1.36), (side * .27, .88)]))
        c.pocket(at([(side * x, y) for x, y in ((.085, 1.335), (.205, 1.350), (.205, 1.215), (.085, 1.200))]))
        c.pocket(at([(side * x, y) for x, y in ((.080, 1.345), (.210, 1.360), (.210, 1.318), (.145, 1.300), (.080, 1.303))]), thick=.0030)
        c.pocket(at([(side * x, y) for x, y in ((.090, .985), (.225, .985), (.225, .890), (.090, .890))]))
    return c.result(paint)


def camo_legs(cell):
    c = Sheet(cell, 2, 22, metres=(.55, .84))
    paint = camouflage(c, 22)
    return cargo(c.cloth(.04, .0010)).result(paint)


def camo_sleeve(cell):
    c = Sheet(cell, 3, 23, metres=(.36, .72))
    paint = camouflage(c, 23)
    c.cloth(.04, .0009)
    c.seam([(0, 0), (0, .72)]).seam([(.36, 0), (.36, .72)])
    c.pocket([(.13, .12), (.25, .12), (.25, .25), (.13, .25)]).pocket([(.12, .11), (.26, .11), (.26, .150), (.12, .150)], thick=.003)
    c.pocket([(.12, .40), (.24, .40), (.24, .53), (.18, .55), (.12, .53)])
    c.seam([(0, .655), (.36, .655)]).button(.27, .69)
    return c.result(paint)


def cover(cell):
    """Cloth over a helmet."""
    c = Sheet(cell, 2, 24, metres=(.50, .31))
    paint = camouflage(c, 24)
    return c.cloth(.05, .0012).result(paint)


def cargo(c):
    """Trousers with pockets on the thighs and doubled knees. x is 0 at the inside
    of the leg, .14 in front and .275 outside."""
    for x in (0, .55):
        c.seam([(x, .10), (x, .84)], double=True)
    c.seam([(.275, .03), (.275, .84)])
    c.seam([(0, .036), (.55, .036)])
    c.pocket([(.215, .335), (.355, .335), (.355, .485), (.215, .485)], thick=.0035)
    c.pocket([(.208, .322), (.362, .322), (.362, .368), (.285, .380), (.208, .368)], thick=.0032)
    c.button(.225, .358).button(.345, .358)
    c.seam([(.285, .380), (.285, .485)], stitch=False)
    c.pocket([(.060, .400), (.215, .400), (.215, .560), (.060, .560)], thick=.0012)
    c.seam([(.195, .04), (.235, .12)])
    return c


def plain_legs(cell):
    return cargo(Sheet(cell, 2, 33, metres=(.55, .84)).cloth(.045, .0010)).result()


def dress_legs(cell):
    """Trousers of the police: a crease in front and a stripe down the side."""
    c = Sheet(cell, 2, 34, metres=(.55, .97)).cloth(.035, .0007)
    c.seam([(0, .10), (0, .97)]).seam([(.55, .10), (.55, .97)]).seam([(.275, .03), (.275, .97)], stitch=False)
    c.seam([(0, .036), (.55, .036)]).seam([(.205, .04), (.255, .15)])
    for x in (.1375, .4125):
        c.height += .0016 * np.exp(-(np.abs(c.x - x) / .0035)) * smooth(c.y, .08, .22)
    return c.result()


def shirt(cell):
    """The shirt of the police: plackets, pleated pockets are parts of their own."""
    c, at = body(cell, .996, 15)
    c.cloth(.035, .0008)
    band = smooth(np.abs(c.x - .55), .0175, .0160)
    c.height += .0012 * band
    for x in (-.0135, .0135):
        d, along = c.distance(at([(x, 1.47), (x, .99)]))
        c.thread(d, along)
    for side in (-1, 1):
        c.seam(at([(side * .27, 1.36), (side * .27, .99)]))
        # Sharp creases from the iron.
        c.height += .0009 * np.exp(-np.abs(c.x - .55 - side * .135) / .003) * (c.y < .30)
    c.seam(at([(-.55, 1.375), (-.30, 1.392)])).seam(at([(.30, 1.392), (.55, 1.375)]))
    return c.result()


def turnout(cell):
    """Heavy layered cloth of firefighters with a storm flap and double stitching."""
    c, at = body(cell, .76, 17)
    c.cloth(.07, .0016)
    grid = np.maximum(np.exp(-((c.x / .009 % 1 - .5) / .10) ** 2), np.exp(-((c.y / .009 % 1 - .5) / .10) ** 2))
    c.height += .00014 * grid
    c.tone *= 1 + .05 * grid
    c.seam(at([(-.030, 1.47), (-.030, .76)]), double=True).seam(at([(.045, 1.47), (.045, .76)]), double=True)
    c.seam(at([(-.55, 1.33), (-.045, 1.30)]), double=True).seam(at([(.55, 1.33), (.060, 1.30)]), double=True)
    for side in (-1, 1):
        c.seam(at([(side * .285, 1.34), (side * .285, .76)]), double=True)
    return c.result()


def medic(cell):
    """A light jacket with a zip and welded pockets."""
    c, at = body(cell, .86, 18)
    c.cloth(.05, .0012)
    c.height += .0016 * smooth(np.abs(c.x - .55), .0060, .0040) * (.6 + .4 * np.sign(np.sin(c.y / .0030 * np.pi)))
    c.tone *= 1 - .55 * smooth(np.abs(c.x - .55), .0050, .0040)
    for x in (-.014, .014):
        d, along = c.distance(at([(x, 1.47), (x, .86)]))
        c.thread(d, along)
    for side in (-1, 1):
        c.seam(at([(side * .275, 1.35), (side * .275, .86)]))
        c.seam(at([(side * .085, .965), (side * .175, .925)]), deep=.002)
        c.seam(at([(side * .030, 1.315), (side * .275, 1.330)]))
    return c.result()


def work_legs(cell):
    return cargo(Sheet(cell, 2, 35, metres=(.55, .97)).cloth(.06, .0013)).result()


def work_sleeve(cell):
    c = Sheet(cell, 3, 43, metres=(.36, .72)).cloth(.06, .0013)
    c.seam([(0, 0), (0, .72)]).seam([(.36, 0), (.36, .72)])
    c.pocket([(.10, .30), (.26, .30), (.26, .42), (.10, .42)], thick=.0016)
    return c.seam([(0, .668), (.36, .668)], double=True).result()


def duty(cell):
    """A boot of leather and cloth. s runs from heel to toe, t from the opening
    down to the sole."""
    c = Sheet(cell, 3, 53, metres=(.30, .21))
    c.height += .00025 * (c.noise(.004) - .5) + .0008 * (c.noise(.03) - .5)
    c.tone *= 1 + .10 * (c.noise(.03) - .5)
    c.seam([(.215, .10), (.232, .15), (.238, .21)], double=True)
    c.seam([(.030, .115), (.095, .125), (.110, .21)], double=True)
    c.seam([(.140, .0), (.132, .10), (.150, .13)], double=True).seam([(.0, .016), (.30, .016)])
    # The toe is polished, folds run across the instep.
    for k in range(5):
        c.height -= .0008 * np.exp(-((c.x - .172 - .0075 * k - .10 * (c.y - .16)) / .0016) ** 2) * smooth(c.y, .125, .15)
    toe = smooth(c.x, .205, .240)
    c.rough -= .16 * toe
    c.tone *= (1 + .10 * toe) * (1 - .22 * smooth(c.t, .90, 1.0))
    dust = smooth(c.t, .80, 1.0) * c.noise(.02)
    c.rough += .25 * dust
    c.tone *= 1 + .35 * dust
    return c.result()


def nylon(cell):
    c = Sheet(cell, 2, 61).cloth(.05, .0006, .00025)
    c.tone *= 1 - .10 * (c.noise(.012) > .70)
    return c.result()


def webbing(cell):
    """Four straps above each other."""
    c = Sheet(cell, 3, 62)
    row = np.floor(np.clip(c.t, 0, .999) * 4)
    u = np.clip(c.t, 0, .999) * 4 - row
    edge = np.minimum(u, 1 - u)
    c.height -= .0012 * np.exp(-(edge / .05) ** 2)
    # The weave runs in low arrows along the strap.
    arrow = np.abs((u * 3) % 1 - .5) * .010
    c.height += .00022 * np.sin((c.x + arrow) / .0036 * 2 * np.pi) * smooth(edge, .05, .10)
    c.tone *= 1 + .07 * np.sin((c.x + arrow) / .0036 * 2 * np.pi) + .08 * (c.noise(.02) - .5) - .18 * np.exp(-(edge / .04) ** 2)
    high = c.high / 4
    for r, places in ((0, (.15, .85)), (2, (.50,)), (3, (.22,))):
        for place in places:
            c.thread(np.where(row == r, (u - place) * high, 9), c.x, tone=.45)
    return c.result()


def leather(cell):
    c = Sheet(cell, 2, 63)
    c.height += .00030 * (c.noise(.0035) - .5) + .00022 * (c.noise(.0022) - .5) + .0005 * (c.noise(.03) - .5)
    c.tone *= 1 + .22 * (c.noise(.03) - .5) + .10 * (c.noise(.004) - .5)
    c.rough += .20 * (c.noise(.02) - .5)
    return c.result((.090, .084, .080))


def rubber(cell):
    c = Sheet(cell, 2, 64)
    c.height += .00018 * (c.noise(.0024) - .5)
    c.tone *= 1 + .20 * (c.noise(.02) - .5) + .10 * (c.noise(.005) - .5)
    c.rough += .16 * (c.noise(.015) - .5)
    return c.result((.092, .094, .098))


def metal(cell):
    """Bare steel above, black paint with worn places below."""
    c = Sheet(cell, 2, 65)
    scratch = np.zeros(c.shape)
    for _ in range(46):
        x, y, a, long = c.rng.random() * c.wide, c.rng.random() * c.high, c.rng.normal(0, .5), .006 + .03 * c.rng.random()
        d, _ = c.distance([(x, y), (x + np.cos(a) * long, y + np.sin(a) * long)])
        scratch = np.maximum(scratch, np.exp(-(d / .00035) ** 2) * (.3 + .7 * c.rng.random()))
    worn = np.clip(smooth(c.noise(.016) * .7 + c.noise(.005) * .3, .66, .74) * .55 + scratch * .8, 0, 1)
    c.height += .00008 * (c.noise(.003) - .5) - .00010 * scratch
    steel = np.array([.60, .60, .585]) * (1 + .16 * (c.noise(.02) - .5) - .14 * scratch)[..., None]
    black = np.array([.088, .091, .098]) * (1 + .20 * (c.noise(.02) - .5))[..., None]
    black = black * (1 - worn[..., None]) + np.array([.33, .33, .325]) * worn[..., None]
    lower = c.t > .5
    c.rough += np.where(lower, -.18 * worn, .20 * (c.noise(.01) - .5))
    return c.result(np.where(lower[..., None], black, steel))


def tape(cell):
    """Reflective tape. The upper band has bright edges, then plain silver."""
    c = Sheet(cell, 3, 66)
    c.height += .0004 * (c.noise(.012) - .5)
    u = c.t / .40
    lime, silver = np.array([.78, .85, .13]), np.array([.72, .735, .75])
    comb = np.abs(np.sin(c.x / .0042 * np.pi) * np.sin((c.y + c.x * .5) / .0042 * np.pi))
    middle = smooth(np.abs(u - .5), .24, .225)[..., None]
    paint = lime * (1 - middle) + silver * middle * (.92 + .12 * comb)[..., None]
    paint = np.where((c.t > .42)[..., None], silver * (.92 + .12 * comb)[..., None], paint)
    for place in (.035, .235, .765, .965):
        c.thread((u - place) * .40 * c.high, c.x, tone=.14)
    c.rough += .10 * (1 - middle[..., 0]) * (c.t < .41)
    c.tone *= 1 - .10 * c.noise(.03)
    return c.result(paint)


def soft(cell):
    """Dark cloth for linings, masks and gloves."""
    c = Sheet(cell, 2, 67).cloth(.08, .0009, .0003)
    return c.result((.115, .118, .128))


def _star(x, y, r, points=5, inner=.42):
    a = (np.arctan2(x, -y) / (2 * np.pi) * points) % 1
    k = np.abs(a - .5) * 2
    edge = r * (inner + (1 - inner) * k ** 1.25)
    return smooth(np.hypot(x, y), edge, edge * .94)


def emblem(cell):
    """Left the shoulder patch of the city, right the flag of the guard in dull
    tones, below it three chevrons and the green cross."""
    c = Sheet(cell, 3, 68)
    out = np.ones(c.shape + (3,)) * np.array([.12, .14, .21])

    def over(mask, tone, lift=.0006):
        nonlocal out
        m = np.clip(mask, 0, 1)[..., None]
        out = out * (1 - m) + np.array(tone) * m
        c.height += lift * m[..., 0]
    gold, wave, night = (.70, .56, .24), (.34, .47, .60), (.085, .105, .175)
    # The patch: a shield with a rim, a sun with rays, three waves, a tower.
    x, y = (c.s - .25) * 2 / .5, (c.t - .5) * 2
    left = c.s < .5
    side = .86 - .55 * np.clip((y + .05), 0, 1) ** 2.1
    form = np.minimum(side - np.abs(x), np.minimum(.90 - y, .88 + y + .10 * np.cos(x * np.pi)))
    on = lambda d: smooth(form, d, d + .03) * left
    over(left * 1., (.11, .125, .19), 0)
    over(on(0), gold)
    over(on(.09), night, -.0004)
    over(on(.13), (.13, .165, .28), 0)
    sun = np.hypot(x, y + .02)
    ray = smooth(np.abs(((np.arctan2(y + .02, x) / np.pi * 9) % 1) - .5), .20, .30) * smooth(sun, .34, .38) * smooth(sun, .62, .58) * (y < 0)
    over(on(.14) * ray, gold)
    over(on(.14) * smooth(sun, .29, .26) * (y < .02), (.84, .66, .26))
    for k in range(3):
        line = np.abs(y - .14 - .17 * k - .035 * np.sin(x * 9 + k * 1.6))
        over(on(.14) * smooth(line, .055, .035), wave if k % 2 == 0 else (.80, .82, .82))
    over(on(.14) * smooth(np.abs(x), .055, .040) * (y < .06) * (y > -.42), (.80, .80, .78))
    # The flag of the guard: a bend with a star.
    u, v = (c.s - .5) * 2, c.t * 2
    flag = (c.s >= .5) & (c.t < .5)
    over(flag * 1., (.29, .31, .22), 0)
    bend = u - .5 - (v - .5) * .5
    over(flag * smooth(np.abs(bend), .13, .115), (.13, .14, .10))
    over(flag * _star((u - .18) * 2, v - .40, .26), (.13, .14, .10))
    for k in range(3):
        over(flag * smooth(np.abs(v - .55 - .14 * k - .03 * np.sin(u * 30)), .035, .022) * smooth(u, .70, .73), (.13, .14, .10))
    border = np.minimum(np.minimum(u, 1 - u) * 2, np.minimum(v, 1 - v))
    over(flag * smooth(border, .055, .035), (.17, .18, .13), .0010)
    # Chevrons on cloth.
    u, v = (c.s - .5) * 4, (c.t - .5) * 2
    rank = (c.s >= .5) & (c.s < .75) & (c.t >= .5)
    over(rank * 1., (.27, .28, .20), 0)
    for k in range(3):
        over(rank * smooth(np.abs(v - .34 - .20 * k - np.abs(u - .5) * .62), .062, .045) * smooth(np.abs(u - .5), .40, .385), (.10, .11, .08), .0010)
    # A white cross on green.
    u = (c.s - .75) * 4
    cross = (c.s >= .75) & (c.t >= .5)
    over(cross * 1., (.05, .36, .20), 0)
    arm = np.minimum(np.maximum(np.abs(u - .5), np.abs(v - .5)), 9)
    thin = np.minimum(np.abs(u - .5), np.abs(v - .5))
    over(cross * smooth(arm, .34, .33) * smooth(thin, .115, .10), (.90, .91, .90))
    # Embroidery runs in fine ribs.
    c.height += .00012 * np.sin((c.x + c.y) / .0018 * 2 * np.pi)
    c.tone *= 1 + .05 * np.sin((c.x + c.y) / .0018 * 2 * np.pi)
    return c.result(out)


def mat(cell):
    """The sleeping mat of a soldier."""
    c = Sheet(cell, 2, 69, metres=(.25, .13))
    c.height += .0011 * np.sin(c.x / .012 * 2 * np.pi) + .0009 * (c.noise(.02) - .5)
    c.tone *= 1 + .10 * np.sin(c.x / .012 * 2 * np.pi) + .12 * (c.noise(.03) - .5)
    return c.result((.30, .315, .235))


def belt(cell):
    c = Sheet(cell, 2, 70)
    c.height += .00030 * (c.noise(.0035) - .5)
    return c.result((.090, .084, .080))


def carrier(cell):
    """The plate carrier as levels further away show it: rows of loops, front in
    the upper half."""
    c = Sheet(cell, 2, 71).cloth(.06, .0006)
    t = (c.t * 2) % 1
    row = (t * 7.5) % 1
    web = smooth(np.abs(row - .28), .28, .25)
    c.height += .0018 * web
    c.tone *= (.86 + .24 * web) * (1 - .22 * np.exp(-((((c.s * 9) % 1) - .5) / .07) ** 2) * web)
    edge = np.minimum(np.minimum(t, 1 - t) * 1.1, np.minimum(c.s, 1 - c.s))
    c.tone *= 1 - .34 * np.exp(-(edge / .025) ** 2)
    return c.result()


def pictures(canvas, dark):
    import paint
    paint.table(canvas, dark, 'TOPS', dict(uniform=shirt, camo=camo_top, work=turnout, medic=medic))
    paint.table(canvas, dark, 'LEGS', dict(camo=camo_legs, work=work_legs, medic=work_legs, cargo=plain_legs))
    paint.table(canvas, dark, 'SLEEVES', dict(camo=camo_sleeve, work=work_sleeve))
    paint.table(canvas, dark, 'SHOE', dict(duty=duty))
    paint.table(canvas, dark, 'GEAR', dict(nylon=nylon, webbing=webbing, leather=leather, rubber=rubber, metal=metal, tape=tape, emblem=emblem, cloth=soft), shaded=False)
    for cell, painter in ((atlas.VEST, carrier), (atlas.HELMET, cover), (atlas.BELT, belt), (atlas.KITBAG, mat)):
        if canvas.wants(cell):
            canvas.put(cell, *painter(cell))
    lettering(canvas)


def lettering(canvas):
    import fabric
    for name, words in fabric.WORDS.items():
        cell = atlas.TEXT[name]
        if canvas.wants(cell):
            image = fabric.lettering(cell, *words)
            mask = np.abs(image - np.array(words[2])).sum(2) > .5
            canvas.put(cell, image, mask * .0004)
