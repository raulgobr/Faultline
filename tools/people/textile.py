"""The cells of civilian clothes, shoes, bags and hands. A painter returns colour
around .5 (the game tints it), height in metres and how rough it is.

Places are given like in fabric.py: s around, t along the garment.
"""
import numpy as np
import folds
from fabric import Cloth, height, legs as leg_seams, smooth

THREAD = (1.75, 1.32, .78)


def on_trunk(hem):
    return lambda s, t: (s % 1, 1.5 - t * (1.5 - hem))


def on_leg(s, t):
    return s % 1, 1.02 - t * .988


def on_arm(s, t):
    return s % 1, (t * 2.4 - .3) * folds.UPPER_ARM


def worn(kind, make, places, low, high, count=46, seed=5, **more):
    """The folds of the model and many small ones between them."""
    f = make(kind)
    return folds.fine(f, count, low=low, high=high, seed=seed, **more), places


def thread(c, points, *, wide=1., off=.006, width=.0018, colour=THREAD, share=.62, closed=False):
    """A line of stitches beside a seam."""
    d = np.abs(c.distance(points, closed, wide) - off)
    k = np.exp(-(d / width) ** 2)
    dash = .55 + .45 * np.sign(np.sin((c.s * wide * .9 + c.t) * 330))
    c.value = c.value * (1 - share * k * dash)[..., None] + np.array(colour) * (share * k * dash)[..., None]
    c.height += .0004 * k * dash
    return c


def edge(c, t0=.985, deep=.16):
    """Shade where a hem turns inwards, and the line of its seam."""
    c.times(1 - deep * smooth(c.t, t0, t0 + .010))
    c.height -= .0007 * np.exp(-((c.t - t0 + .022) / .004) ** 2)
    return c


def soft(c, cells=(26, 36), amount=.030):
    """Cloth is never of one tone: washed, rubbed, dusty."""
    return c.noise(cells, amount).noise((7, 9), amount * 1.1)


def suit(cell):
    y = height(.80)
    c = soft(Cloth(cell, fine=2, seed=11), amount=.022).creased(*worn('tailored', folds.trunk, on_trunk(.80), .84, 1.40, 34))
    # A quiet stripe, woven in.
    c.times(1 + .030 * np.exp(-((((c.s * 1.05 / .024) % 1) - .5) / .10) ** 2))
    c.seam([(.505, y(1.10)), (.508, y(.96)), (.512, y(.88)), (.535, y(.80))], wide=1.5, width=.004, dark=.45)
    for h in (1.055, .960):
        c.button(.507, y(h), wide=1.5, size=.012, tone=.34)
    for side in (-1, 1):
        c.patch([(.5 + side * a, y(h)) for a, h in ((.078, .945), (.205, .953), (.205, .903), (.078, .895))], wide=1.5, tone=1.01, width=.0035)
        c.seam([(.5 + side * .27, y(1.36)), (.5 + side * .285, y(1.05)), (.5 + side * .27, y(.80))], wide=1.5, width=.003, dark=.30)
        c.seam([(.5 + side * .118, y(1.20)), (.5 + side * .113, y(.95))], wide=1.5, width=.003, dark=.26)
        c.seam([(side * .165 % 1, y(1.36)), (side * .125 % 1, y(1.10)), (side * .135 % 1, y(.80))], wide=1.5, width=.003, dark=.26)
    c.patch([(.588, y(1.288)), (.668, y(1.297)), (.668, y(1.272)), (.588, y(1.263))], wide=1.5, tone=.98, width=.003)
    for s in (0, 1):
        c.seam([(s, y(1.46)), (s, y(.97))], wide=1.5, width=.003, dark=.26)
        c.seam([(s, y(.97)), (s, y(.80))], wide=1.5, width=.004, dark=.55)
    return edge(c).result()


