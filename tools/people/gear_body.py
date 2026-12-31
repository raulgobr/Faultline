"""Load on the trunk, seen from one metre: carriers for plates, belts, straps,
backpacks, pads. The plain versions in gear.py give the places."""
import numpy as np
from gear_kit import Frame, Geo, Kit, band, bolt, buckle, facing, fold, lathe, pipe, rbox, rect, slab, slider, _grid
from gear_parts import holster, on_trunk, pouch
from piece import CLOSE, Shape, unit

ONE = np.eye(17)


class Hoop:
    """A stiff ring around the clothes: belts and the sides of a carrier."""

    def __init__(self, tailor, y, high, count=44):
        self.y, self.high, self.count = y, high, count
        a = np.arange(count) / count * 2 * np.pi
        way = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
        rows = []
        for dy in (high / 2, 0, -high / 2):
            p = tailor.solid.cast(np.stack([0 * a, np.full(count, y + dy), 0 * a], -1) + way * .34, -way, 0)
            r = np.linalg.norm(p[:, [0, 2]], axis=1)
            near = np.median([np.roll(r, k) for k in range(-6, 7)], axis=0)
            wide = np.clip(np.maximum(r, (np.roll(r, 5) + np.roll(r, -5)) / 2), near - .01, near + .01)
            rows.append((np.roll(wide, 1) + 2 * wide + np.roll(wide, -1)) / 4)
        self.r = np.array(rows)

    def radius(self, turn, dy=0.):
        k = np.asarray(turn, float) / (2 * np.pi) * self.count
        i = np.floor(k).astype(int)
        f = k - i
        at = self.r[:, i % self.count] * (1 - f) + self.r[:, (i + 1) % self.count] * f
        up = np.clip(np.asarray(dy, float) / self.high * 2, -1, 1)
        return np.where(up > 0, at[1] + (at[0] - at[1]) * up, at[1] - (at[2] - at[1]) * up)

    def points(self, turn, dy=0., lift=0.):
        turn = np.asarray(turn, float)
        r = self.radius(turn, dy) + lift
        return np.stack([np.sin(turn) * r, np.broadcast_to(self.y + np.asarray(dy, float), r.shape), np.cos(turn) * r], -1)

    def at(self, degrees, dy=0., lift=0.):
        """A frame that looks away from the ring."""
        a = np.radians(degrees)
        p, q = self.points(np.array([a - .06, a + .06]), dy, lift)
        across = unit(q - p)
        return Frame(self.points(np.array([a]), dy, lift)[0], np.stack([across, [0, 1, 0], np.cross(across, [0, 1, 0])]))

    def belt(self, thick=.005, lift=0., high=None, bevel=.0016, start=None, end=None):
        """The ring itself, or a part of it between two angles in degrees."""
        high = high or self.high
        closed = start is None
        turn = np.arange(self.count) / self.count * 2 * np.pi if closed else np.radians(np.linspace(start, end, max(3, int(abs(end - start) / 5) + 1)))
        rows = [self.points(turn, d, lift + k) for d, k in ((high / 2, -.002), (high / 2 - bevel, thick), (-high / 2 + bevel, thick), (-high / 2, -.002))]
        geo = _grid(np.array(rows), closed=closed, rows=np.tile(np.arange(len(turn)), 4))
        far = np.arange(len(turn)) * 2 * np.pi / self.count * .15
        geo.strip = np.stack([np.tile(far, 4), np.repeat([0, .06, .94, 1], len(turn))], 1)
        return geo


