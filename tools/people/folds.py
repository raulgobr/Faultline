"""Folds of cloth as strokes on the chart of a garment: rounded ridges with a
valley beside them, that start where the cloth is held and run out. The same
strokes move the points of the close-up model and shade the relief picture, so
both fit together.

A place is (turn, height): turn runs once around from 0 to 1. On trunks .5 is
in front, on arms and legs .25 is in front and .5 outside. Heights are metres,
on arms from the shoulder downwards.
"""
import numpy as np

UPPER_ARM = .303


class Folds:
    def __init__(self, girth, seed=1):
        """girth: metres of one full turn."""
        self.girth, self.strokes = girth, []
        self.rng = np.random.default_rng(seed)

    def stroke(self, path, width, height, *, shake=.12, skew=0.):
        """height below zero is a groove. skew: -1 strongest at the start, 1 at the end."""
        path = np.array(path, float)
        path[:, 0] += self.rng.normal(size=len(path)) * shake * width / self.girth
        path[:, 1] += self.rng.normal(size=len(path)) * shake * width
        t = np.linspace(0, len(path) - 1, 11)
        path = np.stack([np.interp(t, np.arange(len(path)), path[:, k]) for k in (0, 1)], 1)
        # Bends of the line are rounded.
        for _ in range(2):
            path[1:-1] = (path[:-2] + 2 * path[1:-1] + path[2:]) / 4
        self.strokes.append((path, width * self.rng.uniform(.85, 1.2), height * self.rng.uniform(.8, 1.2), skew))
        return self

    def fan(self, turn, height, *, reach=.36, count=3, step=.013, spread=.030, width=.0095, high=.005):
        """What lies in the bend of a joint: pressed together inside, open outside."""
        for k in range(-count, count + 1):
            y = lambda share: height + k * (step + spread * share ** 1.4)
            r = reach * self.rng.uniform(.75, 1.05)
            self.stroke([(turn - r, y(1)), (turn - r * .5, y(.45)), (turn, y(0)), (turn + r * .5, y(.45)), (turn + r, y(1))], width * (1 + .1 * abs(k)), high * (1 - .13 * abs(k)))
        return self

    def rings(self, heights, *, width=.010, high=.005, wave=.010, share=.75):
        """Cloth that is too long and stands on something: broken rings."""
        for k, y in enumerate(heights):
            start = self.rng.random()
            for part in range(2):
                a = start + part * .5
                long = share * .5 * self.rng.uniform(.8, 1.35)
                turn = np.linspace(a, a + long, 6)
                self.stroke(np.stack([turn, y + wave * np.sin(turn * 2 * np.pi + k * 1.9 + part)], 1), width, high * (1 if part else .8))
        return self

    def at(self, turn, height, scale=1., narrow=1.):
        """Metres that the cloth stands out at every place."""
        turn, height = np.asarray(turn, float), np.asarray(height, float)
        shape = turn.shape
        x, y = turn.ravel(), height.ravel()
        out = np.zeros(len(x))
        for path, width, high, skew in self.strokes:
            w = width * narrow
            reach = 3 * w
            low, top = path[:, 1].min() - reach, path[:, 1].max() + reach
            middle = path[:, 0].mean()
            dx = (x - middle + .5) % 1 - .5
            wide = np.ptp(path[:, 0]) / 2 + reach / self.girth
            ids = np.nonzero((y > low) & (y < top) & (np.abs(dx) < wide))[0]
            if not len(ids):
                continue
            q = np.stack([dx[ids] * self.girth, y[ids]], 1)
            p = np.stack([(path[:, 0] - middle) * self.girth, path[:, 1]], 1)
            best, along = np.full(len(ids), 9.), np.zeros(len(ids))
            for i in range(len(p) - 1):
                d = p[i + 1] - p[i]
                k = np.clip((q - p[i]) @ d / max(1e-12, d @ d), 0, 1)
                far = np.linalg.norm(q - p[i] - k[:, None] * d, axis=1)
                near = far < best
                best[near], along[near] = far[near], (i + k[near]) / (len(p) - 1)
            r = best / w
            taper = np.sin(np.pi * np.clip(along, 0, 1) ** (2. ** -skew if skew else 1)) ** .7
            out[ids] += high * taper * (np.exp(-r * r) - .42 * np.exp(-((r - 1.65) / .62) ** 2))
        return (out * scale).reshape(shape)


