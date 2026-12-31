"""Pieces of a figure: triangle meshes with one chart position per vertex.

A piece knows where it lies on the texture (s, t from 0 to 1 inside a cell of
the atlas), which bones move it and which finish number the shader gets.
"""
import numpy as np
from scipy.sparse import coo_matrix, csr_matrix
from scipy.spatial import cKDTree

AS_PAINTED, SKIN, HAIR, COAT, TROUSERS, SHOES, EYES, GEAR = range(8)
# Which colour a surface has is its finish, what it is made of is its kind. The
# shader knows both. 0 is what the finish has been so far.
KIND = dict(default=0, cotton=1, knit=2, denim=3, wool=4, nylon=5, leather=6, suede=7, rubber=8, plastic=9, metal=10, glass=11, satin=12, fleece=13,
            canvas=14, tape=15, wet=16, lips=17, nail=18, stubble=19, cards=20, mesh=21, foam=22, screen=23, polished=24, painted=25, fur=26)
# Levels of detail: 0 is the close-up, 1 to 3 are the three further away.
ALL, CLOSE, FAR = (0, 1, 2, 3), (0,), (1, 2, 3)


def triangles(quads):
    quads = np.asarray(quads)
    if quads.shape[1] == 3:
        return quads.copy()
    return np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def vertex_normals(points, tris):
    a, b, c = points[tris[:, 0]], points[tris[:, 1]], points[tris[:, 2]]
    n = np.cross(b - a, c - a)
    out = np.zeros_like(points)
    for k in range(3):
        np.add.at(out, tris[:, k], n)
    return unit(out)


def edges_of(tris):
    """Unique edges, their number of faces and one directed copy of each."""
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    key = np.sort(e, axis=1)
    _, first, count = np.unique(key[:, 0].astype(np.int64) * (tris.max() + 1) + key[:, 1], return_index=True, return_counts=True)
    return key[first], count, e[first]


