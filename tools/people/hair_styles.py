"""The styles of the close-up: how the hair of a head is combed."""
import numpy as np
from anatomy import ramp
from groom import DOWN, Groom, flat, mixed
from hair_art import BRAID, CURL, FRIZZ, LONG, SCALP, SHORT, WHOLE, WISP
from piece import CLOSE, HAIR, KIND, unit

WHORL = np.array([.012, 1.748, -.052])
UP = np.array([0., 1, 0])


def under(s, field, lift=.0012):
    """The skin of the head between the roots. It frays out at the hairline."""
    g = s.head.copy()
    k = ramp(field, 0, .010)[:, None]
    g.points = g.points * (1 - k) + s.over * k + unit(g.points - s.middle) * (.0008 + lift * k)
    turn = np.arctan2(s.ref.points[:, 0], s.ref.points[:, 2] - .05) / (2 * np.pi) % 1
    g.chart = np.stack([turn, 1 - ramp(field, -.002, .012) * (1 - WHOLE)], 1)
    g = g.clip(field + .002)
    g.weights = np.zeros((len(g.points), 17))
    g.weights[:, 4] = 1
    g.name, g.cell, g.finish, g.kind, g.levels, g.normals = 'scalp', SCALP, HAIR, KIND['cards'], CLOSE, unit(g.points - s.middle)
    g.exact = g.cutout = True
    return g


def beside(p):
    """Keeps loose hair out of the face."""
    x, y, z = p.T
    k = ramp(z, .045, .075) * ramp(y, 1.700, 1.675)
    side = np.where(x > 0, 1., -1.)
    return np.stack([side * np.maximum(np.abs(x), .070 * k), y, z - k * .25 * np.maximum(z - .085, 0)], 1)


# Flows: where the hair of a place wants to go ------------------------------
def natural(p, f=0, swirl=.30, forward=.55):
    """Away from the whorl at the crown, forward over the top."""
    d = p - WHORL
    top = ramp(p[:, 1], 1.665, 1.725)[:, None]
    out = unit(d) + np.cross(UP, unit(d)) * swirl
    return unit(out + top * [0, 0, forward] + (1 - top) * [0, -.9, 0])


def parted(part, *, back=.35, across=1.):
    """Away from a parting that runs from the forehead to the crown."""
    def flow(p, f):
        side = np.where(p[:, 0] > part, 1., -1.)
        top = ramp(p[:, 1], 1.665, 1.728)
        a = np.stack([side * across, -.12 + 0 * side, -back + 0 * side], 1)
        b = np.stack([0 * side, -1 + 0 * side, -.42 + 0 * side], 1)
        crown = ramp(p[:, 2], -.01, -.06)
        return unit(mixed(mixed(b, a, top), natural(p), crown * .8))
    return flow


def swept(p, f=0):
    """Combed straight back."""
    top = ramp(p[:, 1], 1.65, 1.72)
    behind = ramp(p[:, 2], .0, -.05)
    a = np.stack([p[:, 0] * 2.2, 0 * top, -1 + 0 * top], 1)
    b = np.stack([0 * top, -.40 - .9 * behind, -1 + .8 * behind], 1)
    return unit(mixed(mixed(b, a, top), DOWN + 0 * p, ramp(p[:, 2], -.03, -.085)))


def toward(point):
    return lambda p, f=0: unit(point - p)


# Styles --------------------------------------------------------------------
def tops(low, high, a=1.665, b=1.72):
    return lambda p: low + (high - low) * ramp(p[:, 1], a, b)


