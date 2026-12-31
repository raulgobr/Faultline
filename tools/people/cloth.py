"""Lets a garment hang on a body until it has the folds of real cloth.

Position based dynamics: every edge wants its length, every pair of faces
wants to stay flat, the body pushes back. All edges are solved at once and the
corrections averaged, which suits numpy.
"""
import numpy as np
from scipy.sparse import coo_matrix
from piece import edges_of


def opposite(tris):
    """Points facing each other over an edge, which give cloth its stiffness."""
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    tip = np.concatenate([tris[:, 2], tris[:, 0], tris[:, 1]])
    key = np.sort(e, 1) @ np.array([1 << 24, 1], dtype=np.int64)
    order = np.argsort(key, kind='stable')
    key, tip = key[order], tip[order]
    same = np.nonzero(key[1:] == key[:-1])[0]
    return np.stack([tip[same], tip[same + 1]], 1)


def bumps(p, size, seed):
    """Smooth random numbers in space, about -1 to 1."""
    rng = np.random.default_rng(seed)
    out = np.zeros(len(p))
    for _ in range(9):
        k = rng.normal(size=3)
        k *= 2 * np.pi / size / np.linalg.norm(k) * rng.uniform(.7, 1.4)
        out += np.sin(p @ k + rng.uniform(0, 6.3))
    return out / 3


def drape(piece, shape, *, margin=.006, long=.03, wide=.0, axis=None, pin=None, steps=90, solve=8, bend=.12, weight=.12, seed=1, crumple=.0015, floor=None, sag=None):
    """margin: least distance from the body. long, wide: how much more cloth
    than needed along `axis` (one direction per point) and across it. pin: 0 to
    1 per point, how firmly it stays where it was cut. weight: a fraction of
    gravity is enough, because cloth that does not stretch hangs the same."""
    p = piece.points.copy()
    n = len(p)
    e, _, _ = edges_of(piece.tris)
    far = opposite(piece.tris)
    pairs = np.concatenate([e, far])
    d = p[pairs[:, 1]] - p[pairs[:, 0]]
    rest = np.linalg.norm(d, axis=1)
    if axis is not None:
        a = axis[pairs[:, 0]] + axis[pairs[:, 1]]
        a /= np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-9)
        share = ((d * a).sum(1) / np.maximum(rest, 1e-9)) ** 2
    else:
        share = np.zeros(len(pairs))
    k = lambda v: (np.broadcast_to(np.asarray(v, float), (n,))[pairs]).mean(1)
    rest = rest * (1 + k(long) * share + k(wide) * (1 - share))
    stiff = np.concatenate([np.ones(len(e)), np.full(len(far), bend)])
    m = len(pairs)
    rows = np.tile(np.arange(m), 2)
    inc = coo_matrix((np.concatenate([np.full(m, -1.), np.ones(m)]), (rows, np.concatenate([pairs[:, 0], pairs[:, 1]]))), shape=(m, n)).tocsr()
    back = inc.T.tocsr()
    total = np.maximum(np.asarray(abs(back) @ stiff[:, None]).ravel(), 1e-9)
    free = 1 - (np.zeros(n) if pin is None else pin)
    home = p.copy()
    normal = piece.normal()
    p = p + normal * (bumps(p, .07, seed) * crumple * free)[:, None]
    last = p.copy()
    drop = np.array([0, -9.81 / 60 ** 2, 0]) * weight
    for step in range(steps):
        if step % 4 == 0:
            gap, out = shape.distance(p)
            base = (p * out).sum(1) - gap + margin
        v = (p - last) * (.93 if step < steps * .7 else .8)
        last = p.copy()
        p = p + (v + drop) * free[:, None]
        for _ in range(solve):
            d = inc @ p
            length = np.maximum(np.linalg.norm(d, axis=1), 1e-9)
            move = back @ (d * (.5 * stiff * (rest / length - 1))[:, None])
            p = p + move * (1.7 / total * free)[:, None] * 1.
        low = base - (p * out).sum(1)
        hit = low > 0
        p = p + out * np.maximum(low, 0)[:, None]
        # Cloth that touches the body does not slide freely.
        slip = p - last
        slip -= out * (slip * out).sum(1, keepdims=True)
        p = p - slip * (.35 * hit)[:, None]
        if sag is not None:
            p[:, 1] = np.maximum(p[:, 1], home[:, 1] - sag)
        if floor is not None:
            p[:, 1] = np.maximum(p[:, 1], floor)
        if pin is not None:
            p = home + (p - home) * np.clip(free + (free > .999), 0, 1)[:, None]
    piece.points = p
    piece.normals = None
    return piece
