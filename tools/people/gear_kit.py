"""Small hard parts at true size for uniforms: plates, straps, buckles, bolts,
bottles, coiled leads.

A part is built in its own frame in metres (x across, y up, z outwards) and is
then fixed to a place on the clothes. These parts exist in the close-up level
only and are never reduced: every triangle here is meant."""
import numpy as np
from loft import bezier
from piece import Piece, unit


class Geo:
    """Points and triangles. Bands also know which point of the path every point
    belongs to, so that a strap can bend with the body, and in `strip` where it
    lies on the webbing: metres along it and 0 to 1 across."""

    def __init__(self, points, tris, row=None, strip=None):
        self.points = np.asarray(points, float).reshape(-1, 3)
        self.tris = np.asarray(tris, int).reshape(-1, 3)
        self.row = np.zeros(len(self.points), int) if row is None else np.asarray(row, int).reshape(-1)
        self.strip = np.full((len(self.points), 2), np.nan) if strip is None else np.asarray(strip, float).reshape(-1, 2)

    def __add__(self, other):
        n = len(self.points)
        return Geo(np.concatenate([self.points, other.points]), np.concatenate([self.tris, other.tris + n]), np.concatenate([self.row, other.row]), np.concatenate([self.strip, other.strip]))

    def with_points(self, points):
        return Geo(points, self.tris, self.row, self.strip)

    def moved(self, x=0., y=0., z=0.):
        return self.with_points(self.points + [x, y, z])

    def sized(self, x=1., y=1., z=1.):
        return Geo(self.points * [x, y, z], self.tris if x * y * z > 0 else self.tris[:, ::-1], self.row, self.strip)

    def turned(self, axis, angle):
        """Around x, y or z (0, 1, 2), in radians."""
        c, s = np.cos(angle), np.sin(angle)
        a, b = (axis + 1) % 3, (axis + 2) % 3
        p = self.points.copy()
        p[:, a], p[:, b] = c * self.points[:, a] - s * self.points[:, b], s * self.points[:, a] + c * self.points[:, b]
        return self.with_points(p)

    def bent(self, move):
        """move: function of all points that gives new ones."""
        return self.with_points(move(self.points.copy()))


def join(*parts):
    out = parts[0]
    for part in parts[1:]:
        out = out + part
    return out


def _grid(p, closed=False, flip=False, rows=None):
    """Faces through p[row, column]."""
    r, c = p.shape[:2]
    ids = np.arange(r * c).reshape(r, c)
    a, b = (ids, np.roll(ids, -1, 1)) if closed else (ids[:, :-1], ids[:, 1:])
    q = np.stack([a[:-1], a[1:], b[1:], b[:-1]], -1).reshape(-1, 4)
    q = q[:, ::-1] if flip else q
    return Geo(p.reshape(-1, 3), np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), rows)


def solid(points, tris):
    """Turns the faces of a closed convex-like part to the outside."""
    p = np.asarray(points, float).reshape(-1, 3)
    t = np.asarray(tris, int)
    n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    return t[:, ::-1].copy() if (n * (p[t].mean(1) - p.mean(0))).sum() < 0 else t


def chip(w, h, d, edge=.0008, *, bottom=False):
    """The cheapest raised thing: a flat block whose sides lean in. Ten faces, for
    everything that is smaller than a finger nail."""
    x, y, z, e = w / 2, h / 2, d / 2, min(edge + d * .12, min(w, h) * .3)
    p = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x + e, -y + e, z), (x - e, -y + e, z), (x - e, y - e, z), (-x + e, y - e, z)]
    quads = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)] + ([(3, 2, 1, 0)] if bottom else [])
    return Geo(p, [t for q in quads for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))])


