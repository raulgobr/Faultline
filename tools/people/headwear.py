"""Soft headwear that belongs to a hairstyle: a knitted cap and a headscarf.
Hair shows below their edge."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN
from loft import bezier, tube
from piece import AS_PAINTED, KIND, unit


def cover(s, field, lift, colour, name, kind, folds=0.):
    """A cloth pulled over the skull, with a turned edge."""
    g = s.head.copy()
    x, y, z = s.ref.points.T
    out = unit(g.points - s.middle)
    k = ramp(field, -.004, .010)[:, None]
    crease = folds * np.sin((y * .8 + z * .6 + x * .25) * 260 + 3 * np.sin(s.turn * 3))
    g.points = g.points * (1 - k) + s.over * k + out * (np.broadcast_to(lift, len(x)) + crease * ramp(field, .01, .03))[:, None]
    g = g.clip(field)
    g.smooth(1, .4)
    for ring in g.loops():
        if len(ring) > 6:
            g.hem(ring, depth=.012, inset=.004)
    g.chart = np.stack([np.clip(.5 + g.points[:, 0] * 2.5, .05, .95), np.clip((1.77 - g.points[:, 1]) / .25, .05, .95)], 1)
    g.weights = np.zeros((len(g.points), 17))
    g.weights[:, 4] = 1
    g.name, g.cell, g.finish, g.kind, g.period, g.normals = name, PLAIN[colour], AS_PAINTED, KIND[kind], 0, None
    g.detail[:] = 1.2
    return g


def rim(s, front, back, tilt=.03):
    """Distance to an edge that runs around the head, higher in front."""
    x, y, z = s.ref.points.T
    return y - back - (front - back) * ramp(z, -.07, .11)


def beanie(s, colour='grey', front=1.692, back=1.622):
    """A knitted cap with a doubled brim and some slack at the top."""
    field = rim(s, front, back)
    s.below = .008 - field
    x, y, z = s.ref.points.T
    slack = .010 + .012 * ramp(y, 1.70, 1.75) + .008 * ramp(z, .02, -.06) * ramp(y, 1.67, 1.72)
    ribs = .0009 * np.sin(s.turn * 46)
    brim = cover(s, np.minimum(field, back + .040 + (front - back) * ramp(z, -.07, .11) - y), .0135 + ribs * 1.4, colour, 'brim', 'knit')
    return [cover(s, field - .012, slack + ribs, colour, 'beanie', 'knit'), brim]


def headscarf(s, colour='red', front=1.706, back=1.600):
    """A square of cotton, folded and tied at the nape."""
    field = rim(s, front, back)
    s.below = .008 - field
    knot = s.crown.cast(np.array([[0, back + .012, -.30]]), np.array([[0, 0, 1.]]), .010)[0]
    head = np.zeros(17)
    head[4] = 1
    parts = [cover(s, field, .0085, colour, 'scarf', 'cotton', folds=.0011)]
    parts.append(tube('scarf.knot', knot + np.array([[-.016, 0, 0], [0, .003, -.006], [.016, 0, 0]]), [.007, .012, .007], head, sides=8, cell=PLAIN[colour], finish=AS_PAINTED, kind='cotton'))
    for side in (-1, 1):
        path = bezier([knot, knot + [.012 * side, -.020, -.016], knot + [.022 * side, -.055, -.012], knot + [.030 * side, -.085, -.004]], 7)
        parts.append(tube('scarf.end' + 'RL'[side > 0], path, np.stack([np.interp(range(7), [0, 2, 6], [.007, .014, .017]), np.full(7, .0022)], 1), head, sides=8, up=(0, 0, -1), cell=PLAIN[colour], finish=AS_PAINTED, kind='cotton'))
    return parts


WORN = dict(beanie=beanie, headscarf=headscarf)
