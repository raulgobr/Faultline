"""Surfaces through grids of points: collars, shoes, gear and whatever else is
not cut from the hull of the body."""
import numpy as np
from piece import Piece, triangles, unit


def spread_weights(weights, count):
    weights = np.asarray(weights, float)
    return np.tile(weights, (count, 1)) if weights.ndim == 1 else weights.reshape(count, 17)


def bones(**share):
    """bones(b2=.4, b1=.6) -> one row of 17 weights."""
    out = np.zeros(17)
    for name, k in share.items():
        out[int(name[1:])] = k
    return out / out.sum()


def sheet(name, grid, weights, *, closed=False, flip=False, chart=None, **rest):
    """A surface through grid[row, column]. It faces outwards when the rows run
    down and the columns run from the front over the person's left to the back."""
    grid = np.asarray(grid, float)
    rows, columns = grid.shape[:2]
    ids = np.arange(rows * columns).reshape(rows, columns)
    a, b = (ids, np.roll(ids, -1, 1)) if closed else (ids[:, :-1], ids[:, 1:])
    quads = np.stack([a[:-1], a[1:], b[1:], b[:-1]], -1).reshape(-1, 4)
    if chart is None:
        s = np.arange(columns) / (columns if closed else max(1, columns - 1))
        chart = np.stack(np.meshgrid(s, np.linspace(0, 1, rows)), -1)
    return Piece(name, grid.reshape(-1, 3), triangles(quads[:, ::-1] if flip else quads), np.reshape(chart, (-1, 2)),
                 spread_weights(weights, rows * columns), period=1 if closed else 0, **rest)


def block(name, middle, axes, half, weights, *, edge=.006, **rest):
    """A box with rounded edges. axes: its x, y and z direction as rows."""
    half, axes = np.asarray(half, float), np.asarray(axes, float)
    edge = min(edge, half.min() * .95)
    points, quads, chart = [], [], []
    for axis in range(3):
        u, v = (axis + 1) % 3, (axis + 2) % 3
        steps = [np.array([-h, -h + edge, h - edge, h]) for h in (half[u], half[v])]
        for sign in (1, -1):
            a, b = np.meshgrid(*steps, indexing='ij')
            q = np.zeros((4, 4, 3))
            q[..., axis], q[..., u], q[..., v] = sign * half[axis], a, b
            core = np.clip(q, -half + edge, half - edge)
            q = core + edge * unit(q - core)
            base = 16 * len(points)
            i = np.arange(16).reshape(4, 4) + base
            quad = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
            quads.append(quad if sign > 0 else quad[:, ::-1])
            points.append(q.reshape(-1, 3))
    q = np.concatenate(points)
    chart = np.stack([.5 + .5 * q[:, 0] / half[0], .5 - .5 * q[:, 1] / half[1]], 1)
    return Piece(name, q @ axes + middle, triangles(np.concatenate(quads)), chart, spread_weights(weights, len(q)), **rest)


def tube(name, path, radius, weights, *, sides=8, up=(0, 0, 1), closed_ends=True, **rest):
    """A pipe along a path. radius: one number, or (points, 2) for an oval whose
    second axis lies as close to `up` as possible."""
    path = np.asarray(path, float)
    n = len(path)
    radius = np.broadcast_to(np.asarray(radius, float).reshape(-1, 1) if np.ndim(radius) == 1 else radius, (n, 2)).copy()
    along = unit(np.gradient(path, axis=0))
    side = unit(np.cross(along, np.broadcast_to(np.asarray(up, float), (n, 3))))
    top = np.cross(side, along)
    a = np.arange(sides) / sides * 2 * np.pi
    rows = [path[k] + np.cos(a)[:, None] * side[k] * radius[k, 0] + np.sin(a)[:, None] * top[k] * radius[k, 1] for k in range(n)]
    if closed_ends:
        rows = [np.tile(path[0], (sides, 1)), *rows, np.tile(path[-1], (sides, 1))]
    w = spread_weights(weights, n) if np.ndim(weights) > 1 else np.tile(weights, (n, 1))
    if closed_ends:
        w = np.concatenate([w[:1], w, w[-1:]])
    out = sheet(name, np.array(rows), np.repeat(w, sides, 0), closed=True, **rest)
    middle = path.mean(0)
    # Outwards is away from the path.
    p = out.points[out.tris]
    n_ = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    row = np.clip(out.tris.min(1) // sides - (1 if closed_ends else 0), 0, n - 1)
    if ((p.mean(1) - path[row]) * n_).sum() < 0:
        out.tris = out.tris[:, ::-1].copy()
    return out


def ribbon(name, path, out, width, thick, weights, *, bevel=.25, **rest):
    """A flat strap: path in the middle of its lower side, out: where it faces."""
    path, out = np.asarray(path, float), unit(np.asarray(out, float))
    n = len(path)
    along = unit(np.gradient(path, axis=0))
    side = unit(np.cross(along, out))
    w = np.broadcast_to(np.asarray(width, float), (n,))[:, None] * .5
    grid = np.stack([path - side * w, path - side * w * (1 - bevel) + out * thick, path + side * w * (1 - bevel) + out * thick, path + side * w])
    s = np.broadcast_to(np.linspace(0, 1, n), (4, n))
    t = np.broadcast_to(np.array([0, .15, .85, 1])[:, None], (4, n))
    piece = sheet(name, grid, np.tile(spread_weights(weights, n), (4, 1)), chart=np.stack([s, t], -1), **rest)
    p = piece.points[piece.tris]
    normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    if (normal * out[np.clip(piece.tris[:, 0] % n, 0, n - 1)]).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def bezier(points, count):
    """A smooth line through the given points (Catmull-Rom)."""
    p = np.asarray(points, float)
    p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]])
    t = np.linspace(0, len(p) - 3 - 1e-9, count)
    i = t.astype(int)
    f = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)