def rbox(w, h, d, edge=.004, *, grid=(1, 1), bulge=0., skip='', round_=1):
    """A box with broken edges around the origin. skip='z': its back is not seen.
    grid and bulge: the front swells in so many steps, for bags that are full.
    round_: steps of the edges, 2 for large soft things."""
    if min(w, h, d) < .0062 and round_ == 1 and 'z' in (skip or 'z') and d <= min(w, h) * 1.6:
        return chip(w, h, d, min(edge, .0012), bottom='z' not in skip)
    half = np.array([w, h, d]) / 2
    e = min(edge, half.min() * .92)
    # Rings around z, from the back to the front: walls, then the edge.
    inner = half - e
    def ring(cut, z):
        """An outline with its corners cut, drawn in by `cut` (0 to 1) of the edge.
        It runs against the clock, from the lower right corner on."""
        k, out = e * (1 - cut), []
        for q, (sx, sy) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
            for i in range(round_ + 1):
                turn = (q - 1 + i / round_) * np.pi / 2
                out.append((sx * inner[0] + k * np.cos(turn), sy * inner[1] + k * np.sin(turn), z))
        return out
    lift = [(1., -half[2]), (0., -half[2] + e)] if 'z' not in skip else [(0., -half[2])]
    top = [(0., half[2] - e), (.2929, half[2] - e * .2929), (1., half[2])] if round_ > 1 else [(0., half[2] - e), (1., half[2])]
    rows = np.array([ring(c, z) for c, z in lift + top])
    # Points of a ring that fall together at its innermost row do no harm.
    body = _grid(rows, closed=True, flip=True)
    parts = [body]
    nx, ny = grid
    gx, gy = np.meshgrid(np.linspace(-1, 1, nx + 1), np.linspace(-1, 1, ny + 1))
    front = np.stack([gx * inner[0], gy * inner[1], half[2] + bulge * (1 - gx ** 2) * (1 - gy ** 2)], -1)
    parts.append(_grid(front, flip=True))
    if 'z' not in skip:
        back = np.array([(-inner[0], -inner[1], -half[2]), (inner[0], -inner[1], -half[2]), (inner[0], inner[1], -half[2]), (-inner[0], inner[1], -half[2])])
        parts.append(Geo(back, [(0, 2, 1), (0, 3, 2)]))
    return clean(join(*parts))


def clean(geo):
    """Without faces that have no area."""
    p = geo.points[geo.tris]
    keep = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1) > 1e-10
    return Geo(geo.points, geo.tris[keep], geo.row, geo.strip)


def slab(outline, thick, bevel=.001, back=False):
    """A plate cut along an outline that can be seen from its middle. It lies on
    z = 0 and faces +z. Thin ones have leaning sides instead of an edge."""
    o = np.asarray(outline, float)
    if (o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]).sum() < 0:
        o = o[::-1]
    n = len(o)
    along = unit(np.roll(o, -1, 0) - o)
    out = np.stack([along[:, 1], -along[:, 0]], 1)
    mean = unit(out + np.roll(out, 1, 0))
    inset = o - mean * (bevel / np.clip((mean * out).sum(1), .35, 1))[:, None]
    ring = lambda q, z: np.column_stack([q, np.full(n, z)])
    rows = [ring(o, 0), ring(o, thick - bevel), ring(inset, thick)] if thick > .0045 else [ring(o, 0), ring(inset, thick)]
    body = _grid(np.array(rows), closed=True, flip=True)
    turn = np.cross(along, np.roll(along, -1, 0))
    if (turn > -1e-9).all():
        # A convex top needs no point in the middle.
        top = Geo(rows[-1], [(0, k, k + 1) for k in range(1, n - 1)])
    else:
        top = Geo(np.concatenate([rows[-1], [[*o.mean(0), thick]]]), np.stack([np.arange(n), (np.arange(n) + 1) % n, np.full(n, n)], 1))
    return body + top


def rect(w, h, cut=0.):
    """Outline of a rectangle, perhaps with cut corners."""
    x, y = w / 2, h / 2
    if not cut:
        return [(-x, -y), (x, -y), (x, y), (-x, y)]
    return [(-x + cut, -y), (x - cut, -y), (x, -y + cut), (x, y - cut), (x - cut, y), (-x + cut, y), (-x, y - cut), (-x, -y + cut)]


