"""Glasses with frames of true thickness: thin wire or acetate, nose pads,
hinges, and side pieces that bend down behind the ears."""
import numpy as np
from atlas import PLAIN
from loft import bezier, sheet, tube
from piece import CLOSE, GEAR, unit

HEAD_BONE = np.eye(17)[4]
# Half width and height of a lens, how square it is, the rim across and in
# depth, colour cell and material.
KINDS = {
    'round': (.0218, .0200, 2.0, .00065, .00075, 'gold', 'metal'),
    'thin': (.0252, .0162, 3.4, .00060, .00080, 'metal', 'metal'),
    'square': (.0250, .0178, 3.8, .0015, .0014, 'black', 'plastic'),
    'wide': (.0262, .0198, 2.7, .0017, .0014, 'brown', 'plastic'),
}


def outline(wide, high, power, count):
    a = np.arange(count) / count * 2 * np.pi
    c, s = np.cos(a), np.sin(a)
    flat = np.stack([np.sign(c) * np.abs(c) ** (2 / power) * wide, np.sign(s) * np.abs(s) ** (2 / power) * high], 1)
    # Lenses follow the face a little.
    return np.column_stack([flat, -.0030 * (flat[:, 0] / .025) ** 2])


def rim(name, ring, across, deep, sides, look):
    """A closed rod along a ring that lies in the plane of the face."""
    n = len(ring)
    along = unit(np.roll(ring, -1, 0) - np.roll(ring, 1, 0))
    out = unit(np.cross(along, [0, 0, 1.]))
    a = np.arange(sides) / sides * 2 * np.pi + np.pi / 4
    grid = np.stack([ring + out * np.cos(t) * across + np.array([0, 0, 1.]) * np.sin(t) * deep for t in a] , 0)
    grid = np.concatenate([grid, grid[:1]])
    piece = sheet(name, grid, HEAD_BONE, closed=True, **look)
    p = piece.points[piece.tris]
    normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    away = p.mean(1) - ring[piece.tris[:, 0] % n]
    if (normal * away).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def wear(tailor, eyes, kind='thin'):
    """eyes: the middle of both eyeballs, the person's left one first."""
    wide, high, power, across, deep, cell, material = KINDS.get(kind, KINDS['thin'])
    near = dict(cell=PLAIN[cell], finish=GEAR, kind=material, exact=True, levels=CLOSE)
    far = dict(cell=PLAIN[cell], finish=GEAR, kind=material, detail=2.4, levels=(1, 2))
    out, inner = [], []
    # As close to the face as brows, cheeks and nose allow.
    rings = [middle + [sign * .0012, -.0035, .0235] + outline(wide, high, power, 26) * [sign, 1, 1] for middle, sign in ((eyes[0], 1), (eyes[1], -1))]
    ahead = 0.
    for _ in range(8):
        free = min(tailor.bare.distance(ring + [0, 0, ahead])[0].min() for ring in rings)
        ahead += max(0., .0022 + across - free)
    for middle, sign, side in ((eyes[0], 1, 'L'), (eyes[1], -1, 'R')):
        front = middle + [sign * .0012, -.0035, .0235 + min(ahead, .012)]
        ring = front + outline(wide, high, power, 26) * [sign, 1, 1]
        out.append(rim('rim' + side, ring, across, deep, 4, near))
        coarse = front + outline(wide, high, power, 12) * [sign, 1, 1]
        out.append(rim('rimfar' + side, coarse, across * 1.3, deep, 3, far))
        hinge = front + [sign * (wide + .0008), high * .35, -.0030]
        ear = tailor.bare.onto(np.array([[sign * .076, middle[1] + .007, .030]]), .0022)[0]
        temple = tailor.bare.onto(np.array([[sign * .074, middle[1] + .007, .078]]), .0030)[0]
        temple[1] = hinge[1] * .6 + ear[1] * .4
        path = bezier(np.array([hinge, hinge + [sign * .0030, 0, -.004], temple, ear]), 7)
        hook = np.concatenate([path, ear[None] + [[-sign * .001, -.010, -.016]], ear[None] + [[-sign * .002, -.026, -.022]]])
        thick = np.array([[across * 1.1, across * 2.2]] * len(hook)) if material == 'metal' else np.array([[.0014, .0030]] * len(hook))
        out.append(tube('temple' + side, hook, thick, HEAD_BONE, sides=4, up=(0, 1, 0), **near))
        out.append(tube('templefar' + side, path[[0, 3, 6]], across * 1.6, HEAD_BONE, sides=3, **far))
        inner.append(front + [-sign * wide * .93, high * .22, 0])
        # A pad on the side of the nose, on its little arm.
        pad = tailor.bare.onto(np.array([front + [-sign * (wide - .0045), -.0045, -.0075]]), .0012)[0]
        out.append(tube('pad' + side, np.array([pad + [0, .0032, 0], pad, pad - [0, .0032, 0]]), np.array([[.0006, .0014], [.0011, .0021], [.0006, .0014]]), HEAD_BONE, sides=5, up=(0, 0, 1),
                        **{**near, 'cell': PLAIN['cream'], 'kind': 'plastic'}))
    a, b = inner
    top = (a + b) / 2 + [0, .0022, .0016]
    out.append(tube('bridge', bezier(np.array([a, top, b]), 6), np.array([[across, deep * 1.1]] * 6), HEAD_BONE, sides=4, **near))
    out.append(tube('bridgefar', np.array([a, top, b]), across * 1.5, HEAD_BONE, sides=3, **far))
    return out