def trunk(kind='loose', seed=1):
    """kind: loose (T-shirt, hoodie), tucked (shirt in trousers), tailored
    (jackets that keep their shape), heavy (coats)."""
    f = Folds(1.02, seed)
    soft = dict(loose=1., tucked=1., tailored=.55, heavy=.7)[kind]
    for side in (-1, 1):
        for k in range(3):
            # From the armpit over chest and shoulder blade.
            f.stroke([(.5 + side * (.198 - .008 * k), 1.318 - .030 * k), (.5 + side * (.150 - .012 * k), 1.268 - .046 * k), (.5 + side * (.092 - .010 * k), 1.232 - .066 * k)], .0105 + .001 * k, .0040 * soft, skew=-.6)
            f.stroke([(side * (.200 - .008 * k), 1.330 - .034 * k), (side * (.150 - .010 * k), 1.262 - .050 * k), (side * (.085 - .010 * k), 1.205 - .066 * k)], .0115, .0042 * soft, skew=-.6)
    if kind == 'tucked':
        for turn in np.arange(17) / 17 + f.rng.normal(size=17) * .010:
            front = np.cos((turn - .5) * 2 * np.pi)
            high = .06 + .07 * f.rng.random() + .03 * abs(front)
            f.stroke([(turn, 1.020), (turn + f.rng.normal() * .006, 1.050 + high * .4), (turn + f.rng.normal() * .012, 1.050 + high)], .0085, .0044, skew=-.7)
    if kind in ('loose', 'tucked'):
        for side in (-1, 1):
            for k in range(3):
                y = 1.105 - .043 * k - (.0 if kind == 'loose' else -.045)
                f.stroke([(.5 + side * .262, y + .020), (.5 + side * .205, y - .002), (.5 + side * .115, y - .012 + .010 * k)], .0115, .0045, skew=-.4)
                f.stroke([(side * .235, y + .016), (side * .150, y - .010), (side * .040, y - .006 - .008 * k)], .0120, .0048, skew=-.2)
    if kind == 'loose':
        f.rings([.985, .945], width=.0125, high=.0035, wave=.014, share=.55)
        for turn in (.36, .43, .57, .655, .05, .93):
            f.stroke([(turn, 1.19), (turn + .008, 1.08), (turn - .004, .96)], .014, .0030)
    if kind in ('tailored', 'heavy'):
        for side in (-1, 1):
            # Pull at the closed button and in the small of the back.
            for k in (-1, 0, 1):
                f.stroke([(.5 + side * .012, 1.075 + .006 * k), (.5 + side * .085, 1.080 + .020 * k), (.5 + side * .19, 1.090 + .038 * k)], .0105, .0026 * soft / .55, skew=-.8)
            f.stroke([(side * .19, 1.115), (side * .11, 1.085), (side * .02, 1.082)], .0135, .0034)
            f.stroke([(side * .20, 1.070), (side * .12, 1.040), (side * .03, 1.042)], .0135, .0030)
            f.stroke([(.5 + side * .245, 1.03), (.5 + side * .235, .94), (.5 + side * .225, .86)], .016, .0034)
    return f