def coat(cell):
    y = height(.50)
    c = soft(Cloth(cell, fine=2, seed=12), (50, 60), .05).creased(*worn('heavy', folds.trunk, on_trunk(.50), .60, 1.40, 30), scale=.6)
    c.height += .0006 * (c.rng.random(c.shape) - .5)
    c.seam([(.492, y(1.13)), (.492, y(.50))], wide=1.05, width=.0032, dark=.45)
    for side in (-1, 1):
        c.seam([(.5 + side * .26, y(1.36)), (.5 + side * .26, y(.50))], wide=1.05, width=.0028, dark=.28)
        c.seam([(.5 + side * .12, y(1.36)), (.5 + side * .13, y(1.10)), (.5 + side * .135, y(.50))], wide=1.05, width=.0026, dark=.20)
        c.patch([(.5 + side * a, y(h)) for a, h in ((.105, .920), (.215, .928), (.215, .870), (.105, .862))], wide=1.05, tone=1.02, width=.003)
    for s in (0, 1):
        c.seam([(s, y(1.46)), (s, y(.76))], wide=1.05, width=.0026, dark=.24)
        c.seam([(s, y(.76)), (s, y(.50))], wide=1.05, width=.0035, dark=.55)
    return edge(c).result()


def hoodie(cell):
    y = height(.90)
    c = soft(Cloth(cell, fine=2, seed=13), (80, 110), .05).creased(*worn('loose', folds.trunk, on_trunk(.90), .96, 1.40, 40), scale=.6)
    pocket = [(.412, y(1.120)), (.588, y(1.120)), (.658, y(1.043)), (.658, y(.968)), (.342, y(.968)), (.342, y(1.043))]
    c.patch(pocket, wide=1.7, tone=1.02, width=.005, dark=.36, stitch=.10)
    for side in (-1, 1):
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.95))], wide=1.7, width=.004, dark=.22, stitch=.06)
        # The slanted seams run from the neck to the armpit.
        for turn in (.5, 0 if side > 0 else 1):
            c.seam([(turn + side * .060, y(1.47)), (turn + side * .190, y(1.31))], wide=1.7, width=.004, dark=.26, stitch=.08)
    return c.rib(y(.952), 1.05, count=120, amount=.16).result()


def jacket(cell):
    y = height(.93)
    c = soft(Cloth(cell, fine=2, seed=14), amount=.025).creased(*worn('loose', folds.trunk, on_trunk(.93), .98, 1.42, 60, tall=.0014), scale=.55)
    for side in (-1, 1):
        c.seam([(.5 + side * .058, y(1.46)), (.5 + side * .052, y(1.1)), (.5 + side * .052, y(.93))], wide=1.7, width=.005, dark=.30, stitch=.12)
        c.patch([(.5 + side * a, y(h)) for a, h in ((.115, 1.10), (.135, 1.107), (.190, 1.005), (.170, .997))], wide=1.7, tone=.94, width=.004, dark=.42)
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.98))], wide=1.7, width=.004, dark=.26, stitch=.08)
        c.seam([(.5 + side * .06, y(1.300)), (.5 + side * .24, y(1.315))], wide=1.7, width=.004, dark=.28, stitch=.10)
        c.seam([(.5 + side * .115, y(1.300)), (.5 + side * .100, y(.98))], wide=1.7, width=.004, dark=.20, stitch=.06)
    c.seam([(0, y(1.33)), (.24, y(1.315))], wide=1.7, width=.004, dark=.28, stitch=.10).seam([(.76, y(1.315)), (1, y(1.33))], wide=1.7, width=.004, dark=.28, stitch=.10)
    # Rubbed bright along the edges.
    c.rough -= .06 * smooth(np.abs(c.s - .5), .09, .05) * smooth(c.t, .15, .4)
    return c.rib(y(.982), 1.05, count=110, amount=.20).result()