def layered(g, count, flow, length, lift, width, *, cells=SHORT, rows=6, jitter=.18, rough=.12, wisps=26, inside=.002, rise=.55, hang=0., body=None, hold=.85, dense=None, **card):
    """One coat of locks and a few single hairs that stand off."""
    p = g.roots(count, inside=inside, dense=dense)
    vary = 1 + g.rng.normal(0, jitter, (2, count))
    near = ramp(g.inside(p), 0, .012)
    high = np.clip(vary[1], .5, 1.5) * (.45 + .55 * near)
    path, outs = g.comb(p, flow, length(p) * vary[0], lambda q: lift(q) * high, rows=rows, rough=rough, rise=rise, hang=hang, body=body, hold=hold)
    g.cards(path, outs, width * np.clip(vary[0], .7, 1.3), cells, **card)
    if wisps:
        p = g.roots(wisps, inside=inside)
        more = g.rng.uniform(1.05, 1.5, wisps)
        path, outs = g.comb(p, flow, length(p) * 1.12, lambda q: lift(q) * more, rows=rows, rough=rough * 3, hang=hang, body=body)
        g.cards(path, outs, .024, WISP, roll=.7, soft=.9)
    return g


def crop(s, field, *, seed=1, top=.021, side=.008, long=(.026, .046), count=300, width=.024, flow=natural):
    """Short all over, forward from the crown."""
    return crown(layered(Groom(s, field, seed), count, flow, tops(*long), tops(side, top), width, rows=5), long[1], top * .85, width)


def side_parting(s, field, *, seed=2, part=.030, top=.017, side=.007, count=310, width=.027, quiff=.009):
    """Combed over from a parting: flat beside it, some height at the forehead."""
    heavy = -np.sign(part)

    def lift(p):
        far = (p[:, 0] - part) * heavy
        over = ramp(far, -.004, .035)
        front = ramp(p[:, 2], .05, .10) * ramp(p[:, 1], 1.67, 1.71)
        return tops(side, top)(p) * (.45 + .55 * over) + quiff * front * over + .0015
    g = Groom(s, field, seed)
    layered(g, count, parted(part, back=.30), tops(.030, .064), lift, width, rows=6, rough=.045, jitter=.10, hold=1.,
            dense=lambda p: 1 + .9 * np.exp(-((p[:, 0] - part) / .008) ** 2) * ramp(p[:, 1], 1.69, 1.72), wisps=16)
    return crown(g, .05, .014)


def crown(g, flow_length=.045, lift=.016, width=.026, count=16):
    """Hair from one side of the whorl lies over it."""
    a = np.arange(count) * 2.4
    ring = WHORL + np.stack([np.cos(a), 0 * a, np.sin(a)], 1) * np.linspace(.012, .026, count)[:, None] * [1, 1, 1]
    p = g.s.crown.onto(ring, .002)
    way = unit((WHORL - p) * [1, 0, 1] + np.cross(UP, unit(WHORL - p)) * .02 + [0, 0, -.012])
    path, outs = g.comb(p, lambda q, f: way, flow_length, lambda q: np.full(len(q), lift), rows=5, rough=.25)
    return g.cards(path, outs, width, SHORT)


def fade(s, field, *, seed=3, top=.016, low=1.690, **more):
    """Cropped on the top, shaved towards the ears."""
    y = s.ref.points[:, 1]
    g = Groom(s, np.minimum(field, y - low + .004), seed)
    layered(g, 270, natural, tops(.012, .030, 1.69, 1.73), tops(.004, top, 1.69, 1.735), .020, rows=4, wisps=16)
    crown(g, .026, top * .8, .020)
    return stubble(s, field, g=g, count=260, seed=seed)


def stubble(s, field, *, seed=4, count=430, long=.010, thick=.0045, g=None):
    """A few millimetres everywhere."""
    whole = Groom(s, field, seed)
    p = whole.roots(count, inside=.0015)
    path, outs = whole.comb(p, natural, long, lambda q: np.full(len(q), thick), rows=2, rough=.35)
    whole.cards(path, outs, .017, SHORT, taper=(1, 1, 1), sink=.001, start=.25, tail=.95, soft=.85)
    if g is not None:
        whole.parts += g.parts
    return whole


def wreath(s, field, *, seed=5):
    """What is left around a bald crown."""
    flow = lambda p, f: unit(np.stack([0 * p[:, 0], -1 + 0 * p[:, 0], -.75 * ramp(p[:, 2], -.03, .03)], 1))
    return layered(Groom(s, field, seed), 250, flow, lambda p: .028 + 0 * p[:, 0], lambda p: .0052 + 0 * p[:, 0], .019, rows=4, wisps=12, inside=.0008, rough=.06, hold=1., roll=.12, soft=.9)