class Panel:
    """One padded bag of a plate carrier, on the curve of a gear.Plate."""

    def __init__(self, plate, *, half=.135, top=1.365, bottom=1.07, neck=.62, thick=None):
        self.plate, self.half, self.top, self.bottom, self.neck, self.thick = plate, half, top, bottom, neck, thick or plate.thick + .002

    def width(self, y):
        b, t = self.bottom, self.top
        return self.half * np.interp(y, [b, b + .012, b + .030, t - .125, t - .060, t - .015, t], [.90, .975, 1, 1, .76, self.neck + .02, self.neck - .03])

    def at(self, x, y, lift=0.):
        p = self.plate
        return np.stack(np.broadcast_arrays(np.asarray(x, float) * p.sign, y, p.surface(np.asarray(x, float) * p.sign, np.asarray(y, float)) + (self.thick + lift) * p.sign), -1)

    def frame(self, x, y, lift=0.):
        """x counts to the left of whoever looks at the panel is right: + is x of the panel."""
        place, axes = self.plate.on(x * self.plate.sign, y, self.thick - self.plate.thick + lift)
        return Frame(place, axes)

    def bag(self, rows=9):
        plate, sign, solid = self.plate, self.plate.sign, self.plate.tailor.solid
        col = np.array([(-1, 0), (-1, .62), (-.95, 1), (-.48, 1), (0, 1), (.48, 1), (.95, 1), (1, .62), (1, 0)])
        v = np.array([(0, 0), (0, .62), (.040, 1)] + [(k, 1) for k in np.linspace(.17, .42, rows - 6)] + [(.96, 1), (1, .62), (1, 0)])
        y = self.top - (self.top - self.bottom) * v[:, 0]
        x = col[None, :, 0] * self.width(np.clip(y, self.bottom, self.top))[:, None] * sign
        lift = np.minimum(col[None, :, 1], v[:, None, 1])
        yy = np.broadcast_to(y[:, None], x.shape)
        z = plate.surface(x, yy)
        base = solid.cast(np.stack([x, yy, np.full(x.shape, .36 * sign)], -1), [0, 0, -sign], 0)[..., 2]
        high = z + self.thick * sign
        low = base - .005 * sign
        z = np.where(lift <= 0, low, low + (high - low) * lift)
        return _grid(np.stack([x, yy, z], -1))

    def rim(self, count=11):
        """Piping along the edge."""
        y = np.concatenate([[self.bottom + .002], np.linspace(self.bottom + .02, self.top - .125, 4), [self.top - .06, self.top - .012]])
        w = self.width(y) * .975
        side = np.stack([w, y], 1)
        across = np.linspace(-1, 1, 7)[1:-1]
        ring = np.concatenate([side, np.stack([-across * w[-1], np.full(5, self.top - .004)], 1), side[::-1] * [-1, 1], np.stack([across * w[0], np.full(5, self.bottom + .001)], 1)])
        path = self.at(ring[:, 0], ring[:, 1], -.0045)
        path = np.concatenate([path, path[:1]])
        return pipe(path, .0030, 3, ends=False)

    def molle(self, y, pitch=.038, high=.025, inset=.012, start=-1., end=1.):
        """One row of webbing, sewn down every few centimetres."""
        w = float(self.width(np.array(y))) - inset
        a, b = w * start, w * end
        n = max(1, int(round((b - a) / pitch)))
        x = np.linspace(a, b, n * 2 + 1)
        lift = np.where(np.arange(len(x)) % 2, .0020, .0002)
        path = self.at(x, np.full(len(x), y), lift - .0002)
        return band(path, [0, 0, self.plate.sign], high, .0017)


def over_shoulder(tailor, x, lift, *, a=(-.02, np.pi + .02), count=17, wide=None, solid=None):
    """A path over the shoulder from front to back. x: one or (front, top, back)."""
    turn = np.linspace(*a, count)
    way = np.stack([0 * turn, np.sin(turn), np.cos(turn)], 1)
    side = np.interp(turn, [0, np.pi / 2, np.pi], x) if np.ndim(x) else np.full(count, x)
    return (solid or tailor.solid).cast(np.stack([side, np.full(count, 1.335), 0 * turn], 1) + way * .30, -way, lift), way