def sleeve(kind='loose', seed=2):
    f, u = Folds(.36, seed), UPPER_ARM
    soft = dict(loose=1., tight=.45, tailored=.8, heavy=1.05, short=.6)[kind]
    if kind != 'short':
        f.fan(.27, 1.0 * u, count=3, high=.0056 * soft, width=.0088 if kind != 'heavy' else .0115)
        for k in range(3):
            a = .12 + .27 * k
            f.stroke([(a, (1.24 + .05 * k) * u), (a + .16, (1.38 + .05 * k) * u), (a + .30, (1.55 + .04 * k) * u)], .0095, .0036 * soft)
        f.rings([1.70 * u, 1.79 * u, 1.865 * u], width=.0082, high=.0036 * soft, wave=.007)
    for k in range(4):
        # From the armpit around the upper arm.
        a = .97 + .02 * k
        f.stroke([(a, (.16 + .10 * k) * u), (a + .17, (.24 + .13 * k) * u), (a + .36, (.42 + .14 * k) * u)], .0105, .0044 * soft, skew=-.5)
        f.stroke([(a + .02, (.18 + .10 * k) * u), (a - .15, (.26 + .13 * k) * u), (a - .33, (.44 + .13 * k) * u)], .0105, .0040 * soft, skew=-.5)
    for turn in (.40, .58):
        f.stroke([(turn, .02 * u), (turn - .02, .22 * u), (turn - .06, .55 * u)], .0125, .0028 * soft, skew=-.4)
    return f


def legs(kind='denim', seed=3):
    """kind: denim, chino, tailored (with a crease), tight (leggings), wide."""
    f = Folds(.50, seed)
    soft = dict(denim=1., chino=.9, tailored=.65, tight=.30, wide=1.1)[kind]
    for k in range(4):
        # Whiskers in front of the hip, and the seat behind.
        f.stroke([(.03, .872 - .024 * k), (.16, .893 - .020 * k), (.36, .925 - .022 * k)], .0088, .0034 * soft, skew=-.5)
    for k in range(3):
        f.stroke([(.97, .848 - .026 * k), (.83, .822 - .024 * k), (.64, .842 - .030 * k)], .0110, .0042 * soft, skew=-.4)
    f.fan(.75, .515, reach=.30, count=3, step=.016, spread=.022, width=.0100, high=.0052 * soft)
    for a, b, y0, y1 in ((.33, .28, .79, .60), (.46, .40, .76, .57), (.14, .20, .72, .58), (.62, .50, .47, .24), (.86, .97, .45, .25), (.40, .27, .41, .20)):
        f.stroke([(a, y0), ((a + b) / 2 + .02, (y0 + y1) / 2), (b, y1)], .0140, .0036 * soft)
    for side in (-1, 1):
        f.stroke([(.25 + side * .20, .555), (.25 + side * .10, .530), (.25 + side * .03, .545)], .0100, .0030 * soft)
        f.stroke([(.25 + side * .18, .455), (.25 + side * .09, .470), (.25 + side * .02, .462)], .0100, .0030 * soft)
    if kind != 'tight':
        many = dict(denim=(.082, .108, .138, .172, .215), chino=(.088, .120, .160, .205), tailored=(.095, .135, .190), wide=(.090, .130, .175, .225))[kind]
        f.rings(many, width=.0098, high=.0060 * soft, wave=.012, share=.95)
    return f


def fine(f, count=46, *, low=0., high=1., seed=9, width=.0042, tall=.0011, steep=.8):
    """Adds the small creases that only the relief picture shows."""
    rng = np.random.default_rng(seed)
    for _ in range(count):
        a, y = rng.random(), rng.uniform(low, high)
        way = rng.normal(size=2) * [1, steep]
        way *= rng.uniform(.03, .09) / np.linalg.norm(way)
        bend = rng.normal(size=2) * .010
        f.stroke([(a, y), (a + (way[0] * .5 + bend[0]) / f.girth, y + way[1] * .5 + bend[1]), (a + way[0] / f.girth, y + way[1])], width * rng.uniform(.8, 1.7), tall * rng.uniform(.5, 1.3))
    return f