class Piece:
    def __init__(self, name, points, tris, chart, weights, *, cell=None, finish=AS_PAINTED, period=0, detail=1., levels=ALL,
                 cut=None, normals=None, sharp=False, hide=True, kind=0, exact=False, cutout=False):
        self.name = name
        self.points = np.asarray(points, float)
        self.tris = np.asarray(tris, int)
        self.chart = np.asarray(chart, float)
        self.weights = np.asarray(weights, float)
        self.cell = cell
        self.finish = finish
        self.period = period
        # How much a millimetre of error counts here, 1 for plain cloth.
        self.detail = np.broadcast_to(np.asarray(detail, float), (len(self.points),)).copy()
        # 1 on the rows of a hem that are folded to the inside.
        self.fold = np.zeros(len(self.points))
        self.levels = levels
        self.normals = normals
        self.sharp = sharp
        # False for parts that may never be removed because they are covered.
        self.hide = hide
        # A number or a name of KIND.
        self.kind = KIND[kind] if isinstance(kind, str) else kind
        # Exact pieces are drawn as they were made: no point is taken
        # away or moved, and `normals`, where given, stay. For cards and small
        # parts that already have as few triangles as they can.
        self.exact = exact or cutout
        # Cards with holes (finish HAIR only). They shade nothing around them.
        self.cutout = cutout

    def copy(self, **change):
        out = Piece(self.name, self.points.copy(), self.tris.copy(), self.chart.copy(), self.weights.copy(), cell=self.cell,
                    finish=self.finish, period=self.period, detail=self.detail.copy(), levels=self.levels,
                    normals=None if self.normals is None else self.normals.copy(), sharp=self.sharp, hide=self.hide,
                    kind=self.kind, exact=self.exact, cutout=self.cutout)
        out.fold = self.fold.copy()
        for key, value in change.items():
            setattr(out, key, value)
        return out

    def _with(self, ids, tris):
        out = self.copy()
        out.points, out.chart, out.weights = self.points[ids], self.chart[ids], self.weights[ids]
        out.detail, out.fold = self.detail[ids], self.fold[ids]
        out.normals = None if self.normals is None else self.normals[ids]
        out.tris = tris
        return out

    def compact(self):
        used = np.unique(self.tris)
        back = np.full(len(self.points), -1)
        back[used] = np.arange(len(used))
        return self._with(used, back[self.tris])

    def keep(self, faces):
        out = self.copy()
        out.tris = self.tris[faces]
        return out.compact()

    def normal(self):
        return vertex_normals(self.points, self.tris) if self.normals is None else self.normals

    def subdivide(self):
        """Splits every triangle in four. New points lie in the middle of the edges."""
        n = len(self.points)
        e = np.concatenate([self.tris[:, [0, 1]], self.tris[:, [1, 2]], self.tris[:, [2, 0]]])
        key = np.sort(e, axis=1)
        pairs, back = np.unique(key, axis=0, return_inverse=True)
        back = back.reshape(-1)
        m = len(self.tris)
        ab, bc, ca = back[:m] + n, back[m:2 * m] + n, back[2 * m:] + n
        a, b, c = self.tris.T
        tris = np.concatenate([np.stack(t, 1) for t in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))])
        middle = lambda x: np.concatenate([x, (x[pairs[:, 0]] + x[pairs[:, 1]]) / 2])
        out = self.copy()
        out.points, out.weights, out.detail, out.fold = (middle(x) for x in (self.points, self.weights, self.detail, self.fold))
        chart = self.chart
        half = chart[pairs].copy()
        if self.period:
            # Do not average across the seam of a closed ring.
            jump = half[:, 1, 0] - half[:, 0, 0]
            half[:, 1, 0] -= np.round(jump / self.period) * self.period
        out.chart = np.concatenate([chart, half.mean(1)])
        out.normals = None
        out.tris = tris
        return out

    def clip(self, field, keep=1):
        """Cuts along the line where a value given per vertex is zero, exactly."""
        value = np.asarray(field, float) * keep
        value = np.where(np.abs(value) < 1e-9, 1e-9, value)
        inside = value > 0
        count = inside[self.tris].sum(1)
        whole = self.tris[count == 3]
        n = len(self.points)
        new, parts = [], [whole]
        table = {}
        cross = self.tris[(count == 1) | (count == 2)]

        def cut(i, j):
            key = (min(i, j), max(i, j))
            if key not in table:
                table[key] = n + len(new)
                a, b = key
                new.append((a, b, value[a] / (value[a] - value[b])))
            return table[key]

        extra = []
        for t in cross:
            flags = inside[t]
            lone = np.nonzero(flags if flags.sum() == 1 else ~flags)[0][0]
            a, b, c = t[lone], t[(lone + 1) % 3], t[(lone + 2) % 3]
            ab, ac = cut(a, b), cut(a, c)
            if flags.sum() == 1:
                extra.append((a, ab, ac))
            else:
                extra.append((ab, b, c))
                extra.append((ab, c, ac))
        out = self.copy()
        if new:
            a, b, k = np.array([x[0] for x in new]), np.array([x[1] for x in new]), np.array([x[2] for x in new])[:, None]
            mix = lambda x: np.concatenate([x, x[a] * (1 - k) + x[b] * k])
            chart_b = self.chart[b].copy()
            if self.period:
                chart_b[:, 0] -= np.round((chart_b[:, 0] - self.chart[a][:, 0]) / self.period) * self.period
            out.chart = np.concatenate([self.chart, self.chart[a] * (1 - k) + chart_b * k])
            out.points, out.weights = mix(self.points), mix(self.weights)
            out.detail, out.fold = mix(self.detail[:, None])[:, 0], mix(self.fold[:, None])[:, 0]
            if self.normals is not None:
                out.normals = unit(mix(self.normals))
            parts.append(np.array(extra))
        out.tris = np.concatenate(parts).astype(int)
        return out.compact()

    def loops(self):
        """Open borders as ordered rings of vertex numbers, along the faces."""
        e, count, directed = edges_of(self.tris)
        nxt = {int(a): int(b) for a, b in directed[count == 1]}
        rings = []
        while nxt:
            start, at = next(iter(nxt.items()))
            ring = [start]
            del nxt[start]
            while at != start and at in nxt:
                ring.append(at)
                at = nxt.pop(at)
            rings.append(np.array(ring))
        return rings

    def extend(self, ring, place, rows):
        """Continues an open border: place(k, points, chart) gives the points and
        chart positions of row k = 1..rows from those of the border."""
        n, count = len(self.points), len(ring)
        points, charts, tris = [self.points], [self.chart], [self.tris]
        i = np.arange(count)
        j = (i + 1) % count
        above = ring
        for k in range(1, rows + 1):
            p, c = place(k, self.points[ring], self.chart[ring])
            points.append(p)
            charts.append(c)
            below = n + (k - 1) * count + i
            a, b, c, d = above[i], above[j], below[i], below[j]
            flip = (i + k) % 2 == 0
            tris.append(np.where(flip[:, None], np.stack([b, a, c], 1), np.stack([b, a, d], 1)))
            tris.append(np.where(flip[:, None], np.stack([b, c, d], 1), np.stack([d, a, c], 1)))
            above = below
        self.points, self.chart = np.concatenate(points), np.concatenate(charts)
        self.weights = np.concatenate([self.weights] + [self.weights[ring]] * rows)
        self.detail, self.fold = (np.concatenate([x] + [x[ring]] * rows) for x in (self.detail, self.fold))
        self.tris = np.concatenate(tris)
        self.normals = None
        return self

    def neighbours(self):
        e, _, _ = edges_of(self.tris)
        n = len(self.points)
        ones = np.ones(len(e))
        a = coo_matrix((ones, (e[:, 0], e[:, 1])), shape=(n, n))
        a = (a + a.T).tocsr()
        a.data[:] = 1
        return a

    def smooth(self, rounds, k=.5, mask=None, border=False):
        """Evens the surface out. Borders stay unless border is set."""
        a = self.neighbours()
        degree = np.maximum(np.asarray(a.sum(1)).ravel(), 1)
        move = np.full(len(self.points), float(k))
        if not border:
            e, count, _ = edges_of(self.tris)
            move[np.unique(e[count == 1])] = 0
        if mask is not None:
            move *= mask
        p = self.points
        for _ in range(rounds):
            p = p + move[:, None] * ((a @ p) / degree[:, None] - p)
        self.points = p
        self.normals = None
        return self

    def grow(self, amount):
        self.points = self.points + self.normal() * np.asarray(amount).reshape(-1, 1)
        self.normals = None
        return self

    def even(self, ring, rounds=4, share=1.):
        """Takes the small steps out of a cut edge. share: how much, per point."""
        p = self.points[ring]
        if len(ring) > 6:
            for _ in range(rounds):
                p = p + ((np.roll(p, 1, 0) + np.roll(p, -1, 0)) / 2 - p) * np.reshape(share, (-1, 1)) * .5
            self.points[ring] = p
            self.normals = None

    def hem(self, ring, depth=.02, inset=.004, inward=None):
        """Folds a border to the inside, so that cloth has an edge and no see-through."""
        self.even(ring)
        n = len(self.points)
        normal = self.normal()
        p = self.points[ring]
        along = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        into = -unit(np.cross(unit(along), normal[ring])) if inward is None else np.broadcast_to(inward, p.shape)
        first = p - normal[ring] * inset
        second = first - into * depth * -1
        count = len(ring)
        self.points = np.concatenate([self.points, first, second])
        chart = self.chart[ring]
        self.chart = np.concatenate([self.chart, chart, chart])
        self.weights = np.concatenate([self.weights, self.weights[ring], self.weights[ring]])
        self.detail = np.concatenate([self.detail, self.detail[ring], self.detail[ring] * .3])
        self.fold = np.concatenate([self.fold, np.ones(2 * count)])
        i = np.arange(count)
        j = (i + 1) % count
        a, b = ring[i], ring[j]
        c, d = n + i, n + j
        e, f = n + count + i, n + count + j
        self.tris = np.concatenate([self.tris, np.stack([b, a, c], 1), np.stack([b, c, d], 1), np.stack([d, c, e], 1), np.stack([d, e, f], 1)])
        self.normals = None
        return self


