"""The police officer: shirt with pockets, tie and badge, and a full duty belt."""
import numpy as np
import gear
import trim
import wear
from atlas import LEGS, PLAIN, SLEEVES, TOPS
from gear_body import load_belt
from gear_kit import Frame, Geo, Kit, band, chip, facing, fold, lathe, rbox, rect, slab
from gear_parts import CITY, cable, conform, cuffs, far, holster, look, materials, microphone, on_trunk, patch, pouch, radio, shield, torch
from piece import CLOSE, COAT
from shoes import ANKLE
from gear_crews import boots

ONE = np.eye(17)


def chest_pocket(kit, shape, x, y, *, w=.112, h=.128, cloth='cloth', point=.014, button='button', pleat=True):
    """A shirt pocket with a pleat, a pointed flap and a button."""
    bag = [(-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2 + .014), (w / 2 - .014, -h / 2), (-w / 2 + .014, -h / 2), (-w / 2, -h / 2 + .014)]
    flap = [(-w / 2 - .003, 0), (w / 2 + .003, 0), (w / 2 + .003, -.040), (0, -.040 - point), (-w / 2 - .003, -.040)]
    put = lambda geo, dx=0., dy=0.: conform(shape, geo.moved(x + dx, y + dy))
    kit.add(cloth, put(_finer(slab(bag, .0022, .0012), .022)))
    if pleat:
        kit.add(cloth, put(_finer(slab(rect(.030, h - .008), .0040, .0010), .024)))
    kit.add(cloth, put(_finer(slab(flap, .0056, .0014), .022), 0, h / 2 + .004))
    if button:
        kit.add(button, put(lathe([(.0060, 0), (.0056, .0020), (.0036, .0014), (0, .0014)], 8).moved(0, 0, .0056), 0, h / 2 - .036 - point * .4))


def _finer(geo, step):
    """Splits long edges so that a flat part can lie on a round chest."""
    for _ in range(3):
        p, t = geo.points, geo.tris
        long = np.linalg.norm(p[t] - np.roll(p[t], -1, 1), axis=2)
        if long.max() < step * 1.6:
            return geo
        e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
        pairs, back = np.unique(e, axis=0, return_inverse=True)
        back = back.reshape(-1)
        cut = np.linalg.norm(p[pairs[:, 0]] - p[pairs[:, 1]], axis=1) > step * 1.6
        place = np.full(len(pairs), -1)
        place[cut] = len(p) + np.arange(cut.sum())
        q = np.concatenate([p, (p[pairs[cut, 0]] + p[pairs[cut, 1]]) / 2])
        m, out = len(t), []
        for k in range(m):
            a, b, c = t[k]
            ab, bc, ca = place[back[k]], place[back[k + m]], place[back[k + 2 * m]]
            have = [ab >= 0, bc >= 0, ca >= 0]
            if sum(have) == 3:
                out += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
            elif sum(have) == 0:
                out.append((a, b, c))
            else:
                while not (have[0] and not have[2]):
                    a, b, c, ab, bc, ca = b, c, a, bc, ca, ab
                    have = [ab >= 0, bc >= 0, ca >= 0]
                out += [(a, ab, c), (ab, b, bc), (ab, bc, c)] if have[1] else [(a, ab, c), (ab, b, c)]
        geo = Geo(q, out)
    return geo


def epaulettes(kit, t, *, cloth='cloth', stripes=2, button='gold'):
    """Shoulder straps with a button and bars of rank."""
    for s in (1, -1):
        x = np.linspace(.182, .078, 7) * s
        top = t.shape.cast(np.stack([x, np.full(7, 1.62), np.full(7, -.002)], 1), [0, -1, 0], .0035)
        w = t.follow(top)
        kit.add(cloth, band(top, [0, 1, 0], np.interp(np.arange(7), [0, 5, 6], [.050, .042, .020]), .0042, bevel=.0016), weights=w)
        k = facing(top[5] + [0, .0040, 0], [0, 1, 0], [s, 0, 0])
        kit.add(button, lathe([(.0070, 0), (.0066, .0028), (.0040, .0042), (0, .0046)], 9), k, weights=w[5])
        for n in range(stripes):
            f = facing(top[1] * (1 - .55 * n) + top[2] * .55 * n + [0, .0042, 0], np.cross(top[2] - top[1], [0, 0, 1]) * -s, [s, 0, 0])
            kit.add('gold', chip(.036, .0058, .0016), f, weights=w[1])


def officer(t):
    """Shirt with epaulettes and pockets, tie, badge, and a full duty belt."""
    legs = t.trousers(cell=LEGS['cargo'])
    out = boots(t, ANKLE) + t.cover(legs)
    out += t.cover(t.top(cell=TOPS['uniform'], sleeve_cell=SLEEVES['plain'], hem=.996, arm=(.070, .060, .048), cuff=.037, sleeve_long=.07, long=.04, hang=.16, tuck=True, neck=(.014, .006), front=wear.placket))
    collar = trim.shirt_collar(t, gap=.20, finish=COAT, cell=TOPS['uniform'])
    small = [.024, .036, .017]
    plain = gear.radio(t, x=.128, y=1.385) + gear.hip_belt(t, y=.995, pouches=[(48, small, .008), (80, [.028, .044, .020], .012), (118, small, .008), (-52, small, .008), (-128, [.030, .040, .020], .010), (180, small, .006)], holster=-90)
    out += [collar] + far(plain)
    looks = materials(cloth=look(TOPS['uniform'], COAT, 'cotton', (.24, .22), area=(.02, .55, .20, .95)), button=look(PLAIN['navy'], kind='plastic'))
    chest = _uniform_chest(t, looks)
    out += chest.pieces()
    kit, hoop = load_belt(t, looks, y=.995, high=.052, cloth='leather', plate='steel', keepers=(33, -33, 146, -146))
    _duty(kit, hoop, t)
    return out + kit.pieces()


def _uniform_chest(t, looks):
    kit = Kit('shirtgear', ONE[2], looks, CLOSE)
    shape = t.solid
    w = lambda p: t.rigid(np.asarray(p, float))
    for s in (1, -1):
        kit.weights = w([s * .085, 1.245, .1])
        chest_pocket(kit, shape, s * .088, 1.238)
    epaulettes(kit, t)
    spot = lambda x, y, lift: conform(shape, Geo([[x, y, lift]], [[0, 0, 0]])).points[0]
    # The tie with its clip.
    kit.weights = ONE[2] * .7 + ONE[1] * .3
    knot = spot(0, 1.418, .004)
    y = np.array([1.408, 1.36, 1.28, 1.20, 1.12, 1.045])
    path = np.array([spot(0, v, .0030) for v in y])
    wide = np.array([.030, .044, .056, .066, .074, .080])
    kit.add('navy', band(path, [0, .1, 1], wide, .0052, bevel=.012), weights=t.follow(path))
    kit.add('navy', rbox(.034, .030, .017, .006, skip='z').sized(1, 1, 1), Frame(knot + [0, -.002, .004]), weights=w(knot))
    kit.add('steel', chip(.052, .0055, .0040), Frame(spot(0, 1.215, .0100)), weights=w([0, 1.215, .1]))
    # Badge, name and ribbons.
    a = facing(spot(.088, 1.352, .0020), [.30, .10, 1])
    kit.weights = w(a.at)
    shield(kit, a, .0300)
    n = facing(spot(-.088, 1.326, .0024), [-.30, .05, 1])
    kit.weights = w(n.at)
    kit.add('gold', slab(rect(.064, .0130, .001), .0020, .0006), n).add('dark', chip(.046, .0042, .0010), n.moved(0, 0, .0024))
    for k, tone in enumerate(('red', 'white', 'blue')):
        kit.add(tone, chip(.0195, .0100, .0020), n.moved(-.0200 + .0200 * k, .0160, .0010))
    # The camera in the middle of the chest.
    c = facing(spot(-.030, 1.268, .0075), [-.08, .02, 1])
    kit.weights = w(c.at)
    kit.add('polymer', rbox(.054, .076, .022, .006, skip='z', grid=(1, 1)).moved(z=.011), c)
    kit.add('dark', lathe([(.0145, 0), (.0145, .0040), (.0110, .0052), (.0100, .0030), (0, .0030)], 12).moved(0, .016, .0215), c)
    kit.add('glass', lathe([(.0088, .0034), (.0050, .0054), (0, .0060)], 10).moved(0, .016, .0215), c)
    kit.add('red', chip(.0050, .0050, .0024).moved(.018, .030, .0225), c).add('steel', chip(.026, .0060, .0020).moved(0, -.012, .0225), c)
    kit.add('dark', chip(.030, .0014, .0014).moved(0, -.022, .0222), c).add('dark', chip(.030, .0014, .0014).moved(0, -.027, .0222), c)
    # Microphone on the shoulder, its curly lead runs down to the radio.
    m = facing(spot(.128, 1.372, .0060), [.34, .30, 1])
    kit.weights = w(m.at)
    microphone(kit, m)
    # The nearest place on the shirt: a ray from the front would pass the waist.
    way = [(.130, 1.332, .11), (.140, 1.27, .10), (.146, 1.20, .09), (.150, 1.13, .07), (.154, 1.07, .05), (.156, 1.035, .03)]
    line = shape.onto(np.array(way), .012)
    cable(kit, line, .0015, curly=26, wide=.0056, weights=on_trunk(t))
    # Patch on both arms.
    for s, arm in ((1, 5), (-1, 8)):
        j = t.joints
        p = j[arm] * .62 + j[arm + 1] * .38
        at = t.shape.cast((p + [s * .14, 0, 0])[None], [-s, 0, 0], .0015)[0]
        kit.weights = ONE[arm]
        patch(kit, facing(at, [s, .10, .04]), .066, .078, area=CITY, rim='cloth')
    return kit


def _duty(kit, hoop, t):
    """What hangs on the belt of an officer, from the buckle to the left and
    right."""
    f = lambda turn, dy=0.: hoop.at(turn, dy, .0085)
    for x in (47, 58):
        pouch(kit, f(x, -.010), .036, .088, .028, flap=.38, close='snap', cloth='leather', tab=False)
    cuffs(kit, f(-146, -.012))
    cuffs(kit, f(120, -.012))
    torch(kit, f(-50, -.050), .150)
    at = f(82, -.010)
    kit.add('leather', rbox(.066, .084, .042, .005, skip='z').moved(0, -.012, .021), at)
    radio(kit, at.moved(0, .040, .004), w=.056, h=.130, d=.033, aerial=.10)
    kit.add('leather', fold([(.0385, .030), (.0410, .016), (.0390, -.010)], .022, .0024), at)
    pouch(kit, f(150, -.014), .070, .076, .030, flap=.45, close='snap', cloth='leather', tab=False)
    # A folded baton.
    b = f(100, -.044)
    kit.add('dark', lathe([(0, -.085), (.0130, -.084), (.0130, .070), (.0150, .072), (.0150, .084), (0, .085)], 8).turned(0, np.pi / 2).moved(0, 0, .018), b)
    kit.add('leather', rbox(.034, .060, .034, .006, skip='z').moved(0, .002, .017), b)
    own, kit.weights = kit.weights, ONE[0] * .62 + ONE[14] * .38
    holster(kit, f(-86, -.068))
    kit.weights = own
