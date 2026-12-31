"""Boots, troopers and soldiers.

Every uniform is dressed twice. The plain boxes of gear.py make the levels
further away, the parts of gear_*.py replace them in the close-up."""
import numpy as np
import gear
import trim
from atlas import LEGS, PLAIN, SHOE, SLEEVES, TOPS
from gear_body import Hoop, backpack, carrier, knee_pads, load_belt, over_shoulder, pack_straps, shoulder_pads, sides, thigh_rig, zipper
from gear_kit import Frame, Kit, band, bolt, facing, fold, lathe, pipe, rbox, rect, slab
from gear_parts import CITY, CROSS, GUARD, RANK, cable, far, grenade, holster, mag_pouch, materials, patch, pouch, radio
from piece import AS_PAINTED, CLOSE, SHOES
from shoes import BOOT, shoes

ONE = np.eye(17)


def boots(t, kind, *, laces=True):
    """Duty boots with eyelets, laces and a loop to pull them on."""
    pieces = t.cover(shoes(t, kind, cell=SHOE['duty'], sole_cell=PLAIN['rubber']))
    if not laces:
        return pieces
    kit = Kit('laces', ONE[13], materials(), CLOSE)
    top = kind['rings'][-2][0]
    for side, sign, leg in (('L', 1, 11), ('R', -1, 14)):
        upper = next(p for p in pieces if p.name == f'shoe.{side}')
        shape = gear_shape(upper)
        ankle = t.joints[leg + 2]
        ahead = np.array([np.sin(sign * .13), 0, np.cos(.13)])
        across = np.array([np.cos(.13), 0, -np.sin(sign * .13)])

        def on(f, x, lift):
            """f: from the instep (0) up the shin (1)."""
            y = np.interp(f, [0, .35, 1], [.088, .118, top - .018])
            a = np.interp(f, [0, .35, 1], [.95, .45, .0])
            way = ahead * np.cos(a) + np.array([0, 1., 0]) * np.sin(a)
            start = ankle * [1, 0, 1] + ahead * np.interp(f, [0, .35, 1], [.050, .020, .0]) + [0, y - np.sin(a) * .02, 0] + across * x
            return shape.cast((start + way * .16)[None], -way, lift)[0], way
        n = 6 if top > .18 else 4
        for k in range(n):
            f = k / (n - 1)
            w = ONE[leg + 1] * np.clip(f * 1.8 - .3, 0, 1) + ONE[leg + 2] * (1 - np.clip(f * 1.8 - .3, 0, 1))
            a, way = on(f, -.015, .0030)
            b, _ = on(f, .015, .0030)
            m, _ = on(min(1, f + .06), 0, .0052)
            kit.add('rubber', pipe([a, m, b], .0024, 3, ends=False), weights=w)
            for p in (a, b):
                kit.add('steel', bolt(.0038, .0020, 6), facing(p - way * .0018, way), weights=w)
        a, way = on(1, 0, .0050)
        for s in (-1, 1):
            loop = [a, a + across * s * .016 + [0, .006, 0] + way * .004, a + across * s * .026 + [0, -.010, 0] + way * .003, a + across * s * .010 + [0, -.006, 0] + way * .003]
            kit.add('rubber', pipe(loop, .0019, 3, ends=False), weights=ONE[leg + 1])
        back = shape.cast((ankle * [1, 0, 1] + [0, top - .010, 0] - ahead * .16)[None], ahead, .001)[0]
        kit.add('web', fold([(.001, -.034), (.0045, -.012), (.0070, .002), (.0020, .005), (-.004, -.004)], .018, .002), facing(back, -ahead), weights=ONE[leg + 1])
    return pieces + kit.pieces()


def gear_shape(piece):
    from piece import Shape
    return Shape(piece.points, piece.tris)


def combat(t, *, camo=False, text=None, pack=False, load='rifle', drop=False, plates=False, name=None):
    """Troopers and soldiers. load: rifle, radio, lead (a sergeant) or belt (a
    machine gunner)."""
    cells = ('camo', 'camo', 'camo') if camo else ('cargo', 'uniform', 'plain')
    paint = dict(finish=AS_PAINTED) if camo else {}
    legs = t.cover(t.trousers(cell=LEGS[cells[0]], hem=.215, tube=(.092, .080, .078), long=.09, blouse=.060, **paint))
    t.leg_pieces = legs
    out = boots(t, BOOT) + legs
    out += t.cover(t.top(cell=TOPS[cells[1]], sleeve_cell=SLEEVES[cells[2]], hem=.88, arm=(.074, .064, .052), cuff=.040, sleeve_long=.09, long=.05, hang=.12, ease=.012, **paint))
    out.append(trim.stand_collar(t, gap=.22, height=.034, out=.010, cell=TOPS[cells[1]], **paint))
    plain, front, back = gear.vest(t, text=text, pouches='rifle')
    plain += gear.pads(t, legs) + gear.radio(t, x=.095, y=1.345)
    dark = dict(cell=PLAIN['web'], finish=SHOES)
    plain += gear.hip_belt(t, y=.945, pouches=[(62, [.034, .052, .022], .020), (100, [.036, .050, .024], .020), (-128, [.036, .048, .024], .016)], holster=-92, **dark)
    out += far(plain + (gear.backpack(t) if pack else []))
    looks = materials()
    out += _chest(t, front, back, looks, load=load, text=text, pack=pack)
    out += _hips(t, looks, load=load, drop=drop, text=text)
    out += knee_pads(t, looks, shell='polymer' if text else 'rubber').pieces() + sleeves(t, looks, area=CITY if text else GUARD).pieces()
    if plates:
        out += shoulder_pads(t, looks).pieces()
    if pack:
        kit = backpack(t, looks, aerial=load == 'radio', roll=load != 'radio')
        out += pack_straps(kit, t).pieces()
    return out


