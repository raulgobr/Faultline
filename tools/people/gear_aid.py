"""The medic: stethoscope, shears, radio, belt pack and a bag with compartments."""
import numpy as np
import gear
import trim
from atlas import LEGS, PLAIN, SLEEVES, TEXT, TOPS
from gear_body import Hoop, over_shoulder, zipper
from gear_kit import Frame, Geo, Kit, band, buckle, chip, facing, fold, lathe, pipe, rbox, rect, slab, torus
from gear_parts import CROSS, cable, conform, far, look, materials, microphone, on_trunk, patch, pouch, radio, shears
from loft import bezier
from piece import AS_PAINTED, CLOSE, COAT
from shoes import ANKLE
from gear_crews import boots
from gear_police import chest_pocket

ONE = np.eye(17)


def medic(t):
    """A medic with a bright jacket, a stethoscope and a bag full of pockets."""
    out = boots(t, ANKLE)
    legs = t.trousers(cell=LEGS['medic'], tube=(.086, .074, .070))
    out += gear.bands(t.cover(legs), gear.level(.34, .05, ''))
    top = t.top(cell=TOPS['medic'], sleeve_cell=SLEEVES['work'], hem=.86, arm=(.076, .066, .055), sleeve_long=.07, long=.03, hang=.08, ease=.015, crumple=.003)
    t.cover(top)
    out += gear.bands(top, gear.level(.985, .05), gear.level(1.13, .05), gear.along_arm(t, 1.55, .05), gear.along_arm(t, .62, .05))
    out.append(trim.stand_collar(t, gap=.20, height=.044, out=.013, cell=TOPS['medic']))
    back = gear.Plate(t, 'panel', -1, top=1.345, bottom=1.235, half=.115, thick=.004)
    out.append(back.label('textback', 1.285, .215, .054, TEXT['medic']))
    out += far(gear.radio(t, x=.10, y=1.30))
    looks = materials(cloth=look(TOPS['medic'], COAT, 'nylon', (.24, .22), area=(.02, .35, .20, .75)), bag=look(PLAIN['red'], AS_PAINTED, 'canvas'))
    return out + _aid(t, looks).pieces()


def _aid(t, looks):
    kit = Kit('aidgear', ONE[2], looks, CLOSE)
    shape = t.solid
    spot = lambda x, y, lift: conform(shape, Geo([[x, y, lift]], [[0, 0, 0]])).points[0]
    # Stethoscope: tubes around the neck that meet on the chest.
    turn = np.linspace(.55, 2 * np.pi - .55, 13)
    ring = t.neck.at(turn, .010 - .006 * np.sin(turn) ** 2, .030)[0]
    line = bezier(ring, 19)
    kit.add('rubber', pipe(line, .0046, 5, ends=False), weights=t.follow(line))
    ends = np.array([ring[0], ring[-1]])
    join = spot(.004, 1.265, .010)
    for p in ends:
        way = bezier(np.array([p, spot(p[0] * .95, 1.36, .008), join]), 7)
        kit.add('rubber', pipe(way, .0042, 5, ends=False), weights=t.follow(way))
    way = bezier(np.array([join, spot(.010, 1.20, .010), spot(-.004, 1.142, .010)]), 6)
    kit.add('rubber', pipe(way, .0046, 5, ends=False), weights=t.follow(way))
    d = facing(way[-1] + [0, -.018, .002], [0, .15, 1])
    kit.weights = t.rigid(d.at)
    kit.add('steel', lathe([(.0060, .016), (.0130, .010), (.0215, .008), (.0225, .003), (.0215, 0)][::-1], 12), d).add('steel', lathe([(0, .0165), (.0060, .016)], 8), d)
    kit.add('steel', pipe([(0, .026, .006), (0, .014, .009), (0, .004, .010)], .0044, 6), d)
    kit.weights = t.rigid(join)
    kit.add('steel', pipe([join + [0, .016, 0], join, join - [0, .016, 0]], .0056, 6))
    # Radio with a microphone on the left, shears and pens on the right.
    r = facing(spot(.112, 1.265, .004), [.35, .05, 1])
    kit.weights = t.rigid(r.at)
    kit.add('cloth', rbox(.072, .092, .036, .006, skip='z').moved(0, -.014, .018), r)
    radio(kit, r.moved(0, .014, .004), w=.056, h=.118, d=.031, aerial=.11)
    m = facing(spot(.120, 1.392, .006), [.30, .45, 1])
    kit.weights = t.rigid(m.at)
    microphone(kit, m)
    lead = [m.moved(0, -.036, .010).at, spot(.150, 1.33, .020), spot(.158, 1.28, .024), r.moved(.026, .064, .020).at]
    cable(kit, lead, .0015, curly=13, wide=.0052, weights=on_trunk(t))
    p = spot(-.100, 1.262, .002)
    a = facing(p, [-.32, .03, 1])
    kit.weights = t.rigid(p)
    chest_pocket(kit, shape, -.100, 1.245, w=.104, h=.112, point=0, button=None, pleat=False)
    shears(kit, a.moved(.018, .054, .010))
    for x, tone in ((-.022, 'dark'), (-.034, 'blue')):
        kit.add(tone, lathe([(0, .068), (.0036, .066), (.0042, .020), (.0042, -.010)][::-1], 6).turned(0, -np.pi / 2), a.moved(x, .010, .012))
    # An identity card on its clip.
    c = facing(spot(-.046, 1.205, .007), [-.1, 0, 1])
    kit.weights = t.rigid(c.at)
    kit.add('white', slab(rect(.040, .060, .004), .0022, .0006), c).add('blue', chip(.034, .012, .0008).moved(0, .018, .0024), c).add('dark', chip(.014, .018, .0008).moved(-.008, -.004, .0024), c)
    kit.add('steel', chip(.010, .016, .0050).moved(0, .034, .002), c)
    for s, arm in ((1, 5), (-1, 8)):
        j = t.joints
        q = j[arm] * .70 + j[arm + 1] * .30
        at = t.shape.cast((q + [s * .14, 0, 0])[None], [-s, 0, 0], .0015)[0]
        kit.weights = ONE[arm]
        patch(kit, facing(at, [s, .10, .04]), .060, .060, area=CROSS, rim='plain')
    _belt_pack(kit, t)
    _aid_bag(kit, t)
    return kit


