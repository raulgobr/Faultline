"""Garments that are not cut from the hull of the body: skirts and aprons that
hang around both legs, the chambers of down jackets, hoods, bags and hats."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from anatomy import ramp
from atlas import BAG, PLAIN, STRAP
from loft import bezier, block, ribbon, sheet, tube
from piece import AS_PAINTED, COAT, GEAR, TROUSERS, unit
import surface
import waist


def wrap(t, name, pieces, heights, *, angles=None, lift=.006, flare=0., waves=(6, .0), cell=None, finish=TROUSERS, kind=0, thick=.0035, columns=64, detail=1., turn=0., levels=(0, 1, 2, 3), hold=.4):
    """Cloth that is held at the top and spans over everything below: a string
    pulled tight around it at every height. angles: None for all around, or the
    two directions (0 in front) between which an apron reaches."""
    heights = np.asarray(heights, float)
    ring = np.array([waist.taut(pieces, y, 72) for y in heights])
    # It hangs down from the hips: never closer to the body again further down.
    for k in range(1, len(ring)):
        ring[k] = np.maximum(ring[k], ring[k - 1] - (heights[k - 1] - heights[k]) * hold)
    ring = gaussian_filter1d(ring, 1.2, axis=1, mode='wrap')
    closed = angles is None
    a = np.arange(columns) / columns * 2 * np.pi if closed else np.linspace(*angles, columns)
    down = (heights[0] - heights) / max(1e-6, heights[0] - heights[-1])
    r = np.array([np.interp(a % (2 * np.pi), np.arange(73) / 72 * 2 * np.pi, np.append(row, row[0])) for row in ring])
    count, high = waves
    far = lift + flare * down[:, None] ** 1.15 + high * down[:, None] ** 1.3 * (np.sin(a * count + .7 * np.sin(2 * a)) + .45 * np.sin(a * (count + 3) + 1.3))
    grid = np.stack([np.sin(a) * (r + far), np.broadcast_to(heights[:, None], r.shape), np.cos(a) * (r + far)], -1)
    inner = grid[-1] - np.stack([np.sin(a), 0 * a, np.cos(a)], -1) * thick
    grid = np.concatenate([grid, inner[None], (inner + [0, .022, 0])[None]])
    flat = grid.reshape(-1, 3)
    base = np.zeros((len(flat), 17))
    base[:, 0], base[:, 1] = .75, .25
    w = t.tails(flat, np.where(ramp(flat[:, 1], .99, 1.08)[:, None] > 0, t.follow(flat), base))
    s = a / (2 * np.pi) if closed else np.linspace(.03, .97, columns)
    s = (s + .5) % 1 if closed else s
    v = np.append(down, [1., 1.])
    piece = sheet(name, grid, w, closed=closed, chart=np.stack(np.meshgrid(s, v), -1), cell=cell, finish=finish, kind=kind, detail=detail, levels=levels)
    if closed:
        # The seam of the chart lies behind, not in front.
        order = np.argmin(s)
        piece.chart = np.stack(np.meshgrid(np.roll(np.arange(columns) / columns, columns // 2), v), -1).reshape(-1, 2) if order else piece.chart
    piece.fold = np.concatenate([np.zeros((len(heights)) * columns), np.ones(2 * columns)])
    p = piece.points[piece.tris]
    if (np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) * (p.mean(1) * [1, 0, 1]))[(piece.fold[piece.tris] < .5).all(1)].sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def chambers(pitch=.062, high=.015, arm_pitch=.058, arm_high=.012):
    """Quilting of a down jacket, as `after` of Tailor.top."""
    def after(t, g):
        place, share = t.arm(g.points, g.weights)
        y = g.points[:, 1]
        puff = lambda x: np.abs(np.sin(np.pi * x)) ** .55
        body = high * puff(y / pitch) * (1 - ramp(share, .3, .6)) * ramp(y, 1.50, 1.42)
        arms = arm_high * puff(place * .303 / arm_pitch) * ramp(share, .4, .7) * ramp(place, 1.95, 1.86)
        # Cloth between two seams is never even, and flat beside the zip.
        around = t.around_trunk(g.points)
        body *= .35 + .65 * ramp(np.abs(around - .5), .008, .030)
        body *= 1 + .22 * np.sin(around * 40 + np.floor(y / pitch) * 2.1) + .12 * np.sin(around * 73 + np.floor(y / pitch) * 1.3)
        turn = t.around_arm(g.points)
        arms *= 1 + .25 * np.sin(turn * 19 + np.floor(place * .303 / arm_pitch) * 2.3)
        g.points = g.points + g.normal() * (body + arms)[:, None]
        g.normals = None
        g.detail = g.detail * 1.5
        return g
    return after


def backpack(t, clothes, *, cell=None, trim='black', size=1., finish=AS_PAINTED, kind='nylon', tint=None):
    """A daypack: a soft body with a front pocket, two zips and its straps."""
    cell = cell or BAG
    S = surface.trunk(t, [p for p in clothes if p.name.endswith('.body')])
    top, low = 1.395, 1.395 - .40 * size
    y = np.linspace(top, low, 15)
    k = (top - y) / (top - low)
    a = np.linspace(0, 2 * np.pi, 29)[:-1]
    square = lambda v, n: np.sign(v) * np.abs(v) ** n
    rows = []
    back = np.array([t.solid.cast(np.array([[0, h, -.45]]), [0, 0, 1], 0)[0][2] for h in y])
    back = gaussian_filter1d(np.minimum(back, back.min() + .05), 2.)
    for j, h in enumerate(y):
        round_ = np.clip(1 - np.abs(2 * k[j] - 1) ** 5, 0, 1) ** .42
        wide = (.128 + .012 * k[j]) * size * (.55 + .45 * round_)
        deep = (.052 + .024 * np.sin(np.pi * k[j] ** .8)) * size * (.30 + .70 * round_)
        middle = back[j] - .008 - deep
        rows.append(np.stack([wide * square(np.sin(a), .62), np.full(len(a), h), middle + deep * -square(np.cos(a), .70)], 1))
    cap = lambda r, d: r * [.25, 1, 1] * 1. + (r.mean(0) - r) * [0, 0, .75] + [0, d, 0]
    grid = np.array([cap(rows[0], .012), *rows, cap(rows[-1], -.010)])
    w = np.zeros(17)
    w[2], w[1] = .8, .2
    s = np.broadcast_to(np.arange(len(a)) / len(a), grid.shape[:2])
    v = np.broadcast_to(np.linspace(0, 1, len(grid))[:, None], grid.shape[:2])
    style = dict(cell=cell, finish=tint or finish, kind=kind)
    body = sheet('pack', grid, w, closed=True, chart=np.stack([s, v], -1), detail=1.4, **style)
    outside(body, [0, (top + low) / 2, back.mean() - .07])
    B = surface.Surface([body], lambda p: p[:, 0] + .5, lambda p: p[:, 1], 1.)
    behind = body.keep((body.normal()[body.tris][:, :, 2] < -.05).all(1))
    B = surface.Surface([behind], lambda p: p[:, 0] + .5, lambda p: p[:, 1], 1.)
    out = [body]
    u = np.linspace(-1, 1, 9)
    pocket = np.array([[(.5 + .098 * size * x * (1 - .10 * (z > .9)), top - .195 * size - .165 * size * z) for x in u] for z in (0, .15, .5, .85, 1)])
    out.append(surface.applied('packpocket', B, pocket, thick=.010, puff=.018, soft=.5, chart=np.stack(np.meshgrid(np.linspace(.36, .64, 11), np.linspace(.50, .92, 7)), -1), levels=(0, 1, 2, 3), **style))
    zip_ = np.stack([.5 + .104 * size * np.sin(np.linspace(-1.45, 1.45, 13)), top - .165 * size + .118 * size * np.cos(np.linspace(-1.45, 1.45, 13))], 1)
    out.append(surface.strip('packzip', B, zip_, .008, count=22, thick=.0030, cell=PLAIN[trim], finish=AS_PAINTED, kind='tape', levels=(0,)))
    out.append(surface.strip('pocketzip', B, [(.5 - .088 * size, top - .212 * size), (.5, top - .207 * size), (.5 + .088 * size, top - .212 * size)], .007, count=8, thick=.030, lift=.0, cell=PLAIN[trim], finish=AS_PAINTED, kind='tape', levels=(0,)))
    grab = np.array([[-.030, top - .004, back[0] - .020], [-.022, top + .024, back[0] - .022], [.022, top + .024, back[0] - .022], [.030, top - .004, back[0] - .020]])
    out.append(tube('packgrab', bezier(grab, 9), np.array([.006, .0035]) * np.ones((9, 2)), w, sides=6, cell=PLAIN[trim], finish=AS_PAINTED, kind='tape', levels=(0, 1)))
    for side in (-1, 1):
        # Over the shoulder, down the chest, under the arm and back to the pack.
        path = np.array([(.035, 1.385), (.075, 1.448), (.140, 1.470)])
        start = t.solid.cast(np.stack([side * path[:, 0] * 1.05, path[:, 1] + .2, np.array([-.115, -.055, .0])], 1), [0, -1, 0], .004)
        front, _, _ = surface.line(S, [(.5 + side * .098, 1.425), (.5 + side * .118, 1.330), (.5 + side * .165, 1.215), (.5 + side * .245, 1.130), (.5 + side * .345, 1.085)], 9, .004)
        way = np.concatenate([[[side * .055, 1.372, back[1] - .012]], start, front, [[side * .095, 1.050, back[-5] - .020]]])
        way = bezier(way, 24)
        gap, n = t.solid.distance(way)
        way = way + n * np.maximum(0, .004 - gap)[:, None]
        wide = np.interp(np.linspace(0, 1, 24), [0, .15, .55, .68, 1], [.050, .058, .054, .024, .022])
        thick = np.interp(np.linspace(0, 1, 24), [0, .15, .55, .66, 1], [.008, .011, .010, .003, .003])
        out.append(padded(f'packstrap{side}', way, n, wide, thick, t.follow(way), cell=STRAP, finish=AS_PAINTED, kind='tape', levels=(0, 1, 2), detail=1.3))
        i = 15
        out.append(block(f'packclip{side}', way[i] + n[i] * .006, np.stack([unit(np.cross(n[i], way[i + 1] - way[i])), unit(way[i + 1] - way[i]), n[i]]), [.015, .011, .004], t.follow(way[i])[0], edge=.002, cell=PLAIN['black'], finish=AS_PAINTED, kind='plastic', levels=(0,), exact=True))
    return out


def padded(name, path, out, wide, thick, weights, **rest):
    """A strap with a rounded back: path in the middle of its lower side."""
    n = len(path)
    along = unit(np.gradient(path, axis=0))
    out = unit(gaussian_filter1d(out, 1., axis=0, mode='nearest'))
    side = unit(np.cross(along, out))
    across = np.array([-1, -.96, -.62, 0, .62, .96, 1])
    up = np.array([-.1, .55, 1, 1.05, 1, .55, -.1])
    grid = np.array([path + side * (wide * .5 * a)[:, None] + out * (thick * u)[:, None] for a, u in zip(across, up)])
    s = np.broadcast_to(np.linspace(0, 1, 7)[:, None], (7, n))
    t = np.broadcast_to((np.arange(n) / n * 3) % 1, (7, n))
    t = np.broadcast_to(np.linspace(0, 1, n), (7, n))
    piece = sheet(name, grid, np.tile(weights, (7, 1)), chart=np.stack([s, t], -1), **rest)
    p = piece.points[piece.tris]
    if (np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) * out[piece.tris[:, 0] % n]).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def outside(piece, middle):
    p = piece.points[piece.tris]
    if (np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) * (p.mean(1) - middle)).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def pouch(t, name, middle, size, *, turn=0., cell=None, finish=AS_PAINTED, kind='leather', flap=True, weights=None, trim='gold', soft=.62, levels=(0, 1, 2, 3)):
    """The body of a bag: soft edges, a flap with its clasp. size: x is along
    its face, y its height, z how thick it is."""
    c, s_ = np.cos(turn), np.sin(turn)
    frame = np.array([[c, 0, -s_], [0, 1, 0], [s_, 0, c]])
    a = np.linspace(0, 2 * np.pi, 25)[:-1]
    square = lambda v, n: np.sign(v) * np.abs(v) ** n
    rows = []
    for k in (0, .03, .12, .35, .65, .90, .975, 1):
        belly = .72 + .28 * np.sin(np.pi * np.clip(k * .92 + .12, 0, 1)) ** .7
        edge = np.clip(1 - np.abs(2 * k - 1) ** 9, 0, 1) ** .5
        rows.append(np.stack([size[0] / 2 * square(np.cos(a), soft) * (.90 + .10 * edge), np.full(len(a), size[1] * (.5 - k)), size[2] / 2 * square(np.sin(a), .8) * belly * (.35 + .65 * edge)], 1))
    grid = np.array([rows[0] * [.9, 1, .1], *rows, rows[-1] * [.9, 1, .1]])
    if weights is None:
        weights = np.zeros(17)
        weights[0] = 1
    v = np.broadcast_to(np.linspace(0, 1, len(grid))[:, None], grid.shape[:2])
    s = np.broadcast_to(np.arange(len(a)) / len(a), grid.shape[:2])
    rest = dict(cell=cell or BAG, finish=finish, kind=kind)
    out = [outside(sheet(name, grid @ frame + middle, weights, closed=True, chart=np.stack([s, v], -1), levels=levels, detail=1.2, **rest), middle)]
    front = lambda x, y, z: np.stack(np.broadcast_arrays(x, y, z), -1) @ frame + middle
    if flap:
        u = np.linspace(-1, 1, 7)
        half, deep = size[0] / 2 * 1.01, size[2] / 2
        rows = [front(half * u * .98, size[1] / 2 + .002, -deep * .2), front(half * u, size[1] / 2 + .004, deep * .35), front(half * u, size[1] * .44, deep * .92 + .003), front(half * u, size[1] * .20, deep * 1.02 + .004),
                front(half * u * .96, -size[1] * (.02 + .06 * (1 - u ** 4)), deep * 1.03 + .004), front(half * u * .95, -size[1] * (.02 + .06 * (1 - u ** 4)), deep * 1.0)]
        out.append(outside(sheet(name + 'flap', np.array(rows), weights, chart=np.stack(np.meshgrid(np.linspace(.02, .48, 7), np.linspace(.05, .5, 6)), -1), levels=(0, 1), detail=1.4, **rest), middle))
        out.append(block(name + 'clasp', front(0., -size[1] * .05, deep * 1.04 + .006), frame, [.013, .010, .003], weights, edge=.002, cell=PLAIN[trim], finish=GEAR, kind='metal', levels=(0,), exact=True))
    return out


def messenger(t, clothes, *, side=1, cell=None, strap=None, size=(.30, .22, .085), finish=AS_PAINTED, kind='canvas', strap_kind='tape', at=(.215, .925, -.075), trim='metal', flap=True):
    """A bag on the hip with its strap over the other shoulder."""
    x, y, z = at
    w = np.zeros(17)
    w[0], w[1] = .85, .15
    gap, n = t.shape.distance(np.array([[side * x * .8, y, z]]))
    out = pouch(t, 'bag', np.array([side * x, y, z]), size, turn=side * (np.pi / 2 - .30), cell=cell, finish=finish, kind=kind, weights=w, trim=trim, flap=flap)
    S = surface.trunk(t, [p for p in clothes if p.name.endswith('.body')])
    # From the hip across the chest to the other shoulder and down the back.
    front = [(.5 + side * .215, 1.055), (.5 + side * .125, 1.150), (.5 + side * .020, 1.265), (.5 - side * .075, 1.375)]
    back = [(-side * .070, 1.400), (side * .010, 1.290), (side * .100, 1.180), (side * .185, 1.070)]
    f, _, _ = surface.line(S, front, 11, .003)
    b, _, _ = surface.line(S, back, 11, .003)
    # (turn .5 is in front, 0 behind: the left of the wearer is above .5 and below 1.)
    b = b * [1, 1, 1]
    top = t.solid.cast(np.array([[-side * .092, 1.62, .040], [-side * .100, 1.62, .0], [-side * .094, 1.62, -.045]]), [0, -1, 0], .003)
    hip = lambda z_: np.array([[side * (x + .004), y + size[1] / 2 - .012, z + z_]])
    path = np.concatenate([hip(size[0] * .40), f, top, b, hip(-size[0] * .40)])
    path = bezier(path, 44)
    gap, n = t.solid.distance(path)
    path = path + n * np.maximum(0, .003 - gap)[:, None]
    out.append(padded('bagstrap', path, n, np.full(44, .036), np.full(44, .0035), t.follow(path), cell=strap or STRAP, finish=AS_PAINTED, kind=strap_kind, levels=(0, 1, 2), detail=1.2))
    return out


def handbag(t, clothes, *, side=1, cell=None, finish=AS_PAINTED, kind='leather', size=(.29, .21, .11), at=(.205, 1.075, -.125), trim='gold'):
    """Carried on one shoulder, behind the elbow."""
    w = np.zeros(17)
    w[1], w[2] = .5, .5
    x, y, z = at
    middle = np.array([side * x, y, z])
    out = pouch(t, 'bag', middle, size, turn=side * (np.pi / 2 - .45), cell=cell, finish=finish, kind=kind, weights=w, trim=trim)
    top = t.solid.cast(np.array([[side * .118, 1.62, .030], [side * .124, 1.62, -.010], [side * .118, 1.62, -.050]]), [0, -1, 0], .004)
    # Both straps meet on the shoulder.
    for k, (a, b) in enumerate(((.10, .035), (-.10, -.035))):
        c, s = np.cos(np.pi / 2 - .45), np.sin(np.pi / 2 - .45)
        foot = middle + np.array([side * c * a * .9, size[1] / 2 - .015, s * a])
        mid = t.solid.push(np.array([[side * (.185 if k == 0 else .165), 1.30, .055 if k == 0 else -.120]]), .012)[0]
        path = bezier(np.array([foot, foot * .5 + mid * .5 + [side * .012, 0, 0], mid, top[0] if k == 0 else top[2], top[1] + [0, .002 * k, 0]]), 18)
        gap, n = t.solid.distance(path)
        path = path + n * np.maximum(0, .004 - gap)[:, None]
        out.append(tube(f'bagloop{k}', path, np.array([[.0060, .0040]] * 18), t.follow(path) * .7 + w * .3, sides=6, cell=cell or BAG, finish=finish, kind=kind, levels=(0, 1), detail=1.2))
    return out


def headphones(t, *, cell='black', cushion='dark', out=.030):
    """Around the neck, as if just taken off."""
    turn = np.linspace(.85, 2 * np.pi - .85, 17)
    behind = 1 - np.abs(turn / np.pi - 1)
    path = t.neck.at(turn, .020 + .012 * behind, out)[0]
    gap, n = t.ground.distance(path)
    path = path + n * np.maximum(0, .010 - gap)[:, None]
    parts = [tube('phonesband', path, np.array([[.0095, .0050]] * 17), t.follow(path), sides=6, cell=PLAIN[cell], finish=GEAR, kind='plastic', levels=(0, 1))]
    for side, k in ((1, 0), (-1, -1)):
        middle = t.ground.push((path[k] + [side * .006, -.034, .012])[None], .020)[0]
        out_ = unit(np.array([side * .55, .25, .80]))
        up = unit(np.array([0, 1., 0]) - out_ * out_[1])
        across = np.cross(up, out_)
        a = np.arange(12) / 12 * 2 * np.pi
        flat = np.cos(a)[:, None] * across * .031 + np.sin(a)[:, None] * up * .036
        w = t.follow(middle)[0]
        cup = np.array([middle + flat * k_ + out_ * z for k_, z in ((.80, -.014), (1., -.010), (1.04, .0), (1., .008), (.70, .014), (0., .015))])
        parts.append(outside(sheet(f'phonescup{side}', cup, w, closed=True, cell=PLAIN[cell], finish=GEAR, kind='plastic', levels=(0, 1), exact=True), middle))
    return parts


def skull(t, up=1.674, count=36, rows=9, lift=.007, tilt=.20):
    """A grid over the head, wide enough for the hair below it. Its edge runs
    over the forehead and deeper behind."""
    a = np.arange(count) / count * 2 * np.pi
    middle = np.array([0, up, .045])
    grid = []
    for k in np.linspace(0, 1, rows):
        e = k * np.pi / 2
        way = unit(np.stack([np.sin(a) * np.cos(e), np.sin(e) + tilt * np.cos(a) * np.cos(e), np.cos(a) * np.cos(e)], 1))
        start = middle + way * .30
        grid.append(t.bare.cast(start, -way, lift + .006 * np.cos(e)))
    return np.array(grid), a


def cap(t, *, cell='navy', bill=True, finish=AS_PAINTED, badge=None):
    """A baseball cap: six panels, a button and a curved peak."""
    grid, a = skull(t, lift=.018)
    ring = grid[0]
    low = np.array([ring + [0, -.012, 0], ring * [1, 1, 1] + unit(ring - [0, 1.674, .045]) * -.004 + [0, -.012, 0]])
    grid[-1] = grid[-1].mean(0)
    seam = 1 - .010 * np.exp(-((((a / (2 * np.pi) * 6) % 1) - .5) / .06) ** 2)
    middle = np.array([0, 1.674, .045])
    crown = np.concatenate([low[1:], low[:1], middle + (grid - middle) * np.where(np.arange(len(grid)) > 0, 1, 1)[:, None, None] * seam[None, :, None] ** .5])
    w = np.eye(17)[4]
    out = [outside(sheet('cap', crown[::-1], w, closed=True, cell=PLAIN[cell], finish=finish, kind='canvas', detail=1.4), middle)]
    top = crown[-1].mean(0)
    out.append(block('capbutton', top + [0, .001, 0], np.eye(3), [.006, .003, .006], w, edge=.0028, cell=PLAIN[cell], finish=finish, kind='canvas', levels=(0,), exact=True))
    if bill:
        u = np.linspace(-1, 1, 13)
        turn = u * 1.02
        inner = np.stack([np.interp(turn % (2 * np.pi), np.append(a, 2 * np.pi), np.append(ring[:, k], ring[0, k])) for k in range(3)], 1) + [0, -.008, 0]
        rows = []
        for k in np.linspace(0, 1, 5):
            reach = .072 * k * np.sqrt(np.clip(1 - .72 * u ** 2, 0, 1))
            rows.append(inner + np.stack([0 * u, -.012 * k - .020 * u ** 2 * k ** .5, reach], 1))
        up = np.array(rows)
        down = up[::-1] - [0, .0032, 0]
        grid = np.concatenate([up, down])
        out.append(outside(sheet('capbill', grid, w, cell=PLAIN[cell], finish=finish, kind='canvas', detail=1.6), grid.mean((0, 1)) - [0, .004, 0]))
    return out


def hardhat(t, *, cell='yellow'):
    grid, a = skull(t, 1.680, lift=.034)
    middle = np.array([0, 1.68, .045])
    ridge = 1 + .035 * np.exp(-(np.sin(a) / .16) ** 2) * np.linspace(.2, 1, len(grid))[:, None]
    grid = middle + (grid - middle) * ridge[..., None]
    grid[-1] = grid[-1].mean(0)
    ring = grid[0]
    out_ = unit((ring - middle) * [1, 0, 1])
    ahead = np.clip(np.cos(a), 0, 1)[:, None]
    brim = np.array([ring - [0, .004, 0], ring + out_ * (.012 + .030 * ahead ** 2) - [0, .008, 0], ring + out_ * (.012 + .030 * ahead ** 2) - [0, .011, 0], ring + out_ * -.004 - [0, .008, 0]])[::-1]
    grid = np.concatenate([brim, grid])
    return [outside(sheet('hardhat', grid[::-1], np.eye(17)[4], closed=True, cell=PLAIN[cell], finish=GEAR, kind='painted', detail=1.5), middle)]
