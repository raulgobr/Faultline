"""Places on a finished garment, asked for by angle and height, so that what is
sewn on lies on the cloth itself: with its folds and with its weights."""
import numpy as np
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from loft import sheet
from piece import Piece, unit


class Surface:
    """around(points) -> turn from 0 to 1, along(points) -> metres downwards or
    upwards. girth: metres of one full turn, only to measure widths."""

    def __init__(self, pieces, around, along, girth=1.):
        self.girth, self.around, self.along = girth, around, along
        table, places = [], []
        for piece in pieces:
            flat = piece.fold < .5
            ids = np.nonzero(flat)[0]
            p = piece.points[ids]
            table.append(np.concatenate([p, piece.normal()[ids], piece.weights[ids]], 1))
            places.append(np.stack([around(p) * girth, along(p)], 1))
        table, places = np.concatenate(table), np.concatenate(places)
        near = [(0, places[:, 0] >= -1), (girth, places[:, 0] < girth * .3), (-girth, places[:, 0] > girth * .7)]
        q = np.concatenate([places[ok] + [move, 0] for move, ok in near])
        v = np.concatenate([table[ok] for _, ok in near])
        self.inner, self.outer = LinearNDInterpolator(q, v), NearestNDInterpolator(q, v)

    def at(self, turn, height, lift=0.):
        """Points `lift` metres over the cloth, their directions and weights."""
        turn, height = np.broadcast_arrays(np.asarray(turn, float), np.asarray(height, float))
        q = np.stack([(turn.ravel() % 1) * self.girth, height.ravel()], 1)
        v = self.inner(q)
        lost = np.isnan(v[:, 0])
        if lost.any():
            v[lost] = self.outer(q[lost])
        n, w = unit(v[:, 3:6]), np.maximum(v[:, 6:], 0)
        p = v[:, :3] + n * np.broadcast_to(np.asarray(lift, float), turn.shape).reshape(-1, 1)
        shape = turn.shape
        return p.reshape(shape + (3,)), n.reshape(shape + (3,)), (w / w.sum(1, keepdims=True)).reshape(shape + (17,))


def trunk(tailor, pieces, girth=1.):
    """turn 0 in the middle of the back, .5 in front, the person's left above .5."""
    return Surface([p for p in pieces if not p.name.endswith('.sleeves')], tailor.around_trunk, lambda p: p[:, 1], girth)


def arm(tailor, pieces, side):
    """turn 0 against the body, .25 in front, .5 outside. Height: 0 shoulder, 1
    elbow, 2 wrist, times the length of the upper arm."""
    out = []
    for p in pieces:
        keep = (p.points[p.tris][:, :, 0] * side > 0).all(1)
        out.append(p.keep(keep))
    return Surface(out, tailor.around_arm, lambda p: tailor.arm(p, np.zeros((len(p), 17)))[0] * .303, .30)


def leg(tailor, pieces, side):
    """turn 0 inside, .25 in front, .5 outside, .75 behind."""
    sign = 1 if side > 0 else -1
    name = '.L' if side > 0 else '.R'

    def around(p):
        d = p - tailor.leg_axis(p + [sign * 1e-6, 0, 0])
        return np.arctan2(d[:, 2], -d[:, 0] * sign) / (2 * np.pi) % 1
    return Surface([p for p in pieces if p.name.endswith(name)], around, lambda p: p[:, 1], .5)


def quad(corners, columns, rows, bow=0.):
    """Places inside four corners (turn or metres, height): top left, top right,
    bottom right, bottom left. bow: how far the lower edge hangs in the middle."""
    a, b, c, d = np.array(corners, float)
    u, v = np.meshgrid(np.linspace(0, 1, columns), np.linspace(0, 1, rows))
    u, v = u[..., None], v[..., None]
    p = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
    p[..., 1] -= (bow * v * (1 - (2 * u - 1) ** 2))[..., 0]
    return p


def applied(name, surface, places, *, thick=.002, sink=.0015, puff=0., soft=.35, chart=None, **rest):
    """A flat thing on the cloth with an edge all around. places[row, column] =
    (turn, height). puff: how much its middle stands up. The rows run down."""
    places = np.asarray(places, float)
    rows, columns = places.shape[:2]
    pad = lambda x: np.concatenate([x[:1], x, x[-1:]])
    grid = pad(places)
    grid = np.concatenate([grid[:, :1], grid, grid[:, -1:]], 1)
    lift = np.full((rows + 2, columns + 2), -sink)
    u, v = np.linspace(-1, 1, columns), np.linspace(-1, 1, rows)
    dome = ((1 - np.abs(u) ** 4) * (1 - np.abs(v) ** 4)[:, None]) ** soft if rows > 2 and columns > 2 else 1.
    lift[1:-1, 1:-1] = thick + puff * dome
    p, _, w = surface.at(grid[..., 0], grid[..., 1], lift)
    if chart is None:
        s, t = np.linspace(0, 1, columns), np.linspace(0, 1, rows)
        s, t = np.concatenate([[0], s, [1]]), np.concatenate([[0], t, [1]])
        chart = np.stack(np.meshgrid(s, t), -1)
    piece = sheet(name, p, w.reshape(-1, 17), chart=chart, **rest)
    return outward(piece, surface, places[rows // 2, columns // 2])


def outward(piece, surface, place):
    """Turns the faces so that they look away from the cloth."""
    _, n, _ = surface.at(place[0], place[1])
    p = piece.points[piece.tris]
    if (np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) @ n).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def frame(normal, up=(0, 1, 0)):
    """Side, up and out for a thing that lies on a surface."""
    out = unit(np.asarray(normal, float))
    side = unit(np.cross(up, out))
    return side, np.cross(out, side), out


def button(name, surface, turn, height, *, radius=.0075, thick=.0032, sides=9, lift=.0004, **rest):
    """A disc with a rim and a dish, four rings of points."""
    p, n, w = surface.at(turn, height, lift)
    side, up, out = frame(n)
    a = np.arange(sides) / sides * 2 * np.pi
    flat = np.cos(a)[:, None] * side + np.sin(a)[:, None] * up
    rows = [p + flat * radius * k + out * z for k, z in ((1., -.001), (1., thick * .75), (.84, thick), (.62, thick * .62), (0., thick * .55))]
    s = .5 + .5 * np.outer([1, 1, .84, .62, 0], np.cos(a))
    t = .5 + .5 * np.outer([1, 1, .84, .62, 0], np.sin(a))
    piece = sheet(name, np.array(rows), w, closed=True, chart=np.stack([s, t], -1), **rest)
    piece.period = 0
    return outward(piece, surface, (turn, height))


def line(surface, places, count, lift=0.):
    """A smooth path over the cloth through (turn, height)."""
    from loft import bezier
    q = np.asarray(places, float)
    path = bezier(np.concatenate([q, q[:, :1] * 0], 1), count)
    return surface.at(path[:, 0], path[:, 1], lift)


def strip(name, surface, places, width, *, count=12, thick=.0015, lift=.0002, across=3, **rest):
    """A band along a path: zips, plackets, tapes, straps."""
    from loft import ribbon
    p, n, w = line(surface, places, count, lift)
    return ribbon(name, p, n, width, thick, w, **rest)
