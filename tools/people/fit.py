"""Moves the points of a reduced mesh until its faces lie on the original.

A reduced mesh has all its points on the surface and all its faces inside, so
arms and legs become thinner with every level. Least squares over many points
of the original gives the volume and the outline back (Hoppe, 1993).
"""
import numpy as np
from scipy.sparse import coo_matrix, vstack, identity
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from light import samples


def spread(points, tris, label, step):
    """Points on a mesh with face, place in the face, direction and piece."""
    face, p = samples(points, tris, step)
    a, b, c = (points[tris[face, k]] for k in range(3))
    n = np.cross(b - a, c - a)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    return face, p, n, label[face]


def inside(points, tris, face, p):
    a, b, c = (points[tris[face, k]] for k in range(3))
    u, v, w = b - a, c - a, p - a
    uu, uv, vv = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1)
    wu, wv = (w * u).sum(1), (w * v).sum(1)
    d = np.maximum(uu * vv - uv * uv, 1e-16)
    s, t = np.clip((vv * wu - uv * wv) / d, 0, 1), np.clip((uu * wv - uv * wu) / d, 0, 1)
    k = np.maximum(s + t, 1)
    s, t = s / k, t / k
    return np.stack([1 - s - t, s, t], 1)


def fit(original, points, tris, label, *, step, stiff, far, rounds=2, turn=.03):
    """original: (points, tris, label) of the full mesh. Returns new points, none
    of them further than `far` from its old place or outside the old outline."""
    _, target, normal, piece = spread(*original, step)
    used = np.unique(tris)
    back = np.full(len(points), -1)
    back[used] = np.arange(len(used))
    t = back[tris]
    start = points[used]
    p = start.copy()
    n = len(used)
    # Pieces are kept apart by a distance that no neighbour can bridge.
    key = lambda x, d, k: np.column_stack([x, d * turn, k * 5.])
    e = np.unique(np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)
    ones = np.ones(len(e))
    slope = coo_matrix((np.concatenate([ones, -ones]), (np.tile(np.arange(len(e)), 2), np.concatenate([e[:, 0], e[:, 1]]))), shape=(len(e), n)).tocsr()
    for _ in range(rounds):
        face, q, d, k = spread(p, t, label, step)
        _, at = cKDTree(key(q, d, k)).query(key(target, normal, piece))
        ids = face[at]
        w = inside(p, t, ids, target)
        rows = np.repeat(np.arange(len(target)), 3)
        a = coo_matrix((w.ravel(), (rows, t[ids].ravel())), shape=(len(target), n)).tocsr()
        # Edges want to keep their shape, points their place, only a little.
        share = len(target) / n
        m = a.T @ a + slope.T @ slope * (stiff * share) + identity(n) * (stiff * share * .5)
        solve = splu(m.tocsc())
        right = a.T @ target + slope.T @ (slope @ start) * (stiff * share) + start * (stiff * share * .5)
        p = solve.solve(right)
    move = p - start
    length = np.linalg.norm(move, axis=1, keepdims=True)
    p = start + move * np.minimum(1, far / np.maximum(length, 1e-9))
    whole = original[0][np.unique(original[1])]
    out = points.copy()
    out[used] = np.clip(p, whole.min(0), whole.max(0))
    return out
