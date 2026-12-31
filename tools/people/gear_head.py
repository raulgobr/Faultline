"""What uniforms wear on their heads, seen from one metre."""
import numpy as np
from anatomy import ramp
from gear import Head, heights
from gear_kit import Frame, Geo, Kit, band, bolt, buckle, facing, fold, join, lathe, pipe, rbox, rect, slab, slider, torus, _grid
from gear_parts import shield
from piece import CLOSE, unit

HEAD = np.eye(17)[4]


class Shell:
    """The surface of a helmet: a is the turn from the front over the left ear,
    v runs from 0 at the crown to 1 at the rim."""

    def __init__(self, head, rim, *, top=1.778, side=.030, front=.026, back=.030, belly=1.68, power=2.4, flare=0., ridge=None):
        self.head, self.rim, self.top, self.side, self.front, self.back = head, rim, top, side, front, back
        self.belly, self.power, self.flare, self.ridge = belly, power, flare, ridge

    def point(self, a, v):
        a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float))
        head = self.head
        low = np.reshape(self.rim(a.ravel()), a.shape)
        y = self.top - (self.top - low) * np.maximum(1 - np.cos(v * np.pi / 2), 0) ** .92
        up = (y - self.belly) / (self.top - self.belly)
        r = np.maximum(1 - np.clip(up, 0, 1) ** self.power, 0) ** (1 / self.power) + self.flare * np.clip((self.belly - y) / .1, 0, 1)
        if self.ridge is not None:
            r = r * (1 + self.ridge(a) * ramp(v, .05, .5) * .1)
            y = y + self.ridge(a) * .010 * (1 - v)
        rz = np.where(np.cos(a) > 0, head.long + self.front, head.long + self.back)
        return np.stack([np.sin(a) * (head.half + self.side) * r, y, head.middle + np.cos(a) * rz * r], -1)

    def at(self, a, v, lift=0.):
        """Points at a distance over the surface, and where it faces there."""
        a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float))
        da = self.point(a + .01, v) - self.point(a - .01, v)
        dv = self.point(a, np.minimum(v + .01, 1.02)) - self.point(a, np.maximum(v - .01, .02))
        n = unit(np.cross(dv, da))
        n = np.where((n * (self.point(a, v) - [0, 1.67, self.head.middle])).sum(-1, keepdims=True) < 0, -n, n)
        return self.point(a, v) + n * np.asarray(lift, float)[..., None] if np.ndim(lift) else self.point(a, v) + n * lift, n

    def level(self, a, y):
        """v of a height at every turn."""
        a = np.atleast_1d(np.asarray(a, float))
        v = np.linspace(0, 1, 60)
        table = self.point(a[:, None], v[None])[..., 1]
        return np.array([np.interp(-y, -row, v) for row in table])

    def frame(self, a, y, lift=0.):
        p, n = self.at(np.array([a]), self.level(a, y), lift)
        return facing(p[0], n[0])

    def skin(self, rows=11, count=40, lift=0., v0=0., v1=1.):
        a = np.arange(count) / count * 2 * np.pi
        v = np.linspace(v0, v1, rows)
        p, _ = self.at(a[None], np.maximum(v, .002)[:, None], lift)
        return _grid(p, closed=True)

    def edge(self, count=40, r=.0036, inner=.010, deep=.020):
        """Rubber along the rim, and the inside as far as anybody can look."""
        a = np.arange(count + 1) / count * 2 * np.pi
        p, _ = self.at(a, 1.)
        way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
        trim = pipe(p - way * r * .4, r, 3, ends=False)
        inside = _grid(np.array([p - way * r, p - way * inner + [0, .002, 0], p - way * (inner + .006) + [0, deep, 0]])[:, :-1], closed=True)
        return trim, inside


def strap_to_chin(kit, tailor, *, y=1.660, back=True, cup=True, material='web'):
    """Four straps that meet below the ears, a buckle and a cup for the chin."""
    bare = tailor.bare

    def lay(points, width=.016, lift=.0035, thick=.0022):
        from loft import bezier
        path = bare.onto(bezier(np.array(points, float), 7), lift)
        _, out = bare.distance(path)
        kit.add(material, band(path, out, width, thick))
        return path, out
    for s in (1, -1):
        joint = [s * .076, 1.602, .034]
        lay([[s * .083, y, .062], [s * .080, 1.632, .052], joint])
        if back:
            lay([joint, [s * .080, 1.628, .002], [s * .078, y - .006, -.030]])
        path, out = lay([joint, [s * .066, 1.572, .056], [s * .044, 1.545, .080], [s * .022, 1.530, .094]])
        kit.add('polymer', slider(.026, .017, .0030).turned(2, s * .55), facing(bare.onto(np.array([joint]), .0062)[0], [s, 0, .12]))
        if s > 0:
            kit.add('polymer', buckle(.024, .032, .0060).turned(2, 2.35), facing(path[3] + out[3] * .003, out[3]))
        else:
            kit.add('polymer', slider(.022, .016, .0030).turned(2, -2.35), facing(path[3] + out[3] * .003, out[3]))
    if cup:
        a = np.linspace(-1, 1, 7)
        rows = []
        for k, (yy, lift) in enumerate(((1.545, .001), (1.542, .0058), (1.533, .0070), (1.522, .0062), (1.517, .001))):
            p = bare.onto(np.stack([a * .034, np.full(7, yy) + .006 * a ** 2, .108 - .026 * a ** 2], 1), .003)
            _, n = bare.distance(p)
            rows.append(p + n * lift * np.interp(np.abs(a), [0, .8, 1], [1, 1, .2])[:, None])
        kit.add('nylon', _grid(np.array(rows)))
    return kit


def side_rail(kit, shell, s, *, y=1.686):
    """A rail with slots along the side of a helmet."""
    f = shell.frame(s * np.pi / 2, y, .001)
    kit.add('polymer', slab([(-.052, -.010), (.050, -.012), (.056, -.002), (.046, .011), (-.044, .012), (-.056, .004)], .0065, .0016), f)
    for x in (-.030, -.012, .006, .024):
        kit.add('polymer', rbox(.0040, .0190, .0034, .0010, skip='z').moved(x + .009, 0, .0070), f)
    for x in (-.046, .044):
        kit.add('steel', bolt(.0036, .0018, 6), f.moved(x, 0, .0064))


def night_mount(kit, shell, *, arm=True):
    """The plate in front that carries night-vision goggles."""
    f = shell.frame(0., 1.728, .0005)
    kit.add('polymer', slab([(-.024, -.022), (.024, -.022), (.028, -.012), (.022, .016), (.010, .024), (-.010, .024), (-.022, .016), (-.028, -.012)], .0052, .0014), f)
    kit.add('dark', slab([(-.013, -.016), (.013, -.016), (.013, .010), (-.013, .010)], .0040, .0008).moved(0, 0, .0050), f)
    for x, y in ((-.019, -.014), (.019, -.014), (0, .017)):
        kit.add('steel', bolt(.0036, .0018, 6), f.moved(x, y, .0050))
    if arm:
        kit.add('dark', rbox(.020, .020, .014, .003, skip='z').moved(0, -.002, .0150), f)
        kit.add('dark', lathe([(0, -.015), (.0060, -.015), (.0060, .015), (0, .015)], 8).turned(1, np.pi / 2).moved(0, .010, .0200), f)
        kit.add('dark', rbox(.016, .034, .008, .002, skip='').turned(0, -.35).moved(0, .026, .0230), f)
        kit.add('steel', bolt(.0045, .0022, 6), f.moved(0, -.003, .0216))


def headset(kit, tailor, shell, *, mic=True):
    """Ear cups below the helmet and a microphone in front of the mouth."""
    for s in (1, -1):
        f = Frame([s * .082, 1.640, .006], np.array([[0, 0, -s], [0, 1, 0], [s, 0, 0]], float))
        cup = lathe([(.030, 0), (.0335, .004), (.0335, .013), (.0290, .020), (.0200, .023), (0, .023)], 12)
        kit.add('nylon', cup.sized(.86, 1.06, 1), f)
        kit.add('rubber', torus(.0300, .0062, 12, 5).sized(.86, 1.06, 1), f)
        kit.add('polymer', rbox(.012, .050, .008, .002).moved(0, .042, .014), f)
        kit.add('dark', rbox(.022, .013, .0030, .0010, skip='z').moved(0, -.002, .0232), f)
        if mic and s > 0:
            kit.add('rubber', pipe([(-.020, -.022, .014), (-.044, -.044, .012), (-.066, -.060, .000), (-.082, -.066, -.022)], .0022, 5), f)
            kit.add('rubber', rbox(.018, .012, .010, .004).moved(-.088, -.068, -.030), f)


def elastic(kit, shell, y0, y1, *, material='web', count=32, lift=.0030):
    a = np.arange(count) / count * 2 * np.pi
    rows = []
    for y, h in ((y1, -.001), (y1 - .001, lift), (y0 + .001, lift), (y0, -.001)):
        p, _ = shell.at(a, shell.level(a, y), h)
        rows.append(p)
    kit.add(material, _grid(np.array(rows), closed=True))
    for turn in np.radians([30, 62, 118, 150, -30, -62, -118, -150]):
        kit.add(material, rbox(.0032, (y1 - y0) * .92, .0018, .0006, skip='z'), shell.frame(turn, (y0 + y1) / 2, lift + .0006))


def combat(tailor, looks, *, visor=False, cups=False, light=True, cover='cover', name='helmclose'):
    head = Head(tailor)
    shell = Shell(head, heights(1.692, 1.688, 1.655, 1.622, 1.606), flare=.05)
    kit = Kit(name, HEAD, looks, CLOSE)
    kit.add(cover, shell.skin(9, 32))
    trim, inside = shell.edge(32)
    kit.add('rubber', trim).add('dark', inside)
    # Seams of the cover run over the crown, slits hold leaves.
    for turn in (np.radians(38), np.radians(-38), np.radians(142), np.radians(-142)):
        v = np.linspace(.12, .96, 7)
        p, n = shell.at(np.full(7, turn), v, -.0004)
        kit.add(cover, band(p, n, .007, .0016, ends=False))
    elastic(kit, shell, 1.695, 1.717)
    for s in (1, -1):
        side_rail(kit, shell, s)
        # A field of hook tape for badges and lights.
        kit.add('nylon', slab(rect(.050, .030, .004), .0020, .0006), shell.frame(s * 1.25, 1.742, .0002))
    night_mount(kit, shell, arm=not visor)
    if light:
        f = shell.frame(np.pi - .35, 1.742, .001)
        kit.add('polymer', rbox(.030, .040, .016, .005, skip='z').moved(z=.008), f)
        kit.add('red', rbox(.018, .010, .004, .001, skip='z').moved(0, .010, .0165), f)
    kit.add('nylon', rbox(.080, .038, .018, .006, skip='z').moved(z=.009), shell.frame(np.pi, 1.690, .003))
    kit.add('web', fold([(.019, .020), (.0215, .010), (.0205, -.008)], .082, .0020), shell.frame(np.pi, 1.690, .003))
    if visor:
        face_shield(kit, head, shell)
    if cups:
        headset(kit, tailor, shell)
    return strap_to_chin(kit, tailor)


def face_shield(kit, head, shell, *, low=1.722, high=1.842, reach=.030):
    """A clear visor that is pushed up, on two hinges at the temples."""
    a = np.linspace(-1.42, 1.42, 19)
    rx, rz = head.half + .030 + reach * .55, head.long + .026 + reach
    ring = lambda y, r, lean: np.stack([np.sin(a) * rx * r, y - .016 * (1 - np.cos(a)), head.middle + np.cos(a) * (rz * r + lean)], 1)
    rows = [ring(high, .90, -.012), ring(high - .012, .975, -.004), ring((low + high) / 2 + .020, 1.03, .006), ring((low + high) / 2 - .020, 1.05, .010), ring(low + .004, 1.045, .010), ring(low, 1.03, .008)]
    kit.add('visor', _grid(np.array(rows)))
    kit.add('visor', _grid(np.array(rows) * [.985, 1, 1] - [0, 0, .003], flip=True))
    # A strip of rubber below and a stiff rim above.
    kit.add('rubber', pipe(rows[-1], .0036, 5)).add('polymer', pipe(rows[0], .0030, 5))
    for s in (1, -1):
        p = np.array([s * (rx * np.sin(1.42) * .99 + .002), 1.716, head.middle + np.cos(1.42) * rz])
        f = Frame(p, np.array([[0, 0, -s], [0, 1, 0], [s, 0, 0]], float))
        kit.add('polymer', slab([(-.036, -.012), (-.020, -.018), (.012, -.012), (.018, .010), (.006, .040), (-.014, .040), (-.030, .010)], .0060, .0016).moved(0, 0, -.003), f)
        kit.add('dark', lathe([(.0110, 0), (.0110, .006), (.0085, .0085), (0, .0085)], 10).moved(-.016, -.002, .002), f)
        kit.add('steel', bolt(.0036, .0018, 6), f.moved(-.016, -.002, .0104))


def goggles(kit, head, *, y=1.727, glass='visor'):
    """Dust goggles pushed up on the helmet: soft frame, lens and strap."""
    a = np.linspace(-1.02, 1.02, 15)
    rx, rz = head.half + .031, head.long + .028
    at = lambda yy, r: np.stack([np.sin(a) * rx * r, np.full(15, yy), head.middle + np.cos(a) * rz * r], 1)
    dip = .010 * np.exp(-(a / .16) ** 2)
    rows = [(y + .028, .96), (y + .027, 1.09), (y + .022, 1.125), (y + .018, 1.13), (y + .016, 1.115)]
    frame = [at(yy, r) for yy, r in rows]
    under = [at(y - .010 + dip, r) if False else at(y - .010, r) + np.stack([0 * a, dip, 0 * a], 1) for r in (1.115,)]
    lower = [at(y - .013, 1.13) + np.stack([0 * a, dip, 0 * a], 1), at(y - .019, 1.115) + np.stack([0 * a, dip, 0 * a], 1), at(y - .022, 1.0) + np.stack([0 * a, dip, 0 * a], 1)]
    kit.add('rubber', _grid(np.array(frame))).add('rubber', _grid(np.array([under[0], *lower])))
    kit.add(glass, _grid(np.array([frame[-1], at(y + .003, 1.12), under[0]])))
    b = np.linspace(.98, 2 * np.pi - .98, 25)
    path = np.stack([np.sin(b) * rx * 1.012, y - .012 * np.sin((b - .98) / (2 * np.pi - 1.96) * np.pi), head.middle + np.cos(b) * rz * 1.012], 1)
    way = np.stack([np.sin(b), 0 * b, np.cos(b)], 1)
    kit.add('web', band(path, way, .028, .0030))
    for k in (4, 20):
        kit.add('polymer', slider(.020, .034, .0036), facing(path[k] + way[k] * .003, way[k]))


def service_cap(tailor, looks, *, name='capclose'):
    """A peaked cap: a stiff band, a wide crown with piping, a patent peak, a
    cord with two buttons and the city's badge."""
    head = Head(tailor)
    kit = Kit(name, HEAD, looks, CLOSE)
    n = 48
    a = np.arange(n) / n * 2 * np.pi
    front = .5 + .5 * np.cos(a)
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    base = np.stack([np.sin(a) * head.half, 0 * a, head.middle + np.cos(a) * head.long], 1)
    at = lambda lift, y: base + way * np.reshape(np.broadcast_to(lift, n), (-1, 1)) + [0, 1, 0] * np.reshape(np.broadcast_to(y, n), (-1, 1))
    low, crown = 1.684 + .006 * front, 1.748 + .024 * front
    # Eight panels give the crown its corners.
    corner = .0022 * np.cos(a * 8)
    top = [np.broadcast_to([0, 1.771, head.middle], (n, 3)), at(-.045, crown + .010 - .010 * front), at(-.010, crown + .006 - .004 * front), at(.020, crown + .002), at(.033 + corner, crown - .003)]
    kit.add('cap', _grid(np.array(top), closed=True))
    kit.add('cap', _grid(np.array([at(.033 + corner, crown - .003), at(.0355 + corner, crown - .008), at(.031 + corner, crown - .016), at(.020, crown - .026), at(.0125, low + .037)]), closed=True))
    ring = np.concatenate([at(.0350 + corner, crown - .0045), at(.0350 + corner, crown - .0045)[:1]])
    kit.add('cap', pipe(ring, .0022, 5, ends=False))
    kit.add('capband', _grid(np.array([at(.0125, low + .037), at(.0145, low + .035), at(.0145, low + .002), at(.0125, low), at(.004, low), at(.003, low + .020)]), closed=True))
    for y in (.034, .003):
        line = np.concatenate([at(.0142, low + y), at(.0142, low + y)[:1]])
        kit.add('cap', pipe(line, .0014, 4, ends=False))
    b = np.linspace(-1.12, 1.12, 21)
    w = np.stack([np.sin(b), 0 * b, np.cos(b)], 1)
    reach = .058 * np.cos(b / 1.12 * np.pi / 2) ** .7
    edge = np.stack([np.sin(b) * (head.half + .013), 0 * b, head.middle + np.cos(b) * (head.long + .013)], 1)
    row = lambda f, y: edge + np.stack([w[:, 0] * reach * f * .35, np.full(21, y), w[:, 2] * reach * f + reach * f * .1], 1)
    kit.add('patent', _grid(np.array([row(-.03, 1.695), row(.25, 1.6915), row(.5, 1.6862), row(.75, 1.6785), row(.94, 1.6705), row(1.0, 1.6672)])))
    kit.add('patent', _grid(np.array([row(1.0, 1.6672), row(.98, 1.6640), row(.5, 1.6815), row(0, 1.6880)])))
    kit.add('patent', pipe(row(1.0, 1.6660), .0019, 5))
    # The cord over the peak.
    c = np.linspace(-1.18, 1.18, 23)
    cord = np.stack([np.sin(c) * (head.half + .0175), 1.6985 + .001 * np.cos(c * 40), head.middle + np.cos(c) * (head.long + .0175)], 1)
    kit.add('gold', pipe(cord, .0030, 5))
    for s in (1, -1):
        k = 0 if s < 0 else -1
        kit.add('gold', lathe([(.0065, 0), (.0068, .002), (.0050, .0042), (0, .0050)], 8), facing(cord[k] + [s * .001, 0, 0], [s, 0, .4]))
    z = head.middle + head.long + .0265
    f = Frame([0, 1.7415, z + .0015], np.array([[1, 0, 0], [0, .955, -.297], [0, .297, .955]]))
    shield(kit, f, .0215)
    # Laurel to both sides of the badge.
    for s in (-1, 1):
        for k in range(5):
            t = -1.2 + k * .50
            kit.add('gold', slab([(0, -.0048), (.0020, 0), (0, .0052), (-.0020, 0)], .0014, .0004).turned(2, -s * (t + .55)).moved(s * np.cos(t) * .0225, np.sin(t) * .0225 - .001, .0004), f)
    return kit


def field_cap(tailor, looks, *, name='capclose'):
    """A soft cap with a short peak, for a sergeant who left the helmet behind."""
    head = Head(tailor)
    kit = Kit(name, HEAD, looks, CLOSE)
    n = 40
    a = np.arange(n) / n * 2 * np.pi
    front = .5 + .5 * np.cos(a)
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    base = np.stack([np.sin(a) * head.half, 0 * a, head.middle + np.cos(a) * head.long], 1)
    at = lambda lift, y: base + way * np.reshape(np.broadcast_to(lift, n), (-1, 1)) + [0, 1, 0] * np.reshape(np.broadcast_to(y, n), (-1, 1))
    low, sag = 1.688 + .010 * front, .003 * np.sin(a * 3 + 1) + .002 * np.sin(a * 5)
    top = 1.766 + .006 * front + sag
    kit.add('cover', _grid(np.array([np.broadcast_to([0, 1.772, head.middle], (n, 3)), at(-.040, top + .004), at(-.008, top + .003), at(.0065, top - .002)]), closed=True))
    kit.add('cover', _grid(np.array([at(.0065, top - .002), at(.0095, top - .008), at(.0110 + sag * .4, 1.735), at(.0115, low + .031)]), closed=True))
    kit.add('cover', pipe(np.concatenate([at(.0082, top - .003), at(.0082, top - .003)[:1]]), .0016, 4, ends=False))
    kit.add('cover', _grid(np.array([at(.0115, low + .031), at(.0135, low + .030), at(.0135, low + .001), at(.0110, low), at(.003, low + .001), at(.002, low + .02)]), closed=True))
    b = np.linspace(-1.02, 1.02, 17)
    w = np.stack([np.sin(b), 0 * b, np.cos(b)], 1)
    reach = .062 * np.cos(b / 1.02 * np.pi / 2) ** .55
    edge = np.stack([np.sin(b) * (head.half + .012), 0 * b, head.middle + np.cos(b) * (head.long + .012)], 1)
    drop = .012 * (b / 1.02) ** 2
    row = lambda f, y: edge + np.stack([w[:, 0] * reach * f * .35, y - drop * (.4 + .6 * f), w[:, 2] * reach * f + reach * f * .1], 1)
    kit.add('cover', _grid(np.array([row(-.02, 1.7015), row(.33, 1.7000), row(.66, 1.6955), row(.95, 1.6885), row(1, 1.6865)])))
    kit.add('cover', _grid(np.array([row(1, 1.6865), row(.97, 1.6835), row(.5, 1.6925), row(0, 1.6950)])))
    for f in (.42, .66, .88):
        kit.add('cover', pipe(row(f, np.interp(f, [.33, .66, .95], [1.7000, 1.6955, 1.6885])) + [0, .0002, 0], .0008, 4))
    f = Frame([0, 1.728, head.middle + head.long + .0130], np.eye(3))
    for k in range(3):
        kit.add('dark', slab([(-.011, -.001), (0, .0052), (.011, -.001), (.011, .0018), (0, .0082), (-.011, .0018)], .0016, .0004).moved(0, -.010 + k * .0062, 0), f)
    return kit


def fire(tailor, looks, *, name='helmclose'):
    """A ridged helmet with a wide brim, a visor, a holder for the shield and a
    curtain for the neck."""
    head = Head(tailor)
    kit = Kit(name, HEAD, looks, CLOSE)
    ridge = lambda a: np.exp(-(((a + np.pi / 2) % np.pi - np.pi / 2) / .09) ** 2) + .7 * np.exp(-((a % np.pi - np.pi / 2) / .09) ** 2)
    shell = Shell(head, lambda a: np.full(np.shape(a), 1.698), top=1.800, side=.034, front=.034, back=.040, belly=1.70, power=2.1, ridge=ridge)
    kit.add('helmet', shell.skin(11, 56))
    a = np.arange(48) / 48 * 2 * np.pi
    back = .5 - .5 * np.cos(a)
    wide = .034 + .012 * np.exp(-(a - np.pi) ** 2 / .5) + .040 * back ** 3
    rx, rz = head.half + .034, np.where(np.cos(a) > 0, head.long + .034, head.long + .040)

    def ring(out, y):
        r = np.maximum(out, 0) * wide + np.minimum(out, 0)
        return np.stack([np.sin(a) * (rx + r), y - .018 * back ** 3 * max(out, 0) + .006 * (1 - back) ** 4 * max(out, 0), head.middle + np.cos(a) * (rz + r)], 1)
    kit.add('helmet', _grid(np.array([ring(-.010, 1.708), ring(0, 1.706), ring(.30, 1.7035), ring(.60, 1.6985), ring(.92, 1.6905)]), closed=True))
    kit.add('dark', _grid(np.array([ring(.92, 1.6845), ring(.50, 1.6905), ring(-.05, 1.6945)]), closed=True))
    rim = ring(.96, 1.6875)
    kit.add('rubber', pipe(np.concatenate([rim, rim[:1]]), .0036, 5, ends=False))
    hem = ring(.06, 1.7085)
    kit.add('web', pipe(np.concatenate([hem, hem[:1]]), .0040, 5, ends=False))
    # The shield in front with its holder.
    z = head.middle + head.long + .036
    f = Frame([0, 1.752, z + .002], np.array([[1, 0, 0], [0, .93, -.37], [0, .37, .93]]))
    kit.add('leather', slab([(-.040, -.036), (-.030, -.046), (.030, -.046), (.040, -.036), (.043, .012), (.030, .038), (0, .052), (-.030, .038), (-.043, .012)], .0045, .0014), f)
    kit.add('gold', slab([(-.032, -.028), (.032, -.028), (.034, .010), (.024, .030), (0, .041), (-.024, .030), (-.034, .010)], .0016, .0005).moved(0, -.002, .0044), f)
    kit.add('red', slab([(-.026, -.020), (.026, -.020), (.028, .008), (.019, .025), (0, .033), (-.019, .025), (-.028, .008)], .0012, .0004).moved(0, -.002, .0058), f)
    kit.add('gold', rbox(.0085, .030, .0014, .0004, skip='z').moved(-.0055, 0, .0072), f).add('gold', rbox(.0050, .0050, .0014, .0004, skip='z').moved(-.011, .012, .0072), f)
    kit.add('gold', join(rbox(.014, .0050, .0014, .0004, skip='z').moved(.0100, .0125, .0072), rbox(.014, .0050, .0014, .0004, skip='z').moved(.0100, -.0125, .0072), rbox(.0050, .024, .0014, .0004, skip='z').moved(.0050, 0, .0072), rbox(.0050, .024, .0014, .0004, skip='z').moved(.0150, 0, .0072)), f)
    kit.add('gold', fold([(-.016, .056), (.004, .064), (.013, .055), (.0090, .043)], .022, .0040), f)
    # The visor, pushed up over the brim.
    b = np.linspace(-1.18, 1.18, 17)
    vx, vz = head.half + .062, head.long + .072
    row = lambda y, r, lean: np.stack([np.sin(b) * vx * r, y - .010 * (1 - np.cos(b)), head.middle + np.cos(b) * vz * r + lean], 1)
    glass = [row(1.700, 1.0, .010), row(1.716, 1.015, .010), row(1.738, 1.00, .004), row(1.758, .965, -.006)]
    kit.add('visor', _grid(np.array(glass)[::-1])).add('visor', _grid(np.array(glass)[::-1] * [.985, 1, 1] - [0, 0, .003], flip=True))
    kit.add('rubber', pipe(glass[0], .0026, 5)).add('dark', pipe(glass[-1], .0026, 5))
    for s in (1, -1):
        p = np.array([s * (vx * np.sin(1.18) + .001), 1.728, head.middle + np.cos(1.18) * vz - .012])
        g = Frame(p, np.array([[0, 0, -s], [0, 1, 0], [s, 0, 0]], float))
        kit.add('dark', slab([(-.026, -.020), (.022, -.016), (.030, .010), (.010, .026), (-.018, .022)], .0060, .0016).moved(0, 0, -.004), g)
        kit.add('steel', lathe([(.0100, 0), (.0100, .004), (.0075, .0070), (0, .0070)], 10), g.moved(.010, 0, .001))
    # A small lamp on the right side.
    lamp = Frame([-(rx + .012), 1.716, head.middle + .038], np.eye(3))
    kit.add('dark', lathe([(0, -.040), (.0095, -.040), (.0100, .016), (.0135, .026), (.0135, .040), (.0112, .0405), (.0100, .036)], 10), lamp).add('glass', lathe([(.0105, .0375), (0, .0385)], 10), lamp)
    kit.add('rubber', band([(np.sin(t) * .0112, np.cos(t) * .0112, -.010) for t in np.linspace(0, 2 * np.pi, 11)], [(np.sin(t), np.cos(t), 0) for t in np.linspace(0, 2 * np.pi, 11)], .012, .0022, ends=False), lamp)
    neck_curtain(kit, tailor, head)
    return strap_to_chin(kit, tailor, y=1.690, back=False, cup=False)


def neck_curtain(kit, tailor, head, *, low=1.520):
    """Heavy cloth that hangs from the brim over ears and neck."""
    a = np.linspace(1.02, 2 * np.pi - 1.02, 27)
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], 1)
    fold_ = .0040 * np.sin(a * 11) + .0022 * np.sin(a * 19 + 1)
    side = np.abs(np.sin(a))
    rows = []
    for t in (0, .25, .5, .75, 1):
        y = 1.692 - (1.692 - low - .014 * side) * t
        r_x = head.half + .020 + .012 * t + fold_ * (.3 + t)
        r_z = head.long + .020 + .004 * t + fold_ * (.3 + t)
        rows.append(np.stack([np.sin(a) * r_x, np.broadcast_to(y, a.shape), head.middle - .004 * t + np.cos(a) * r_z], 1))
    share = np.repeat(np.array([1, .95, .82, .62, .40])[:, None], len(a), 1).ravel()[:, None]
    rows = np.array(rows)
    rows = tailor.shape.push(rows, .005)
    outer = _grid(rows)
    weights = np.eye(17)[4] * share + np.eye(17)[3] * (1 - share)
    n = len(outer.points)
    inner = _grid(rows - way[None] * .0030, flip=True)
    geo = Geo(np.concatenate([outer.points, inner.points]), np.concatenate([outer.tris, inner.tris + n]), np.arange(2 * n))
    kit.add('curtain', geo, weights=np.concatenate([weights, weights]))
    hem = np.concatenate([rows[:, 0], rows[-1, 1:], rows[::-1, -1][1:]])
    line = np.concatenate([weights.reshape(5, 27, 17)[:, 0], weights.reshape(5, 27, 17)[-1, 1:], weights.reshape(5, 27, 17)[::-1, -1][1:]])
    kit.add('silver', pipe(hem, .0026, 4), weights=line)