def _belt_pack(kit, t):
    hoop = Hoop(t, 1.050, .040)
    own, kit.weights = kit.weights, ONE[1] * .6 + ONE[0] * .4
    kit.add('web', hoop.belt(.0040, .003, high=.038))
    kit.add('polymer', buckle(.044, .052, .0080).turned(2, np.pi / 2), hoop.at(0, 0, .007))
    pouch(kit, hoop.at(42, -.010, .007), .100, .096, .042, flap=.40)
    pouch(kit, hoop.at(-44, -.010, .007), .076, .100, .036, flap=.42, close='snap')
    at = hoop.at(-66, -.006, .007)
    kit.add('web', rbox(.044, .060, .026, .005, skip='z').moved(0, 0, .013), at)
    kit.add('blue', rbox(.036, .030, .018, .006).moved(0, .036, .013), at)
    kit.weights = own


def _aid_bag(kit, t):
    """A bag with compartments on a strap over the right shoulder."""
    hoop = Hoop(t, .960, .05)
    f = hoop.at(98, -.060, .030)
    own, kit.weights = kit.weights, ONE[0] * .8 + ONE[11] * .2
    kit.add('bag', rbox(.320, .215, .130, .024, grid=(2, 2), bulge=.010, skip='', round_=2).moved(z=.066), f)
    kit.add('bag', rbox(.270, .130, .034, .012, bulge=.006, skip='z', grid=(2, 1)).moved(0, -.030, .148), f)
    zipper(kit, f.moved(0, .026, .1660), .230)
    zipper(kit, f.moved(0, .088, .1310), .280)
    kit.add('silver', chip(.300, .022, .0020).moved(0, .064, .1360), f).add('silver', chip(.262, .020, .0020).moved(0, -.076, .1670), f)
    patch(kit, f.moved(0, -.026, .1690), .060, .060, area=CROSS, rim='white')
    for s in (-1, 1):
        side = Frame(f.moved(s * .160, -.020, .066).at, np.stack([-f.axes[2] * s, f.axes[1], f.axes[0] * s]))
        pouch(kit, side, .092, .130, .030, flap=.40)
        kit.add('web', fold([(.004, .108), (.060, .114), (.128, .104), (.142, .070), (.142, -.040), (.170, -.050), (.171, -.100)], .026, .0022), f.moved(s * .108))
        kit.add('polymer', buckle(.036, .042, .0070), f.moved(s * .108, .002, .1730))
        kit.add('steel', torus(.0150, .0026, 10, 4), Frame(f.moved(s * .163, .096, .066).at, np.stack([f.axes[2], f.axes[1], -f.axes[0]])))
    # Handles on top and the strap across the chest.
    kit.add('web', pipe([(-.060, .106, .066), (-.052, .142, .066), (0, .152, .066), (.052, .142, .066), (.060, .106, .066)], .0080, 6, ends=False), f)
    a, b = f.moved(-.163, .108, .066).at, f.moved(.163, .108, .066).at
    solid = t.solid
    ray = lambda x, y, s: solid.cast(np.array([[x, y, .4 * s]]), [0, 0, -s], .010)[0]
    top, way = over_shoulder(t, [-.105, -.098, -.090], .008, a=(.25, np.pi - .35), count=7)
    line = np.concatenate([[b if b[2] > a[2] else a], [ray(.120, 1.075, 1), ray(.050, 1.190, 1), ray(-.030, 1.290, 1)], top, [ray(-.030, 1.270, -1), ray(.055, 1.160, -1), ray(.130, 1.060, -1)], [a if b[2] > a[2] else b]])
    line = bezier(line, 31)
    _, out = solid.distance(line)
    weights = on_trunk(t)(line)
    k = np.clip((line[:, 1] - .98) / .12, 0, 1)[:, None]
    kit.add('web', band(line, out, .038, .0030, ends=False), weights=weights * k + kit.weights * (1 - k))
    pad, _ = over_shoulder(t, [-.105, -.098, -.090], .011, a=(.45, np.pi - .6), count=7)
    kit.add('carrier', band(pad, way, .060, .0100, bevel=.004), weights=on_trunk(t)(pad))
    kit.weights = own