def carrier(tailor, front, back, looks, *, load='rifle', name='carrier', rows_front=(1.20, 1.238, 1.276, 1.314), rows_back=(1.10, 1.138, 1.176, 1.214, 1.252, 1.290), belly=None):
    """The whole carrier: bags, webbing, shoulder straps, sides."""
    kit = Kit(name, front.weights, looks, CLOSE)
    f, b = Panel(front), Panel(back, top=1.375)
    for panel, rows in ((f, rows_front), (b, rows_back)):
        kit.add('carrier', panel.bag()).add('web', panel.rim())
        for y in rows:
            kit.add('web', panel.molle(y))
    for sign in (1, -1):
        path, way = over_shoulder(tailor, sign * .098, .001, count=13)
        kit.add('carrier', band(path[1:-1], way[1:-1], np.interp(np.arange(11), [0, 2, 8, 10], [.044, .060, .060, .044]), np.interp(np.arange(11), [0, 1, 9, 10], [.006, .0125, .0125, .006]), bevel=.0045), weights=on_trunk(tailor)(path[1:-1]))
        kit.add('web', band(path + way * .0125, way, .038, .0022, ends=False), weights=on_trunk(tailor)(path))
        k = 1
        at = facing(path[k] + way[k] * .0155, way[k])
        w = on_trunk(tailor)(path[k][None])[0]
        kit.add('polymer', slider(.046, .024, .0042), at, weights=w)
        kit.add('web', fold([(.004, .010), (.007, -.012), (.004, -.040), (.005, -.052)], .036, .002), at, weights=w)
        kit.add('polymer', bolt(.0045, .002, 8), facing(path[9] + way[9] * .016, way[9]), weights=on_trunk(tailor)(path[9][None])[0])
    # The handle to drag somebody by.
    h = b.frame(0, 1.345, .001)
    kit.add('web', pipe([(-.045, 0, 0), (-.040, .010, .012), (0, .016, .020), (.040, .010, .012), (.045, 0, 0)], .0052, 5, ends=False), h)
    for x in (-.045, .045):
        kit.add('web', rbox(.022, .030, .003, .001, skip='z').moved(x, -.008, .001), h)
    return kit, f, b


def sides(kit, tailor, hoop):
    """The wide band that joins front and back, with its own webbing."""
    for s in (1, -1):
        turn = np.radians(np.linspace(34, 152, 15)) * s
        wall = hoop.points(turn, 0, 0)
        kit.add('carrier', band(wall, wall * [1, 0, 1], hoop.high, .012, bevel=.005, ends=False), weights=on_trunk(tailor)(wall))
        for dy in (.028, -.022):
            turn = np.radians(np.linspace(52, 138, 13)) * s
            lift = np.where(np.arange(13) % 2, .0140, .0122)
            path = hoop.points(turn, dy, lift)
            kit.add('web', band(path, path * [1, 0, 1], .024, .0017), weights=on_trunk(tailor)(path))
        # Where it closes on the front bag.
        at = hoop.at(44 * s, 0, .012)
        w = on_trunk(tailor)(at.at)[0]
        kit.add('polymer', rbox(.010, .095, .006, .002, skip='z').moved(z=.003), at, weights=w)
        for y in (-.034, 0, .034):
            kit.add('web', rbox(.034, .010, .003, .001, skip='z').moved(-.012 * s, y, .004), at, weights=w)
    return kit


def cobra(kit, frame, *, high=.044):
    """The buckle of a load belt: a metal plate with two spring clips."""
    kit.add('dark', slab(rect(.052, high * .92, .005), .0060, .0014), frame)
    for s in (-1, 1):
        kit.add('steel', rbox(.013, high * .66, .0040, .0012, skip='z').moved(s * .017, 0, .0070), frame)
        kit.add('dark', rbox(.004, high * .30, .0034, .001, skip='z').moved(s * .017, 0, .0092), frame)
        kit.add('dark', rbox(.007, high * 1.02, .0070, .0020, skip='z').moved(s * .034, 0, .0030), frame)
    kit.add('dark', rbox(.013, high * .30, .0020, .0006, skip='z').moved(0, 0, .0068), frame)
    return kit


