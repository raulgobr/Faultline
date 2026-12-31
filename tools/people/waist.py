"""What holds trousers and coats: waistband, belt, loops and buckles. A belt is
under tension, so it follows the convex hull of the waist and never floats."""
import numpy as np
from scipy.spatial import ConvexHull
from atlas import PLAIN
from loft import block, sheet, tube
from piece import AS_PAINTED, GEAR, unit


def slices(pieces, y):
    """Segments where the plane at height y cuts the pieces, as (n, 2, 2) in x and z."""
    out = []
    for piece in pieces:
        p = piece.points[piece.tris]
        d = p[:, :, 1] - y
        for i, j, k in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
            # Corner i alone on its side.
            alone = (np.sign(d[:, i]) != np.sign(d[:, j])) & (np.sign(d[:, j]) == np.sign(d[:, k])) & (d[:, i] != 0)
            if alone.any():
                a, b, c = p[alone, i], p[alone, j], p[alone, k]
                s, t = d[alone, i] / (d[alone, i] - d[alone, j]), d[alone, i] / (d[alone, i] - d[alone, k])
                out.append(np.stack([a + (b - a) * s[:, None], a + (c - a) * t[:, None]], 1)[:, :, [0, 2]])
    return np.concatenate(out) if out else np.zeros((0, 2, 2))


def reach(segments, count):
    """The farthest place of these segments in every direction from the axis."""
    a = np.arange(count) / count * 2 * np.pi
    way = np.stack([np.sin(a), np.cos(a)], 1)
    p, q = segments[:, 0], segments[:, 1]
    e = q - p
    cross = lambda u, v: u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0]
    bottom = cross(way[:, None], e[None])
    bottom = np.where(np.abs(bottom) < 1e-12, 1e-12, bottom)
    r, k = cross(p[None], e[None]) / bottom, cross(p[None], way[:, None]) / bottom
    r = np.where((k >= -1e-6) & (k <= 1 + 1e-6) & (r > 0), r, 0)
    return r.max(1)


def taut(pieces, y, count=72):
    """Radius per direction of a string pulled tight around the pieces at height y."""
    points = slices(pieces, y).reshape(-1, 2)
    if len(points) < 8:
        return np.zeros(count)
    hull = points[ConvexHull(points).vertices]
    return reach(np.stack([hull, np.roll(hull, -1, 0)], 1), count)


def ring(tailor, name, pieces, y, high, *, thick=.0035, sink=.0015, count=60, weights=None, bevel=.0012, **rest):
    """A band around the clothes. Returns the piece and its outer face as a
    function of the direction (0 in front, turns to the person's left) and height."""
    a = np.arange(count) / count * 2 * np.pi
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
    top, low = taut(pieces, y + high / 2 - .001, count), taut(pieces, y - high / 2 + .001, count)
    # A little stiff: both edges stand on the wider one of the two.
    top, low = np.maximum(top, low - .004), np.maximum(low, top - .004)
    grid = np.stack([way * (r + lift)[:, None] + [0, y + dy, 0] for r, dy, lift in (
        (top, high / 2, -sink), (top, high / 2, thick - bevel), (top, high / 2 - bevel, thick), (low, -high / 2 + bevel, thick), (low, -high / 2, thick - bevel), (low, -high / 2, -sink))])
    if weights is None:
        weights = np.zeros(17)
        weights[:2] = .75, .25
    s = np.broadcast_to(np.arange(count) / count, (6, count))
    t = np.broadcast_to(np.array([0, .04, .10, .90, .96, 1])[:, None], (6, count))
    piece = sheet(name, grid, np.tile(weights, (6 * count, 1)) if np.ndim(weights) == 1 else weights(grid), closed=True, chart=np.stack([s, t], -1), **rest)

    def face(angle, dy=0., lift=0.):
        angle = np.asarray(angle, float)
        k = .5 - np.asarray(dy) / high
        r = np.interp(angle % (2 * np.pi), np.append(a, 2 * np.pi), np.append(top, top[0])) * (1 - k) + np.interp(angle % (2 * np.pi), np.append(a, 2 * np.pi), np.append(low, low[0])) * k
        out = np.stack([np.sin(angle), 0 * angle, np.cos(angle)], -1)
        return out * (r + thick + lift)[..., None] + np.stack([0 * angle, y + np.broadcast_to(dy, angle.shape), 0 * angle], -1), out
    return piece, face