def sleeves(t, looks, *, area=None, wide=.070):
    """Patches on the upper arms and hard caps over the knuckles of the gloves."""
    kit, j = Kit('armgear', ONE[5], looks, CLOSE), t.joints
    for s, arm in ((1, 5), (-1, 8)):
        if area:
            p = j[arm] * .60 + j[arm + 1] * .40
            at = t.shape.cast((p + [s * .14, 0, 0])[None], [-s, 0, 0], .0015)[0]
            kit.weights = ONE[arm]
            patch(kit, facing(at, [s, .10, .04]), wide, wide * (1.16 if area == CITY else .60), area=area, rim='nylon')
        kit.weights = ONE[arm + 2]
        way = j[arm + 2] - j[arm + 1]
        way = way / np.linalg.norm(way)
        side = np.cross(way, [s, 0, 0])
        side = side / np.linalg.norm(side)
        out = np.cross(side, way) * s
        out = out * np.sign(out[0] * s)
        on = lambda far, across: facing(t.bare.cast((j[arm + 2] + way * far + side * across + out * .09)[None], -out, .0030)[0], out, -way)
        for k in range(4):
            kit.add('rubber', rbox(.0150, .0230, .0065, .0024, skip='z').moved(0, 0, .0028), on(.092 - .003 * abs(k - 1.3), -.0270 + .0180 * k))
        kit.add('nylon', rbox(.044, .030, .0050, .0018, skip='z').moved(0, 0, .0020), on(.052, 0))
    return kit


def _chest(t, front, back, looks, *, load, text, pack):
    kit, f, b = carrier(t, front, back, looks, rows_front=(1.206, 1.244, 1.282) if load != 'lead' else (1.10, 1.138, 1.176, 1.214, 1.252, 1.290), rows_back=() if pack else (1.10, 1.138, 1.176, 1.214, 1.330))
    hoop = Hoop(t, 1.155, .122)
    sides(kit, t, hoop)
    if load in ('rifle', 'radio'):
        for k, x in enumerate((-.081, 0, .081)):
            mag_pouch(kit, f.frame(x, 1.128, .002), lean=.012 * (k - 1))
    elif load == 'belt':
        for x in (-.066, .066):
            pouch(kit, f.frame(x, 1.130, .002), .118, .118, .046, flap=.40)
        _cartridges(kit, t, f)
    else:
        for x in (-.090, -.020):
            mag_pouch(kit, f.frame(x, 1.128, .002), w=.066)
        pouch(kit, f.frame(.070, 1.132, .002), .080, .110, .030, flap=.38)
    if text:
        patch(kit, f.frame(0, 1.302, .003), .148, .037, text)
        patch(kit, b.frame(0, 1.268, .003), .215, .054, text)
        kit.add('silver', slab(rect(.060, .022, .002), .002, .0006), f.frame(-.030, 1.262, .003))
    else:
        # A pocket for papers with the invented badge of the city guard on it.
        pouch(kit, f.frame(-.036, 1.262, .002), .110, .070, .016, flap=0, close=None, edge=.006)
        zipper(kit, f.frame(-.036, 1.288, .0180), .092)
        patch(kit, f.frame(-.046, 1.254, .0185), .060, .030, area=GUARD)
        patch(kit, f.frame(-.004, 1.254, .0185), .024, .024, area=RANK, rim='nylon')
    _signals(kit, t, f, load=load, text=text)
    if load != 'belt':
        for turn in (64, 82) if load != 'radio' else (64,):
            at = hoop.at(turn, -.004, .0135)
            before = kit.weights
            kit.weights = t.rigid(at.at)
            grenade(kit, at)
            kit.weights = before
    side = hoop.at(-78, -.006, .0135)
    before, kit.weights = kit.weights, t.rigid(side.at)
    pouch(kit, side, .092, .108, .044, flap=.42)
    # White on green stands for first aid everywhere.
    patch(kit, side.moved(0, .020, .0500), .032, .032, area=CROSS, rim='nylon')
    kit.weights = before
    return kit.pieces()