def shirt(cell):
    y = height(1.0)
    c = soft(Cloth(cell, fine=2, seed=15), amount=.018).creased(*worn('tucked', folds.trunk, on_trunk(1.012), 1.03, 1.42, 70, tall=.0010), scale=.62)
    # A fine check, woven in.
    c.times(1 - .045 * np.exp(-((((c.s * 1.0 / .021) % 1) - .5) / .13) ** 2) - .045 * np.exp(-((((c.t * .49 / .021) % 1) - .5) / .13) ** 2))
    c.times(np.where(np.abs(c.s - .5) < .017, 1.03, 1))
    for side in (-1, 1):
        c.seam([(.5 + side * .016, y(1.45)), (.5 + side * .016, y(.98))], wide=2., width=.0045, dark=.24, light=.05, stitch=.05)
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.98))], wide=2., width=.004, dark=.20, stitch=.05)
        # The yoke lies over the shoulder, two pleats hang from it behind.
        c.seam([(side * .052 % 1, y(1.370)), (side * .050 % 1, y(1.10))], wide=2., width=.005, dark=.16)
    for h in np.arange(1.368, 1.05, -.078):
        c.button(.5, y(h), wide=2., size=.0095, tone=.62)
    c.patch([(.566, y(1.300)), (.668, y(1.300)), (.668, y(1.200)), (.617, y(1.182)), (.566, y(1.200))], wide=2., tone=1.01, width=.004, dark=.24, stitch=.05)
    c.seam([(0, y(1.372)), (.23, y(1.390))], wide=2., width=.004, dark=.26, stitch=.06).seam([(.77, y(1.390)), (1, y(1.372))], wide=2., width=.004, dark=.26, stitch=.06)
    return c.result()


def tee(cell):
    """T-shirts, polo and sports shirts: two bands across the chest and a small sign."""
    y = height(.90)
    c = soft(Cloth(cell, fine=2, seed=16), (30, 40), .025).creased(*worn('loose', folds.trunk, on_trunk(.90), .93, 1.42, 56), scale=.62)
    high = 1.5 - c.t * .60
    c.times(1 + .55 * smooth(np.abs(high - 1.235), .026, .022) - .40 * smooth(np.abs(high - 1.192), .010, .006) + .55 * smooth(np.abs(high - 1.172), .005, .003))
    for side in (-1, 1):
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.90))], wide=1.7, width=.004, dark=.16)
        c.seam([((.5 + side * .335), y(1.462)), (.5 + side * .215, y(1.470))], wide=1.7, width=.004, dark=.16)
    for off in (.925, .955):
        c.height -= .0005 * np.exp(-((c.t - off) / .003) ** 2)
    return edge(c, .985, .10).result()


def dress(cell):
    """A print of leaves and blossoms, a seam at the waist and pleats below it."""
    y = height(.50)
    c = soft(Cloth(cell, fine=2, seed=18), amount=.02).creased(*worn('tailored', folds.trunk, on_trunk(.50), 1.0, 1.42, 24), scale=.6)
    out = np.ones(c.shape + (3,))
    rng = np.random.default_rng(4)
    x, z = c.s * 1.05, c.t * 1.0
    for k in range(230):
        a, b, turn = rng.random() * 1.05, rng.random(), rng.uniform(0, 6.3)
        size = rng.uniform(.014, .026)
        dx, dz = (x - a + .525) % 1.05 - .525, z - b
        near = (np.abs(dx) < size * 1.6) & (np.abs(dz) < size * 1.6)
        r, phi = np.hypot(dx[near], dz[near]) / size, np.arctan2(dz[near], dx[near]) + turn
        if k % 3:
            petals = smooth(r, .62 + .38 * np.abs(np.cos(phi * 2.5)), .50 + .38 * np.abs(np.cos(phi * 2.5)))[..., None]
            tone = np.array([[1.9, 1.7, 1.45], [1.65, 1.15, 1.05], [1.75, 1.6, .95]][k % 3])
            out[near] = out[near] * (1 - petals) + tone * petals
            heart = smooth(r, .28, .18)[..., None]
            out[near] = out[near] * (1 - heart) + np.array([.75, .55, .30]) * heart
        else:
            u, v = r * np.cos(phi), r * np.sin(phi)
            leaf = smooth(np.abs(v) - .36 * (1 - u * u), .05, -.05)[..., None] * (np.abs(u) < 1)[..., None]
            out[near] = out[near] * (1 - leaf) + np.array([.62, .92, .60]) * leaf
    c.value *= out
    c.seam([(0, y(1.07)), (1, y(1.07))], width=.0035, dark=.34)
    for s in (.25, .75):
        c.seam([(s, y(1.34)), (s, y(.50))], width=.003, dark=.20)
    fall = smooth(c.t, .43, .60)
    c.height += .0022 * fall * np.sin(c.s * 2 * np.pi * 26 + 2 * np.sin(c.s * 40)) * smooth(c.t, 1.05, .6)
    c.times(1 + .06 * fall * np.sin(c.s * 2 * np.pi * 26 + 2 * np.sin(c.s * 40)))
    return edge(c).result()


