"""Equipment of the uniforms: vests, belts, pouches, helmets, caps, a tank."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN, VEST
from hair import outward
from loft import block, ribbon, sheet, tube
from piece import AS_PAINTED, GEAR, SHOES, unit

HEAD = np.eye(17)[4]


def bands(pieces, *where, cell=None, finish=AS_PAINTED):
    """Cuts reflective tape out of finished clothes. Every `where` gives the
    distance to the edges of one tape, positive inside, and the place across it."""
    out = []
    for piece in pieces:
        for k, test in enumerate(where):
            inside, _ = test(piece)
            if (inside > 0).any() and (inside < 0).any():
                tape = piece.clip(inside)
                tape.chart = np.stack([tape.chart[:, 0], test(tape)[1]], 1)
                tape.cell, tape.finish, tape.name = cell or PLAIN['silver'], finish, f'{piece.name}.tape{k}'
                out.append(tape)
                piece = piece.clip(test(piece)[0], -1)
        out.append(piece)
    return out


def level(y, wide=.05, part='.body'):
    """A tape around trunk or legs at one height."""
    def test(piece):
        d = piece.points[:, 1] - y
        fits = part in piece.name and 'tape' not in piece.name
        return (wide / 2 - np.abs(d) if fits else np.full(len(d), -1.)), np.clip(.5 - d / wide, 0, 1)
    return test


def along_arm(tailor, t0, wide=.05):
    def test(piece):
        t, _ = tailor.arm(piece.points, piece.weights)
        d = (t - t0) * .30
        fits = 'sleeves' in piece.name and 'tape' not in piece.name
        return (wide / 2 - np.abs(d) if fits else np.full(len(d), -1.)), np.clip(.5 + d / wide, 0, 1)
    return test


def upright(x, wide=.045, low=1.0):
    """Tapes from the shoulders down, like braces."""
    def test(piece):
        d = np.abs(piece.points[:, 0]) - x
        fits = '.body' in piece.name and 'tape' not in piece.name
        inside = np.minimum(wide / 2 - np.abs(d), piece.points[:, 1] - low)
        return (inside if fits else np.full(len(d), -1.)), np.clip(.5 + d / wide, 0, 1)
    return test


class Plate:
    """A stiff padded panel in front of or behind the trunk."""

    def __init__(self, tailor, name, sign, *, bottom=1.07, top=1.365, half=.135, thick=.026, cell=None, finish=SHOES, rows=8, columns=9):
        self.tailor, self.sign = tailor, sign
        y = np.linspace(top, bottom, rows)
        width = half * np.interp(y, [bottom, top - .10, top], [1, 1, .66])
        x = np.linspace(-1, 1, columns) * width[:, None] * sign
        p = np.stack([x, np.broadcast_to(y[:, None], x.shape), np.full(x.shape, .36 * sign)], -1)
        base = tailor.solid.cast(p, [0, 0, -sign], 0)[..., 2]
        # A stiff curve that no part of the chest reaches through.
        system = np.stack([np.ones(x.size), p[..., 1].ravel() - 1.2, x.ravel() ** 2], 1)
        self.curve = np.linalg.lstsq(system, base.ravel(), rcond=None)[0]
        over = (base - self.surface(x, p[..., 1])) * sign
        self.curve[0] += np.percentile(over, 85) * sign
        lift = np.full(x.shape, thick)
        lift[0], lift[-1], lift[:, 0], lift[:, -1] = -.004, -.004, -.004, -.004
        z = self.surface(x, p[..., 1]) + lift * sign
        edge = lift < 0
        z = np.where(edge, base - .006 * sign, z)
        grid = np.stack([x, p[..., 1], z], -1)
        # The rim: the first and the last rows stand almost straight up.
        grid[0, :, 1], grid[1, :, 1] = top, top - .012
        grid[-1, :, 1], grid[-2, :, 1] = bottom, bottom + .012
        grid[:, 0, 0], grid[:, 1, 0] = -width * sign, -(width - .012) * sign
        grid[:, -1, 0], grid[:, -2, 0] = width * sign, (width - .012) * sign
        t = (top - grid[..., 1]) / (top - bottom) * .5 + (0 if sign > 0 else .5)
        s = .5 + grid[..., 0] * sign / (2 * half)
        self.thick = thick
        self.weights = tailor.follow([[0, 1.18, .1 * sign]])[0] * .0 + np.eye(17)[2] * .8 + np.eye(17)[1] * .2
        self.piece = sheet(name, grid, self.weights, chart=np.stack([s, t], -1), cell=cell or VEST, finish=finish, detail=1.)

    def surface(self, x, y):
        a, b, c = self.curve
        return a + b * (y - 1.2) + c * x ** 2

    def on(self, x, y, lift=0.):
        """A place on the panel and the directions right, up and out there."""
        z = self.surface(x, y) + (self.thick + lift) * self.sign
        right = unit(np.array([1, 0, 2 * self.curve[2] * x])) * self.sign
        up = unit(np.array([0, 1, self.curve[1]]))
        return np.array([x, y, z]), np.stack([right, up, np.cross(right, up)])

    def pouch(self, name, x, y, half, *, cell=None, finish=SHOES, edge=.006):
        place, axes = self.on(x, y, half[2] - .003)
        return block(name, place, axes, half, self.weights, edge=edge, cell=cell or VEST, finish=finish, detail=.8)

    def label(self, name, y, wide, high, cell):
        """Letters on a flat patch."""
        x = np.linspace(-1, 1, 5) * wide / 2 * self.sign
        rows = [np.stack([self.on(v, y + s * high / 2, .003)[0] for v in x]) for s in (1, -1)]
        return sheet(name, np.array(rows), self.weights, cell=cell, finish=AS_PAINTED, detail=2.)


def vest(tailor, *, text=None, pouches='rifle', half=.135, bottom=1.07):
    front, back = Plate(tailor, 'vestfront', 1, half=half, bottom=bottom), Plate(tailor, 'vestback', -1, half=half, bottom=bottom, top=1.375)
    out = [front.piece, back.piece]
    out.append(ring(tailor, 'cummerbund', y=bottom + .085, high=.12, thick=.013, cell=VEST, finish=SHOES))
    for sign, side in ((1, 'L'), (-1, 'R')):
        a = np.linspace(-.02, np.pi + .02, 13)
        way = np.stack([0 * a, np.sin(a), np.cos(a)], 1)
        path = tailor.solid.cast(np.array([sign * .098, 1.335, 0]) + way * .30, -way, .001)
        out.append(ribbon('strap' + side, path, way, .046, .009, tailor.follow(path), cell=PLAIN['web'], finish=SHOES, detail=.8))
    if pouches == 'rifle':
        out += [front.pouch(f'mag{k}', x, bottom + .062, [.034, .056, .017]) for k, x in enumerate((-.078, 0, .078))]
        out.append(front.pouch('admin', -.030, 1.265, [.052, .036, .011]))
    elif pouches == 'patrol':
        out += [front.pouch('radio', .082, 1.265, [.021, .044, .016]), front.pouch('notes', -.080, 1.150, [.032, .042, .012])]
    if text:
        out.append(back.label('textback', 1.268, .215, .054, text))
        if pouches != 'rifle':
            out.append(front.label('textfront', 1.205, .130, .0325, text))
    return out, front, back


def ring(tailor, name, *, y, high, thick, cell, finish, count=44, weights=None):
    """A stiff band around the trunk."""
    a = np.arange(count) / count * 2 * np.pi
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
    rows = []
    for dy, lift in ((high / 2, -.003), (high / 2 - .004, thick), (-high / 2 + .004, thick), (-high / 2, -.003)):
        q = np.stack([0 * a, np.full(count, y + dy), 0 * a], -1)
        rows.append(tailor.solid.cast(q + way * .32, -way, 0) + way * lift)
    grid = np.stack(rows)
    r = np.linalg.norm(grid[..., [0, 2]], axis=-1)
    near = np.median([np.roll(r, k, 1) for k in range(-4, 5)], axis=0)
    wide = np.clip(np.maximum(r, (np.roll(r, 3, 1) + np.roll(r, -3, 1)) / 2), near - .01, near + .01)
    grid[..., 0] *= wide / r
    grid[..., 2] *= wide / r
    return sheet(name, grid, tailor.follow(grid) if weights is None else weights, closed=True, cell=cell, finish=finish, detail=.9)


def hip_belt(tailor, *, y=.975, pouches=(), holster=None, cell=None, finish=GEAR):
    """A duty belt. pouches: (turn in degrees, half sizes, drop)."""
    w = np.eye(17)[0]
    out = [ring(tailor, 'dutybelt', y=y, high=.048, thick=.010, cell=cell or PLAIN['black'], finish=finish, weights=w)]

    def at(turn, drop, lift):
        a = np.radians(turn)
        way = np.array([np.sin(a), 0, np.cos(a)])
        p = tailor.solid.cast(np.array([[0, y - drop, 0]]) + way * .34, -way, lift)[0]
        across = np.array([np.cos(a), 0, -np.sin(a)])
        return p, np.stack([across, [0, 1, 0], way])
    p, axes = at(0, 0, .013)
    out.append(block('beltbuckle', p, axes, [.026, .026, .005], w, edge=.003, cell=PLAIN['black'], finish=GEAR, detail=.7, levels=(0, 1, 2)))
    for k, (turn, half, drop) in enumerate(pouches):
        p, axes = at(turn, drop, .006 + half[2])
        out.append(block(f'pouch{k}', p, axes, half, w, edge=.007, cell=cell or PLAIN['black'], finish=finish, detail=.7))
    if holster:
        p, axes = at(holster, .070, .024)
        thigh = np.eye(17)[14 if holster < 0 else 11]
        out.append(block('holster', p, axes, [.024, .085, .020], w * .55 + thigh * .45, edge=.010, cell=PLAIN['black'], finish=GEAR, detail=.7))
        out.append(block('grip', p + axes[1] * .098 - axes[0] * .010, axes, [.013, .036, .012], w * .55 + thigh * .45, edge=.006, cell=PLAIN['rubber'], finish=GEAR, detail=.6, levels=(0, 1, 2)))
    return out


def pads(tailor, leg_piece, *, cell=None, finish=SHOES):
    """Knee pads."""
    from piece import Shape
    out = []
    for sign, side, leg in ((1, 'L', 12), (-1, 'R', 15)):
        half = next(p for p in leg_piece if p.name.endswith('.' + side))
        shape = Shape(half.points, half.tris)
        knee = tailor.joints[leg]
        y = np.linspace(.078, -.078, 6) + knee[1] - .012
        a = np.linspace(-1.05, 1.05, 7)
        wide = np.array([.55, .92, 1, 1, .90, .5])
        lift = np.array([-.003, .013, .019, .019, .013, -.003])
        grid = []
        for k in range(6):
            turn = a * wide[k]
            way = np.stack([np.sin(turn), 0 * turn, np.cos(turn)], 1)
            rise = np.where(np.abs(a) > 1, -.003, lift[k])
            grid.append(shape.cast(np.array([knee[0], y[k], knee[2] - .01]) + way * .2, -way, 0) + way * rise[:, None])
        w = np.zeros(17)
        w[leg], w[leg - 1] = .6, .4
        out.append(sheet('pad' + side, np.array(grid), w, cell=cell or PLAIN['rubber'], finish=finish, detail=.9))
    return out


class Head:
    """Measures of a skull, for everything that is put on it."""

    def __init__(self, tailor):
        self.tailor = tailor
        p = tailor.body.points[np.unique(tailor.skin)]
        band = p[(p[:, 1] > 1.668) & (p[:, 1] < 1.70)]
        self.half = np.percentile(np.abs(band[:, 0]), 97)
        self.front, self.back = band[:, 2].max(), band[:, 2].min()
        self.middle, self.long = (self.front + self.back) / 2, (self.front - self.back) / 2

    def dome(self, name, rim, *, top=1.778, side=.030, front=.026, back=.030, belly=1.68, power=2.4, rows=9, count=36, flare=0., cell=None, finish=GEAR, thick=.010, ridge=None,
             detail=1., deep=.022):
        """A shell from the crown to `rim`, a function of the turn that gives heights."""
        a = np.arange(count) / count * 2 * np.pi
        low = rim(a)
        rz = np.where(np.cos(a) > 0, self.long + front, self.long + back)
        rx = self.half + side
        grid = []
        for v in np.linspace(0, 1, rows):
            y = top - (top - low) * (1 - np.cos(v * np.pi / 2)) ** .92
            r = (1 - np.clip((y - belly) / (top - belly), 0, 1) ** power) ** (1 / power) + flare * np.clip((belly - y) / .1, 0, 1)
            if ridge is not None:
                r = r * (1 + ridge(a) * ramp(np.array(v), .05, .5) * .1)
                y = y + ridge(a) * .010 * (1 - v)
            grid.append(np.stack([np.sin(a) * rx * r, y, self.middle + np.cos(a) * rz * r], 1))
        last = grid[-1]
        way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        grid += [last + way * .003 - [0, .005, 0], last - way * thick - [0, .004, 0], last - way * (thick + .003) + [0, deep, 0]]
        return sheet(name, np.array(grid), HEAD, closed=True, cell=cell or PLAIN['black'], finish=finish, detail=detail)

    def strap(self, name, points, *, width=.016, cell=None):
        path = self.tailor.bare.onto(np.array(points, float), .003)
        _, out = self.tailor.bare.distance(path)
        return ribbon(name, path, out, width, .003, HEAD, cell=cell or PLAIN['black'], finish=GEAR, detail=.8)


def heights(front, temple, ear, behind, back):
    return lambda a: np.interp(np.abs((a + np.pi) % (2 * np.pi) - np.pi), [0, .8, 1.35, 1.95, 2.6, np.pi], [front, temple, ear, behind, back, back])


def helmet(tailor, *, finish=SHOES, goggles=False, visor=False, cups=False, cell=None):
    """The helmet of all levels: a plain one far away, the real one close up."""
    import gear_head
    from gear_parts import far, materials
    looks = materials()
    if goggles or visor:
        looks['cover'] = looks['polymer']
    kit = gear_head.combat(tailor, looks, visor=visor, cups=cups)
    if goggles and not visor:
        gear_head.goggles(kit, Head(tailor))
    return far(combat_helmet(tailor, cell=cell, finish=finish, goggles=goggles)) + kit.pieces()


def fire_hat(tailor):
    import gear_head
    from gear_parts import far, look, materials
    looks = materials(helmet=look(PLAIN['yellow'], kind='painted'), curtain=look(PLAIN['tan'], AS_PAINTED, 'canvas'))
    return far(fire_helmet(tailor)) + gear_head.fire(tailor, looks).pieces()


def service_cap(tailor):
    import gear_head
    from gear_parts import far, look, materials
    looks = materials(cap=look(PLAIN['navy'], AS_PAINTED, 'wool'), capband=look(PLAIN['black'], AS_PAINTED, 'canvas'))
    return far(peaked_cap(tailor)) + gear_head.service_cap(tailor, looks).pieces()


def field_cap(tailor, *, cups=False):
    """The soft cap of a sergeant."""
    import gear_head
    from gear_parts import far, materials
    return far(peaked_cap(tailor, cell=PLAIN['camo'])) + gear_head.field_cap(tailor, materials()).pieces()


def combat_helmet(tailor, *, cell=None, finish=SHOES, goggles=False):
    head = Head(tailor)
    out = [head.dome('helmet', heights(1.692, 1.688, 1.655, 1.622, 1.606), cell=cell or PLAIN['camo'], finish=finish, flare=.05)]
    z = head.middle + head.long + .026
    out.append(block('mount', [0, 1.722, z - .004], np.array([[1, 0, 0], [0, .94, .34], [0, -.34, .94]]), [.018, .018, .007], HEAD, edge=.003, cell=PLAIN['black'], finish=GEAR, detail=.6, levels=(0, 1, 2)))
    for sign, side in ((1, 'L'), (-1, 'R')):
        x = sign * (head.half + .031)
        axes = np.array([[0, 0, sign], [0, 1, 0], [sign, 0, 0]], float)
        out.append(block('rail' + side, [x, 1.688, head.middle - .004], axes, [.046, .009, .005], HEAD, edge=.002, cell=PLAIN['black'], finish=GEAR, detail=.6, levels=(0, 1, 2)))
        out.append(head.strap('chinstrap' + side, [[sign * .080, 1.655, .052], [sign * .074, 1.620, .054], [sign * .060, 1.580, .062], [sign * .036, 1.548, .084], [sign * .001, 1.532, .096]]))
    if goggles:
        a = np.linspace(-1.05, 1.05, 11)
        rx, rz = head.half + .031, head.long + .028
        rows = []
        for y, r in ((1.752, .90), (1.750, 1.02), (1.744, 1.10), (1.712, 1.13), (1.704, 1.08), (1.703, .97)):
            rows.append(np.stack([np.sin(a) * rx * r, np.full(11, y), head.middle + np.cos(a) * rz * r], 1))
        out.append(sheet('goggles', np.array(rows), HEAD, cell=PLAIN['glass'], finish=EYES_LIKE, detail=.9))
        b = np.linspace(.95, 2 * np.pi - .95, 19)
        path = np.stack([np.sin(b) * rx * 1.0, 1.727 - .012 * np.sin((b - .95) / (2 * np.pi - 1.9) * np.pi), head.middle + np.cos(b) * rz], 1)
        out.append(ribbon('gogglestrap', path, np.stack([np.sin(b), 0 * b, np.cos(b)], 1), .026, .004, HEAD, cell=PLAIN['black'], finish=GEAR, detail=.6, levels=(0, 1, 2)))
    return out


# Glass shines like eyes do.
EYES_LIKE = 6


def fire_helmet(tailor, *, cell=None):
    head = Head(tailor)
    cell = cell or PLAIN['yellow']
    ridge = lambda a: np.exp(-(((a + np.pi / 2) % np.pi - np.pi / 2) / .10) ** 2) + .7 * np.exp(-((a % np.pi - np.pi / 2) / .10) ** 2)
    out = [head.dome('dome', lambda a: np.full(len(a), 1.698), top=1.800, side=.034, front=.034, back=.040, belly=1.70, power=2.1, ridge=ridge, cell=cell, finish=GEAR, count=44)]
    a = np.arange(40) / 40 * 2 * np.pi
    back = .5 - .5 * np.cos(a)
    wide = .034 + .012 * np.exp(-(a - np.pi) ** 2 / .5) + .040 * back ** 3
    rx, rz = head.half + .034, np.where(np.cos(a) > 0, head.long + .034, head.long + .040)
    rows = []
    for out_, y in ((-.010, 1.706), (.0, 1.706), (.55, 1.700), (1, 1.688), (1.0, 1.683), (.5, 1.690), (-.05, 1.694)):
        r = np.maximum(out_, 0) * wide + np.minimum(out_, 0)
        rows.append(np.stack([np.sin(a) * (rx + r), y - .018 * back ** 3 * max(out_, 0) + .006 * (1 - back) ** 4 * max(out_, 0), head.middle + np.cos(a) * (rz + r)], 1))
    out.append(sheet('brim', np.array(rows), HEAD, closed=True, cell=cell, finish=GEAR, detail=1.))
    z = head.middle + head.long + .036
    axes = np.array([[1, 0, 0], [0, .93, -.37], [0, .37, .93]])
    out.append(block('shield', [0, 1.752, z + .004], axes, [.040, .044, .004], HEAD, edge=.003, cell=PLAIN['black'], finish=GEAR, detail=.8, levels=(0, 1, 2)))
    out.append(block('shieldtop', [0, 1.752, z + .009], axes, [.027, .030, .002], HEAD, edge=.002, cell=PLAIN['gold'], finish=GEAR, detail=.7, levels=(0, 1, 2)))
    for sign, side in ((1, 'L'), (-1, 'R')):
        out.append(head.strap('chinstrap' + side, [[sign * .080, 1.690, .046], [sign * .078, 1.635, .052], [sign * .062, 1.580, .060], [sign * .036, 1.548, .084], [sign * .001, 1.532, .096]]))
    return out


def peaked_cap(tailor, *, cell=None):
    head = Head(tailor)
    cell = cell or PLAIN['navy']
    a = np.arange(36) / 36 * 2 * np.pi
    front = .5 + .5 * np.cos(a)
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    base = np.stack([np.sin(a) * head.half, 0 * a, head.middle + np.cos(a) * head.long], 1)
    at = lambda lift, y: base + way * np.reshape(lift, (-1, 1)) + [0, 1, 0] * np.reshape(y, (-1, 1))
    low = 1.684 + .006 * front
    crown = 1.748 + .022 * front
    grid = [np.broadcast_to([0, 1.768, head.middle], (36, 3)), at(-.020, crown + .004 - .004 * front), at(.026, crown + .001), at(.036, crown - .006), at(.030, crown - .014), at(.013, low + .036),
            at(.012, low + .035), at(.013, low), at(.004, low - .001), at(.003, low + .02)]
    out = [outward(sheet('cap', np.array(grid), HEAD, closed=True, cell=cell, finish=GEAR, detail=1.1), np.array([0, 1.72, head.middle]))]
    b = np.linspace(-1.12, 1.12, 13)
    reach = .058 * np.cos(b / 1.12 * np.pi / 2) ** .7
    w = np.stack([np.sin(b), 0 * b, np.cos(b)], 1)
    edge = np.stack([np.sin(b) * (head.half + .013), 0 * b, head.middle + np.cos(b) * (head.long + .013)], 1)
    rows = [edge + [0, 1, 0] * np.reshape(np.full(13, 1.694), (-1, 1)) - w * .002]
    for f, y in ((.5, 1.686), (1, 1.668), (1, 1.664), (.5, 1.681), (0, 1.687)):
        rows.append(edge + np.stack([w[:, 0] * reach * f * .35, np.full(13, y), w[:, 2] * reach * f * 1.0 + reach * f * .1], 1))
    out.append(sheet('visor', np.array(rows), HEAD, cell=PLAIN['black'], finish=SHOES, detail=1.))
    out.append(block('badge', [0, 1.738, head.middle + head.long + .030], np.array([[1, 0, 0], [0, .9, .43], [0, -.43, .9]]), [.014, .017, .003], HEAD, edge=.003, cell=PLAIN['gold'], finish=GEAR, detail=.6, levels=(0, 1, 2)))
    return out


def tank(tailor, back_z=None):
    """A breathing set: bottle, frame and straps."""
    w = np.eye(17)[2] * .85 + np.eye(17)[1] * .15
    z = tailor.solid.cast(np.array([[0, 1.25, -.4]]), [0, 0, 1.], 0)[0, 2]
    lean = np.array([0, np.cos(.05), np.sin(.05)])
    middle = np.array([0, 1.20, z - .088])
    path = np.array([middle + lean * d for d in (-.235, -.222, -.195, .165, .200, .222, .232, .262)])
    r = np.array([.030, .052, .070, .070, .056, .030, .016, .015])
    out = [tube('bottle', path, r, w, sides=14, up=(1, 0, 0), cell=PLAIN['yellow'], finish=GEAR, detail=.8),
           block('frame', [0, 1.21, z - .012], np.eye(3), [.095, .185, .012], w, edge=.008, cell=PLAIN['black'], finish=GEAR, detail=.7, levels=(0, 1, 2))]
    for sign, side in ((1, 'L'), (-1, 'R')):
        a = np.linspace(-.65, np.pi - .30, 15)
        way = np.stack([0 * a, np.sin(a), np.cos(a)], 1)
        x = sign * np.interp(a, [-.65, .6, np.pi], [.105, .098, .085])
        path = tailor.solid.cast(np.stack([x, np.full(15, 1.30), 0 * a], 1) + way * .32, -way, .001)
        out.append(ribbon('harness' + side, path, way, .044, .010, tailor.follow(path), cell=PLAIN['web'], finish=GEAR, detail=.8))
    hose = [np.array([-.045, 1.40, z - .03]), [-.10, 1.435, -.02], [-.095, 1.36, .115], [-.06, 1.24, .150], [-.055, 1.16, .150]]
    hose = tailor.solid.push(np.array(hose), .022)
    from loft import bezier
    out.append(tube('hose', bezier(hose, 14), .009, tailor.follow(bezier(hose, 14)), sides=6, cell=PLAIN['rubber'], finish=GEAR, detail=.6, levels=(0, 1, 2)))
    return out


def backpack(tailor, *, cell=None, finish=SHOES):
    w = np.eye(17)[2] * .8 + np.eye(17)[1] * .2
    z = tailor.solid.cast(np.array([[0, 1.25, -.4]]), [0, 0, 1.], 0)[0, 2] - .026
    cell = cell or VEST
    return [block('pack', [0, 1.235, z - .060], np.eye(3), [.125, .165, .058], w, edge=.026, cell=cell, finish=finish, detail=.9),
            block('packpocket', [0, 1.170, z - .124], np.eye(3), [.095, .080, .018], w, edge=.012, cell=cell, finish=finish, detail=.7),
            block('packlid', [0, 1.385, z - .055], np.eye(3), [.108, .022, .050], w, edge=.016, cell=cell, finish=finish, detail=.7, levels=(0, 1, 2))]


def radio(tailor, *, x=.092, y=1.335):
    """A handset on the chest with its curly lead."""
    p = tailor.solid.cast(np.array([[x, y, .4]]), [0, 0, -1.], .014)[0]
    w = tailor.rigid(p)
    return [block('handset', p, np.eye(3), [.017, .026, .012], w, edge=.005, cell=PLAIN['black'], finish=GEAR, detail=.6, levels=(0, 1, 2))]


def pictures(canvas, dark):
    """The cells of CREWS: uniforms, vests, helmets, lettering, belts, packs."""
    import gear_art
    gear_art.pictures(canvas, dark)
