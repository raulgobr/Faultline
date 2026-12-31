"""Shoes: an upper through rings around the foot, a sole with its own profile,
and what lies on the upper: caps, panels, tongue and laces."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN, SHOE
from loft import bezier, sheet, tube
from piece import SHOES, AS_PAINTED, unit, vertex_normals

# rings: (height, toe, heel, width) in metres for a foot of 27 cm, from the
# ankle, from the sole up; the last one lies inside. side: (height, out) of the
# profile of the sole from the ground up. arch: how high the sole is hollow
# between heel and ball. toe: how far the tip is lifted.
OXFORD = dict(sole=.018, rings=[(.016, .200, -.063, .090), (.034, .199, -.067, .095), (.047, .182, -.067, .092), (.060, .148, -.066, .086), (.073, .112, -.064, .079),
                                (.087, .080, -.062, .073), (.101, .062, -.060, .069), (.085, .052, -.052, .060)],
              side=[(0, -.004), (.002, .003), (.007, .0035), (.0085, .0050), (.0155, .0055), (.018, .0030)], arch=.012, tip=.010, laces=4, cap=.80)
SNEAKER = dict(sole=.030, rings=[(.028, .196, -.064, .094), (.043, .195, -.068, .098), (.058, .174, -.068, .095), (.071, .138, -.067, .088), (.085, .102, -.066, .082),
                                 (.099, .078, -.065, .078), (.116, .064, -.066, .076), (.097, .053, -.055, .064)],
               side=[(0, -.004), (.004, .004), (.009, .006), (.0105, .0035), (.0125, .0055), (.024, .0065), (.0265, .0040), (.030, .0045)], arch=.002, tip=.014, laces=5, cap=.83, stripes=True, heel=True, wear=.6)
RUNNER = dict(SNEAKER, sole=.036, side=[(0, -.008), (.004, .002), (.012, .009), (.015, .006), (.018, .0095), (.029, .0085), (.031, .005), (.036, .004)], arch=.008, tip=.020)
ANKLE = dict(sole=.026, rings=[(.024, .197, -.066, .092), (.040, .196, -.070, .097), (.054, .178, -.070, .094), (.068, .146, -.069, .088), (.083, .106, -.067, .082),
                               (.100, .074, -.064, .076), (.122, .058, -.060, .072), (.146, .055, -.060, .076), (.130, .046, -.050, .064)],
             side=[(0, -.004), (.003, .003), (.016, .004), (.0175, .0055), (.0245, .006), (.026, .003)], arch=.014, tip=.010, chelsea=True)
BOOT = dict(sole=.034, rings=[(.032, .200, -.068, .096), (.048, .198, -.072, .101), (.064, .180, -.072, .099), (.079, .146, -.071, .093), (.095, .108, -.070, .088),
                              (.113, .078, -.069, .086), (.140, .064, -.068, .088), (.175, .061, -.071, .096), (.210, .062, -.077, .104), (.235, .062, -.080, .108),
                              (.220, .054, -.072, .096)],
            side=[(0, -.004), (.004, .004), (.012, .007), (.014, .004), (.022, .0055), (.024, .0075), (.032, .008), (.034, .004)], arch=.012, tip=.014, laces=7, cap=.80, heel=True)
LOW_BOOT = dict(BOOT, rings=BOOT['rings'][:8] + [(.160, .054, -.063, .086)], laces=6)
RUBBER = dict(BOOT, rings=BOOT['rings'][:-4] + [(.175, .060, -.068, .092), (.230, .056, -.070, .094), (.270, .052, -.070, .094), (.255, .046, -.062, .084)], laces=0, cap=.78, heel=False)
LOAFER = dict(sole=.016, rings=[(.014, .197, -.062, .090), (.030, .197, -.066, .094), (.042, .180, -.066, .091), (.054, .142, -.065, .085), (.065, .104, -.063, .079),
                                (.076, .078, -.060, .073), (.064, .070, -.052, .064)],
              side=[(0, -.004), (.002, .002), (.013, .003), (.016, .001)], arch=.010, tip=.009, strap=True)
PUMP = dict(sole=.014, rings=[(.012, .204, -.058, .082), (.024, .206, -.062, .086), (.034, .196, -.063, .083), (.043, .172, -.063, .078), (.050, .150, -.062, .074), (.058, .134, -.060, .070), (.048, .126, -.052, .062)],
            side=[(0, -.004), (.002, .001), (.012, .0015), (.014, 0)], arch=.018, tip=.007)
# The old names of these shapes.
LEATHER = OXFORD


def outline(count):
    """The sole from above: along from 0 at the heel to 1 at the toe, across
    from -.5 on the inner side to .5 on the outer side."""
    knots = np.array([(0, 0), (.03, .22), (.13, .36), (.30, .34), (.45, .35), (.66, .50), (.80, .47), (.91, .33), (.985, .12), (1, -.08), (.965, -.28), (.87, -.43),
                      (.72, -.50), (.55, -.40), (.40, -.31), (.27, -.31), (.12, -.35), (.03, -.22)])
    closed = np.concatenate([knots[-2:], knots, knots[:3]])
    t = np.linspace(0, len(knots), count, endpoint=False)
    i = t.astype(int)
    f = (t - i)[:, None]
    a, b, c, d = (closed[i + k] for k in (1, 2, 3, 4))
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


class Foot:
    """One shoe while it is made: its own frame and the grid of its upper."""

    def __init__(self, tailor, side, kind, count):
        self.kind, self.count = kind, count
        self.sign, self.leg = (1, 11) if side == 'L' else (-1, 14)
        body, sign = tailor.body, self.sign
        self.ankle = tailor.joints[self.leg + 2]
        skin = body.points[body.weights[:, self.leg + 2] > .5]
        self.ahead = np.array([np.sin(sign * .13), 0, np.cos(.13)])
        self.across = np.array([np.cos(.13), 0, -np.sin(sign * .13)]) * sign
        reach = (skin - self.ankle) @ self.ahead
        self.size = np.clip((np.percentile(reach, 99.8) - reach.min() + .012) / .262, .86, 1.05)
        self.shape = outline(count)
        a = np.arange(count) / count * 2 * np.pi
        self.round = np.stack([.5 - .5 * np.cos(a), .5 * np.sin(a)], 1)

    def ring(self, y, toe, heel, width, k=0.):
        """k: 0 the outline of the sole, 1 a plain oval like a shaft."""
        q = self.shape * (1 - k) + self.round * k
        along = heel * self.size + q[:, 0] * (toe - heel) * self.size
        return self.ankle * [1, 0, 1] + self.ahead * along[:, None] + self.across * (q[:, 1] * width * self.size)[:, None] + [0, y, 0]

    def along(self, p):
        return (p - self.ankle) @ self.ahead / self.size

    def weights(self, grid):
        y = grid[..., 1].ravel()
        w = np.zeros((len(y), 17))
        w[:, self.leg + 1] = ramp(y, .085, .155)
        w[:, self.leg + 2] = 1 - w[:, self.leg + 1]
        return w

    def upper(self, rows):
        rings = np.array(self.kind['rings'])
        fine = bezier(rings[:-1], rows - 1)
        fine = np.concatenate([fine, rings[-1:]])[::-1]
        self.top = np.array([self.ring(y, a, b, w, ramp(y, .035, .10)) for y, a, b, w in fine])
        # The tongue side of the opening is higher than the sides, the heel too.
        low = self.kind.get('dip', .010)
        turn = np.arange(self.count) / self.count * 2 * np.pi
        fall = low * (.5 - .5 * np.cos(2 * turn)) * ramp(fine[:, 0], rings[-2, 0] - .035, rings[-2, 0])[:, None]
        self.top[..., 1] -= fall
        self.top[..., 1] += self.lift(self.top) * .9
        self.heights = fine[:, 0]
        return self.top

    def lift(self, p):
        """The tip of every worn shoe points up a little."""
        return ramp(self.along(p), .11, .21) * self.kind['tip']

    def at(self, u, v, out=0.):
        """A place on the upper: u around from the heel over the outer side to the
        toe (.5), v from the opening down. Metres over the leather."""
        grid = self.top[1:]
        rows, count = grid.shape[:2]
        u, v = np.broadcast_arrays(np.asarray(u, float) % 1 * count, np.clip(np.asarray(v, float), 0, 1) * (rows - 1.001))
        i, j = np.floor(v).astype(int), np.floor(u).astype(int)
        f, g = (v - i)[..., None], (u - j)[..., None]
        if not hasattr(self, 'normal'):
            ids = np.arange(rows * count).reshape(rows, count)
            nxt = np.roll(ids, -1, 1)
            tris = np.concatenate([np.stack([ids[:-1], ids[1:], nxt[1:]], -1).reshape(-1, 3), np.stack([ids[:-1], nxt[1:], nxt[:-1]], -1).reshape(-1, 3)])
            n = vertex_normals(grid.reshape(-1, 3), tris).reshape(grid.shape)
            middle = grid.mean((0, 1))
            self.normal = n * np.sign(((grid - middle) * n).sum())
        mix = lambda x: (x[i, j % count] * (1 - g) + x[i, (j + 1) % count] * g) * (1 - f) + (x[i + 1, j % count] * (1 - g) + x[i + 1, (j + 1) % count] * g) * f
        n = unit(mix(self.normal))
        return mix(grid) + n * np.asarray(out, float)[..., None], n


def sole(foot, name, cell, finish):
    """Side profile with grooves, a hollow arch and a heel."""
    kind = foot.kind
    _, toe, heel, width = kind['rings'][1]
    rows = []
    for y, out in kind['side']:
        ring = foot.ring(y, toe + out, heel - out, width + out * 2)
        k = foot.along(ring)
        # Between the heel and the ball the sole does not touch the ground.
        hollow = kind['arch'] * ramp(k, -.002, .010) * ramp(k, .085, .050) * ramp(y, kind['sole'] * .75, 0)
        ring[:, 1] += hollow + foot.lift(ring) * (.4 + .6 * y / kind['sole'])
        rows.append(ring)
    inner = foot.ring(kind['sole'], toe - .004, heel + .004, width - .010)
    inner[:, 1] += foot.lift(inner)
    middle = rows[0] * .5 + rows[0].mean(0) * .5
    middle[:, 1] = rows[0][:, 1]
    grid = np.array([inner, *rows[::-1], middle, np.broadcast_to(middle.mean(0), middle.shape)])
    return sheet(name, grid, foot.weights(grid * 0), closed=True, flip=foot.sign > 0, cell=cell, finish=finish, detail=2., kind='rubber')


def panel(foot, name, u, v, out=.0014, **rest):
    """A layer on the upper: u (rows, columns), v (rows, columns)."""
    u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
    pad = lambda x: np.pad(x, 1, mode='edge')
    lift = np.pad(np.full(u.shape, float(out)), 1, constant_values=-.0012)
    p, n = foot.at(pad(u), pad(v), lift)
    s = np.clip((foot.along(p) + .067) / .262, 0, 1)
    piece = sheet(name, p, foot.weights(p), chart=np.stack([s, pad(v)], -1), **rest)
    q = piece.points[piece.tris]
    if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) * n.reshape(-1, 3)[piece.tris[:, 0]]).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def laced(foot, side, count, cell, finish=AS_PAINTED):
    """Laces from eyelet to eyelet and a bow, over a tongue that looks out."""
    out = []
    high = .55 if len(foot.heights) and foot.kind['rings'][-2][0] > .15 else .50
    v = np.linspace(.04, high, count)
    wide = .058 + .030 * np.linspace(0, 1, count) ** 2 if high < .55 else np.interp(v, [0, .3, .55], [.085, .080, .060])
    for k in range(count):
        for way in ((1, -1) if k + 1 < count else (1,)):
            down = min(k + 1, count - 1)
            u = .5 + way * np.array([-wide[k], -wide[k] * .4, wide[k] * .4, wide[k]])
            at = v[k] + (v[down] - v[k]) * np.array([0, .35, .65, 1]) * (.8 if k + 1 < count else 0)
            p, _ = foot.at(u, at, np.array([.0006, .0040, .0040, .0006]) + (.0012 if way > 0 else 0))
            out.append(tube(f'lace{side}{k}{way}', p, .0017, foot.weights(p), sides=4, cell=cell, finish=finish, levels=(0,), exact=True))
    middle, n = foot.at(.5, v[0] + .01, .006)
    for way in (1, -1):
        go = foot.across * way
        loop = middle + np.array([[0, 0, 0], [.010, .003, .004], [.021, .001, .008], [.019, -.004, .010], [.006, -.003, .004]]) @ np.stack([go, [0, 1., 0], foot.ahead])
        out.append(tube(f'bow{side}{way}', loop, .0015, foot.weights(loop), sides=4, cell=cell, finish=finish, levels=(0,), exact=True))
        end = middle + np.array([[0, 0, 0], [.008, -.001, .008], [.013, -.010, .018]]) @ np.stack([go, [0, 1., 0], foot.ahead])
        out.append(tube(f'laceend{side}{way}', end, .0014, foot.weights(end), sides=4, cell=cell, finish=finish, levels=(0,), exact=True))
    return out


def details(foot, side, kind, cell, finish, lace, material):
    out, base = [], dict(cell=cell, finish=finish, levels=(0,), detail=1.6, kind=material)
    grid = lambda u0, u1, columns, v0, v1, rows: np.meshgrid(np.linspace(u0, u1, columns), np.linspace(v0, v1, rows))
    if kind.get('cap'):
        # From side to side over the toes: the edge follows the same distance from the tip.
        u, v = grid(.36, .64, 9, 0, 1, 4)
        low = .60 + .16 * np.abs(np.linspace(-1, 1, 9)) ** 2
        out.append(panel(foot, 'cap' + side, u, low + (.99 - low) * v, **base))
    if kind.get('heel'):
        u, v = grid(-.13, .13, 7, .18, .99, 4)
        out.append(panel(foot, 'counter' + side, u, v, .0018, **base))
    if kind.get('stripes'):
        for way in (1, -1):
            u, v = grid(0, 1, 2, .22, .98, 4)
            out.append(panel(foot, f'stripe{side}{way}', way * (.215 + .035 * u + .050 * v), v, .0016, **{**base, 'cell': PLAIN['white'], 'finish': AS_PAINTED}))
    if kind.get('laces'):
        # The two flaps with the eyelets.
        shaft = kind['rings'][-2][0] > .15
        for way in (1, -1):
            u, v = grid(0, 1, 2, .0, .60, 6)
            edge = np.interp(v, [0, .3, .6], [.075, .068, .040]) if shaft else np.interp(v, [0, .6], [.045, .062])
            out.append(panel(foot, f'flap{side}{way}', .5 + way * (edge + .038 * u), v, .0020, **base))
        high = np.array([.018, .0, 0, 0])
        u = .5 + np.linspace(-.05, .05, 4)
        p = np.stack([foot.at(u, np.full(4, a), .0022)[0] + [0, h, 0] + foot.ahead * h * .25 for a, h in zip((.0, .0, .25, .5), high)])
        back = p - foot.ahead * .0035 + [0, -.0005, 0]
        out.append(sheet('tongue' + side, np.concatenate([back[2:0:-1], back[:1], p]), foot.weights(np.concatenate([back[2:0:-1], back[:1], p])), flip=False, cell=cell, finish=finish, levels=(0,), kind=material))
        q = out[-1]
        t = q.points[q.tris]
        front = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])[q.tris.min(1) >= 12]
        if (front @ (foot.ahead + [0, .6, 0])).sum() < 0:
            q.tris = q.tris[:, ::-1].copy()
        out += laced(foot, side, kind['laces'], lace)
    if kind.get('chelsea'):
        for way in (1, -1):
            u, v = grid(0, 1, 3, .02, .50, 4)
            out.append(panel(foot, f'elastic{side}{way}', way * (.25 + (.075 - .045 * v) * (u - .5)), v, .0008, **{**base, 'cell': PLAIN['black'], 'finish': AS_PAINTED, 'kind': 'knit'}))
        u, v = grid(-.018, .018, 2, -.0, .16, 3)
        out.append(panel(foot, 'pull' + side, u, v, .0030, **base))
    if kind.get('strap'):
        u, v = grid(.36, .64, 7, .10, .34, 3)
        out.append(panel(foot, 'saddle' + side, u, v, .0020, **base))
    return out


def shoes(tailor, kind, *, cell=None, sole_cell=None, sole_finish=AS_PAINTED, finish=SHOES, name='shoe', count=36, lace=None, material='leather', rows=13):
    out = []
    for side in 'LR':
        foot = Foot(tailor, side, kind, count)
        upper = foot.upper(rows)
        y = foot.heights
        t = np.broadcast_to(((y[1] - y) / (y[1] - y[-1]))[:, None], upper.shape[:2]).clip(0, 1)
        s = np.clip((foot.along(upper) + .067) / .262, 0, 1)
        flip = foot.sign > 0
        out.append(sheet(f'{name}.{side}', upper, foot.weights(upper), closed=True, flip=flip, chart=np.stack([s, t], -1), cell=cell or SHOE['leather'], finish=finish, detail=1.5, kind=material))
        out[-1].period = 0
        out.append(sole(foot, f'sole{side}.{side}', sole_cell or PLAIN['rubber'], sole_finish))
        out += details(foot, side, kind, cell or SHOE['leather'], finish, lace or PLAIN['black'], material)
    return out


def bare_feet(tailor, cell):
    """Skin for shoes that leave the foot open. Nobody else needs it."""
    from piece import Piece, SKIN
    body, tris = tailor.body, tailor.skin
    w = body.weights
    out = []
    for side, leg in (('L', 11), ('R', 14)):
        own = (w[tris][:, :, leg + 1:leg + 3].sum(2) > .5).all(1) & (body.points[tris][:, :, 1] < .13).all(1)
        p = body.points
        chart = np.stack([np.clip(.5 + p[:, 0], 0, 1), np.clip(1 - p[:, 2] - .3, 0, 1)], 1)
        # Too many edges for the coarsest level, where nobody sees them.
        out.append(Piece('skin.foot' + side, p, tris[own], chart, w, cell=cell, finish=SKIN, detail=1.4, levels=(0, 1, 2)).compact())
    return out