def bar(name, face, angles, heights, lift, thick, weights, **rest):
    """A flat piece on a ring: grid of angles and heights with an edge around."""
    a = np.concatenate([angles[:1], angles, angles[-1:]])
    y = np.concatenate([heights[:1], heights, heights[-1:]])
    up = np.full((len(y), len(a)), lift - .001)
    up[1:-1, 1:-1] = lift + thick
    grid = np.stack([face(a, np.full(len(a), h), u)[0] for h, u in zip(y, up)])
    s, t = np.linspace(0, 1, len(angles)), np.linspace(0, 1, len(heights))
    s, t = np.concatenate([[0], s, [1]]), np.concatenate([[0], t, [1]])
    return sheet(name, grid, weights, chart=np.stack(np.meshgrid(s, t), -1), **rest)


def loops(face, high, angles, *, wide=.011, cell=None, finish=GEAR, weights=None, levels=(0,), belt=.004):
    """Belt loops: they stand over the belt and end above and below it."""
    out = []
    w = np.zeros(17)
    w[0], w[1] = .75, .25
    for k, a in enumerate(angles):
        r = np.linalg.norm(face(np.array([a]))[0][0] * [1, 0, 1])
        half = wide / 2 / r
        y = np.array([high / 2 + .010, high / 2 + .004, -high / 2 - .004, -high / 2 - .010])
        lifts = [-.0035, belt * .3, belt * .3, -.0035]
        grid = []
        for row, (h, lift) in enumerate(zip(y, lifts)):
            grid.append([face(np.array([a + half * q]), h, lift + drop)[0][0] for q, drop in ((-1.02, -.004), (-1, .0014), (1, .0014), (1.02, -.004))])
        out.append(sheet(f'loop{k}', np.array(grid), w, cell=cell, finish=finish, levels=levels, detail=2.))
    return out


def buckle(face, high, *, metal='metal', wide=.034, levels=(0,), cell=None, strap=None, finish=GEAR):
    """A frame with its prong, the end of the belt behind it and a keeper."""
    w = np.zeros(17)
    w[0], w[1] = .75, .25
    r = np.linalg.norm(face(np.array([0.]))[0][0] * [1, 0, 1])
    half, tall = wide / 2 / r, high / 2 + .0035
    corner = []
    for a, y in ((-1, -1), (-1, 1), (1, 1), (1, -1)):
        for k in ((.0, .75), (.75, .0)) if a * y > 0 else ((.75, .0), (.0, .75)):
            corner.append((a * half * (1 - .18 * k[1] / .75), y * tall * (1 - .16 * k[0] / .75)))
    path = np.array([face(np.array([a]), y, .0042)[0][0] for a, y in corner])
    out = [_closed('buckle', path, .0022, w, cell=cell or PLAIN[metal], finish=finish, levels=levels, detail=2.)]
    prong = np.array([face(np.array([a]), 0., lift)[0][0] for a, lift in ((-half * .95, .0045), (-half * .3, .0062), (half * .5, .0062), (half * 1.02, .0064))])
    out.append(tube('prong', prong, .0014, w, sides=4, cell=cell or PLAIN[metal], finish=finish, levels=levels))
    if strap is not None:
        out.append(bar('beltend', face, np.linspace(half * .8, half + .078 / r, 6), np.array([high * .47, 0, -high * .47]), .0002, .0022, w, cell=strap, finish=finish, levels=levels))
        a = half + .028 / r
        out.append(bar('keeper', face, np.array([a - .005 / r, a + .005 / r]), np.array([high * .53, -high * .53]), .0022, .0022, w, cell=strap, finish=finish, levels=levels, detail=2.))
    return out


def _closed(name, path, radius, weights, sides=5, **rest):
    """A ring of wire along a closed path that lies flat against the body."""
    n = len(path)
    along = unit(np.roll(path, -1, 0) - np.roll(path, 1, 0))
    out = unit(path.mean(0) * [1, 0, 1])
    side = unit(np.cross(along, out))
    a = np.arange(sides) / sides * 2 * np.pi
    grid = np.array([path + np.cos(v) * side * radius * 1.15 + np.sin(v) * out * radius * .8 for v in a])
    grid = np.concatenate([grid, grid[:1]])
    piece = sheet(name, grid, np.tile(weights, (grid.shape[0] * n, 1)), closed=True, **rest)
    p = piece.points[piece.tris]
    normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    middle = np.repeat(path[None], len(grid), 0).reshape(-1, 3)[piece.tris].mean(1)
    if ((p.mean(1) - middle) * normal).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece
