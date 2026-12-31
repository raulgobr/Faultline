"""The firefighter: coat with clasps, breathing set, mask, axe and hose."""
import numpy as np
import gear
import trim
from atlas import LEGS, PLAIN, SLEEVES, TOPS
from gear_body import Hoop, over_shoulder
from gear_kit import Frame, Geo, Kit, band, bolt, buckle, chip, facing, lathe, pipe, rbox, rect, slab, slider, torus
from gear_parts import conform, far, look, materials, on_trunk
from loft import bezier
from piece import AS_PAINTED, CLOSE, COAT
from shoes import RUBBER
from gear_crews import boots, sleeves
from gear_police import chest_pocket

ONE = np.eye(17)


def turnout(t):
    """A firefighter with breathing set, mask, axe and a hose over the shoulder."""
    out = boots(t, RUBBER, laces=False)
    legs = t.trousers(cell=LEGS['work'], tube=(.100, .094, .092), long=.06, hem=.055, tilt=.02, crumple=.004, margin=.008, ease=.012)
    out += gear.bands(t.cover(legs), gear.level(.30, .055, ''))
    top = t.top(cell=TOPS['work'], sleeve_cell=SLEEVES['work'], hem=.76, arm=(.084, .076, .064), sleeve_long=.10, long=.03, hang=.06, ease=.022, flare=.05, crumple=.004, margin=.010)
    t.cover(top)
    out += gear.bands(top, gear.level(.835, .055), gear.level(1.17, .055), gear.along_arm(t, 1.62, .055))
    out.append(trim.stand_collar(t, gap=.16, height=.058, out=.016, cell=TOPS['work']))
    out += far(gear.tank(t))
    looks = materials(cloth=look(TOPS['work'], COAT, 'canvas', (.24, .22), area=(.02, .35, .20, .75)), hose=look(PLAIN['cream'], AS_PAINTED, 'canvas'))
    return out + _coat(t, looks).pieces() + _breathing(t, looks).pieces() + sleeves(t, looks).pieces()


def _coat(t, looks):
    kit = Kit('coatgear', ONE[1] * .5 + ONE[0] * .5, looks, CLOSE)
    shape = t.solid
    spot = lambda x, y, lift: conform(shape, Geo([[x, y, lift]], [[0, 0, 0]])).points[0]
    # The storm flap and its clasps: a hook on a plate, a ring on the other side.
    y = np.linspace(1.425, .775, 10)
    path = np.array([spot(-.006, v, .0015) for v in y])
    kit.add('cloth', band(path, [0, 0, 1], .078, .0060, bevel=.003), weights=t.follow(path))
    for v in (1.375, 1.245, 1.090, .955):
        a = facing(spot(-.004, v, .0070), [0, 0, 1])
        kit.weights = t.rigid(a.at)
        kit.add('leather', slab(rect(.034, .026, .005), .0034, .0010).moved(-.026), a).add('leather', slab(rect(.030, .026, .005), .0034, .0010).moved(.028), a)
        kit.add('steel', torus(.0110, .0021, 10, 4).sized(.8, 1, 1).moved(.0130, 0, .0060), a)
        kit.add('steel', pipe([(-.024, 0, .0045), (-.004, 0, .0075), (.0100, 0, .0085), (.0140, 0, .0055), (.0100, 0, .0030)], .0023, 4), a)
        kit.add('steel', chip(.013, .016, .0030).moved(-.027, 0, .0044), a)
        for x in (-.036, .037):
            kit.add('steel', bolt(.0032, .0014, 6), a.moved(x, 0, .0030))
    for s in (1, -1):
        kit.weights = t.rigid([s * .14, .93, .1])
        # Bellows pockets with flaps on the hips.
        chest_pocket(kit, shape, s * .108, .912, w=.132, h=.120, point=.0, button=None, pleat=False)
        for dx in (-.040, .040):
            kit.add('leather', conform(shape, slab(rect(.018, .034, .003), .0022, .0006).moved(s * .108 + dx, .946, .0055)))
    # Right-angle lamp and glove clip on the chest.
    a = facing(spot(-.118, 1.305, .010), [-.35, .1, 1])
    kit.weights = t.rigid(a.at)
    kit.add('yellow', rbox(.036, .098, .034, .009, skip='z').moved(0, -.018, .017), a)
    kit.add('yellow', lathe([(.0200, 0), (.0215, .008), (.0215, .020), (.0180, .022), (.0160, .016)], 10).moved(0, .022, .024), a)
    kit.add('glass', lathe([(.0165, .018), (0, .0195)], 10).moved(0, .022, .024), a)
    kit.add('rubber', chip(.014, .010, .005).moved(0, -.030, .036), a)
    return kit


def _breathing(t, looks):
    """Bottle, frame, harness, hoses, the mask on the chest, axe and hose."""
    w = ONE[2] * .85 + ONE[1] * .15
    kit = Kit('airgear', w, looks, CLOSE)
    z = t.solid.cast(np.array([[0, 1.25, -.4]]), [0, 0, 1.], 0)[0, 2]
    f = Frame([0, 1.205, z], np.array([[-1, 0, 0], [0, 1, 0], [0, 0, -1.]]))
    kit.add('polymer', slab([(-.075, -.200), (.075, -.200), (.110, -.150), (.090, .020), (.105, .150), (.070, .200), (-.070, .200), (-.105, .150), (-.090, .020), (-.110, -.150)], .016, .005), f)
    bottle = lathe([(.012, -.262), (.0300, -.250), (.0600, -.232), (.0720, -.200), (.0720, .160), (.0650, .198), (.0420, .222), (.0190, .232), (.0170, .246), (0, .246)], 16)
    up = Frame(f.moved(0, .010, .092).at, np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], float))
    kit.add('yellow', bottle, up)
    kit.add('dark', lathe([(.0735, -.012), (.0745, 0), (.0735, .012)], 16).moved(0, 0, -.13), up).add('dark', lathe([(.0735, -.012), (.0745, 0), (.0735, .012)], 16).moved(0, 0, .09), up)
    kit.add('silver', lathe([(.0728, -.020), (.0732, 0), (.0728, .020)], 16).moved(0, 0, -.02), up)
    # The bottle hangs upside down: its valve with a wheel and the gauge below.
    v = up.moved(0, 0, -.262)
    kit.add('steel', lathe([(0, -.030), (.0140, -.030), (.0140, .004), (.0120, .008)], 8), v)
    kit.add('rubber', lathe([(0, -.022), (.0170, -.022), (.0190, -.010), (.0190, .006), (.0150, .010), (0, .010)], 9).turned(1, np.pi / 2).moved(.030, 0, -.014), v)
    kit.add('steel', lathe([(0, 0), (.0150, 0), (.0150, .010), (0, .010)], 9).turned(1, -np.pi / 2).moved(-.016, 0, -.014), v)
    for yy in (-.14, .11):
        a = np.linspace(-.25 * np.pi, 1.25 * np.pi, 11)
        ring = np.stack([np.cos(a) * .078, np.full(11, yy), .092 + np.sin(a) * .078], 1)
        ring = np.concatenate([[[ring[0, 0] + .004, yy, .014]], ring, [[ring[-1, 0] - .004, yy, .014]]])
        kit.add('web', band(ring, np.concatenate([[[1, 0, 0]], np.stack([np.cos(a), 0 * a, np.sin(a)], 1), [[-1, 0, 0]]]), .034, .0026, ends=False), f)
        kit.add('steel', buckle(.044, .030, .0070).turned(2, np.pi / 2), f.moved(.030, yy, .1660).turned(1, .38))
    _harness(kit, t, f)
    _mask(kit, t)
    _axe(kit, t)
    _hose(kit, t)
    return kit


def _harness(kit, t, f):
    for s in (1, -1):
        path, way = over_shoulder(t, [s * .098, s * .094, s * .082], .002, a=(-.50, np.pi - .34), count=13)
        wide = np.interp(np.arange(13), [0, 2, 3, 11, 12], [.030, .032, .062, .062, .050])
        thick = np.interp(np.arange(13), [0, 2, 3, 11, 12], [.004, .004, .0135, .0135, .008])
        kit.add('carrier', band(path, way, wide, thick, bevel=.004), weights=on_trunk(t)(path))
        kit.add('silver', band(path[3:-1] + way[3:-1] * .0130, way[3:-1], .020, .0012), weights=on_trunk(t)(path[3:-1]))
        at = facing(path[2] + way[2] * .005, way[2])
        kit.add('steel', slider(.048, .026, .0050), at, weights=on_trunk(t)(path[2][None])[0])
        # The end that is pulled to tighten it.
        end = [path[1] + way[1] * .007, path[0] + way[0] * .010, path[0] + [s * .004, -.050, .006], path[0] + [s * .006, -.095, .004]]
        kit.add('web', band(end, way[1], .024, .0022), weights=on_trunk(t)(np.array(end)))
    hoop = Hoop(t, 1.012, .046)
    turn = np.radians(np.linspace(-160, 160, 25))
    ring = hoop.points(turn, 0, .004)
    own, kit.weights = kit.weights, ONE[0] * .7 + ONE[1] * .3
    kit.add('web', band(ring, ring * [1, 0, 1], .044, .0040, ends=False))
    kit.add('polymer', buckle(.056, .070, .0100).turned(2, np.pi / 2), hoop.at(0, 0, .008))
    for s in (1, -1):
        kit.add('carrier', band(hoop.points(np.radians(np.linspace(72, 150, 8)) * s, 0, .008), hoop.points(np.radians(np.linspace(72, 150, 8)) * s, 0, 0) * [1, 0, 1], .078, .0100, bevel=.004))
    kit.weights = own


def _mask(kit, t):
    """The face piece hangs on its strap below the chin: glass, rubber, valve."""
    at = facing(t.solid.cast(np.array([[.006, 1.262, .4]]), [0, 0, -1.], .030)[0], [0, -.28, 1])
    own, kit.weights = kit.weights, ONE[2]
    a = np.arange(14) / 14 * 2 * np.pi
    oval = lambda rx, ry, z, drop=0.: np.stack([np.sin(a) * rx * (1 - .14 * (np.cos(a) < 0) * np.abs(np.cos(a))), np.cos(a) * ry + drop, np.full(14, z) - .020 * np.sin(a) ** 2], 1)
    kit.add('rubber', Geo(*_ring([oval(.060, .074, -.026), oval(.078, .092, -.014), oval(.076, .090, .010), oval(.066, .080, .020), oval(.060, .074, .018)])), at)
    kit.add('visor', Geo(*_ring([oval(.063, .077, .018), oval(.054, .066, .036), oval(.030, .038, .046), oval(.0, .0, .048)])), at)
    v = at.moved(0, -.052, .036).turned(0, .35)
    kit.add('polymer', lathe([(.026, -.010), (.0285, .004), (.0285, .022), (.0230, .034), (.0120, .038), (0, .038)], 12), v)
    kit.add('dark', lathe([(.0300, .006), (.0310, .010), (.0300, .014)], 12), v).add('red', lathe([(.0095, .037), (.0090, .0420), (0, .0425)], 8), v)
    for s in (1, -1):
        for y in (.055, -.010):
            kit.add('steel', chip(.013, .018, .0050).moved(s * .0765, y, -.004), at)
        strap = [at.moved(s * .076, .056, -.006).at, t.solid.cast(np.array([[s * .088, 1.385, .4]]), [0, 0, -1.], .012)[0], t.neck.at(np.array([s * .95]), np.array([.022]), .034)[0][0], t.neck.at(np.array([s * 1.9]), np.array([.030]), .030)[0][0]]
        path = bezier(np.array(strap), 7)
        kit.add('rubber', band(path, [s * .3, .4, 1], .018, .0026), weights=on_trunk(t)(path))
    # From the valve a ribbed hose goes round the side to the back.
    a0, side = v.moved(-.026, .004, .012).at, t.solid
    way = np.array([a0, a0 + [-.040, -.020, .004], *[side.cast(np.array([[0, y, 0]]) + np.array([[np.sin(q), 0, np.cos(q)]]) * .40, -np.array([np.sin(q), 0, np.cos(q)]), .022)[0] for q, y in ((-.95, 1.165), (-1.45, 1.120), (-2.0, 1.085), (-2.55, 1.060))]])
    line = bezier(way, 31)
    r = .0098 + .0014 * (np.arange(31) % 2)
    kit.add('rubber', pipe(line, r, 6, ends=False), weights=on_trunk(t)(line))
    # The gauge on the left strap, with its own thin hose.
    g = facing(t.solid.cast(np.array([[.112, 1.135, .4]]), [0, 0, -1.], .024)[0], [.3, .35, 1])
    kit.weights = t.rigid(g.at)
    kit.add('rubber', lathe([(.0240, -.012), (.0270, -.004), (.0270, .008), (.0235, .012), (.0215, .009)], 12), g)
    kit.add('white', lathe([(.0215, .0085), (0, .0085)], 12), g).add('red', chip(.0024, .0160, .0010).turned(2, -.8).moved(.004, .004, .0092), g)
    kit.add('dark', bolt(.0030, .0016, 6), g.moved(0, 0, .0088))
    top = over_shoulder(t, .108, .016, a=(.35, 1.9), count=6)[0]
    line = bezier(np.concatenate([[g.moved(0, .026, 0).at], top]), 13)
    kit.add('rubber', pipe(line, .0046, 5, ends=False), weights=on_trunk(t)(line))
    kit.weights = own


def _ring(rows):
    """Faces through rings that run from the back to the front."""
    rows = np.array(rows)
    r, n = rows.shape[:2]
    ids = np.arange(r * n).reshape(r, n)
    b = np.roll(ids, -1, 1)
    q = np.stack([ids[:-1], ids[1:], b[1:], b[:-1]], -1).reshape(-1, 4)
    p = rows.reshape(-1, 3)
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    normal = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    keep = np.linalg.norm(normal, axis=1) > 1e-10
    out = p[t].mean(1) - [0, 0, rows[..., 2].mean() - .02]
    return p, (t if (normal * out).sum() > 0 else t[:, ::-1])[keep]


def _axe(kit, t):
    """A rescue axe in a loop on the left hip, its head at the belt."""
    hoop = Hoop(t, .985, .05)
    at = hoop.at(98, -.02, .020)
    own, kit.weights = kit.weights, ONE[0] * .7 + ONE[11] * .3
    kit.add('leather', band([(np.sin(a) * .030, .004, .016 - np.cos(a) * .024) for a in np.linspace(.3, 2 * np.pi - .3, 9)], [(np.sin(a), 0, -np.cos(a)) for a in np.linspace(.3, 2 * np.pi - .3, 9)], .044, .0040), at)
    y = np.array([.070, .020, -.10, -.22, -.30, -.33])
    kit.add('yellow', pipe([(.004 * np.sin(v * 12), v, .018) for v in y], [.0125, .0125, .0120, .0130, .0150, .0120], 7), at)
    kit.add('rubber', pipe([(.004 * np.sin(v * 12), v, .018) for v in (-.20, -.25, -.30)], .0162, 7), at)
    head = [(-.020, .055), (.022, .052), (.070, .036), (.098, .020), (.104, .062), (.098, .104), (.070, .092), (.022, .086), (-.020, .088), (-.050, .080), (-.092, .070), (-.050, .062)]
    kit.add('steel', slab(head, .018, .006).moved(0, 0, .010), at).add('steel', slab([(x, y) for x, y in head][::-1], .001, .0004).turned(1, np.pi).sized(-1, 1, 1).moved(0, 0, .010), at)
    kit.add('red', slab([(-.014, .057), (.020, .054), (.060, .042), (.060, .088), (.020, .084), (-.014, .086)], .0012, .0004).moved(0, 0, .028), at)
    kit.weights = own


def _hose(kit, t):
    """A flat hose in three loops over the right shoulder, with its couplings."""
    for k, (x, lift, low) in enumerate(((-.158, .014, 1.085), (-.150, .029, 1.045), (-.158, .044, 1.105))):
        path, way = over_shoulder(t, [x, x * .93, x], lift, a=(-.15, np.pi + .10), count=11)
        front = path[0] + np.array([[0, -(1.31 - low) * v, .006 * v + .004 * np.sin(v * 5 + k)] for v in (1., .55)])
        back = path[-1] + np.array([[0, -(1.31 - low) * v, -.010 * v] for v in (.55, 1.)])
        line = np.concatenate([front, path, back])
        out = np.concatenate([way[:1], way[:1], way, way[-1:], way[-1:]])
        kit.add('hose', band(line, out, .066, .0115, bevel=.008), weights=on_trunk(t)(line) * .4 + ONE[2] * .6)
        edge = np.cross(np.gradient(line, axis=0), out)
        edge = edge / np.linalg.norm(edge, axis=1, keepdims=True)
        kit.add('red', band(line + out / np.linalg.norm(out, axis=1, keepdims=True) * .0112, out, .0050, .0008, ends=False), weights=on_trunk(t)(line) * .4 + ONE[2] * .6)
        if k != 1:
            end = line[0] if k == 2 else line[-1]
            f = Frame(end + [0, -.018, .005 if k == 2 else -.005], np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float))
            kit.add('steel', lathe([(.0260, -.020), (.0290, -.014), (.0290, .004), (.0345, .008), (.0345, .024), (.0290, .028), (.0290, .034), (.0240, .034), (.0230, .010)], 12), f, weights=ONE[2] * .6 + ONE[1] * .4)
            for a in (0, np.pi):
                kit.add('steel', chip(.014, .014, .012).moved(.0375, 0, .016).turned(2, a), f, weights=ONE[2] * .6 + ONE[1] * .4)
