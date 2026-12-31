"""What uniforms carry, seen from one metre: pouches, magazines, radios, tools.

Every function adds its part to a Kit at a frame whose z looks away from the
body. The back of a part lies on z = 0, its middle on x = y = 0."""
import numpy as np
from atlas import GEAR as GEAR_CELL, HELMET, KITBAG, PLAIN
from gear_kit import Geo, band, bolt, buckle, coil, fold, join, lathe, pipe, rbox, rect, slab, torus
from piece import AS_PAINTED, GEAR, SHOES, unit

def look(cell, finish=GEAR, kind='default', size=(.05, .05), **more):
    return dict(cell=cell, finish=finish, kind=kind, size=size, **more)


# One picture of webbing holds four straps above each other: with two rows of
# stitches, plain, with a coloured line, and an edge binding.
def bags(finish=SHOES):
    """Cloth, webbing and padding that take the tint of a finish."""
    strip = lambda row: dict(strip=(0, .25 * row + .01, 1, .25 * row + .24), long=.25)
    cloth = dict(cell=GEAR_CELL['nylon'], finish=finish, kind='canvas', size=(.25, .125))
    return dict(nylon=dict(cloth), carrier=dict(cloth), web=dict(cell=GEAR_CELL['webbing'], finish=finish, kind='nylon', size=(.25, .03), area=(0, .27, 1, .48), **strip(0)),
                plain=dict(cell=GEAR_CELL['webbing'], finish=finish, kind='nylon', size=(.25, .03), area=(0, .27, 1, .48), **strip(1)))


def materials(**change):
    """What every part is made of. Bags and webbing take the colour that the
    person has for boots and belts, everything else is painted."""
    metal, rubber = dict(size=(.25, .125), area=(0, 0, 1, .5)), dict(size=(.25, .125))
    own = dict(**bags(), polymer=look(GEAR_CELL['rubber'], kind='plastic', **rubber), rubber=look(GEAR_CELL['rubber'], kind='rubber', **rubber),
               steel=look(GEAR_CELL['metal'], kind='metal', **metal), dark=look(GEAR_CELL['metal'], kind='painted', size=(.25, .06), area=(0, .52, 1, 1)),
               glass=look(PLAIN['glass'], kind='glass'), visor=look(PLAIN['glass'], kind='glass'), gold=look(PLAIN['gold'], kind='polished'), copper=look(PLAIN['orange'], kind='polished'),
               red=look(PLAIN['red'], kind='plastic'), white=look(PLAIN['white'], kind='plastic'), yellow=look(PLAIN['yellow'], kind='painted'), silver=look(GEAR_CELL['tape'], AS_PAINTED, 'tape', (.25, .05), area=(0, 0, 1, .4)),
               leather=look(GEAR_CELL['leather'], GEAR, 'leather', (.25, .125)), tan=look(PLAIN['tan'], kind='leather'), navy=look(PLAIN['navy'], kind='painted'), blue=look(PLAIN['blue'], kind='painted'),
               mat=look(KITBAG, AS_PAINTED, 'canvas', (.25, .13)), cover=look(HELMET, AS_PAINTED, 'canvas', (.50, .31)), patent=look(PLAIN['black'], kind='polished'))
    return {**own, **change}


def far(pieces):
    """The plain parts from which the levels beyond the close-up are made."""
    for piece in pieces:
        piece.levels = tuple(k for k in piece.levels if k)
    return pieces


def pouch(kit, frame, w, h, d, *, flap=.45, close='buckle', cloth='nylon', edge=.007, tab=True):
    """A pouch with a flap that goes over its top. close: buckle, snap or None."""
    kit.add(cloth, rbox(w, h, d, edge, bulge=min(.005, d * .16), skip='z', grid=(2, 2)).moved(z=d / 2), frame)
    # Piping around the front, where the panels are sewn together.
    x, y = w / 2 - edge * .55, h / 2 - edge * .55
    way = [(-x, y), (-x, -y + .004), (-x + .004, -y), (x - .004, -y), (x, -y + .004), (x, y)]
    kit.add('web', pipe([(a, b, d - edge * .30) for a, b in way], .0014, 3, ends=False), frame)
    if not flap:
        return kit
    top, end = h / 2, h / 2 - h * flap
    kit.add(cloth, fold([(-.0005, top + .002), (d * .5, top + .0045), (d + .0015, top - .004), (d + .0065, top - h * flap * .55), (d + .0055, end)], w + .005, .0026), frame)
    if close == 'buckle':
        kit.add('web', fold([(d * .35, top + .0066), (d + .0036, top - .0035), (d + .0095, top - h * flap * .55), (d + .0085, end - .004)], .020, .0016), frame)
        kit.add('polymer', buckle(.027, .028, .0055), frame.moved(0, end - .012, d + .0062))
        kit.add('web', fold([(d + .0050, end - .022), (d + .0052, end - .035), (d * .98, max(end - .055, -h / 2 + .004))], .020, .0016), frame)
    elif close == 'snap':
        kit.add('steel', bolt(.0048, .0022, 8), frame.moved(0, end + .012, d + .0084))
    if tab:
        kit.add('web', fold([(d + .0062, end + .004), (d + .0085, end - .006), (d + .0070, end - .016)], .012, .0018), frame.moved(w * .28))
    return kit