def back(s, field, *, seed=6, top=.020, side=.010, count=210, tailor=None):
    """Grown out and combed straight back, down to the collar."""
    g = Groom(s, field, seed)
    layered(g, count, swept, lambda p: .075 + .05 * ramp(p[:, 2], -.02, .09), tops(side, top), .032, cells=LONG, rows=8, rough=.07, hang=.75, body=tailor.shape, tail=.96)
    return g


def pixie(s, field, *, seed=7, part=-.026):
    """Short at the neck, longer over the forehead to one side."""
    flow = parted(part, back=-.18)
    g = layered(Groom(s, field, seed), 290, flow, lambda p: tops(.032, .070)(p) * (1 - .25 * ramp(p[:, 2], .02, -.06)), tops(.010, .021), .027, rows=6, rough=.09)
    return crown(g, .05, .018)


def small_curls(s, field, *, seed=8, long=(.036, .056), lift=(.012, .034), count=230, tailor=None, **more):
    """Curls that stand off all around, short at the sides."""
    p_flow = lambda p, f: unit(natural(p) * .7 + unit(p - s.middle) * (1.0 - .6 * f))
    g = layered(Groom(s, field, seed), count, p_flow, tops(*long), tops(*lift), .030, cells=CURL, rows=4, rough=.42, wisps=0, roll=.6, soft=.8, sink=.002, taper=(.9, 1.1, 1.), rise=.8)
    return crown(g, .04, lift[1] * .9, .030, 12)


def big_curls(s, field, *, seed=9, end=1.47, count=190, tailor=None):
    """Natural curls down to the shoulders."""
    g = Groom(s, field, seed)
    flow = lambda p, f: unit(parted(.012, back=.15)(p, f) + unit(p - s.middle) * .9 * (1 - f))
    for part, (n, lift, reach) in enumerate(((count, .040, 1.), (60, .055, .7))):
        p = g.roots(n)
        long = np.clip((p[:, 1] - end + .05) * reach, .07, .32) * g.rng.uniform(.75, 1.1, n)
        path, outs = g.comb(p, flow, long, lambda q: np.full(len(q), lift) * (.55 + .45 * ramp(q[:, 1], 1.62, 1.72)), rows=8, hang=.8, body=tailor.shape, clear=.022, rough=.24, guard=beside)
        path, outs = g.waves(path, outs, .010, 2.6)
        g.cards(path, outs, .036, CURL, roll=.5, soft=.75, taper=(.8, 1.1, 1.))
    return g