def load_belt(tailor, looks, *, y, name='beltclose', high=.046, cloth='web', plate='cobra', keepers=(24, -24, 150, -150), thick=.0055):
    """A belt around the hips. Returns the kit and the ring to hang things on."""
    w = ONE[0]
    kit = Kit(name, w, looks, CLOSE)
    hoop = Hoop(tailor, y, high)
    kit.add(cloth, hoop.belt(thick, .003))
    if plate == 'cobra':
        cobra(kit, hoop.at(0, 0, .003 + thick), high=high)
    else:
        # A plain frame buckle in polished metal.
        f = hoop.at(0, 0, .003 + thick)
        for s in (-1, 1):
            kit.add(plate, rbox(.052, .006, .005, .0018, skip='z').moved(0, s * high * .50, .003), f)
            kit.add(plate, rbox(.006, high * 1.12, .005, .0018, skip='z').moved(s * .026, 0, .003), f)
        kit.add(plate, rbox(.046, high * .86, .0025, .0010, skip='z').moved(0, 0, .0015), f)
    for turn in keepers:
        f = hoop.at(turn, 0, .003 + thick)
        kit.add(cloth, rbox(.020, high + .012, .0030, .0010, skip='z').moved(0, 0, .0014), f)
        kit.add('steel', bolt(.0040, .0016, 6), f.moved(0, high * .10, .0028))
    return kit, hoop


def thigh_rig(kit, tailor, side, *, y=.80, looks=None, shell='polymer'):
    """A holster on a panel at the thigh, held by two straps around the leg."""
    leg = 14 if side < 0 else 11
    half = next(p for p in tailor.leg_pieces if p.name.endswith('R' if side < 0 else 'L'))
    shape = Shape(half.points, half.tris)
    w = ONE[leg] * .88 + ONE[0] * .12
    hip = tailor.joints[leg]
    knee = tailor.joints[leg + 1]

    def ring(yy, lift, count=13, start=0., end=2 * np.pi):
        a = np.linspace(start, end, count)
        way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        mid = hip + (knee - hip) * ((hip[1] - yy) / (hip[1] - knee[1]))
        return shape.cast(np.array([mid[0], yy, mid[2]]) + way * .20, -way, lift), way
    for yy in (y + .035, y - .055):
        path, way = ring(yy, .0015)
        kit.add('web', band(path, way, .030, .0028, ends=False), weights=w)
        p, v = ring(yy, .004, 2, side * .95, side * .96)
        kit.add('polymer', buckle(.034, .036, .0065).turned(2, np.pi / 2), facing(p[0], v[0]), weights=w)
    p, v = ring(y, .006, 2, side * np.pi / 2, side * np.pi / 2 + .001)
    f = facing(p[0], v[0] * [1, 0, 1])
    kit.add('nylon', slab([(-.052, -.075), (.052, -.075), (.060, -.03), (.056, .070), (.030, .105), (-.030, .105), (-.056, .070), (-.060, -.03)], .0060, .0020), f, weights=w)
    kit.weights, own = w, kit.weights
    holster(kit, f.moved(0, .004, .006), shell=shell)
    kit.weights = own
    # The strap that hangs from the belt.
    top = tailor.solid.cast(np.array([[side * .34, .945, p[0][2]]]), [-side, 0, 0.], .006)[0]
    line = np.array([top, (top * .6 + p[0] * .4) + [side * .008, .02, 0], p[0] + [side * .004, .100, 0]])
    share = np.array([ONE[0], ONE[0] * .6 + ONE[leg] * .4, w])
    kit.add('web', band(line, [side, 0, 0], .042, .003), weights=share)
    return kit