def _signals(kit, t, f, *, load, text):
    """Radio on the left side of the chest, its lead and the button to talk."""
    at = f.frame(.108, 1.258, .002).turned(2, -.05)
    kit.add('nylon', rbox(.066, .092, .040, .006, skip='z').moved(0, -.012, .020), at)
    kit.add('web', fold([(.041, .020), (.0435, .004), (.041, -.040)], .024, .002), at)
    radio(kit, at.moved(0, .012, .003), w=.056, h=.112, d=.033, aerial=.150 if load != 'radio' else .205)
    path, way = over_shoulder(t, .098, .017, a=(.10, 1.4), count=9)
    talk = facing(path[2] + way[2] * .002, way[2])
    w = t.follow(path[2][None])[0]
    kit.add('polymer', rbox(.036, .046, .014, .004, skip='z').moved(z=.007), talk, weights=w)
    kit.add('dark', lathe([(.0120, 0), (.0120, .0030), (.0095, .0045), (0, .0045)], 10).moved(0, .004, .0138), talk, weights=w)
    kit.add('polymer', rbox(.014, .010, .020, .002).moved(0, -.026, .010), talk, weights=w)
    start = f.frame(.100, 1.318, .030).at
    end = talk.at + way[2] * .010 + [0, -.028, .004]
    cable(kit, [start, start * .5 + end * .5 + [.022, .004, .022], end], .0024, count=7, sides=4)
    # Another lead goes on to the ear.
    ear = path[6] + way[6] * .004
    cable(kit, [talk.at + way[2] * .012, path[4] + way[4] * .006, ear, ear + [-.012, .045, -.020]], .0020, count=8, sides=3, weights=lambda p: t.follow(p))
    if not text and load != 'radio':
        # A strap to stop bleeding, folded and ready, with its wooden stick.
        p, v = over_shoulder(t, -.098, .017, a=(.12, 1.4), count=9)
        q = facing(p[2], v[2])
        w = t.follow(p[2][None])[0]
        kit.add('web', rbox(.030, .070, .013, .004, skip='z').moved(z=.007), q, weights=w)
        kit.add('dark', lathe([(0, -.034), (.0045, -.034), (.0045, .034), (0, .034)], 6).turned(0, np.pi / 2).moved(.004, 0, .0165), q, weights=w)
        kit.add('red', rbox(.032, .012, .0145, .003, skip='z').moved(0, .026, .007), q, weights=w)
        kit.add('white', rbox(.022, .010, .0010, .0003, skip='z').moved(0, -.024, .0140), q, weights=w)


def _cartridges(kit, t, f):
    """A belt of cartridges across the chest."""
    a = np.linspace(0, 1, 34)
    x = .100 - .215 * a
    y = 1.350 - .235 * a - .020 * np.sin(a * np.pi)
    pts = np.array([f.frame(u, v, .034 if k < 3 else .012 + .022 * np.clip((1.24 - v) / .04, 0, 1)).at for k, (u, v) in enumerate(zip(x, y))])
    along = np.gradient(pts, axis=0)
    for p, d in zip(pts, along):
        d = d / np.linalg.norm(d)
        up = np.cross([0, 0, 1.], d)
        frame = Frame(p, np.array([d, np.cross(up, d), up]))
        kit.add('gold', lathe([(0, -.024), (.0048, -.024), (.0050, .012), (.0032, .018), (.0032, .021)], 6), frame)
        kit.add('copper', lathe([(.0031, .021), (.0026, .030), (.0010, .036), (0, .0365)], 6), frame)
        kit.add('dark', rbox(.0066, .0070, .010, .0015).moved(0, 0, -.004), frame)


def _hips(t, looks, *, load, drop, text):
    kit, hoop = load_belt(t, looks, y=.945, high=.046, keepers=(26, -26, 158, -158))
    f = lambda turn, dy=0.: hoop.at(turn, dy, .0085)
    for turn in (47, 60):
        mag_pouch(kit, f(turn, -.012), w=.036, h=.082, d=.024)
    pouch(kit, f(86, -.030), .098, .124, .050, flap=.36)
    pouch(kit, f(-128, -.022), .092, .098, .046, flap=.42, close='snap')
    pouch(kit, f(132, -.022), .090, .094, .044, flap=.42, close='buckle')
    if text:
        # Plastic ties hang in a bundle at the back.
        at = f(-158, -.030)
        for k in range(5):
            x = -.012 + .006 * k
            ring = np.linspace(-.25 * np.pi, 1.25 * np.pi, 8)
            kit.add('white', band([(x + .003 * np.sin(k), -.030 + np.sin(v) * .050, .012 + np.cos(v) * .010 + .003 * k) for v in ring], [(0, np.sin(v), np.cos(v) + .3) for v in ring], .0048, .0014, ends=False), at)
        kit.add('web', rbox(.040, .014, .026, .003).moved(0, .004, .014), at)
    if drop:
        thigh_rig(kit, t, -1, looks=looks)
    else:
        own, kit.weights = kit.weights, ONE[0] * .6 + ONE[14] * .4
        holster(kit, f(-90, -.070))
        kit.weights = own
    return kit.pieces()