def knit(cell):
    """Cables between panels of moss stitch, ribbed at the edge."""
    y = height(.895)
    c = soft(Cloth(cell, fine=2, seed=19), (40, 50), .04).creased(*worn('loose', folds.trunk, on_trunk(.895), .95, 1.40, 12), scale=.55)
    x, z = c.s * 1.05, c.t * .605
    panel = (x / .075) % 1
    cable = np.abs(panel - .5) < .24
    u = (panel - .5) / .24
    twist = np.sin(2 * np.pi * z / .046 + (np.floor(x / .075) % 2) * np.pi)
    strand = lambda off: np.exp(-((u - .42 * np.sin(2 * np.pi * z / .092 + off)) / .30) ** 2)
    one, two = strand(0), strand(np.pi)
    ropes = np.where(np.cos(2 * np.pi * z / .092) > 0, np.maximum(one, .8 * two), np.maximum(.8 * one, two))
    moss = .5 + .5 * np.sin(2 * np.pi * x / .0085) * np.sin(2 * np.pi * z / .0085)
    ditch = np.exp(-((np.abs(panel - .5) - .27) / .035) ** 2)
    high = np.where(cable, .0036 * ropes, .0009 * moss) - .0016 * ditch
    c.height += high
    c.times(1 + np.where(cable, .16 * (ropes - .6), .07 * (moss - .5)) - .20 * ditch)
    for side in (-1, 1):
        c.seam([(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.92))], wide=1.7, width=.005, dark=.22)
    return c.rib(y(.948), 1.05, count=110, amount=.24).result()


def puffer(cell):
    y = height(.86)
    c = soft(Cloth(cell, fine=2, seed=20), amount=.018).creased(*worn('heavy', folds.trunk, on_trunk(.86), .88, 1.45, 60, tall=.0012), scale=.35)
    high = 1.5 - c.t * .64
    d = np.abs((high / .062 + .5) % 1 - .5) * .062
    # The seam of every chamber pulls the thin cloth into small wrinkles.
    pull = np.sin(c.s * 2 * np.pi * 64 + 3 * np.sin(c.s * 37) + np.floor(high / .062) * 2.2) + .6 * np.sin(c.s * 2 * np.pi * 101 + np.floor(high / .062))
    c.height += .0016 * pull * np.exp(-(d / .012) ** 2) - .0030 * np.exp(-(d / .0035) ** 2)
    c.times(1 + .10 * pull * np.exp(-(d / .010) ** 2) * .5 - .38 * np.exp(-(d / .0035) ** 2) + .05 * smooth(d, .012, .028))
    c.seam([(.5, y(1.46)), (.5, y(.86))], wide=1.7, width=.006, dark=.40)
    c.rough -= .10
    return edge(c).result()


def denim(cell):
    y = height(.955)
    c = soft(Cloth(cell, fine=2, seed=22), (60, 40), .06).creased(*worn('loose', folds.trunk, on_trunk(.955), 1.0, 1.42, 50), scale=.55)
    c.times(1 + .22 * np.exp(-((np.abs(c.s - .5) - .11) / .07) ** 2) * np.exp(-((c.t - .45) / .25) ** 2))
    for side in (-1, 1):
        lines = [[(.5 + side * .04, y(1.300)), (.5 + side * .24, y(1.310))], [(.5 + side * .105, y(1.300)), (.5 + side * .085, y(.99))], [(.5 + side * .175, y(1.300)), (.5 + side * .150, y(.99))],
                 [(.5 + side * .25, y(1.34)), (.5 + side * .25, y(.99))], [((side * .11) % 1, y(1.32)), ((side * .075) % 1, y(.99))]]
        for line in lines:
            c.seam(line, wide=1.7, width=.0045, dark=.36, light=.16)
            thread(c, line, wide=1.7, off=.008)
            thread(c, line, wide=1.7, off=.015)
            c.times(1 + .12 * np.exp(-((c.distance(line, wide=1.7) - .011) / .008) ** 2))
    for line in ([(0, y(1.325)), (.24, y(1.310))], [(.76, y(1.310)), (1, y(1.325))], [(0, y(.990)), (1, y(.990))]):
        c.seam(line, wide=1.7, width=.0045, dark=.36, light=.16)
        thread(c, line, wide=1.7, off=.008)
    return edge(c).result()