def disc(r, count=12, squash=1.):
    a = np.arange(count) / count * 2 * np.pi
    return np.stack([np.cos(a) * r, np.sin(a) * r * squash], 1)


def lathe(profile, sides=10, start=0.):
    """A turned part around z. profile: (radius, z) from one end to the other."""
    r, z = np.asarray(profile, float).T
    a = np.arange(sides) / sides * 2 * np.pi + start
    p = np.stack([np.outer(r, np.cos(a)), np.outer(r, np.sin(a)), np.tile(z[:, None], (1, sides))], -1)
    out = _grid(p, closed=True)
    n = np.cross(p[1:, 0] - p[:-1, 0], np.stack([-np.sin(a[:1]), np.cos(a[:1]), [0]], 1))
    # The faces look away from the axis where the profile runs along it.
    turn = (n[:, 0] * np.abs(np.diff(z))).sum()
    lead = np.cross(out.points[out.tris[:, 1]] - out.points[out.tris[:, 0]], out.points[out.tris[:, 2]] - out.points[out.tris[:, 0]])
    middle = out.points[out.tris].mean(1)
    side = (lead[:, :2] * middle[:, :2]).sum()
    ends = lead[:, 2] @ (middle[:, 2] - z.mean())
    if side + ends < 0 or (abs(side + ends) < 1e-18 and turn < 0):
        out.tris = out.tris[:, ::-1].copy()
    area = np.linalg.norm(lead, axis=1)
    out.tris = out.tris[area > 1e-12]
    return out


def torus(r, thick, sides=12, wire=5):
    a = np.arange(wire + 1) / wire * 2 * np.pi
    return lathe(np.stack([r + np.cos(a) * thick, -np.sin(a) * thick], 1)[::-1], sides)


def bolt(r=.004, high=.002, sides=6):
    return lathe([(r, 0), (r * .80, high), (0, high)], sides)


def _frames(path, out=None):
    """Along, side and top directions at every point of a path, without twist."""
    along = unit(np.gradient(path, axis=0))
    if out is not None:
        side = unit(np.cross(along, np.broadcast_to(out, path.shape)))
        return along, side, np.cross(side, along)
    side = [unit(np.cross(along[0], [0, 0, 1.] if abs(along[0][2]) < .9 else [1., 0, 0]))]
    for k in range(1, len(path)):
        side.append(unit(side[-1] - along[k] * (side[-1] @ along[k])))
    side = np.array(side)
    return along, side, np.cross(side, along)


def pipe(path, r, sides=6, *, ends=True, out=None):
    """A hose or a wire. r: one radius, or one for every point."""
    path = np.asarray(path, float)
    n = len(path)
    r = np.broadcast_to(np.asarray(r, float), (n,))
    _, side, top = _frames(path, out)
    a = np.arange(sides) / sides * 2 * np.pi
    rows = path[:, None] + (np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * top[:, None]) * r[:, None, None]
    ids = np.repeat(np.arange(n), sides)
    if ends:
        rows = np.concatenate([np.tile(path[:1, None], (1, sides, 1)), rows, np.tile(path[-1:, None], (1, sides, 1))])
        ids = np.concatenate([np.zeros(sides, int), ids, np.full(sides, n - 1)])
    geo = _grid(rows, closed=True, rows=ids)
    t = geo.points[geo.tris]
    normal = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    keep = np.linalg.norm(normal, axis=1) > 1e-13
    geo.tris = geo.tris[keep]
    # Outwards is away from the path.
    if ((t.mean(1)[keep] - path[geo.row[geo.tris[:, 0]]]) * normal[keep]).sum() < 0:
        geo.tris = geo.tris[:, ::-1].copy()
    return geo


def coil(path, wide=.005, wire=.0016, turns=26, step=6, sides=4):
    """A curly lead that follows a path."""
    n = turns * step + 1
    line = bezier(path, n)
    _, side, top = _frames(line)
    a = np.arange(n) / step * 2 * np.pi
    # Both ends run out straight.
    k = np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / step, 0, 1)[:, None]
    ring = line + (np.cos(a)[:, None] * side + np.sin(a)[:, None] * top) * wide * k
    return pipe(ring, wire, sides)


