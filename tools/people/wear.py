"""Clothes: cut from the smooth hull of the body, widened, draped and hemmed."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from anatomy import ramp
from cloth import drape
import folds
from neck import Neck
from piece import Piece, Shape, COAT, TROUSERS, triangles, unit
from refine import refine


class Girth:
    """How far the trunk reaches in every direction at every height. Cloth hangs
    from chest and shoulder blades instead of following the waist."""

    def __init__(self, points):
        self.heights = np.arange(.80, 1.48, .01)
        self.angles = np.arange(72) / 72 * 2 * np.pi
        a, r = self.polar(points)
        key = lambda a, y: np.stack([np.sin(a) * .15, np.cos(a) * .15, y], -1)
        d, i = cKDTree(key(a, points[:, 1])).query(key(*np.meshgrid(self.angles, self.heights, indexing='ij')), k=5)
        w = 1 / np.maximum(d, .002) ** 2
        self.radius = (r[i] * w).sum(-1) / w.sum(-1)

    @staticmethod
    def middle(y):
        return np.interp(y, [.8, .957, 1.1, 1.4], [0, 0, .005, .02])

    def polar(self, p):
        dz = p[:, 2] - self.middle(p[:, 1])
        return np.arctan2(p[:, 0], dz) % (2 * np.pi), np.hypot(p[:, 0], dz)

    def hanging(self, slope, start=1.30, soft=2.):
        """slope: how much closer to the body the cloth gets per metre down."""
        out = self.radius.copy()
        step = self.heights[1] - self.heights[0]
        for j in range(len(self.heights) - 2, -1, -1):
            if self.heights[j] < start:
                out[:, j] = np.maximum(out[:, j], out[:, j + 1] - slope * step)
        out = gaussian_filter1d(out, soft, axis=0, mode='wrap')
        return gaussian_filter1d(out, 1.5, axis=1, mode='nearest')

    def look(self, table, a, y):
        i = a / (2 * np.pi) * 72
        j = np.clip((y - self.heights[0]) / .01, 0, len(self.heights) - 1.001)
        i0, j0 = np.floor(i).astype(int), np.floor(j).astype(int)
        fi, fj = i - i0, j - j0
        at = lambda p, q: table[(i0 + p) % 72, j0 + q]
        return (at(0, 0) * (1 - fi) + at(1, 0) * fi) * (1 - fj) + (at(0, 1) * (1 - fi) + at(1, 1) * fi) * fj


class Parted:
    """What cloth lies on. The arms hang beside the body, but the cloth of the
    trunk and the legs does not rest on them: it would be dented by the hands."""

    def __init__(self, whole, trunk, arm):
        self.whole, self.trunk, self.arm = whole, trunk, np.nonzero(arm)[0]

    def distance(self, p):
        gap, normal = self.trunk.distance(p)
        if len(self.arm):
            gap[self.arm], normal[self.arm] = self.whole.distance(p[self.arm])
        return gap, normal

    def push(self, p, margin):
        gap, normal = self.distance(p)
        return p + normal * np.maximum(0, margin - gap)[:, None]


class Tailor:
    """The hull of one body with the measures that every garment needs, and
    everything that is worn already."""

    def __init__(self, source, body, seed=1, build=1.):
        """build: how wide sleeves are cut, 1 for a man."""
        self.body, self.joints, self.seed, self.build = body, body.joints, seed, build
        self.skin = triangles(source.faces['body'])
        hull = Piece('cloth', body.points, triangles(source.faces['helper-tights']), np.zeros((len(body.points), 2)), body.weights, detail=1.).compact()
        self.hull = hull.subdivide()
        _, arm = self.arm(self.hull.points, self.hull.weights)
        self.girth = Girth(self.hull.points[arm < .35])
        self.layers = []
        self.tucked = None
        # Belt and waistband: only what is not tucked in goes over them.
        self.waistband = []
        self._wear(body.points, self.skin, body.weights)
        self.bare = self.shape
        self.neck = Neck(self.bare)
        ids = np.unique(self.skin)
        self.near = cKDTree(body.points[ids]), body.weights[ids]
        ids = ids[body.weights[ids][:, 5:11].sum(1) < .05]
        self.near_legs = cKDTree(body.points[ids]), body.weights[ids]
        self.trunk = None

    def cover(self, pieces):
        """What is made after this goes over these pieces."""
        fine = [p.subdivide() if p.name.startswith(('shoe', 'sole')) else p for p in pieces]
        for p in fine:
            self._wear(p.points, p.tris, p.weights, last=p is fine[-1])
        return pieces

    def _wear(self, points, tris, weights, last=True):
        self.layers.append((points, tris, weights[:, 5:11].sum(1) > .5))
        if not last:
            return
        base = np.cumsum([0] + [len(p) for p, _, _ in self.layers])
        points = np.concatenate([p for p, _, _ in self.layers])
        self.shape = Shape(points, np.concatenate([t + b for (_, t, _), b in zip(self.layers, base)]))
        self.armless = Shape(points, np.concatenate([(t + b)[~arm[t].any(1)] for (_, t, arm), b in zip(self.layers, base)]))

    def under(self, g):
        """The shape below a garment as it is now."""
        return Parted(self.shape, self.armless, g.weights[:, 5:11].sum(1) > .5)

    def girdle(self, y, count):
        """How far the clothes on the trunk reach out at a height, in `count`
        directions, for a belt that lies close on them. A shirt that is tucked in
        does not count: it hangs over the belt and would widen it to a hoop."""
        p = np.concatenate([q[~arm] for k, (q, _, arm) in enumerate(self.layers) if k and k != self.tucked])
        p = p[np.abs(p[:, 1] - y) < .010]
        turn, r = np.arctan2(p[:, 0], p[:, 2]), np.hypot(p[:, 0], p[:, 2])
        step = 2 * np.pi / count
        off = np.abs((turn[:, None] - np.arange(count) * step + np.pi) % (2 * np.pi) - np.pi)
        far = np.where(off < step * .8, r[:, None], 0).max(0)
        level = gaussian_filter1d(far, 1.5, mode='wrap')
        return np.clip(level, far - .001, far + .002)

    def lay(self, piece):
        """What collars rest on: bare skin and one smooth layer, without its hems."""
        n = len(self.body.points)
        neck = self.skin[(self.body.points[self.skin][:, :, 1] > 1.40).all(1)]
        self.ground = Shape(np.concatenate([self.body.points, piece.points]), np.concatenate([neck, piece.tris + n]))

    def follow(self, p, k=8, near=None):
        """Weights of the skin next to every point."""
        tree, weights = near or self.near
        d, i = tree.query(np.reshape(p, (-1, 3)), k=k)
        w = 1 / np.maximum(d, .004)[..., None] ** 2
        out = (weights[i] * w).sum(1) / w.sum(1)
        return out / out.sum(1, keepdims=True)

    def rigid(self, p):
        """One row of weights for a stiff thing fixed at p."""
        return self.follow(np.reshape(p, (1, 3)), 24)[0]

    def arm(self, p, w):
        """0 at the shoulder, 1 at the elbow, 2 at the wrist, and how much arm it is."""
        j = self.joints
        left = p[:, 0] > 0
        t = np.zeros(len(p))
        for side, a in ((left, 5), (~left, 8)):
            u, v = j[a + 1] - j[a], j[a + 2] - j[a + 1]
            upper, lower = (p - j[a]) @ u / (u @ u), (p - j[a + 1]) @ v / (v @ v)
            t = np.where(side, np.where((upper < 1) & (lower < .3), upper, 1 + np.maximum(lower, 0)), t)
        return t, w[:, 5:11].sum(1)

    def arm_axis(self, p, t):
        """The nearest place on the line from shoulder to elbow to wrist, and its direction."""
        j = self.joints
        k = np.clip(t, 0, 3)[:, None]
        axis, way = np.zeros_like(p), np.zeros_like(p)
        for side, a in ((p[:, 0] > 0, 5), (p[:, 0] <= 0, 8)):
            u, v = j[a + 1] - j[a], j[a + 2] - j[a + 1]
            place = np.where(k < 1, j[a] + u * k, j[a + 1] + v * (k - 1))
            turn = ramp(k, .85, 1.15)
            axis = np.where(side[:, None], place, axis)
            way = np.where(side[:, None], unit(u) * (1 - turn) + unit(v) * turn, way)
        return axis, unit(way)

    def around_arm(self, p):
        """0 at the side that rests against the body, .5 outside."""
        t, _ = self.arm(p, np.zeros((len(p), 17)))
        axis, _ = self.arm_axis(p, t)
        d = p - axis
        return np.arctan2(d[:, 2], -d[:, 0] * np.where(p[:, 0] > 0, 1, -1)) / (2 * np.pi) % 1

    def neckline(self, wide, down=0.):
        """Negative inside of the opening for the neck."""
        def cut(p):
            turn, r = self.neck.polar(p)
            edge = self.neck.foot(turn, wide) - down * np.clip(np.cos(turn), 0, 1) ** 1.5
            # On the flat top of the shoulders the distance counts, not the height.
            side = ramp(np.abs(np.sin(turn)), .55, .85)
            far = r - self.neck.slim_at(turn) - wide
            cut = (edge - p[:, 1]) * (1 - side) + far * side
            # Nothing climbs up the neck, which gets wider again below the ears.
            return np.where(p[:, 1] > 1.36, np.minimum(cut, edge + .006 + .016 * side - p[:, 1]), 1)
        return cut

    def around_trunk(self, p):
        """0 in the middle of the back, .5 at the buttons."""
        return (.5 + self.girth.polar(p)[0] / (2 * np.pi)) % 1

    def tails(self, p, w):
        """Below the waist a coat is one tube around both legs. It moves like the
        trousers below it, only that its halves run into each other between the
        legs. So it swings in a walk and lies on the lap of somebody who sits."""
        own = self.follow(p, 12, self.near_legs)
        leg = own[:, 11:].sum(1)
        left = ramp(p[:, 0], -.06, .06)
        own[:, 11:] = 0
        own[:, 11], own[:, 14] = leg * left, leg * (1 - left)
        k = ramp(p[:, 1], 1.03, .95) * (1 - ramp(w[:, 5:11].sum(1), .2, .6))
        return w * (1 - k)[:, None] + own * k[:, None]

    def _sleeves(self, g, arm_ease, radius):
        """Sleeves are tubes with at least the given radius at 0, 1 and 2."""
        t, arm = self.arm(g.points, g.weights)
        axis, way = self.arm_axis(g.points, t)
        d = g.points - axis
        d -= way * (d * way).sum(1, keepdims=True)
        r = np.linalg.norm(d, axis=1)
        want = np.maximum(r + arm_ease, np.interp(t, [.25, 1, 2], radius))
        k = ramp(arm, .55, .97) * ramp(t, .12, .42)
        # The outside of the shoulder is where the cloth rests.
        rests = np.clip(d[:, 0] * np.where(g.points[:, 0] > 0, 1, -1) / np.maximum(r, 1e-6), 0, 1) * ramp(t, 1.0, .5)
        want = want - (want - r - arm_ease) * rests * .8
        grow = g.normal() * arm_ease * (ramp(arm, .3, .7) * (1 - k))[:, None]
        g.points = g.points + d / np.maximum(r, 1e-6)[:, None] * ((want - r) * k)[:, None] + grow

    def top(self, *, name='top', cell, sleeve_cell=None, finish=COAT, sleeve_finish=None, hem=.90, sleeve=2.0, neck=None, front=None, ease=.009, hang=.22,
            arm=(.064, .056, .047), arm_ease=.004, flare=.0, long=.03, sleeve_long=.07, cuff=None, wave=None, pull=0., tuck=False, margin=.005, crumple=.0025, detail=1.,
            creases=None, fold=1., after=None):
        """A garment for the trunk with sleeves. hem: height of its lower edge.
        arm: least radius of the sleeve at shoulder, elbow and wrist.
        neck: how far its edge stays away from the neck and how much lower it
        hangs in front. front: function of the points, negative where it is open.
        creases: kinds of folds for the trunk and the sleeves, see folds.py. after:
        a last change to the closed garment, chambers of a down jacket for example."""
        arm = tuple(np.array(arm) * self.build)
        if not tuck and self.waistband:
            self.cover(self.waistband)
            self.waistband = []
        g = self.hull.copy()
        t, share = self.arm(g.points, g.weights)
        g = g.clip(np.where(share > .5, 1, g.points[:, 1] - max(hem, .955)))
        t, share = self.arm(g.points, g.weights)
        g = g.clip(np.where(share > .5, min(sleeve, 1.93) - t, 1))
        t, share = self.arm(g.points, g.weights)
        g = g.clip(np.where(share < .5, self.neckline(*(neck or (.016, 0)))(g.points), 1))
        g = g.clip(1.54 - g.points[:, 1])
        self._sleeves(g, arm_ease, arm)
        # The trunk: out to where the cloth would hang.
        t, share = self.arm(g.points, g.weights)
        body = 1 - ramp(share, .2, .75)
        a, r = self.girth.polar(g.points)
        want = self.girth.look(self.girth.hanging(hang), a, g.points[:, 1]) + ease
        low = ramp(g.points[:, 1], 1.36, 1.28)
        out = unit(g.points * [1, 0, 1] - np.stack([0 * a, 0 * a, self.girth.middle(g.points[:, 1])], 1))
        g.points = g.points + out * (np.maximum(want - r, 0) * body * low)[:, None] + g.normal() * (np.minimum(ease, .009) * .6 * body * (1 - low))[:, None]
        g.smooth(5, .5)
        for ring in g.loops():
            y = g.points[ring, 1].mean()
            if share_of(self, g, ring) > .5 and sleeve > 1.93:
                self._cuff(g, ring, sleeve)
            elif y < 1.0 and hem < .955:
                self._skirt(g, ring, hem, flare, wave)
        g.weights = self.tails(g.points, g.weights)
        t, share = self.arm(g.points, g.weights)
        _, way = self.arm_axis(g.points, t)
        way = np.where(share[:, None] > .5, way, [0, 1., 0])
        pin = np.maximum(ramp(g.points[:, 1], 1.33, 1.42) * (1 - ramp(share, .3, .6)), ramp(share, .4, .6) * ramp(t, .30, .05))
        folds = np.where(share > .5, sleeve_long * (.35 + np.exp(-((t - 1.02) / .22) ** 2) + .7 * ramp(t, 1.6, 1.9)), long)
        # Cloth is hardly elastic: it cannot sink further than its folds allow.
        sag = np.where(share > .5, .004 + sleeve_long * .15, .003 + long * .30 * ramp(g.points[:, 1], 1.36, 1.0))
        drape(g, self.under(g), margin=margin, long=folds, wide=.0, axis=way, pin=pin, sag=sag, steps=70, bend=.2, crumple=crumple, seed=self.seed)
        if pull:
            self._gather(g, hem, pull)
            g.points = self.under(g).push(g.points, margin)
        if sleeve > 1.93:
            self._cuffs(g, arm, cuff)
        g.smooth(1, .35)
        g.points = self.under(g).push(g.points, margin * .8)
        self._calm(g, hem)
        if creases:
            g = self._creased(g, creases, fold, margin, hem, cuff)
        if after:
            g = after(self, g)
        if tuck:
            self._tuck(g)
        t, share = self.arm(g.points, g.weights)
        whole = g.keep((share[g.tris] < .55).all(1))
        self.solid = Shape(whole.points, whole.tris)
        if tuck:
            self.tucked = len(self.layers)
        self.lay(whole)
        if front is not None:
            g = g.clip(np.where((g.points[:, 2] > .0) & (share < .5), front(g.points), 1))
        close = g.points[:, 1] > 1.36
        g.weights = np.where(close[:, None], g.weights * .3 + self.follow(g.points) * .7, g.weights)
        self.top_piece = g.copy()
        for ring in g.loops():
            g.even(ring, 16, ramp(g.points[ring, 1], 1.40, 1.43))
            g.hem(ring, depth=.018, inset=.004)
        g.detail[:] = detail
        return self._split(g, name, cell, sleeve_cell or cell, finish, sleeve_finish or finish, hem)

    def _calm(self, g, hem):
        """Where the hull of the body ends and the cloth hangs on alone, the
        solver leaves a row of small dents. And a hem runs level around."""
        if hem >= .955:
            return
        y = g.points[:, 1]
        trunk = 1 - ramp(g.weights[:, 5:11].sum(1), .3, .6)
        g.smooth(9, .5, mask=trunk * ramp(y, .905, .925) * ramp(y, 1.005, .985))
        for ring in g.loops():
            p = g.points[ring]
            if p[:, 1].mean() > hem + .05 or trunk[ring].mean() < .5:
                continue
            a = np.arctan2(p[:, 0], p[:, 2]) % (2 * np.pi)
            order = np.argsort(a)
            off = np.interp(np.arctan2(g.points[:, 0], g.points[:, 2]) % (2 * np.pi), a[order], p[order, 1] - hem, period=2 * np.pi)
            g.points[:, 1] -= off * .85 * ramp(g.points[:, 1], hem + .11, hem + .01) * trunk
        g.normals = None

    def _creased(self, g, kinds, strength, margin, hem, cuff):
        """Folds that cloth keeps from being worn, see folds.py."""
        body, arms = (make(kind) if kind else None for make, kind in zip((folds.trunk, folds.sleeve), kinds))

        def stand(g):
            t, share = self.arm(g.points, g.weights)
            out = np.zeros(len(t))
            if body:
                low = ramp(g.points[:, 1], hem + .004, hem + .030)
                out += body.at(self.around_trunk(g.points), g.points[:, 1], strength) * (1 - ramp(share, .25, .60)) * low
            if arms:
                # A cuff is stiff, the seam at the shoulder holds the cloth.
                calm = ramp(t, 1.97, 1.86) if cuff is None else ramp(t, 1.90, 1.80)
                out += arms.at(self.around_arm(g.points), t * folds.UPPER_ARM, strength) * ramp(share, .40, .75) * calm
            return out
        for _ in range(2):
            much = np.abs(stand(g)) > .0007
            g = refine(g, much)
        g.smooth(2, .4)
        move = stand(g)
        g.points = g.points + g.normal() * move[:, None]
        g.normals = None
        gap, normal = self.under(g).distance(g.points)
        g.points = g.points + normal * np.maximum(0, margin * .55 - gap)[:, None]
        g.detail = g.detail * (1 + .9 * np.clip(np.abs(move) / .003, 0, 1))
        return g

    def _cuff(self, g, ring, sleeve):
        p = g.points[ring]
        t, _ = self.arm(p, g.weights[ring])
        _, way = self.arm_axis(p, t)
        way = unit(way.mean(0))
        fore = np.linalg.norm(self.joints[7] - self.joints[6])
        end = (sleeve - 1.93) * fore
        g.extend(ring, lambda k, q, c: (q + way * end * k / 4, c), 4)

    def _skirt(self, g, ring, hem, flare, wave):
        p = g.points[ring]
        rows = max(2, int(np.ceil((p[:, 1].mean() - hem) / .022)))

        def place(k, q, c):
            f = k / rows
            a, _ = self.girth.polar(q)
            far = np.full(len(a), 1 + flare * f)
            if wave is not None:
                count, height = wave
                far = far + height * f ** 1.3 * (np.sin(a * count + .6 * np.sin(2 * a)) + .4 * np.sin(a * (count + 4) + 1))
            return np.stack([q[:, 0] * far, q[:, 1] + (hem - q[:, 1]) * f, q[:, 2] * far], 1), c
        g.extend(ring, place, rows)

    def _gather(self, g, hem, pull):
        """The ribbed edge of a hoodie or bomber jacket holds the cloth together."""
        a, r = self.girth.polar(g.points)
        body = g.weights[:, 5:11].sum(1) < .5
        k = ramp(g.points[:, 1], hem + .075, hem + .045) * body
        goal = self.girth.look(self.girth.hanging(.3), a, np.maximum(g.points[:, 1], .9)) + pull
        flat = unit(g.points * [1, 0, 1])
        g.points = g.points + flat * ((goal - r) * k)[:, None]

    def _tuck(self, g):
        """The lower end of a shirt goes inside the trousers, and comes out again
        right above the belt."""
        a, r = self.girth.polar(g.points)
        goal = self.girth.look(self.girth.radius, a, g.points[:, 1]) - .004
        k = ramp(g.points[:, 1], 1.036, 1.020) * (g.weights[:, 5:11].sum(1) < .5)
        g.points = g.points + unit(g.points * [1, 0, 1]) * (np.minimum(goal - r, 0) * k)[:, None]

    def _cuffs(self, g, arm, radius):
        """Sleeves narrow towards the wrist, or end in a band of the given radius."""
        t, share = self.arm(g.points, g.weights)
        axis, way = self.arm_axis(g.points, t)
        d = g.points - axis
        d -= way * (d * way).sum(1, keepdims=True)
        r = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
        want = np.interp(t, [1, 2], arm[1:])
        k = ramp(t, 1.45, 1.92)
        if radius:
            want, k = radius, ramp(t, 1.70, 1.84)
        k = k * (share > .5) * (r > want)
        g.points = g.points + d * ((want / r - 1) * k)[:, None]

    def _split(self, g, name, cell, sleeve_cell, finish, sleeve_finish, hem):
        _, share = self.arm(g.points, g.weights)
        body, sleeves = g.clip(.5 - share), g.clip(share - .5)
        body.chart = np.stack([self.around_trunk(body.points), np.clip((1.50 - body.points[:, 1]) / (1.50 - hem), 0, 1)], 1)
        t, _ = self.arm(sleeves.points, sleeves.weights)
        sleeves.chart = np.stack([self.around_arm(sleeves.points), np.clip((t + .3) / 2.4, 0, 1)], 1)
        for piece, c, f in ((body, cell, finish), (sleeves, sleeve_cell, sleeve_finish)):
            piece.period, piece.cell, piece.finish = 1, c, f
        body.name, sleeves.name = name + '.body', name + '.sleeves'
        self.trunk = Shape(body.points, body.tris)
        return [body, sleeves]

    def leg_axis(self, p):
        j, y = self.joints, p[:, 1]
        out = np.zeros_like(p)
        for side, leg, sign in ((p[:, 0] > 0, 11, 1), (p[:, 0] <= 0, 14, -1)):
            rows = [0, j[leg + 2][1], .30, j[leg + 1][1], j[leg][1], 1.05]
            x = [j[leg + 2][0]] * 2 + [np.interp(.30, [j[leg + 2][1], j[leg + 1][1]], [j[leg + 2][0], j[leg + 1][0]]), j[leg + 1][0], j[leg][0], .075 * sign]
            z = [j[leg + 2][2] - .012] * 2 + [np.interp(.30, [j[leg + 2][1], j[leg + 1][1]], [j[leg + 2][2], j[leg + 1][2]]) - .022, j[leg + 1][2] - .006, j[leg][2], 0]
            at = np.stack([np.interp(y, rows, x), y, np.interp(y, rows, z)], 1)
            out = np.where(side[:, None], at, out)
        return out

    def _own_side(self, g, start=None):
        """Where the thighs touch, cloth would slip through to the other leg.
        Such points go back to where they started, on the side of their own leg."""
        leg = g.weights[:, 11:14].sum(1) - g.weights[:, 14:17].sum(1)
        own = np.sign(leg) * (np.abs(leg) > .3)
        lost = g.points[:, 0] * own < 0
        g.points[lost] = (g.points if start is None else start)[lost]
        g.points[lost, 0] = (np.maximum(g.points[:, 0] * own, .001) * own)[lost]
        g.normals = None
        return g.points.copy()

    def trousers(self, *, name='legs', cell, finish=TROUSERS, waist=1.02, hem=.052, ease=.007, tube=(.080, .072, .070), long=.08, tilt=.035, crumple=.003, margin=.005,
                 bend=.2, blouse=None, detail=1., creases=None, fold=1., after=None):
        """tube: least radius of a leg at the thigh, the knee and the hem.
        creases: a kind of folds, see folds.py.
        blouse: radius of the boots that the legs are tucked into."""
        g = self.hull.copy()
        _, share = self.arm(g.points, g.weights)
        g = g.clip(np.where(share > .3, -1, waist - g.points[:, 1]))
        g = g.clip(g.points[:, 1] - max(hem, .15))
        if hem < .15:
            for ring in [r for r in g.loops() if g.points[r, 1].mean() < .3]:
                axis = self.leg_axis(g.points[ring])
                front = ramp((g.points[ring] - axis)[:, 2], -.02, .05)[:, None]
                rows = max(3, round((.15 - hem) / .014))
                g.extend(ring, lambda k, q, c: (q + [0, 1, 0] * (hem + tilt * front - q[:, 1:2]) * k / rows, c), rows)
        p = g.points
        d = (p - self.leg_axis(p)) * [1, 0, 1]
        r = np.linalg.norm(d, axis=1)
        y = p[:, 1]
        want = np.maximum(r + ease, np.interp(y, [.05, .5, .74], tube[::-1]))
        k = ramp(y, .84, .70)
        g.points = p + d / np.maximum(r, 1e-6)[:, None] * ((want - r) * k)[:, None] + g.normal() * (ease * (1 - k))[:, None]
        g.smooth(8, .5)
        start = self._own_side(g)
        y = g.points[:, 1]
        extra = long * (.35 + .55 * ramp(y, .42, .12) + .8 * np.exp(-((y - .50) / .09) ** 2) + .5 * np.exp(-((y - .86) / .05) ** 2))
        up = np.tile([0, 1., 0], (len(y), 1))
        drape(g, self.under(g), margin=margin, long=extra, wide=.01, axis=up, pin=ramp(y, waist - .05, waist - .01), sag=.004 + .032 * ramp(y, .80, .15), floor=.024, steps=80, bend=bend, crumple=crumple, seed=self.seed + 1)
        if blouse:
            d = (g.points - self.leg_axis(g.points)) * [1, 0, 1]
            r = np.maximum(np.linalg.norm(d, axis=1), 1e-6)
            g.points = g.points + d * ((blouse / r - 1) * ramp(g.points[:, 1], hem + .055, hem + .02))[:, None]
        g.smooth(1, .35)
        g.points = self.under(g).push(g.points, margin * .8)
        self._own_side(g, start)
        if creases:
            g = self._creased_legs(g, creases, fold, margin, hem)
        if hem < .2 and not blouse:
            # The last hand's breadth hangs over the shoe without being torn by it.
            y = g.points[:, 1]
            g.smooth(8, .5, mask=ramp(y, hem + .085, hem + .035))
            for ring in g.loops():
                if g.points[ring, 1].mean() < .3:
                    g.even(ring, 14)
            for _ in range(3):
                g.points = self.under(g).push(g.points, margin)
                g.smooth(1, .4, mask=ramp(y, hem + .085, hem + .035), border=True)
            g.points = self.under(g).push(g.points, margin)
        self._waistband(g, waist)
        if after:
            g = after(self, g)
        for ring in g.loops():
            g.hem(ring, depth=.018, inset=.004)
        g.detail[:] = detail
        out = []
        for side, sign in (('L', 1), ('R', -1)):
            half = g.clip(g.points[:, 0] * sign)
            d = half.points - self.leg_axis(half.points + [sign * 1e-6, 0, 0])
            # The seam runs along the inside of the leg.
            s = np.arctan2(d[:, 2], -d[:, 0] * sign) / (2 * np.pi) % 1
            half.chart = np.stack([s, np.clip((waist - half.points[:, 1]) / (waist - hem + .02), 0, 1)], 1)
            half.period, half.cell, half.finish, half.name = 1, cell, finish, name + '.' + side
            out.append(half)
        # Coats move exactly like the trousers below them.
        tree, weights = self.near_legs
        bare = tree.data[:, 1] < hem - .02
        self.near_legs = cKDTree(np.concatenate([g.points, tree.data[bare]])), np.concatenate([g.weights, weights[bare]])
        return out


    def around_leg(self, p):
        """0 inside, .25 in front, .5 outside."""
        sign = np.where(p[:, 0] > 0, 1, -1)
        d = p - self.leg_axis(p)
        return np.arctan2(d[:, 2], -d[:, 0] * sign) / (2 * np.pi) % 1

    def _creased_legs(self, g, kind, strength, margin, hem):
        made = folds.legs(kind)

        def stand(g):
            y = g.points[:, 1]
            # Neither at the waistband nor where both legs meet.
            calm = ramp(y, .985, .955) * ramp(y, hem - .004, hem + .014) * (1 - ramp(y, .80, .86) * ramp(np.abs(g.points[:, 0]), .035, .012))
            return made.at(self.around_leg(g.points), y, strength) * calm
        for _ in range(2):
            g = refine(g, np.abs(stand(g)) > .0007)
        g.smooth(2, .4)
        move = stand(g)
        g.points = g.points + g.normal() * move[:, None]
        g.normals = None
        gap, normal = self.under(g).distance(g.points)
        g.points = g.points + normal * np.maximum(0, margin * .55 - gap)[:, None]
        g.points[:, 1] = np.maximum(g.points[:, 1], .012)
        g.detail = g.detail * (1 + .9 * np.clip(np.abs(move) / .003, 0, 1))
        self._own_side(g)
        return g

    def _waistband(self, g, waist):
        """A band under tension bridges every dent: the convex hull of the waist."""
        from waist import taut
        p = g.points
        near = p[:, 1] > waist - .085
        a, r = np.arctan2(p[:, 0], p[:, 2]) % (2 * np.pi), np.hypot(p[:, 0], p[:, 2])
        levels = np.linspace(waist - .080, waist - .002, 5)
        hulls = np.stack([taut([g], y) for y in levels])
        n = hulls.shape[1]
        at = np.stack([np.interp(a[near], np.arange(n + 1) / n * 2 * np.pi, np.append(row, row[0])) for row in hulls])
        k = np.clip((p[near, 1] - levels[0]) / (levels[1] - levels[0]), 0, len(levels) - 1.001)
        i = k.astype(int)
        f = k - i
        want = at[i, np.arange(len(i))] * (1 - f) + at[i + 1, np.arange(len(i))] * f
        grow = np.maximum(want - r[near], 0) * ramp(p[near, 1], waist - .080, waist - .045)
        p[near] = p[near] + unit(p[near] * [1, 0, 1]) * grow[:, None]
        g.normals = None


def share_of(tailor, g, ring):
    return tailor.arm(g.points[ring], g.weights[ring])[1].mean()


def vee(bottom, top=1.45, half=.062, power=1.):
    """The opening of a jacket that is closed by buttons at `bottom`."""
    def cut(p):
        k = np.clip((p[:, 1] - bottom) / (top - bottom), 0, 1.3)
        return np.where(p[:, 1] > bottom, np.abs(p[:, 0]) - half * k ** power, .05)
    return cut


def apart(gap=.05, top=.055, height=1.45):
    """The front of a jacket that is worn open."""
    return lambda p: np.abs(p[:, 0]) - np.interp(p[:, 1], [.7, 1.1, height], [gap * 1.15, gap, top])


def placket(p, bottom=1.385):
    """The upper button of a shirt is open."""
    return np.where(p[:, 1] > bottom, np.abs(p[:, 0]) - .30 * (p[:, 1] - bottom), .02)
