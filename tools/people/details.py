"""What is sewn on civilian clothes: plackets, buttons, pockets, cuffs, zips.
All of it lies on the finished garment, see surface.py, and is only drawn close up."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN
from loft import bezier, sheet, tube
from piece import AS_PAINTED, COAT, GEAR, TROUSERS, unit
import surface
from surface import applied, button, quad, strip

UPPER_ARM = .303


def like(piece, **more):
    """The cloth of a garment for something that is sewn on it. The chart stays
    in one calm place of the cell."""
    return dict(cell=piece.cell, finish=piece.finish, kind=piece.kind, levels=(0,), **more)


def calm(rows, columns, s=(.06, .16), t=(.40, .58)):
    """A chart for patches: a piece of the back without seams."""
    return np.stack(np.meshgrid(np.linspace(*s, columns + 2), np.linspace(*t, rows + 2)), -1)


def patch(name, S, places, piece, **more):
    places = np.asarray(places)
    return applied(name, S, places, chart=calm(*places.shape[:2]), **{**like(piece), **more})


def buttons(S, turn, heights, *, radius=.0058, cell='white', kind='plastic', sides=8, lift=.0004, finish=AS_PAINTED):
    return [button(f'button{k}', S, turn, y, radius=radius, thick=radius * .42, sides=sides, lift=lift, cell=PLAIN[cell], finish=finish, kind=kind, levels=(0,), exact=True)
            for k, y in enumerate(heights)]


def flap(name, S, piece, side, inner, outer, top, low, *, slope=.008, thick=.0026, columns=6, bow=.004, welt=True):
    """A pocket with a flap at a hip. inner, outer: turns from the front."""
    a, b = .5 + side * inner, .5 + side * outer
    out = [patch(name, S, quad([(a, top), (b, top + slope), (b, low + slope), (a, low)], columns, 3, bow), piece, thick=thick)]
    if welt:
        out.append(patch(name + 'welt', S, quad([(a, top + .007), (b, top + slope + .007), (b, top + slope - .001), (a, top - .001)], columns, 2), piece, thick=thick * 1.35))
    return out


def tailored(t, top, *, bottom, hem, buttons_at, button_cell='black', square=None, breast=True, flaps=(.945, .895)):
    """Edge, buttons, flaps, breast pocket, vents and sleeve buttons of a jacket."""
    S, body = surface.trunk(t, top), top[0]
    out = []
    y = np.linspace(bottom + .012, hem + .006, 9)
    # The left front lies over the right one and falls away at the hem.
    away = .010 * ramp(y, hem + .16, hem) ** 2
    rows = np.stack([np.stack([np.full(9, .497) + away + k * .034, y], 1) for k in (0, .45, 1)], 1)
    out.append(patch('front', S, rows, body, thick=.0022))
    out += buttons(S, .507, buttons_at, radius=.0092, cell=button_cell, lift=.0022, finish=AS_PAINTED)
    if flaps:
        for side in (-1, 1):
            out += flap(f'flap{side}', S, body, side, .078, .205, *flaps)
    if breast:
        out.append(patch('breast', S, quad([(.588, 1.288), (.668, 1.297), (.668, 1.272), (.588, 1.263)], 5, 2), body, thick=.0022))
        if square:
            u = np.linspace(0, 1, 6)
            top_edge = 1.293 + .0085 * u + np.array([.004, .021, .012, .024, .010, .003])
            grid = np.stack([np.stack([.592 + .072 * u, top_edge], 1), np.stack([.592 + .072 * u, 1.284 + .0085 * u], 1)])
            out.append(applied('square', S, grid, thick=.0030, cell=PLAIN[square], finish=AS_PAINTED, kind='satin', levels=(0,)))
    for side in (-1, 1):
        if len(top) > 1 and top[1].name.endswith('.sleeves'):
            A = surface.arm(t, top[1:2], side)
            out += [button(f'cuffbutton{side}{k}', A, .70, h * UPPER_ARM, radius=.0055, thick=.0022, sides=7, cell=PLAIN[button_cell], finish=AS_PAINTED, kind='plastic', levels=(0,), exact=True)
                    for k, h in enumerate((1.80, 1.848, 1.896))]
    return out


def vent(t, top, hem, high=.17, turn=0., wide=.030):
    """The slit behind: one edge lies over the other."""
    S = surface.trunk(t, top)
    y = np.linspace(hem + high, hem + .005, 6)
    rows = np.stack([np.stack([turn + k * wide - .004 * ramp(y, hem + high, hem), y], 1) for k in (0, .5, 1)], 1)
    return [patch('vent', S, rows, top[0], thick=.0020)]


def cuffs(t, top, *, start=1.80, end=1.975, cell=None, finish=None, thick=.0022, out=0., buttons_=True, button_cell='white', kind=None, name='cuff', columns=18, turned=False):
    """A band around the end of every sleeve, with its opening and a button."""
    made = []
    sleeves = next(p for p in top if p.name.endswith('.sleeves'))
    style = like(sleeves)
    if cell is not None:
        style['cell'] = cell
    if finish is not None:
        style['finish'] = finish
    if kind is not None:
        style['kind'] = kind
    for side in (-1, 1):
        A = surface.arm(t, [sleeves], side)
        a = np.arange(columns) / columns + .70
        rows, lifts = [], []
        for h, lift in ((start, -.001), (start, thick), ((start + end) / 2, thick * 1.15), (end, thick), (end, -.0045), (end - .06, -.0050)):
            rows.append((a, np.full(columns, h * UPPER_ARM)))
            lifts.append(lift + out)
        p = np.array([A.at(u, h, lift)[0] for (u, h), lift in zip(rows, lifts)])
        w = np.array([A.at(u, h)[2] for u, h in rows])
        s = np.broadcast_to(np.linspace(.10, .90, columns), (6, columns))
        v = np.broadcast_to(np.linspace(.88, .97, 6)[:, None], (6, columns))
        piece = sheet(f'{name}{"RL"[side > 0]}', p, w.reshape(-1, 17), closed=True, chart=np.stack([s, v], -1), detail=1.6, **style)
        piece.period = 0
        made.append(surface.outward(piece, A, (.5, (start + end) / 2 * UPPER_ARM)))
        if buttons_:
            made.append(button(f'{name}button{side}', A, .74, (start + end) / 2 * UPPER_ARM, radius=.0050, thick=.0022, sides=7, lift=thick, cell=PLAIN[button_cell], finish=AS_PAINTED, kind='plastic', levels=(0,), exact=True))
    return made


def shirt_cuffs(t, *, cell='white', reach=2.045, radius=.0345):
    """The shirt that looks out of the sleeves of a jacket."""
    out, columns = [], 18
    J = t.joints
    for side, a in ((1, 5), (-1, 8)):
        way = unit(J[a + 2] - J[a + 1])
        fore = np.linalg.norm(J[a + 2] - J[a + 1])
        u = unit(np.cross(way, [0, 0, 1.]))
        v = np.cross(way, u)
        turn = np.arange(columns) / columns * 2 * np.pi
        flat = np.cos(turn)[:, None] * u * .92 + np.sin(turn)[:, None] * v * 1.06
        rows = [J[a + 1] + way * fore * (k - 1) + flat * (radius * t.build ** .5 + r) for k, r in ((1.86, 0), (reach - .012, .0008), (reach, 0), (reach, -.0030), (1.93, -.0035))]
        grid = np.array(rows)
        w = np.zeros(17)
        w[a + 1], w[a + 2] = .55, .45
        piece = sheet(f'shirtcuff{"RL"[side > 0]}', grid, w, closed=True, cell=PLAIN[cell], finish=AS_PAINTED, detail=1.4, levels=(0, 1))
        n = np.cross(*(piece.points[piece.tris[0, k]] - piece.points[piece.tris[0, 0]] for k in (1, 2)))
        if n @ (piece.points[piece.tris[0]].mean(0) - J[a + 1] - way * fore * .9) < 0:
            piece.tris = piece.tris[:, ::-1].copy()
        out.append(piece)
    return out


def placket(t, top, *, high=1.388, low=1.030, wide=.016, heights=None, cell='white', pocket=True, both=False, turn=.5, thick=.0016):
    """The strip with the buttons of a shirt, and its breast pockets."""
    S, body = surface.trunk(t, top), top[0]
    y = np.linspace(high, low, 12)
    out = [patch('placket', S, np.stack([np.stack([np.full(12, turn + k * wide), y], 1) for k in (-1, 0, 1)], 1), body, thick=thick)]
    out += buttons(S, turn, heights if heights is not None else np.arange(high - .020, low + .02, -.078), radius=.0052, cell=cell, lift=thick)
    for side in ((-1, 1) if both else (1,)) if pocket else ():
        out += chest_pocket(S, body, side, f'pocket{side}')
    return out


def chest_pocket(S, body, side, name, *, top=1.300, wide=(.066, .168), deep=.118, thick=.0015, flapped=False, cell='white'):
    a, b = .5 + side * wide[0], .5 + side * wide[1]
    middle = (a + b) / 2
    y = [top, top - .020, top - deep * .82, top - deep]
    rows = np.array([[(a, h), ((a + middle) / 2, h), (middle, h), ((b + middle) / 2, h), (b, h)] for h in y])
    # Its lower edge ends in a point.
    rows[-1, [0, 4], 1] += .020
    rows[-1, [1, 3], 1] += .009
    out = [patch(name, S, rows, body, thick=thick)]
    if flapped:
        rows = np.array([[(a, h), (middle, h), (b, h)] for h in (top + .012, top - .012, top - .030)])
        rows[-1, [0, 2], 1] += .010
        out.append(patch(name + 'flap', S, rows, body, thick=thick * 2.4))
        out.append(button(name + 'button', S, middle, top - .018, radius=.0052, lift=thick * 2.4, sides=7, cell=PLAIN[cell], finish=AS_PAINTED, kind='plastic', levels=(0,), exact=True))
    else:
        out.append(patch(name + 'edge', S, rows[:2], body, thick=thick * 1.9))
    return out


def kangaroo(t, top, *, high=1.120, low=.968):
    """The pocket of a hoodie: slanted openings for both hands."""
    S = surface.trunk(t, top)
    rows = []
    for y in np.linspace(high, low, 6):
        half = np.interp(y, [low, low + .075, high], [.158, .158, .088])
        rows.append([(.5 + half * u, y) for u in np.linspace(-1, 1, 9)])
    out = [patch('kangaroo', S, rows, top[0], thick=.0032, puff=.006, soft=.6)]
    for side in (-1, 1):
        a, b = (.5 + side * .158, low + .075), (.5 + side * .088, high)
        out.append(patch(f'pocketedge{side}', S, quad([(b[0] - side * .014, b[1]), b, a, (a[0] - side * .014, a[1])], 2, 5), top[0], thick=.0056))
    return out


def zipper(t, top, *, high=1.44, low=.95, turn=.5, metal='metal', tape='black', wide=.013, tab=True, flap_=False):
    """Two rows of teeth on their tape, with a slider and a pull."""
    S = surface.trunk(t, top)
    path = np.stack([np.full(9, turn), np.linspace(high, low, 9)], 1)
    out = [strip('ziptape', S, path, wide, count=16, thick=.0010, cell=PLAIN[tape], finish=AS_PAINTED, levels=(0, 1)),
           strip('zip', S, path, wide * .42, count=16, thick=.0024, cell=PLAIN[metal], finish=GEAR, kind='metal', levels=(0,))]
    if tab:
        p, n, w = S.at(turn, high - .012, .0035)
        path = p + np.array([[0, .004, .001], [0, -.004, .002], [0, -.016, .0015], [0, -.030, .0005]])
        out.append(tube('zippull', path, np.array([[.0032, .0024], [.0030, .0016], [.0020, .0012], [.0034, .0012]]), w, sides=6, cell=PLAIN[metal], finish=GEAR, kind='metal', levels=(0,), exact=True))
    return out


def trousers(t, legs, *, waist=1.02, back=True, fly=True, rivets=False, side_pockets=True, button_cell='metal', back_flap=False):
    """Fly, waistband button, back pockets and the edges of the front pockets."""
    front, behind = wall(legs, 1), wall(legs, -1)
    own = legs[0]
    out = []
    cloth = like(own)
    lay = lambda name, S, rows, **more: applied(name, S, np.asarray(rows, float), chart=calm(len(rows), len(rows[0]), (.60, .72), (.62, .74)), **{**cloth, **more})
    if fly:
        y = np.linspace(waist - .040, .868, 7)
        right = .030 * np.sin(np.pi / 2 * np.clip((y - .868) / .045, 0, 1)) ** .6
        out.append(lay('fly', front, np.stack([np.stack([x, y], 1) for x in (np.full(7, -.002), right * .5, right + .001)], 1), thick=.0022))
    if side_pockets:
        for side in (-1, 1):
            # A slanted or curved edge that stands open a little.
            k = np.linspace(0, 1, 6)
            x = side * (.074 + .062 * k ** 1.6)
            y = waist - .042 - .088 * k ** .72
            out.append(lay(f'pocketrim{side}', front, np.stack([np.stack([x - side * .008, y - .004], 1), np.stack([x, y], 1)], 1), thick=.0026))
            if rivets:
                for a, b in ((x[0] - side * .002, y[0] - .006), (x[-1] - side * .005, y[-1] + .004)):
                    out.append(rivet(f'rivet{side}{b:.2f}', front, a, b))
    if back:
        for side in (-1, 1):
            a, b, top, low = side * .034, side * .118, waist - .068, waist - .200
            if back_flap:
                out.append(lay(f'backwelt{side}', behind, quad([(a, top + .004), (b, top + .010), (b, top - .006), (a, top - .012)], 5, 2), thick=.0024))
                out.append(rivet(f'backbutton{side}', behind, (a + b) / 2, top - .018, .0052, 'black', 'plastic'))
                continue
            m = (a + b) / 2
            rows = np.array([[(a + (b - a) * u, y) for u in np.linspace(0, 1, 5)] for y in (top, top - .016, low + .030, low)])
            rows[-1, :, 0] = m + (rows[-1, :, 0] - m) * .86
            rows[-1, [0, 4], 1] += .024
            rows[-1, [1, 3], 1] += .011
            rows[:, :, 1] += np.abs(rows[:, :, 0] - a) * .06
            out.append(lay(f'backpocket{side}', behind, rows, thick=.0021))
            out.append(lay(f'backedge{side}', behind, rows[:2], thick=.0030))
    if fly:
        out.append(rivet('waistbutton', front, .004, waist - .020, .0085, button_cell, 'metal' if button_cell == 'metal' else 'plastic'))
    return out


def wall(pieces, way):
    """Places on cloth seen from the front (1) or from behind (-1): x and y."""
    out = []
    for p in pieces:
        n = p.normal()
        ids = (n[p.tris][:, :, 2] * way > .12).all(1) & (p.fold[p.tris] < .5).all(1)
        out.append(p.keep(ids))
    S = surface.Surface(out, lambda p: p[:, 0] + .5, lambda p: p[:, 1], 1.)
    near = S.at
    S.at = lambda x, y, lift=0.: near(np.asarray(x, float) + .5, y, lift)
    return S


def rivet(name, S, x, y, radius=.0036, cell='metal', kind='metal'):
    return button(name, S, x, y, radius=radius, thick=radius * .5, sides=7, cell=PLAIN[cell], finish=GEAR if kind == 'metal' else AS_PAINTED, kind=kind, levels=(0,), exact=True)


def watch(t, side=1, *, strap='black', face='white', metal='chrome', at=1.955, lift=.0025):
    """On the bare wrist, or over a tight cuff."""
    a = 5 if side > 0 else 8
    J = t.joints
    way, fore = unit(J[a + 2] - J[a + 1]), np.linalg.norm(J[a + 2] - J[a + 1])
    middle = J[a + 1] + way * fore * (at - 1)
    out_ = unit(np.array([side, 0, -.25]) - way * (np.array([side, 0, -.25]) @ way))
    ahead = np.cross(way, out_)
    turn = np.arange(16) / 16 * 2 * np.pi
    ways = np.cos(turn)[:, None] * out_ + np.sin(turn)[:, None] * ahead
    # How far the wrist itself reaches out. A ray from outside could start inside the hip.
    skin = np.unique(t.skin)
    q = t.body.points[skin[t.body.weights[skin][:, a:a + 3].sum(1) > .5]] - middle
    r = (q[np.argsort(np.abs(q @ way))[:28]] @ ways.T).max(0)
    rows = [middle + ways * (r + d)[:, None] + way * h for h, d in ((-.009, -.001), (-.009, lift), (.009, lift), (.009, -.001))]
    w = np.zeros(17)
    w[a + 1], w[a + 2] = .6, .4
    band = sheet('watchstrap', np.array(rows), w, closed=True, cell=PLAIN[strap], finish=AS_PAINTED, kind='leather', levels=(0, 1), detail=1.4)
    q = band.points[band.tris]
    if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) * (q.mean(1) - middle)).sum() < 0:
        band.tris = band.tris[:, ::-1].copy()
    c = middle + out_ * (r[0] + lift)
    a_ = np.arange(12) / 12 * 2 * np.pi
    ring = np.cos(a_)[:, None] * way + np.sin(a_)[:, None] * ahead
    case = sheet('watchcase', np.array([c + ring * k + out_ * h for k, h in ((.0175, -.004), (.0180, .004), (.0165, .0060), (.0150, .0052))]), w, closed=True, cell=PLAIN[metal], finish=GEAR, kind='metal', levels=(0,), exact=True)
    dial = sheet('watchdial', np.array([c + ring * k + out_ * .0053 for k in (.0152, .0)]), w, closed=True, cell=PLAIN[face], finish=GEAR, kind='glass', levels=(0,), exact=True)
    for piece in (case, dial):
        q = piece.points[piece.tris]
        if (np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]) @ out_).sum() < 0:
            piece.tris = piece.tris[:, ::-1].copy()
    return [band, case, dial]


def necklace(t, *, cell='gold', low=.075, radius=.0011, pendant=True, beads=0):
    """A fine chain on the skin."""
    turn = np.linspace(0, 2 * np.pi, 25)[:-1]
    ahead = np.clip(np.cos(turn), 0, 1)
    p = t.neck.at(turn, .004 - low * ahead ** 2.2, .006 + .02 * ahead)[0]
    p = t.bare.onto(p, radius + .0006)
    p = np.concatenate([p, p[:1]])
    w = t.follow(p)
    out = [tube('chain', p, radius if not beads else .0034, w, sides=4 if not beads else 6, cell=PLAIN[cell], finish=GEAR, kind='metal' if not beads else 'polished', levels=(0,), closed_ends=False)]
    if pendant and not beads:
        c, n = p[0], unit(np.array([0, .25, 1.]))
        out.append(tube('pendant', c + np.outer([0, .004, .012, .017], [0, -1, .15]) + n * .001, np.array([[.001, .001], [.0045, .0016], [.0050, .0018], [.001, .001]]), w[0], sides=6, cell=PLAIN[cell], finish=GEAR, kind='metal', levels=(0,), exact=True))
    return out