def knee_pads(tailor, looks, *, name='kneeclose', shell='polymer', y0=-.012):
    """A hard cap on a soft pad with two straps behind the knee."""
    kit = Kit(name, ONE[12], looks, CLOSE)
    for sign, side, leg in ((1, 'L', 12), (-1, 'R', 15)):
        half = next(p for p in tailor.leg_pieces if p.name.endswith('.' + side))
        shape = Shape(half.points, half.tris)
        knee = tailor.joints[leg]
        w = ONE[leg] * .6 + ONE[leg - 1] * .4
        mid = np.array([knee[0], 0, knee[2] - .01])

        def lay(turn, y, lift):
            turn, y, lift = np.broadcast_arrays(np.asarray(turn, float), y, lift)
            way = np.stack([np.sin(turn), 0 * turn, np.cos(turn)], -1)
            return shape.cast(mid + [0, 1, 0] * y[..., None] + way * .2, -way, 0) + way * lift[..., None], way
        # The pad.
        v = np.array([0, .10, .32, .68, .90, 1])
        u = np.array([-1, -.86, -.45, 0, .45, .86, 1])
        yy = knee[1] + y0 + .092 - v * .184
        round_ = np.interp(v, [0, .14, .5, .86, 1], [.66, .96, 1, .92, .60])
        rim = np.minimum(np.interp(np.abs(u), [0, .86, 1], [1, 1, -.25])[None], np.interp(v, [0, .10, .90, 1], [-.25, 1, 1, -.25])[:, None])
        bump = .003 * np.cos(u * np.pi / 2)[None] ** 2
        grid, _ = lay(u[None] * 1.12 * round_[:, None], yy[:, None], rim * (.013 + bump))
        kit.add('nylon', _grid(grid), weights=w)
        # The cap over it, with a ridge and a grooved edge.
        yy = knee[1] + y0 + .064 - v * .124
        round_ = np.interp(v, [0, .12, .5, .88, 1], [.56, .90, 1, .86, .50])
        rim = np.minimum(np.interp(np.abs(u), [0, .86, 1], [1, 1, 0])[None], np.interp(v, [0, .10, .90, 1], [0, 1, 1, 0])[:, None])
        grid, _ = lay(u[None] * .80 * round_[:, None], yy[:, None], .014 + rim * (.0085 + .0045 * np.exp(-(u / .22) ** 2))[None])
        kit.add(shell, _grid(grid), weights=w)
        for dy in (-.004,):
            for s in (-1, 1):
                p, way = lay(np.array([s * .60, s * .66]), knee[1] + y0 + dy, .020)
                kit.add('steel', bolt(.0038, .002, 6), facing(p[0], way[0]), weights=w)
        for dy in (.046, -.052):
            turn = np.linspace(.92, 2 * np.pi - .92, 9)
            p, way = lay(turn, knee[1] + y0 + dy, .0015)
            kit.add('web', band(p, way, .026, .0026), weights=w)
            p, way = lay(np.array([sign * 1.45, sign * 1.5]), knee[1] + y0 + dy, .004)
            kit.add('polymer', slider(.034, .022, .0036).turned(2, np.pi / 2), facing(p[0], way[0]), weights=w)
    return kit