def band(path, out, width, thick, *, bevel=.0012, ends=True):
    """A strap: `path` runs in the middle of its lower side, `out` is where it
    faces. Webbing has thickness and rounded borders."""
    path = np.asarray(path, float)
    n = len(path)
    out = unit(np.broadcast_to(np.asarray(out, float), path.shape))
    along, side, _ = _frames(path, out)
    top = unit(np.cross(side, along))
    w = np.broadcast_to(np.asarray(width, float), (n,))[:, None] / 2
    t = np.broadcast_to(np.asarray(thick, float), (n,))[:, None]
    b = np.minimum(bevel, w * .3)
    rows = [path - side * w, path - side * (w - b) + top * t, path + side * (w - b) + top * t, path + side * w]
    grid = np.array(rows)
    geo = _grid(grid, rows=np.tile(np.arange(n), 4))
    far = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
    geo.strip = np.stack([np.tile(far, 4), np.repeat([.0, .06, .94, 1.], n)], 1)
    p = geo.points[geo.tris]
    normal = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
    if (normal * top[geo.row[geo.tris[:, 0]]]).sum() < 0:
        geo.tris = geo.tris[:, ::-1].copy()
    if ends:
        for k, way in ((0, -1), (n - 1, 1)):
            ring = grid[:, k]
            lid = Geo(ring, [(0, 1, 2), (0, 2, 3)], np.full(4, k))
            q = lid.points[lid.tris]
            if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) @ along[k]).sum() * way < 0:
                lid.tris = lid.tris[:, ::-1].copy()
            geo = geo + lid
    return geo


def fold(points2, width, thick, bevel=.001):
    """A flap, tab or clip: a strip bent in the plane of z and y, `width` wide."""
    path = np.array([(0, y, z) for z, y in points2], float)
    along = unit(np.gradient(path, axis=0))
    out = np.stack([0 * along[:, 0], along[:, 2], -along[:, 1]], 1)
    if out[:, 2].sum() + out[:, 1].sum() < 0:
        out = -out
    return band(path, out, width, thick, bevel=bevel)


def buckle(w=.030, h=.034, t=.006):
    """A side-release buckle: a housing, two prongs that look out of its sides and
    the bars that hold the webbing. Lies across y."""
    x, y = w / 2, h / 2
    body = [(-x * .80, -y), (x * .80, -y), (x * .88, -y * .1), (x * .74, y * .42), (x * .86, y), (-x * .86, y), (-x * .74, y * .42), (-x * .88, -y * .1)]
    prongs = [chip(w * .13, h * .34, t * .8).moved(s * x * .92, y * .16, t * .4) for s in (-1, 1)]
    bars = [chip(w * .62, h * .15, t * .30).moved(0, y * k, t * 1.1) for k in (.74, -.80)]
    return join(slab(body, t, t * .24), *prongs, *bars)


def slider(w=.028, h=.018, t=.003):
    """A ladder lock: a frame with a middle bar."""
    return join(*[chip(w, h * .22, t).moved(0, y * h, t / 2) for y in (.38, 0, -.38)], *[chip(w * .14, h * .9, t).moved(x * w, 0, t * .45) for x in (.42, -.42)])


class Frame:
    """A place on somebody with the directions across, up and out."""

    def __init__(self, at, axes=None):
        self.at, self.axes = np.asarray(at, float), np.eye(3) if axes is None else np.asarray(axes, float)

    def moved(self, x=0., y=0., z=0.):
        return Frame(self.at + np.array([x, y, z]) @ self.axes, self.axes)

    def turned(self, axis, angle):
        """Around its own x, y or z."""
        g = Geo(np.eye(3), [[0, 1, 2]]).turned(axis, angle)
        return Frame(self.at, g.points @ self.axes)

    def __call__(self, geo):
        return Geo(geo.points @ self.axes + self.at, geo.tris if np.linalg.det(self.axes) > 0 else geo.tris[:, ::-1], geo.row, geo.strip)


