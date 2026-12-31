"""More points where a garment needs them, without gaps at the borders."""
import numpy as np


def refine(piece, wanted):
    """Splits every edge whose ends are both in `wanted` (one flag per point)."""
    tris, n = piece.tris, len(piece.points)
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    key = np.sort(e, 1)
    pairs, back = np.unique(key, axis=0, return_inverse=True)
    back = back.reshape(-1)
    split = wanted[pairs].all(1)
    if not split.any():
        return piece
    number = np.full(len(pairs), -1)
    number[split] = n + np.arange(split.sum())
    m = len(tris)
    ab, bc, ca = number[back[:m]], number[back[m:2 * m]], number[back[2 * m:]]
    a, b, c = tris.T
    count = (ab >= 0).astype(int) + (bc >= 0) + (ca >= 0)
    out = [tris[count == 0]]
    k = count == 3
    out += [np.stack(t, 1) for t in ((a[k], ab[k], ca[k]), (ab[k], b[k], bc[k]), (ca[k], bc[k], c[k]), (ab[k], bc[k], ca[k]))]
    for p, q, r, x, y, z in ((a, b, c, ab, bc, ca), (b, c, a, bc, ca, ab), (c, a, b, ca, ab, bc)):
        k = (count == 1) & (x >= 0)
        out += [np.stack([p[k], x[k], r[k]], 1), np.stack([x[k], q[k], r[k]], 1)]
        # Two halves: the edge without a new point is q-r's opposite, z is missing.
        k = (count == 2) & (z < 0)
        out += [np.stack([x[k], q[k], y[k]], 1), np.stack([p[k], x[k], y[k]], 1), np.stack([p[k], y[k], r[k]], 1)]
    pairs = pairs[split]
    middle = lambda v: np.concatenate([v, (v[pairs[:, 0]] + v[pairs[:, 1]]) / 2])
    fresh = piece.copy()
    fresh.points, fresh.weights, fresh.detail, fresh.fold = (middle(v) for v in (piece.points, piece.weights, piece.detail, piece.fold))
    half = piece.chart[pairs].copy()
    if piece.period:
        half[:, 1, 0] -= np.round((half[:, 1, 0] - half[:, 0, 0]) / piece.period) * piece.period
    fresh.chart = np.concatenate([piece.chart, half.mean(1)])
    fresh.normals = None
    fresh.tris = np.concatenate(out)
    return fresh


def rounded(piece, rounds=1, k=.5):
    """Takes the corners out of a surface that was split into halves."""
    return piece.smooth(rounds, k)