def afro(s, field, *, seed=10, size=.062, count=430):
    """A round cloud of tight curls: scales of frizz that lean outwards."""
    g = Groom(s, field, seed)
    for n, foot, lean, card in ((count // 3, .15, .85, .046), (count, .50, .50, .042)):
        p = g.roots(n, inside=.001)
        near = ramp(g.inside(p), 0, .03)
        out = unit(p - s.middle)
        way = unit(unit(flat(g.rng.normal(0, 1, (n, 3)), out) + DOWN * .35) * (1 - lean) + out * lean)
        far = size * (.40 + .60 * near)
        long = np.clip(far * g.rng.uniform(.62, .84, n), .022, .05)
        f = np.array([0, .5, 1.])[None, :, None]
        path = (p + out * (far * foot)[:, None])[:, None] + way[:, None] * long[:, None, None] * f
        g.cards(path, np.repeat(out[:, None], 3, 1), card, FRIZZ, roll=.35, soft=1., round=.2, taper=(.8, 1.1, 1.2), sink=0)
    return g


def long(s, field, *, seed=11, part=.014, end=1.30, count=175, wave=0., turns=2., lift=.013, tailor=None, width=.036, cells=LONG, back=.30, wisps=26, front=.0):
    """Down to the shoulder blades from a parting."""
    g = Groom(s, field, seed)
    for n, high, card in ((count, 1., None), (wisps, 1.6, WISP)):
        p = g.roots(n, dense=lambda p: 1 + .8 * np.exp(-((p[:, 0] - part) / .008) ** 2) * ramp(p[:, 1], 1.69, 1.72))
        ends = end + front * ramp(p[:, 2], .0, .08) + .5 * (1.56 - end) * ramp(1.66 - p[:, 1], .02, .08) * 0
        reach = (p[:, 1] - ends) + .055 * ramp(p[:, 1], 1.66, 1.74)
        reach = np.maximum(reach, .05) * g.rng.uniform(.90, 1.04, n)
        own = g.rng.uniform(.35, 1.25, n)
        path, outs = g.comb(p, parted(part, back=back), reach, lambda q: lift * high * own * (.8 + .5 * ramp(q[:, 1], 1.62, 1.72)), rows=11, hang=.95, body=tailor.shape, clear=.008 + .010 * own, rough=.06 if card is None else .16, guard=beside)
        if wave:
            path, outs = g.waves(path, outs, wave, turns)
        g.cards(path, outs, width if card is None else .028, card or cells, roll=.16, taper=(.85, 1., .9))
    return g


def wavy(s, field, **more):
    return long(s, field, **{**dict(seed=12, wave=.011, turns=2.3, end=1.36, lift=.019, cells=[LONG[i] for i in (1, 3, 5, 7)], part=-.018), **more})


def bob(s, field, *, seed=13, end=1.545, tailor=None, part=.022, tuck=.020):
    """Cut in one line at the jaw, turned in at the ends."""
    g = Groom(s, field, seed)
    for n, high, card in ((190, 1., LONG), (22, 1.5, WISP)):
        p = g.roots(n)
        own = g.rng.uniform(.4, 1.25, n)
        reach = np.maximum(p[:, 1] - end + .050 * ramp(p[:, 1], 1.66, 1.74), .035) * g.rng.uniform(.95, 1.03, n)
        path, outs = g.comb(p, parted(part, back=.16), reach, lambda q: .017 * high * own * (.9 + .35 * ramp(q[:, 1], 1.60, 1.68)), rows=8, hang=.9, body=tailor.shape, clear=.012, rough=.05, guard=beside)
        f = np.linspace(0, 1, path.shape[1])[None, :, None]
        out = unit((path - s.middle) * [1, 0, 1])
        path = path + out * (.010 * np.sin(np.clip(f * 1.25 - .25, 0, 1) * 3.14) - tuck * ramp(f, .72, 1.))
        g.cards(path, outs, .034 if card is LONG else .026, card, roll=.14, taper=(.85, 1., .95))
    return g


def pulled(g, tie, *, count=190, lift=.006, width=.026, flow=None):
    """Combed tight towards one point at the back of the head."""
    s = g.s
    p = g.roots(count, inside=.001)
    far = np.linalg.norm(p - tie, axis=1)
    path, outs = g.comb(p, toward(tie), np.minimum(far * 1.02, .11), lambda q: np.full(len(q), lift), rows=6, rough=.035, hold=1.)
    g.cards(path, outs, width, LONG, roll=.07, taper=(1., 1., .8), tail=.62)
    p = g.roots(24, inside=0)
    p = p[g.inside(p) < .02]
    path, outs = g.comb(p, toward(tie), .055, lambda q: np.full(len(q), lift * 2.2), rows=5, rough=.25)
    return g.cards(path, outs, .022, WISP, roll=.6)


def ponytail(s, field, *, seed=14, height=1.690, end=.27, count=44, tailor=None, thick=.013):
    tie = s.back(height, .008)
    g = pulled(Groom(s, field, seed), tie)
    a, r = g.rng.uniform(0, 6.28, count), thick * np.sqrt(g.rng.random(count))
    p = tie + np.stack([np.cos(a) * r, np.sin(a) * r, 0 * a + .002], 1)
    long = end * g.rng.uniform(.82, 1.06, count)
    path, outs = g.fall(p, [0, .35, -1.], long, rows=10, weight=.34, body=tailor.shape, clear=.012 + r, rough=.12)
    return g.cards(path, outs, .036, LONG, roll=.5, soft=.15, round=.8, taper=(.55, 1.1, .8), sink=0)


def bun(s, field, *, seed=15, height=1.700, size=.036, count=46, tailor=None):
    tie = s.back(height, .004)
    g = pulled(Groom(s, field, seed), tie)
    away = unit(np.array([0, .32, -1.]))
    middle, right = tie + away * size * .75, np.array([1., 0, 0])
    up = np.cross(away, right)
    turn = np.linspace(0, 1, 7)
    path, outs = [], []
    for k in range(count):
        a, tilt = k * 2.4, g.rng.uniform(.25, 1.0)
        axis = unit(away * tilt + (right * np.cos(a) + up * np.sin(a)) * (1 - tilt))
        first = unit(np.cross(axis, g.rng.normal(0, 1, 3)))
        second = np.cross(axis, first)
        angle = turn[:, None] * 2.3
        ball = np.cos(angle) * first + np.sin(angle) * second + axis * g.rng.uniform(-.35, .55)
        if k < 12:
            # Some run over the middle, the others around it.
            rim = np.cos(a * 1.31) * right + np.sin(a * 1.31) * up
            ball = np.cos(turn[:, None] * 2.6 - .1) * rim + np.sin(turn[:, None] * 2.6 - .1) * away + np.cross(away, rim) * g.rng.uniform(-.5, .5)
        ball = unit(ball)
        path.append(middle + ball * size * g.rng.uniform(.90, 1.08))
        outs.append(ball)
    return g.cards(np.array(path), np.array(outs), .024, LONG, roll=.12, soft=0., round=.6, sink=0, tail=.8)


def tied(s, field, *, seed=16, tailor=None):
    """A man's long hair in a short knot at the back."""
    return ponytail(s, field, seed=seed, height=1.680, end=.11, count=26, tailor=tailor, thick=.010)


def braids(s, field, *, seed=17, end=1.34, count=120, tailor=None, part=.0):
    """Many thin plaits, loose down to the chest."""
    g = Groom(s, field, seed)
    p = g.roots(count)
    own = g.rng.uniform(.3, 1.2, count)
    reach = np.maximum(p[:, 1] - end + .05, .10) * g.rng.uniform(.9, 1.03, count)
    path, outs = g.comb(p, parted(part, back=.35), reach, lambda q: .006 + .012 * own, rows=12, hang=.95, body=tailor.shape, clear=.007 + .012 * own, rough=.07, guard=beside)
    return g.cards(path, outs, .0125, BRAID, roll=.10, soft=.35, round=.9, taper=(1, 1, .8))


def receding(s, field, *, seed=18, top=.013, side=.007):
    """Short and thin, with bare temples."""
    return crop(s, field, seed=seed, top=top, side=side, long=(.024, .036), count=250, width=.021)


def messy(s, field, *, seed=2, top=.028):
    return crop(s, field, seed=seed, top=top, side=.012, long=(.032, .056), count=290, width=.025)


STYLES = dict(short=side_parting, crop=crop, messy=messy, fade=fade, buzz=stubble, balding=wreath, back=back, receding=receding, curly=small_curls,
              pixie=pixie, curls=big_curls, afro=afro, long=long, wavy=wavy, bob=bob, ponytail=ponytail, bun=bun, tied=tied, braids=braids)
LOOSE = {'long', 'wavy', 'curls', 'braids', 'ponytail'}


def close(s, tailor, style, **options):
    """The pieces that only the close-up has."""
    if style in LOOSE | {'back', 'bob', 'tied'}:
        options['tailor'] = tailor
    field = s.field if s.below is None else np.minimum(s.field, s.below)
    g = STYLES[style](s, field, **options)

    def weigh(points):
        """Hair follows the head, and lies still on the shoulders."""
        own = np.zeros((len(points), 17))
        own[:, 4] = 1
        return mixed(tailor.follow(points), own, ramp(points[:, 1], 1.44, 1.56))
    return [under(s, field), g.piece(weigh if style in LOOSE else None)]