class Shape:
    """Closest point queries against a body, to keep cloth outside of it."""

    def __init__(self, points, tris):
        self.points = points
        self.normals = vertex_normals(points, tris)
        used = np.unique(tris)
        self.ids = used
        self.tree = cKDTree(points[used])

    def distance(self, p, k=4):
        d, i = self.tree.query(p, k=k)
        i = self.ids[i]
        w = 1 / np.maximum(d, 1e-5) ** 2
        w /= w.sum(1, keepdims=True)
        normal = unit((self.normals[i] * w[..., None]).sum(1))
        base = (self.points[i] * w[..., None]).sum(1)
        return ((p - base) * normal).sum(1), normal

    def push(self, p, margin):
        shape, p = np.shape(p), np.reshape(p, (-1, 3))
        d, normal = self.distance(p)
        return (p + normal * np.maximum(0, margin - d)[:, None]).reshape(shape)

    def onto(self, p, lift, rounds=3):
        """The nearest place at the given distance over the surface."""
        shape, p = np.shape(p), np.reshape(p, (-1, 3))
        for _ in range(rounds):
            d, normal = self.distance(p)
            p = p - normal * (d - lift).reshape(-1, 1)
        return p.reshape(shape)

    def cast(self, p, way, lift, rounds=16):
        """Where a ray meets the surface, stopped at the given distance over it."""
        start = np.array(p, float)
        p, way = start.reshape(-1, 3), np.broadcast_to(unit(np.asarray(way, float)), start.shape).reshape(-1, 3)
        for _ in range(rounds):
            d, normal = self.distance(p)
            slope = np.clip(-(normal * way).sum(1), .35, 1)
            p = p + way * np.where(d > .05, d * .8, (d - lift) / slope * .9)[:, None]
        return p.reshape(start.shape)