def jeans(cell):
    c = soft(Cloth(cell, fine=2, seed=31), (40, 18), .07).creased(*worn('denim', folds.legs, on_leg, .06, .95, 50), scale=.6)
    fade = np.exp(-((c.s - .27) / .12) ** 2) * (np.exp(-((c.t - .28) / .17) ** 2) + .8 * np.exp(-((c.t - .53) / .08) ** 2)) + .7 * np.exp(-((c.s - .76) / .11) ** 2) * np.exp(-((c.t - .21) / .09) ** 2)
    c.value *= 1 + fade[..., None] * [.36, .30, .22]
    for k in range(7):
        # Whiskers: bright ridges where the hip bends.
        a = .115 + .014 * k
        line = np.exp(-((c.t - a - .13 * np.abs(c.s - .06) + .004 * k) / .0042) ** 2) * np.exp(-((c.s - .20) / .11) ** 2)
        c.times(1 + .15 * line)
        c.height += .0006 * line
    leg_seams(c, .34)
    for s, off in ((.5, .006), (.5, .011), (0, .006), (1, .006)):
        thread(c, [(s, .05 if s == .5 else .17), (s, 1)], wide=.55, off=off, width=.0016)
    # The seams at the side are rubbed pale in steps.
    c.times(1 + .12 * np.exp(-(((np.abs(c.s - .5)) * .55 - .008) / .007) ** 2) * (.6 + .4 * np.sin(c.t * 260)))
    pocket = [(.62, .110), (.88, .110), (.88, .200), (.75, .222), (.62, .200)]
    c.patch(pocket, wide=.55, tone=1.03, width=.0032, dark=.34)
    thread(c, pocket, wide=.55, off=.005, width=.0016, closed=True)
    c.seam([(.33, .045), (.36, .085), (.47, .125)], wide=.55, width=.0032, dark=.42)
    thread(c, [(.33, .045), (.36, .085), (.47, .125)], wide=.55, off=.006, width=.0016)
    thread(c, [(0, .968), (1, .968)], wide=.55, off=0, width=.0018)
    c.times(1 + .14 * smooth(c.t, .955, .990) * (.6 + .4 * np.sin(c.s * 120)))
    return edge(c, .978, .14).result()


def suit_legs(cell):
    c = soft(Cloth(cell, fine=2, seed=32), amount=.02).creased(*worn('tailored', folds.legs, on_leg, .06, .95, 26), scale=.6)
    leg_seams(c, .22)
    for s in (.25, .75):
        # The pressed crease, a sharp ridge in front and behind.
        k = smooth(c.t, .10, .22)
        d = np.abs(c.s - s) * .55
        c.height += .0022 * np.exp(-d / .006) * k
        c.times(1 + .10 * np.exp(-(d / .004) ** 2) * k)
    c.seam([(.40, .045), (.47, .16)], wide=.55, width=.003, dark=.38)
    c.seam([(.62, .085), (.86, .080)], wide=.55, width=.003, dark=.40)
    return edge(c, .980).result()


def chino(cell):
    c = soft(Cloth(cell, fine=2, seed=34), (30, 16), .035).creased(*worn('chino', folds.legs, on_leg, .06, .95, 50), scale=.6)
    fade = np.exp(-((c.s - .27) / .13) ** 2) * np.exp(-((c.t - .30) / .20) ** 2)
    c.times(1 + .10 * fade)
    leg_seams(c, .28)
    thread(c, [(.5, .05), (.5, 1)], wide=.55, off=.006, colour=(1.10, 1.08, 1.02), share=.4)
    c.seam([(.40, .045), (.48, .150)], wide=.55, width=.0032, dark=.40, stitch=.10)
    c.seam([(.62, .085), (.86, .080)], wide=.55, width=.0032, dark=.42, stitch=.08)
    c.height -= .0006 * np.exp(-((c.t - .955) / .003) ** 2)
    return edge(c, .980).result()