def backpack(tailor, looks, *, name='packclose', roll=True, aerial=False, lift=.026):
    """A patrol pack: bag, lid, pockets, straps with buckles, a sleeping mat."""
    w = ONE[2] * .8 + ONE[1] * .2
    z = tailor.solid.cast(np.array([[0, 1.25, -.4]]), [0, 0, 1.], 0)[0, 2] - lift
    kit = Kit(name, w, looks, CLOSE)
    f = Frame([0, 1.235, z - .002], np.array([[-1, 0, 0], [0, 1, 0], [0, 0, -1.]]))
    kit.add('nylon', rbox(.250, .325, .112, .030, grid=(2, 2), bulge=.012, skip='z', round_=2).moved(z=.056), f)
    # Two pockets on the outside, one above the other, and one on each side.
    pouch(kit, f.moved(0, -.072, .118), .192, .150, .038, flap=.34, close=None, edge=.012, tab=False)
    pouch(kit, f.moved(0, .066, .118), .170, .088, .022, flap=.0, close=None, edge=.010)
    zipper(kit, f.moved(0, .094, .1405), .150)
    for s in (-1, 1):
        side = Frame(f(Geo([[s * .127, -.050, .056]], [[0, 0, 0]])).points[0], np.array([[0, 0, s], [0, 1, 0], [-s, 0, 0]], float))
        pouch(kit, side, .088, .190, .040, flap=.30, close='buckle', edge=.012)
        for x in (.062 * s,):
            # Straps from the lid down to the front pocket.
            kit.add('web', fold([(.030, .188), (.070, .190), (.118, .168), (.128, .118), (.146, .060), (.158, .012), (.159, -.020)], .024, .0022), f.moved(x))
            kit.add('polymer', buckle(.034, .040, .0070), f.moved(x, -.030, .1575))
            kit.add('web', fold([(.158, -.046), (.1585, -.070), (.156, -.110)], .024, .0020), f.moved(x))
        for y in (.120, -.128):
            path = [(s * .096, y, .121), (s * .126, y, .110), (s * .137, y, .080), (s * .137, y, .030), (s * .128, y, .004)]
            kit.add('web', band(path, [(s * .3, 0, 1), (s, 0, 1), (s, 0, .2), (s, 0, 0), (s, 0, 0)], .020, .0020), f)
            kit.add('polymer', slider(.028, .020, .0034).turned(2, np.pi / 2), Frame(f(Geo([[s * .1395, y, .062]], [[0, 0, 0]])).points[0], np.array([[0, 0, s], [0, 1, 0], [-s, 0, 0]], float)))
    # The lid with its cord lock and the handle.
    kit.add('nylon', rbox(.232, .046, .118, .020, round_=2).moved(0, .164, .056), f)
    zipper(kit, f.moved(0, .160, .1150), .180)
    kit.add('web', pipe([(-.040, .180, .010), (-.034, .204, .004), (0, .212, .002), (.034, .204, .004), (.040, .180, .010)], .0060, 6), f)
    for k, y in enumerate((-.100, -.062)):
        kit.add('web', band([(x, y, .1590 + (.0018 if n % 2 else 0)) for n, x in enumerate(np.linspace(-.082, .082, 9))], [0, 0, 1], .022, .0016), f)
    if roll:
        mat = lathe([(0, -.170), (.056, -.170), (.0635, -.160), (.0610, -.095), (.0650, 0), (.0610, .095), (.0635, .160), (.056, .170), (0, .170)], 12).turned(1, np.pi / 2)
        at = f.moved(0, -.226, .064)
        kit.add('mat', mat, at)
        for s in (-1, 1):
            a = np.linspace(0, 2 * np.pi, 13)
            ring = np.stack([np.full(13, s * .095), np.sin(a) * .0640, np.cos(a) * .0640], 1)
            kit.add('web', band(ring, ring * [0, 1, 1], .024, .0030, ends=False), at)
            kit.add('polymer', buckle(.032, .036, .0062), at.moved(s * .095, .008, .0665))
            # The end shows how it is rolled up.
            t = np.linspace(.9, 5.4 * np.pi, 21)
            spiral = np.stack([np.full(21, s * .1712), np.sin(t) * (.006 + .0140 * t / np.pi * .60), np.cos(t) * (.006 + .0140 * t / np.pi * .60)], 1)
            kit.add('web', pipe(spiral, .0022, 3, ends=False), at)
    if aerial:
        base = f.moved(.088, .185, .030)
        up = Frame(base.at, np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float))
        kit.add('dark', lathe([(.012, -.010), (.012, .016), (.008, .024), (.0065, .060), (.0042, .066)], 8), up)
        kit.add('dark', pipe([(0, 0, .060), (.004, .004, .22), (.012, .014, .40), (.026, .034, .58), (.044, .064, .74)], [.0030, .0026, .0022, .0018, .0014], 5), up)
    return kit


def zipper(kit, frame, wide):
    """A zip with its slider and pull tab."""
    kit.add('web', rbox(wide, .013, .0016, .0005, skip='z').moved(z=.0004), frame)
    kit.add('dark', rbox(wide * .98, .0038, .0024, .0008, skip='z').moved(z=.0012), frame)
    kit.add('steel', rbox(.007, .009, .004, .0012, skip='z').moved(wide * .36, 0, .0030), frame)
    kit.add('web', fold([(.0050, -.002), (.0060, -.014), (.0040, -.030)], .007, .0020), frame.moved(wide * .36))
    return kit


