"""Hair as cards: roots on the scalp, strands combed along a flow, and strips
with a picture of a lock along the strands. Used by the close-up only."""
import numpy as np
from scipy.spatial import cKDTree
from anatomy import ramp
from atlas import CARDS
from piece import CLOSE, HAIR, Piece, unit

DOWN = np.array([0., -1, 0])


def flat(v, normal):
    """The part of a direction that runs along the surface."""
    return v - normal * (v * normal).sum(-1, keepdims=True)


def mixed(a, b, k):
    k = np.reshape(k, (-1, 1))
    return a * (1 - k) + b * k


class Groom:
    def __init__(self, scalp, field, seed=1):
        self.s, self.field, self.rng = scalp, field, np.random.default_rng(seed)
        self.parts = []
        self.used = np.unique(scalp.head.tris)
        self.tree = cKDTree(scalp.head.points[self.used])

    # Roots ---------------------------------------------------------------
    def roots(self, count, *, inside=.002, dense=None, where=None):
        """Evenly spread places on the scalp, at least `inside` metres behind the
        hairline. dense(p): how close they stand, 1 as a rule."""
        head, rng = self.s.head, self.rng
        a, b, c = head.points[head.tris].transpose(1, 0, 2)
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1) * (self.field[head.tris].max(1) > 0)
        pick = rng.choice(len(area), 26 * count + 400, p=area / area.sum())
        u, v = rng.random((2, len(pick)))
        u, v = np.where(u + v > 1, 1 - u, u), np.where(u + v > 1, 1 - v, v)
        mix = lambda x: (x[head.tris[pick, 0]].T * (1 - u - v) + x[head.tris[pick, 1]].T * u + x[head.tris[pick, 2]].T * v).T
        p, f = mix(head.points), mix(self.field)
        keep = f > inside
        if where is not None:
            keep &= where(p)
        p = p[keep]
        weight = np.ones(len(p)) if dense is None else np.maximum(dense(p), .01)
        out, far = [int(rng.integers(len(p)))], np.full(len(p), 9.)
        for _ in range(count - 1):
            far = np.minimum(far, np.linalg.norm(p - p[out[-1]], axis=1))
            out.append(int(np.argmax(far * weight)))
        p = p[out]
        # From the neck up: upper layers lie over lower ones.
        return p[np.argsort(p[:, 1])]

    def inside(self, p):
        """How far behind the hairline a place lies, in metres."""
        _, i = self.tree.query(p)
        return self.field[self.used[i]]

    # Strands -------------------------------------------------------------
    def comb(self, p, flow, length, lift, *, rows=6, rise=.55, hang=0., body=None, clear=.012, rough=.10, hold=.85, stiff=.25, guard=None):
        """Walks from the roots. flow(p, f): where the hair wants to go, f from 0 to 1.
        lift(p): height of the tips over the skull. hang: how much weight pulls
        it down once the skull falls away below it."""
        n, rng, skull = len(p), self.rng, self.s.crown
        length = np.broadcast_to(length, n) * 1.
        step = (length / rows)[:, None]
        astray = rng.normal(0, rough, (n, 3))
        path, outs, before = [p], [skull.distance(p)[1]], None
        base = np.maximum(skull.distance(p)[0], 0)
        for k in range(1, rows + 1):
            f = k / rows
            _, normal = skull.distance(p)
            way = unit(flat(flow(p, f) + astray, normal))
            free = np.zeros((n, 1))
            if hang:
                free = np.clip(hang * ramp(normal[:, 1:2], .45, -.05) + (f > .5) * hang * .6, 0, 1)
                way = unit(way * (1 - free) + (DOWN + astray * .35) * free)
            if before is not None:
                way = unit(way + before * stiff)
            before = way
            q = p + way * step
            d, normal = skull.distance(q)
            want = base * (1 - f) + lift(q) * ramp(np.array(f), 0, rise)
            pull = np.where(d < want, 1., hold * (1 - free[:, 0]))
            q = q + normal * ((want - d) * pull)[:, None]
            out = unit(normal * (1 - free * .5) + unit((q - self.s.middle) * [1, 0, 1]) * free * .5)
            if guard is not None:
                q = guard(q)
            if body is not None:
                q, out = self.rest(q, out, body, clear)
            path.append(q)
            outs.append(out)
            p = q
        path, outs = np.array(path).transpose(1, 0, 2), np.array(outs).transpose(1, 0, 2)
        for _ in range(2):
            path[:, 1:-1] = path[:, 1:-1] * .5 + (path[:, :-2] + path[:, 2:]) * .25
        return path, outs

    def fall(self, p, way, length, *, rows=10, weight=.35, body=None, clear=.012, rough=.05):
        """Hair that leaves the head in a bunch: thrown out, then pulled down."""
        n, rng = len(p), self.rng
        step = (np.broadcast_to(length, n) / rows)[:, None]
        way = unit(np.broadcast_to(way, (n, 3)) + rng.normal(0, rough, (n, 3)))
        astray = rng.normal(0, rough * .4, (n, 3))
        path, outs = [p], [unit(way * .3 + [0, .6, -.8])]
        for _ in range(rows):
            way = unit(way + (DOWN + astray) * weight)
            q = p + way * step
            out = unit(flat(np.array([0, .25, -1.]) + (q - q.mean(0)) * 22, way))
            d, normal = self.s.crown.distance(q)
            q = q + normal * np.maximum(0, .010 - d)[:, None]
            if body is not None:
                q, out = self.rest(q, out, body, clear)
            path.append(q)
            outs.append(out)
            p = q
        return np.array(path).transpose(1, 0, 2), np.array(outs).transpose(1, 0, 2)

    def waves(self, path, outs, size, turns, start=.15):
        """Bends combed strands to waves, more so towards the tips."""
        n, rows = path.shape[:2]
        f = np.linspace(0, 1, rows)[None]
        side = unit(np.cross(unit(np.gradient(path, axis=1)), outs))
        phase = self.rng.uniform(0, 6.28, (n, 1))
        a = 6.28 * turns * f + phase
        grow = size * ramp(f, start * .3, start + .35)
        return path + (side * np.sin(a)[..., None] + outs * (.6 * np.cos(a))[..., None]) * grow[..., None], outs

    def rest(self, q, out, body, clear):
        """Long hair lies on the shoulders instead of cutting into them."""
        clear = np.broadcast_to(clear, len(q))
        for _ in range(3):
            d, normal = body.distance(q)
            low = d < clear
            q = q + normal * (np.maximum(0, clear - d))[:, None] * .9
            out = np.where(low[:, None], unit(out + normal * .6), out)
        return q, out

    # Cards ---------------------------------------------------------------
    def cards(self, path, outs, width, cells, *, roll=.25, round=.55, taper=(1., 1., .8), sink=.004, soft=.7, tail=1., start=0.):
        """A strip along every strand. round: how much its normals turn over the
        width, so that a flat strip shades like a lock."""
        n, rows = path.shape[:2]
        rng = self.rng
        f = np.linspace(0, 1, rows)
        along = unit(np.gradient(path, axis=1))
        side = unit(np.cross(along, outs))
        up = unit(np.cross(side, along))
        angle = rng.normal(0, roll, n)[:, None, None]
        tilt = side * np.cos(angle) + up * np.sin(angle)
        # The root goes into the scalp, whatever the tilt.
        path = path.copy()
        path[:, 0] -= outs[:, 0] * sink
        half = np.reshape(np.broadcast_to(width, n), (n, 1)) * np.interp(f, [0, .4, 1], taper)[None] / 2
        left, right = path - tilt * half[..., None], path + tilt * half[..., None]
        shade = unit(up * (1 - soft) + unit(path - self.s.middle) * soft)
        points = np.stack([left, right], 2).reshape(-1, 3)
        normals = np.stack([unit(shade - side * round), unit(shade + side * round)], 2).reshape(-1, 3)
        picked = np.array([[c.x - CARDS.x + c.pad, c.y - CARDS.y, c.w - 2 * c.pad, c.h - c.pad] for c in cells], float)[rng.integers(len(cells), size=n)]
        mirror = rng.random(n) < .5
        s = np.stack([mirror * 1., 1. - mirror], 1)[:, None, :]
        t = (start + (tail - start) * f)[None, :, None]
        chart = np.stack([picked[:, 0, None, None] + s * picked[:, 2, None, None] + t * 0, picked[:, 1, None, None] + t * picked[:, 3, None, None] + s * 0], -1) / CARDS.w
        a = (np.arange(n)[:, None] * rows + np.arange(rows - 1)[None]).ravel() * 2
        tris = np.concatenate([np.stack([a, a + 1, a + 3], 1), np.stack([a, a + 3, a + 2], 1)])
        p = points[tris]
        away = (np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) * normals[tris[:, 0]]).sum(1)
        if away.sum() < 0:
            tris = tris[:, ::-1]
        self.parts.append((points, tris, chart.reshape(-1, 2), normals))
        return self

    def piece(self, weigh=None, name='locks'):
        base = np.cumsum([0] + [len(p[0]) for p in self.parts])
        points, chart, normals = (np.concatenate([p[k] for p in self.parts]) for k in (0, 2, 3))
        tris = np.concatenate([p[1] + b for p, b in zip(self.parts, base)])
        weights = np.zeros((len(points), 17))
        weights[:, 4] = 1
        if weigh is not None:
            weights = weigh(points)
        return Piece(name, points, tris, chart, weights, cell=CARDS, finish=HAIR, kind='cards', cutout=True, levels=CLOSE, normals=normals, hide=False)