def magazine(kit, frame, w=.062, h=.052, d=.022):
    """The end of a rifle magazine that looks out of its pouch, floor plate up."""
    kit.add('polymer', rbox(w, h, d, .003, skip='y').moved(0, 0, 0), frame)
    kit.add('polymer', rbox(w + .006, .009, d + .005, .0025).moved(0, h / 2 + .003, 0), frame)
    for y in (-.006, .004, .014):
        kit.add('polymer', rbox(w * .72, .0030, .0020, .0008, skip='z').moved(0, y, d / 2 + .0006), frame)
    return kit


def mag_pouch(kit, frame, w=.074, h=.108, d=.030, *, lean=0.):
    """An open pouch with a magazine and an elastic with a pull tab over it."""
    f = frame.turned(2, lean)
    kit.add('nylon', rbox(w, h, d, .006, bulge=.003, skip='z', grid=(2, 2)).moved(z=d / 2), f)
    magazine(kit, f.moved(0, h / 2 + .010, d * .50), w=w - .010)
    # The hem of the opening.
    kit.add('web', join(fold([(d + .0016, h / 2 + .002), (d + .0016, h / 2 - .012)], w * .98, .0018)), f)
    for x in (-w * .22, w * .22):
        kit.add('web', fold([(d + .0024, h / 2 - .030), (d + .0050, -.004), (d + .0024, -h / 2 + .012)], .018, .0016), f.moved(x))
        kit.add('web', rbox(.022, .0035, .0018, .0006, skip='z').moved(x, -h / 2 + .017, d + .0046), f)
        kit.add('web', rbox(.022, .0035, .0018, .0006, skip='z').moved(x, h / 2 - .034, d + .0046), f)
    kit.add('rubber', pipe([(-w * .36, h / 2 - .008, d + .0036), (-w * .30, h / 2 + .030, d * .92), (-w * .10, h / 2 + .043, d * .60), (w * .10, h / 2 + .043, d * .60), (w * .30, h / 2 + .030, d * .92), (w * .36, h / 2 - .008, d + .0036)], .0017, 3, ends=False), f)
    kit.add('web', fold([(d * .85, h / 2 + .043), (d * 1.12, h / 2 + .052), (d * 1.22, h / 2 + .030)], .014, .0022), f)
    return kit


def radio(kit, frame, *, w=.058, h=.125, d=.034, aerial=.17, cord=None):
    """A handset: housing, keypad, display, two knobs and a rubber aerial."""
    kit.add('polymer', rbox(w, h, d, .005, skip='y').moved(z=d / 2), frame)
    top = frame.moved(0, h / 2, d / 2)
    up = lambda x: type(frame)(top.moved(x).at, np.stack([top.axes[0], -top.axes[2], top.axes[1]]))
    kit.add('rubber', lathe([(.0072, 0), (.0066, .014), (.0052, .020), (.0038, aerial), (0, aerial + .002)], 6), up(-w * .30))
    for x, r in ((.02, .0070), (.33, .0060)):
        kit.add('polymer', lathe([(r, 0), (r * .92, .011), (0, .012)], 7), up(x * w))
    kit.add('glass', slab(rect(w * .66, .020), .0010, .0005).moved(0, h * .22, d), frame)
    for row in range(2):
        for x in (-1, 0, 1):
            kit.add('rubber', rbox(.0110, .0070, .0022, .0009, skip='z').moved(x * .0140, h * .02 - row * .0125, d + .0008), frame)
    kit.add('polymer', rbox(.006, .034, .014, .002).moved(-w / 2 - .0015, h * .12, d * .5), frame)
    return kit


def microphone(kit, frame, *, w=.046, h=.062, d=.024):
    """The loudspeaker microphone that is clipped to the shoulder."""
    kit.add('polymer', rbox(w, h, d, .006, skip='z').moved(z=d / 2), frame)
    for k in range(5):
        kit.add('dark', rbox(w * .62, .0022, .0018, .0006, skip='z').moved(0, h * .30 - k * .0052, d + .0004), frame)
    kit.add('dark', lathe([(.0075, 0), (.0075, .0015), (.0060, .0024), (0, .0024)], 10).moved(0, -h * .22, d - .0004), frame)
    kit.add('polymer', rbox(.007, h * .5, .012, .002).moved(w / 2 + .001, 0, d * .5), frame)
    kit.add('rubber', lathe([(.0052, 0), (.0046, .014), (.0030, .018)], 6).turned(0, np.pi / 2).moved(0, -h / 2, d * .45), frame)
    return kit