def knit_legs(cell):
    """Leggings, tights and plain skirts: hardly a seam."""
    c = soft(Cloth(cell, fine=2, seed=35), (24, 14), .02).creased(*worn('tight', folds.legs, on_leg, .10, .95, 30, tall=.0006), scale=.6)
    for s in (0, 1):
        c.seam([(s, .16), (s, 1)], wide=.55, width=.003, dark=.14)
    return edge(c, .984, .08).result()


def sleeve(cell):
    c = soft(Cloth(cell, fine=2, seed=41), amount=.02).creased(*worn('tailored', folds.sleeve, on_arm, .05, .58, 16), scale=.6)
    for s in (.78, .22):
        c.seam([(s, 0), (s, 1)], width=.006, dark=.18)
    c.seam([(0, .945), (1, .945)], width=.006, dark=.16)
    return c.result()


def plain_sleeve(cell):
    c = soft(Cloth(cell, fine=2, seed=44), amount=.03).creased(*worn('loose', folds.sleeve, on_arm, .05, .58, 26), scale=.62)
    for s in (0, 1):
        c.seam([(s, 0), (s, 1)], width=.007, dark=.18, stitch=.05)
    return c.result()


def knit_sleeve(cell):
    c = soft(Cloth(cell, fine=2, seed=42), (40, 50), .05).creased(*worn('loose', folds.sleeve, on_arm, .05, .56, 18), scale=.62)
    for s in (0, 1):
        c.seam([(s, 0), (s, 1)], width=.007, dark=.16)
    return c.rib(.880, 1.1, count=34, amount=.22).result()


def puffer_sleeve(cell):
    c = soft(Cloth(cell, fine=2, seed=45), amount=.02)
    along = (c.t * 2.4 - .3) * folds.UPPER_ARM
    d = np.abs((along / .058 + .5) % 1 - .5) * .058
    row = np.floor(along / .058)
    pull = np.sin(c.s * 2 * np.pi * 22 + 2 * np.sin(c.s * 17) + row * 2.2)
    c.height += .0014 * pull * np.exp(-(d / .012) ** 2) - .0028 * np.exp(-(d / .0040) ** 2)
    c.times(1 + .06 * pull * np.exp(-(d / .010) ** 2) - .36 * np.exp(-(d / .0040) ** 2))
    c.rough -= .10
    return c.result()


def leather(cell):
    """Polished shoe. s runs from heel to toe, t from the opening to the sole."""
    c = Cloth(cell, fine=2, seed=51).noise((20, 20), .04)
    for k in range(5):
        # Creases where the toes bend.
        c.seam([(.66 + .018 * k, .15), (.67 + .020 * k, .5), (.655 + .018 * k, .8)], width=.007, dark=.16, light=.10)
    c.seam([(.30, -.05), (.36, .35), (.42, 1.05)], width=.009, dark=.40, stitch=.10)
    c.seam([(.80, .1), (.795, .55), (.815, 1.0)], width=.009, dark=.40, stitch=.12)
    c.rough += .16 * smooth(c.t, .75, 1.) + .10 * np.exp(-((c.s - .69) / .05) ** 2) - .06
    return c.times(1 - .22 * smooth(c.t, .90, 1)).times(1 + .12 * smooth(c.s, .72, .95) * smooth(c.t, .8, .3)).result()


def sneaker(cell):
    c = Cloth(cell, fine=2, seed=52).noise((30, 30), .02)
    # Fine holes over the toes, panels with a double seam.
    holes = np.exp(-(np.hypot(((c.s * 46) % 1) - .5, ((c.t * 22) % 1) - .5) / .24) ** 2) * smooth(c.s, .70, .74) * smooth(c.s, .93, .88) * smooth(c.t, .30, .40) * smooth(c.t, .82, .74)
    c.times(1 - .45 * holes)
    c.height -= .0012 * holes
    for line in ([(.74, -.05), (.72, .45), (.80, 1.05)], [(.18, -.05), (.24, .5), (.22, 1.05)], [(.42, .95), (.50, .50), (.46, .05)]):
        c.seam(line, width=.010, dark=.34, light=.12, stitch=.10)
    c.rough += .08 * smooth(c.t, .6, 1.)
    dirt = c.rng.random(c.shape)
    return c.times(1 - .16 * smooth(c.t, .86, 1)).times(1 - .05 * (dirt > .97)).result()