def facing(at, out, up=(0, 1, 0)):
    """A frame that looks along `out` with its y as close to `up` as possible."""
    z = unit(np.asarray(out, float))
    x = unit(np.cross(np.asarray(up, float), z))
    return Frame(at, np.stack([x, np.cross(z, x), z]))


class Kit:
    """Collects parts of one object by material and hands them out as pieces.

    A material is a dict: cell and finish as for every piece, kind of stuff,
    size: how many metres the picture shows, area: the part of the cell it
    fills (left, top, right, bottom from 0 to 1), strip: the same for webbing."""

    def __init__(self, name, weights, materials, levels):
        self.name, self.weights, self.materials, self.levels = name, np.asarray(weights, float), dict(materials), levels
        self.parts = {}

    def add(self, material, geo, frame=None, *, weights=None, chart=None):
        """weights: one row for all, or one row per point of the path of a band."""
        w = self.weights if weights is None else np.asarray(weights, float)
        w = np.tile(w, (len(geo.points), 1)) if w.ndim == 1 else w[np.minimum(geo.row, len(w) - 1)]
        placed = geo if frame is None else frame(geo)
        self.parts.setdefault(material, []).append((placed, geo.points, chart, w))
        return self

    def triangles(self):
        return sum(len(g.tris) for parts in self.parts.values() for g, _, _, _ in parts)

    def pieces(self):
        out = []
        for name, parts in self.parts.items():
            look = self.materials[name]
            found = {}
            for geo, own, chart, w in parts:
                for side, got in _sides(geo, own, chart, w, look):
                    found.setdefault(side, []).append(got)
            out += [self._piece(name + side, look, got) for side, got in found.items()]
        return out

    def _piece(self, label, look, got):
        base = np.cumsum([0] + [len(p) for p, _, _, _ in got])
        return Piece(f'{self.name}.{label}', np.concatenate([p for p, _, _, _ in got]), np.concatenate([t + b for (_, t, _, _), b in zip(got, base)]),
                     np.concatenate([c for _, _, c, _ in got]), np.concatenate([w for _, _, _, w in got]), cell=look['cell'], finish=look['finish'], kind=look.get('kind', 0),
                     levels=self.levels, hide=False, exact=True)


def _wave(x):
    """There and back again: a picture has an end, cloth has none."""
    return np.abs((x + .5) % 2 - 1)


def _sides(geo, own, chart, weights, look):
    """Splits a part into charts: webbing along its length, everything else by
    the axis of its own frame that it faces, at the true scale of the picture."""
    left, top, right, bottom = look.get('area', (0, 0, 1, 1))
    wide, high = look.get('size', (.12, .12))
    fit = lambda s, t: np.stack([left + s * (right - left), top + t * (bottom - top)], 1)
    if chart is not None:
        return [('.chart', (geo.points, geo.tris, chart, weights))]
    out = []

    def take(name, mine, place):
        used, back = np.unique(geo.tris[mine], return_inverse=True)
        out.append((name, (geo.points[used], back.reshape(-1, 3), place(used), weights[used])))
    taped = ~np.isnan(geo.strip[geo.tris][:, :, 0]).any(1) if 'strip' in look else np.zeros(len(geo.tris), bool)
    if taped.any():
        l, t, r, b = look['strip']
        take('.strip', taped, lambda ids: np.stack([l + _wave(geo.strip[ids, 0] / look['long']) * (r - l), t + geo.strip[ids, 1] * (b - t)], 1))
    p, q, r = own[geo.tris[:, 0]], own[geo.tris[:, 1]], own[geo.tris[:, 2]]
    main = np.abs(np.cross(q - p, r - p)).argmax(1)
    for axis, (u, v) in enumerate(((2, 1), (0, 2), (0, 1))):
        mine = (main == axis) & ~taped
        if mine.any():
            take(f'.{axis}', mine, lambda ids: fit(_wave(own[ids, u] / wide), _wave(-own[ids, v] / high)))
    return out