def grenade(kit, frame):
    """A closed round pouch with a strap over its lid."""
    body = lathe([(.0, -.040), (.0265, -.039), (.0300, -.028), (.0300, .020), (.0240, .035), (0, .040)], 9, .2).turned(0, -np.pi / 2)
    kit.add('nylon', body.moved(0, 0, .027), frame)
    kit.add('web', fold([(.004, .044), (.030, .0455), (.054, .034), (.0605, .010), (.0600, -.014)], .021, .0020), frame)
    kit.add('steel', bolt(.0050, .0022, 8), frame.moved(0, -.004, .0622))
    kit.add('web', fold([(.0600, -.012), (.0630, -.020), (.0600, -.028)], .013, .0018), frame)
    kit.add('web', fold([(.0588, .004), (.0588, -.036)], .036, .0014), frame)
    return kit


def torch(kit, frame, long=.125):
    """A flashlight that hangs head down in its loop."""
    turn = type(frame)(frame.moved(0, 0, .017).at, np.stack([frame.axes[0], frame.axes[2], -frame.axes[1]]))
    kit.add('dark', lathe([(0, -long * .5), (.0112, -long * .48), (.0115, long * .12), (.0165, long * .28), (.0162, long * .49), (.0125, long * .5), (.0120, long * .46)], 9), turn)
    kit.add('glass', lathe([(.0122, long * .465), (0, long * .475)], 10), turn)
    for k in range(3):
        kit.add('dark', torus(.0117, .0012, 8, 3).moved(0, 0, -long * .36 + k * .012), turn)
    kit.add('leather', band([(np.sin(a) * .0135, .012, .017 - np.cos(a) * .0135) for a in np.linspace(.2, 2 * np.pi - .2, 11)], [(np.sin(a), 0, -np.cos(a)) for a in np.linspace(.2, 2 * np.pi - .2, 11)], .026, .0024), frame)
    return kit


def holster(kit, frame, *, shell='polymer', long=.170):
    """A service pistol in a hard holster. The muzzle points down, the grip looks
    backwards."""
    f = frame
    kit.add(shell, rbox(.046, long, .040, .008, skip='z', grid=(1, 2)).moved(0, -.012, .026), f)
    kit.add(shell, slab([(-.034, -.040), (.034, -.040), (.040, .010), (.034, .062), (-.034, .062), (-.040, .010)], .008, .002).moved(0, .010, 0), f)
    kit.add(shell, rbox(.050, .020, .046, .006).moved(0, -long / 2 - .006, .024), f)
    # Slide and rear sight above the shell, the hood that holds it.
    kit.add('dark', rbox(.027, .050, .030, .003, skip='y').moved(.003, long / 2 + .005, .028), f)
    for k in range(5):
        kit.add('dark', rbox(.0288, .0022, .022, .0006).moved(.003, long / 2 + .008 + k * .0044, .028), f)
    kit.add('dark', rbox(.022, .006, .010, .001).moved(.003, long / 2 + .032, .038), f)
    kit.add(shell, fold([(.008, long / 2 + .026), (.026, long / 2 + .037), (.050, long / 2 + .022), (.050, long / 2 - .012)], .014, .0030), f.moved(.016))
    # The grip leans back, with its checkered sides.
    grip = Geo(*_leaning(.030, .096, .031, -.30))
    kit.add('rubber', grip.moved(-.040, long / 2 - .018, .028), f)
    kit.add('dark', rbox(.036, .009, .034, .003).turned(2, -.30).moved(-.056, long / 2 - .066, .028), f)
    kit.add('steel', bolt(.0040, .0018, 6), f.moved(0, -.030, .046))
    kit.add('steel', bolt(.0040, .0018, 6), f.moved(0, .040, .046))
    return kit


def _leaning(w, h, d, angle):
    g = rbox(w, h, d, .007, grid=(1, 2))
    g = g.turned(2, angle)
    return g.points, g.tris


def cuffs(kit, frame):
    """A case for handcuffs, with one ring looking out."""
    pouch(kit, frame, .064, .072, .026, flap=.62, close='snap', cloth='leather', edge=.009, tab=False)
    kit.add('steel', torus(.021, .0032, 14, 5).sized(1, 1, 1).moved(.0, .034, .014), frame)
    return kit


def shears(kit, frame):
    """Rescue scissors: two rings and the blades that go into a pocket."""
    for s in (-1, 1):
        kit.add('red', torus(.0135, .0032, 12, 5).sized(.85, 1.15, 1).moved(s * .0135, .020, .006), frame)
        kit.add('red', rbox(.007, .030, .006, .002).turned(2, s * .22).moved(s * .0050, -.004, .006), frame)
    kit.add('steel', slab([(-.0070, 0), (.0070, 0), (.0050, -.060), (-.0020, -.062)], .003, .0006).moved(0, -.016, .004), frame)
    kit.add('steel', bolt(.0035, .0018, 6), frame.moved(0, -.018, .0075))
    return kit


