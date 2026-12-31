"""How open to the sky every place is, from depth pictures of many directions.

Used twice: faces that no direction can see are removed, and the textures get
a little shade where cloth and skin are close to each other.
"""
import numpy as np


def directions(count):
    """Evenly spread over the sphere."""
    k = np.arange(count) + .5
    y = 1 - 2 * k / count
    a = np.pi * (1 + 5 ** .5) * k
    r = np.sqrt(1 - y * y)
    return np.stack([r * np.cos(a), y, r * np.sin(a)], 1)


def samples(points, tris, step):
    """Points spread over all faces, not further apart than step."""
    a, b, c = points[tris[:, 0]], points[tris[:, 1]], points[tris[:, 2]]
    long = np.sqrt(np.maximum(((b - a) ** 2).sum(1), np.maximum(((c - b) ** 2).sum(1), ((a - c) ** 2).sum(1))))
    parts = np.clip(np.ceil(long / step).astype(int), 1, 60)
    face, u, v = [], [], []
    for s in np.unique(parts):
        ids = np.nonzero(parts == s)[0]
        i, j = np.meshgrid(np.arange(s), np.arange(s), indexing='ij')
        ok = i + j < s
        for shift in (1 / 3, 2 / 3):
            inside = ok if shift < .5 else (i + j < s - 1)
            face.append(np.repeat(ids, inside.sum()))
            u.append(np.tile((i[inside] + shift) / s, len(ids)))
            v.append(np.tile((j[inside] + shift) / s, len(ids)))
    face, u, v = np.concatenate(face), np.concatenate(u)[:, None], np.concatenate(v)[:, None]
    return face, a[face] * (1 - u - v) + b[face] * u + c[face] * v


def fronts(at, own, depth):
    """For every sample how far its own surface reaches to the front in the same
    cell of the picture, and how far the foremost of all other surfaces does.
    One sort instead of one picture per surface: a soldier has a hundred."""
    order = np.argsort(at * (int(own.max()) + 1) + own, kind='stable')
    cell, surface, far = at[order], own[order], depth[order]
    new = np.r_[True, (cell[1:] != cell[:-1]) | (surface[1:] != surface[:-1])]
    starts = np.nonzero(new)[0]
    group = np.cumsum(new) - 1
    reach = np.maximum.reduceat(far, starts)
    # Runs of groups in one cell: the foremost, and the foremost without it.
    place = cell[starts]
    fresh = np.r_[True, place[1:] != place[:-1]]
    first, run = np.nonzero(fresh)[0], np.cumsum(fresh) - 1
    best = np.maximum.reduceat(reach, first)
    leads = reach == best[run]
    alone = np.add.reduceat(leads.astype(int), first)[run] == 1
    second = np.maximum.reduceat(np.where(leads, np.float32(-1e9), reach), first)
    other = np.where(leads & alone, second[run], best[run])
    back = np.empty(len(at), int)
    back[order] = group
    return reach[back], other[back]


def exposure(points, tris, layer=None, *, count=36, cell=.006, bias=.0025):
    """For every face the share of the sky it sees, and whether anything sees it.

    layer: which surface a face belongs to. The steps of the depth picture call
    for some slack on slanted faces of one surface. Between two surfaces, skin
    under cloth for example, a gap of a millimetre is enough to be covered.
    """
    layer = np.zeros(len(tris), int) if layer is None else layer
    normal = np.cross(points[tris[:, 1]] - points[tris[:, 0]], points[tris[:, 2]] - points[tris[:, 0]])
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)
    face, p = samples(points, tris, cell * .8)
    p32 = p.astype(np.float32)
    own = layer[face]
    light, total = np.zeros(len(tris)), np.zeros(len(tris))
    seen = np.zeros(len(tris))
    low = np.linalg.norm(points[np.unique(tris)], axis=1).max() + cell
    width = int(2 * low / cell) + 3
    for d in directions(count):
        side = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])
        side /= np.linalg.norm(side)
        up = np.cross(side, d)
        x = ((p32 @ side.astype(np.float32) + low) / cell).astype(np.int64)
        y = ((p32 @ up.astype(np.float32) + low) / cell).astype(np.int64)
        depth = p32 @ d.astype(np.float32)
        at = y * width + x
        facing = normal @ d
        slack = bias + cell * .6 * np.sqrt(1 / np.maximum(facing[face], .15) ** 2 - 1).clip(0, 3)
        open_ = facing[face] > .08
        same, others = fronts(at, own, depth)
        open_ &= (depth > same - slack) & (depth > others - .0008)
        share = np.bincount(face, weights=open_, minlength=len(tris)) / np.maximum(np.bincount(face, minlength=len(tris)), 1)
        # Light comes from above rather than from the ground.
        weight = np.maximum(facing, 0) * (.62 + .38 * d[1])
        light += share * weight
        total += weight
        seen = np.maximum(seen, np.where(facing > .2, share, 0))
    return light / np.maximum(total, 1e-9), seen