def boot(cell):
    c = Cloth(cell, fine=2, seed=53).noise((24, 24), .06).noise((60, 60), .03)
    for k in range(4):
        c.seam([(.60 + .03 * k, .45), (.62 + .03 * k, .60), (.60 + .03 * k, .75)], width=.008, dark=.16, light=.10)
    for line in ([(.74, .5), (.78, .75), (.80, 1.05)], [(.10, .55), (.32, .62), (.36, 1.05)], [(.42, .0), (.40, .40), (.36, .62)]):
        c.seam(line, width=.010, dark=.40, light=.12, stitch=.14)
    c.rough += .10 * smooth(c.t, .7, 1.)
    worn_ = smooth(c.s, .86, .98) + smooth(c.s, .10, .02)
    return c.times(1 + .16 * worn_ * smooth(c.t, .5, .8)).times(1 - .24 * smooth(c.t, .90, 1)).result()


def heel(cell):
    c = Cloth(cell, fine=2, seed=54).noise((18, 18), .03)
    c.height -= .0006 * np.exp(-((c.t - .10) / .02) ** 2)
    c.rough -= .10
    return c.times(1 - .20 * smooth(c.t, .90, 1)).result()


def bag(cell):
    """A soft bag: seams along its edges, a panel, a small label."""
    c = Cloth(cell, fine=2, seed=64).noise((20, 30), .06).noise((6, 8), .05)
    f = folds.fine(folds.Folds(1., 3), 40, low=0., high=1., seed=8, width=.010, tall=.0016)
    c.creased(f, lambda s, t: (s % 1, t), scale=1., narrow=1.)
    for line in ([(.02, .08), (.98, .08)], [(.02, .92), (.98, .92)], [(.25, .0), (.25, 1.)], [(.75, .0), (.75, 1.)], [(.50, .0), (.50, 1.)]):
        c.seam(line, width=.012, dark=.36, light=.14, stitch=.12)
    colour, high, rough = c.result()
    return colour * np.array([.42, .46, .56]), high, rough


def strap(cell):
    """Webbing: ribs along, stitches at the edges and across the ends."""
    c = Cloth(cell, fine=2, seed=65).noise((40, 6), .06)
    ribs = np.sin(c.t * 2 * np.pi * 60)
    c.height += .0004 * ribs + .0010 * smooth(np.abs(c.s - .5), .46, .40)
    c.times(1 + .10 * ribs)
    thread(c, [(.12, 0), (.12, 1)], wide=.2, off=0., width=.006, colour=(1.9, 1.9, 1.9), share=.5)
    thread(c, [(.88, 0), (.88, 1)], wide=.2, off=0., width=.006, colour=(1.9, 1.9, 1.9), share=.5)
    colour, high, rough = c.result()
    return colour * .26, high, rough


def tie(cell):
    c = Cloth(cell, fine=4, seed=63)
    a = ((c.s * .8 + c.t * 5.2) * 2.6) % 1
    base = np.where((a < .16)[..., None], (.72, .68, .60), (.36, .06, .09))
    base = np.where(((a > .20) & (a < .25))[..., None], (.14, .10, .22), base)
    c.height += .0005 * np.sin((c.s * .8 + c.t * 5.2) * 170) + .0010 * smooth(np.abs(c.s - .5), .5, .3)
    return base * (1 + .05 * (c.rng.random(c.shape) - .5))[..., None], c.height, c.rough - .10