# Where the emblems lie in their cell.
CITY, GUARD, RANK, CROSS = (.02, .02, .48, .98), (.505, .02, .995, .49), (.505, .52, .745, .98), (.755, .52, .995, .98)


def patch(kit, frame, w, h, cell=None, *, rim='web', area=(0, 0, 1, 1)):
    """Letters or an emblem on a sewn patch. cell: its picture, area: the part of
    it, one of the emblems by default."""
    cell = cell or GEAR_CELL['emblem']
    kit.add(rim, slab(rect(w + .008, h + .008, .003), .0024, .0008), frame)
    name = f'picture{cell.sheet}-{cell.x}-{cell.y}'
    kit.materials.setdefault(name, look(cell, AS_PAINTED, 'canvas'))
    x, y = w / 2, h / 2
    left, top, right, bottom = area
    chart = np.array([(left, bottom), (right, bottom), (right, top), (left, top)], float)
    kit.add(name, Geo([(-x, -y, .0027), (x, -y, .0027), (x, y, .0027), (-x, y, .0027)], [(0, 1, 2), (0, 2, 3)]), frame, chart=chart)
    return kit


def shield(kit, frame, size=.030, *, metal='gold', heart='navy'):
    """The invented badge of Breakwater: a shield with a rising sun over waves."""
    outline = [(-.62, .86), (-.30, .78), (0, 1.0), (.30, .78), (.62, .86), (.78, .52), (.70, -.10), (.40, -.66), (0, -1.0), (-.40, -.66), (-.70, -.10), (-.78, .52)]
    kit.add(metal, slab(np.array(outline) * size, .0032, .0010), frame)
    kit.add(heart, slab(np.array(outline) * size * .66, .0012, .0004).moved(z=.0030), frame)
    kit.add(metal, lathe([(.24 * size, 0), (.22 * size, .0012), (0, .0016)], 10).moved(0, size * .10, .0040), frame)
    for k in range(7):
        a = np.pi * (k + .5) / 7
        kit.add(metal, rbox(.05 * size, .17 * size, .0012, .0003, skip='z').turned(2, a - np.pi / 2).moved(np.cos(a) * size * .38, size * .10 + np.sin(a) * size * .38, .0044), frame)
    for k in range(2):
        kit.add(metal, rbox((.78 - .24 * k) * size, .06 * size, .0014, .0004, skip='z').moved(0, -size * (.16 + .16 * k), .0044), frame)
    return kit


def cable(kit, points, r=.0024, *, material='rubber', count=14, weights=None, sides=5, curly=0, wide=.0052):
    """A lead through the given places. curly: number of turns."""
    from loft import bezier
    if curly:
        geo = coil(points, wide, r, curly)
        w = None if weights is None else weights(geo.points)
        return kit.add(material, geo, weights=None if w is None else _by_row(geo, w))
    path = bezier(points, count)
    return kit.add(material, pipe(path, r, sides), weights=None if weights is None else weights(path))


def on_trunk(tailor):
    """Weights for what is worn on the trunk. Below the armpits the arm that hangs
    beside it counts for nothing, or it would pull the part along when it lifts."""
    def weights(p):
        w = tailor.follow(p)
        w[:, 5:11] *= np.clip((np.reshape(p, (-1, 3))[:, 1:2] - 1.34) / .08, 0, 1)
        w = w + np.eye(17)[2] * 1e-6
        return w / w.sum(1, keepdims=True)
    return weights


def _by_row(geo, w):
    """One row of weights per point of the path, from those of all points."""
    out = np.zeros((geo.row.max() + 1, 17))
    np.add.at(out, geo.row, w)
    return out / out.sum(1, keepdims=True)


def conform(shape, geo, sign=1, reach=.40):
    """Lays a flat part on cloth: x and y stay, z becomes the height over it."""
    p = np.column_stack([geo.points[:, 0], geo.points[:, 1], np.full(len(geo.points), reach * sign)])
    base = shape.cast(p, [0, 0, -sign], 0)
    # A ray that passes beside the body runs on for metres. Such a corner goes to
    # the side of the body instead, looked for from within: outside hangs the arm.
    lost = base[:, 2] * sign < -.05
    if lost.any():
        base[lost] = shape.onto(p[lost] * [.8, 1, 0], 0, 6)
    _, normal = shape.distance(base)
    normal = unit(normal * [.6, .6, 1])
    return Geo(base + normal * geo.points[:, 2:3], geo.tris if sign > 0 else geo.tris[:, ::-1], geo.row)