def pack_straps(kit, tailor, *, x=(.122, .108, .092), low=1.165):
    """Shoulder straps of the pack: over the shoulder, below the arm, back again."""
    for sign in (1, -1):
        path, way = over_shoulder(tailor, [sign * v for v in x], .015, a=(-.05, np.pi - .30), count=10)
        kit.add('carrier', band(path, way, .046, .0090, bevel=.003), weights=on_trunk(tailor)(path))
        kit.add('web', band(path[1:-1] + way[1:-1] * .0088, way[1:-1], .024, .0018), weights=on_trunk(tailor)(path[1:-1]))
        turn = np.linspace(.62, 2.55, 8)
        y = np.interp(turn, [.62, 1.4, 2.55], [1.292, 1.215, low - .03])
        out = np.stack([np.sin(turn) * sign, 0 * turn, np.cos(turn)], 1)
        lift = np.interp(turn, [.62, .9, 1.3, 2.2, 2.55], [.020, .012, .018, .018, .024])
        side = tailor.armless.cast(np.stack([0 * turn, y, 0 * turn], 1) + out * .36, -out, 0) + out * lift[:, None]
        side = np.concatenate([path[:1] + way[:1] * .004, side])
        out = np.concatenate([way[:1], out])
        kit.add('web', band(side, out, .024, .0022), weights=on_trunk(tailor)(side))
        kit.add('polymer', slider(.036, .026, .0044), facing(side[1] + out[1] * .002, out[1]), weights=on_trunk(tailor)(side[1:2])[0])
    return kit


def shoulder_pads(tailor, looks, *, name='shoulderclose', shell='nylon'):
    """Three overlapping plates on every shoulder, held by a strap around the arm."""
    kit = Kit(name, ONE[5], looks, CLOSE)
    for sign, arm in ((1, 5), (-1, 8)):
        j = tailor.joints
        a, b = j[arm], j[arm + 1]
        way = unit(b - a)
        ahead = np.array([0, 0, 1.])
        out = unit(np.cross(ahead, way) * -sign)
        out = out if out[0] * sign > 0 else -out
        for k, (start, end, lift, half) in enumerate(((.02, .30, .020, 1.02), (.24, .50, .015, 1.00), (.45, .68, .010, .88))):
            t = np.linspace(start, end, 5)
            turn = np.linspace(-half, half, 7) * (1 if k else .92)
            edge = np.minimum(np.interp(np.abs(turn) / np.abs(turn).max(), [0, .86, 1], [1, 1, 0])[None], np.interp(np.arange(5), [0, 1, 3, 4], [.0, 1, 1, .0])[:, None])
            side = out[None] * np.cos(turn)[:, None] + ahead[None] * np.sin(turn)[:, None]
            lead = np.array([0, .05, 0])
            p = (a + way * (t * np.linalg.norm(b - a))[:, None])[:, None] + side[None] * .19 + lead * (k == 0) * (1 - np.arange(5) / 4)[:, None, None]
            hit = tailor.shape.cast(p, -np.broadcast_to(side[None], p.shape), 0)
            grid = hit + side[None] * (.002 + edge * lift)[..., None]
            geo = _grid(grid, flip=sign < 0)
            q = geo.points[geo.tris]
            if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) @ out).sum() < 0:
                geo.tris = geo.tris[:, ::-1].copy()
            w = ONE[arm] * (.62, .85, 1)[k] + ONE[2] * (.38, .15, 0)[k]
            kit.add(shell, geo, weights=w)
            rim = np.concatenate([grid[1:-1, 1], grid[-2, 2:-1], grid[1:-1, -2][::-1]]) + side[0] * 0
            kit.add('web', pipe(rim, .0020, 3), weights=w)
        t = .56
        turn = np.linspace(0, 2 * np.pi, 11)
        side = out[None] * np.cos(turn)[:, None] + ahead[None] * np.sin(turn)[:, None]
        middle = a + way * t * np.linalg.norm(b - a)
        wide = np.linalg.norm(tailor.shape.cast(middle + side * .12, -side, .0015) - middle, axis=1)
        # Towards the trunk a ray would start inside the chest and lay the strap
        # through it. That half takes the shape of the outer one, mirrored.
        wide[3:8] = wide[[2, 1, 0, 9, 8]]
        kit.add('web', band(middle + side * wide[:, None], side, .024, .0024, ends=False), weights=ONE[arm])
    return kit