def hand(cell, shade=None):
    """Upper half of the picture back of the hand, lower half palm: s from the
    little finger to the thumb, t from the wrist to the tips in each half."""
    from paint import finer, noise
    from face import warm
    c = Cloth(cell, fine=2, seed=71)
    s, t = c.s, c.t
    k = np.ones(c.shape + (3,))
    k *= (1 + .08 * (noise(c.shape, (40, 60), 6) - .5) + .07 * (noise(c.shape, (9, 14), 7) - .5))[..., None]
    high = .00016 * (noise(c.shape, (110, 200), 8) - .5) + .00010 * (c.rng.random(c.shape) - .5)
    red = np.exp(-((t - .50) / .05) ** 2) * .7 + np.exp(-((t - .70) / .035) ** 2) + smooth(t, .80, .94) * .8
    k *= 1 - red[..., None] * [.0, .085, .08]
    for middle, deep in ((.500, .7), (.685, 1.), (.700, 1.), (.715, .8), (.800, .9), (.812, .7)):
        fold = np.exp(-((t - middle - .004 * np.sin(s * 40)) / .0045) ** 2)
        k *= 1 - deep * fold[..., None] * [.14, .22, .22]
        high -= .0005 * deep * fold
    for x in (.36, .50, .62):
        # Tendons run from the wrist to the knuckles.
        cord = np.exp(-((s - x - .06 * (t - .3)) / .018) ** 2) * smooth(t, .12, .25) * smooth(t, .50, .42)
        high += .0009 * cord
        k *= 1 + .04 * cord[..., None]
    if shade is not None:
        k *= warm(finer(np.clip(shade * 1.42 - .37, .12, 1.05), c.fine))
    return .5 * k, high, np.zeros(c.shape)


def limb(cell):
    from paint import noise
    c = Cloth(cell, fine=2, seed=72)
    tone = 1 + .06 * (noise(c.shape, (24, 24), 5) - .5) + .05 * (noise(c.shape, (70, 70), 9) - .5)
    return .5 * tone[..., None] * np.ones(3), .00014 * (noise(c.shape, (150, 150), 10) - .5), np.zeros(c.shape)


TOPS = dict(suit=suit, coat=coat, hoodie=hoodie, jacket=jacket, shirt=shirt, tee=tee, dress=dress, knit=knit, puffer=puffer, denim=denim)
LEGS = dict(jeans=jeans, suit=suit_legs, chino=chino, knit=knit_legs)
SLEEVES = dict(suit=sleeve, knit=knit_sleeve, plain=plain_sleeve, puffer=puffer_sleeve)
SHOE = dict(leather=leather, sneaker=sneaker, boot=boot, heel=heel)
# spare1: finger nails, tinted by the skin. spare2: nail polish.
SWATCH = dict(grey=(.44, .45, .46), brown=(.27, .17, .105), orange=(.88, .33, .07), pink=(.80, .52, .56), chrome=(.78, .78, .77), leather=(.20, .13, .085), wood=(.46, .31, .18),
              screen=(.03, .035, .045), dark=(.13, .135, .15), spare1=(.60, .52, .51), spare2=(.42, .07, .11))


def pictures(canvas, dark):
    """The cells of CLOTHES: civilian clothes, shoes, bags, hands and the plain swatches."""
    import atlas
    import fabric
    import paint
    for group, painters in (('TOPS', TOPS), ('LEGS', LEGS), ('SLEEVES', SLEEVES), ('SHOE', SHOE)):
        paint.table(canvas, dark, group, painters)
    plain = {**fabric.SWATCH, **SWATCH}
    for k, (name, cell) in enumerate(atlas.PLAIN.items()):
        if name == 'silver':
            canvas.put(cell, fabric.swatch(cell, name, 70 + k))
        elif name in plain and canvas.wants(cell):
            tone = np.random.default_rng(70 + k).random((cell.h, cell.w, 1))
            canvas.put(cell, np.array(plain[name]) * (1 + .05 * (tone - .5)))
    for cell, painter in ((atlas.TIE, tie), (atlas.STRAP, strap), (atlas.BAG, bag), (atlas.LIMB, limb)):
        if canvas.wants(cell):
            canvas.put(cell, *painter(cell))
    if canvas.wants(atlas.HAND):
        canvas.put(atlas.HAND, *hand(atlas.HAND, dark.get('SKIN.hand')))
