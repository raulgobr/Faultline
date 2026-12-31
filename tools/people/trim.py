"""What is sewn on: collars, lapels, ties, hoods, belts. Everything is placed on
the garment that the tailor has finished last."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN, TIE
from loft import bezier, block, ribbon, sheet, tube
from piece import AS_PAINTED, COAT, GEAR, Piece, Shape, unit
from wear import crew, neck_middle


def spot(piece, left=.04, top=.42, wide=.12, high=.20):
    """Collars and belts take their cloth from a calm place on the back."""
    s, t = piece.chart.T
    piece.chart = np.stack([left + np.clip(s, 0, 1) * wide, top + np.clip(t, 0, 1) * high], 1)
    piece.period = piece.period and wide
    return piece


def around_neck(tailor, turn, height, lift):
    """Places next to the neck. turn: 0 in front, positive to the person's left."""
    turn, height = np.broadcast_arrays(np.asarray(turn, float), np.asarray(height, float))
    way = np.stack([np.sin(turn), 0 * turn, np.cos(turn)], -1)
    middle = np.stack([0 * turn, height, neck_middle(height)], -1)
    p = tailor.bare.cast(middle + way * .16, -way, 0)
    r = np.clip(((p - middle) * way).sum(-1), .045, .12)
    return middle + way * (r + lift)[..., None], way


def folded(tailor, name, turn, top, leaf, lift, *, stand=.03, spread=.018, over=.006, weights=None, finish=COAT, cell=None, detail=1.4, tips=None):
    """A collar that folds over: a band around the neck and a leaf outside of it.
    top: height of the fold, leaf: length of the outer part, tips: extra turn."""
    ground = tailor.ground
    fold, way = around_neck(tailor, turn, top, lift)
    foot, _ = around_neck(tailor, turn, top - stand, lift * .6)
    inner = fold - way * .004 - [0, .006, 0]
    turned = turn if tips is None else turn + tips
    out = np.stack([np.sin(turned), 0 * turned, np.cos(turned)], -1)
    leaf = np.reshape(leaf, (-1, 1))
    crown = fold + way * .004 + [0, .003, 0]

    def down(share, far):
        p = fold * (1 - share) + (fold + (out - way) * np.linalg.norm(fold * [1, 0, 1], axis=1, keepdims=True) * .8) * share
        return p + out * (spread * far + leaf * .30 * share) - [0, 1, 0] * leaf * .95 * share
    rows = [foot, inner, crown]
    for share, far, high in ((.30, .75, 1.6), (.65, 1, 1.4), (1, 1, 1), (1.0, .8, .2)):
        rows.append(ground.push(down(share, far), over * high))
    grid = np.stack(rows)
    w = tailor.follow(grid) if weights is None else weights
    return spot(sheet(name, grid, w, finish=finish, cell=cell, detail=detail))


def shirt_collar(tailor, *, gap=.10, name='collar', cell=None, finish=COAT, high=0., leaf=1., spread=.010):
    """gap: half of the opening in front, as a turn. Wide when no tie is worn."""
    turn = np.linspace(gap, 2 * np.pi - gap, 41)
    back = np.abs(turn / np.pi - 1)
    top = 1.508 + high - .032 * back ** 1.6 - .012 * ramp(back, .75, 1.)
    long = (.040 + .030 * ramp(back, .55, 1)) * leaf
    tips = np.sign(np.pi - turn) * .22 * ramp(back, .7, 1.)
    return folded(tailor, name, turn, top, long, .0045, stand=.034, spread=spread, cell=cell or PLAIN['white'], finish=finish, tips=tips)


def stand_collar(tailor, *, gap=.12, height=.045, lift=.018, lean=.004, name='collar', cell=None, finish=COAT, base=1.455, thick=.006, dip=.034):
    """A collar that stands up around the neck, as on work coats."""
    turn = np.linspace(gap, 2 * np.pi - gap, 37)
    back = np.abs(turn / np.pi - 1)
    low = base - dip * back ** 1.6
    rows = [(0, lift + .010), (height * .5, lift + .006), (height, lift + lean + .002), (height + .002, lift + lean - thick * .5), (height * .4, lift - thick)]
    grid = np.stack([around_neck(tailor, turn, low + y, r)[0] for y, r in rows])[::1]
    return spot(sheet(name, grid, tailor.follow(grid), flip=True, cell=cell, finish=finish, detail=1.3))


def lapels(tailor, bottom, *, half=.062, width=.074, notch=.80, top=1.45, cell, finish=COAT, collar_top=1.488, name='lapel', power=1.):
    """Two lapels along the edge of the opening and the collar behind them."""
    out = []
    k = np.concatenate([np.linspace(0, notch, 15), [notch + .02, 1.0]])
    y = bottom - .012 + (top - bottom + .012) * k
    edge = half * np.clip((y - bottom) / (top - bottom), 0, 1) ** power
    wide = width * np.where(k <= notch, np.sin(np.clip(k / notch, 0, 1) * np.pi / 2) ** .8, np.interp(k, [notch, 1], [.62, .40]))
    for sign, side in ((1, 'L'), (-1, 'R')):
        def lay(x, lift, up=0.):
            p = np.stack([x * sign, y + up, np.full(len(y), .30)], -1)
            return tailor.solid.cast(p, [0, 0, -1], lift)
        rows = [lay(edge - .004, -.002), lay(edge, .009), lay(edge + wide * .5, .009, wide * .06), lay(edge + wide * .97, .006, wide * .14), lay(edge + wide, -.001, wide * .15)]
        grid = np.stack(rows)
        out.append(spot(sheet(f'{name}{side}.{side}', grid, tailor.follow(grid), flip=sign < 0, cell=cell, finish=finish, detail=1.7)))
    start = np.arctan2(half, .058)
    turn = np.linspace(start, 2 * np.pi - start, 33)
    back = np.abs(turn / np.pi - 1) / (1 - start / np.pi)
    height = collar_top + .006 - (collar_top + .006 - top + .004) * back ** 1.5
    leaf = .046 + .008 * ramp(back, .5, 1)
    out.append(folded(tailor, name + 'collar', turn, height, leaf, .013, stand=.035, spread=.014, over=.007, cell=cell, finish=finish, detail=1.6,
                      tips=np.sign(np.pi - turn) * .25 * ramp(back, .75, 1.)))
    return out


def shirt_front(tailor, bottom, *, half=.078, cell=None, finish=AS_PAINTED, ease=.004, wide=.074):
    """The part of a shirt that shows between the lapels."""
    g = tailor.hull.copy()
    _, share = tailor.arm(g.points, g.weights)
    p = g.points
    k = np.clip((p[:, 1] - bottom + .05) / (1.44 - bottom), 0, 1.4)
    field = np.where((p[:, 2] > 0) & (share < .3) & (p[:, 1] > bottom - .05), half * k + .018 - np.abs(p[:, 0]), -1)
    back = np.where((p[:, 1] > 1.41) & (share < .3), .105 - np.abs(p[:, 0]), -1)
    g = g.clip(np.maximum(field, back))
    rim = 1.475 - g.points[:, 1] - .2 * g.points[:, 2]
    g = g.clip(rim)
    g.grow(ease)
    g.smooth(2, .4)
    g.points = tailor.shape.push(g.points, ease)
    g.weights = tailor.follow(g.points)
    g.chart = np.stack([np.clip(.5 + g.points[:, 0] / .3, 0, 1), np.clip((1.5 - g.points[:, 1]) / .55, 0, 1)], 1)
    g.name, g.cell, g.finish, g.detail[:] = 'shirtfront', cell or PLAIN['white'], finish, .8
    tailor.lay(g)
    return g


def tie(tailor, bottom, under, *, top=1.440, cell=None):
    """under: what the tie lies on."""
    shape = Shape(under.points, under.tris)
    y = np.concatenate([[top + .004, top, top - .022, top - .034, top - .040], np.linspace(top - .06, bottom, 9)])
    w = np.concatenate([[.030, .034, .024, .018, .020], np.linspace(.026, .043, 9)]) * .95
    lift = np.concatenate([[.004, .016, .016, .013, .010], np.linspace(.009, .003, 9)])
    s = np.array([-1, -.75, 0, .75, 1])
    drop = np.array([0, .8, 1, .8, 0])
    p = np.stack([np.outer(w, s), np.tile(y[:, None], (1, 5)), np.full((len(y), 5), .30)], -1)
    base = shape.cast(p.reshape(-1, 3), [0, 0, -1], 0).reshape(p.shape)
    # Stiff across its width, however the chest is shaped.
    base[..., 2] = np.maximum(base[..., 2], base[:, 2:3, 2] - .004 * np.abs(s))
    base[..., 2] += lift[:, None] * drop + .001
    return sheet('tie', base, tailor.follow(base), cell=cell or TIE, finish=AS_PAINTED, detail=1.8)


def hood(tailor, *, cell, finish=COAT, size=1.):
    """A hood that lies on the back, open in front."""
    turn = np.linspace(.26, 2 * np.pi - .26, 49)
    back = np.clip(1 - np.abs(turn / np.pi - 1), 0, 1)
    k = ramp(back, .35, 1.)
    wave = .004 * np.sin(turn * 9) * ramp(back, .2, .5)
    fold, way = around_neck(tailor, turn, 1.452 + .040 * ramp(back, 0, .62) + .006 * k, .013 + .016 * ramp(back, .1, .6))
    fall = (.026 + .034 * ramp(back, .1, .5) + .105 * k ** 1.5) * size
    away = .020 + .022 * ramp(back, .1, .6) + .026 * k
    foot, _ = around_neck(tailor, turn, 1.415 + .030 * ramp(back, 0, .6), .010)
    down = lambda share, out: fold + way * (away * out + wave)[:, None] - [0, 1, 0] * (fall * share)[:, None]
    rows = [foot, fold - way * .010 - [0, .010, 0], fold + [0, .004, 0], down(.10, .55), down(.38, 1.05), down(.70, 1.15), down(.93, .95), down(1.0, .55), down(.97, .1)]
    lifts = [0, 0, 0, .012, .014, .016, .012, .004, -.004]
    grid = np.stack([row if lift == 0 else tailor.shape.push(row, lift * (1 if lift < 0 else 1) * (.6 + .8 * k.mean())) for row, lift in zip(rows, lifts)])
    return spot(sheet('hood', grid, tailor.follow(grid) * .5 + _one(2) * .5, cell=cell, finish=finish, detail=1.2), .02, .34, .16, .30)


def _one(bone):
    out = np.zeros(17)
    out[bone] = 1
    return out


def strings(tailor, *, cell=None, length=.15):
    out = []
    for sign, side in ((1, 'L'), (-1, 'R')):
        y = np.linspace(1.418, 1.418 - length, 7)
        p = np.stack([sign * (.034 + .010 * np.linspace(0, 1, 7)), y, np.full(7, .3)], -1)
        path = tailor.solid.cast(p, [0, 0, -1], .004)
        out.append(tube('string' + side, path, .0032, tailor.follow(path), sides=5, cell=cell or PLAIN['white'], finish=AS_PAINTED, detail=.8, levels=(0, 1)))
    return out


def belt(tailor, *, y=1.0, high=.036, thick=.006, cell=None, finish=GEAR, name='belt', buckle='metal', tilt=0.):
    """A ring around the waist, stiff enough to bridge the hollows."""
    a = np.arange(48) / 48 * 2 * np.pi
    way = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
    rows = []
    for dy, lift in ((high / 2, -.002), (high / 2, thick), (-high / 2, thick), (-high / 2, -.002)):
        q = np.stack([0 * a, np.full(len(a), y + dy) + tilt * way[:, 2], 0 * a], -1)
        rows.append(tailor.solid.cast(q + way * .30, -way, 0) + way * lift)
    grid = np.stack(rows)
    r = np.linalg.norm(grid[..., [0, 2]], axis=-1)
    near = np.median([np.roll(r, k, 1) for k in range(-4, 5)], axis=0)
    hull = np.clip(np.maximum(r, (np.roll(r, 3, 1) + np.roll(r, -3, 1)) / 2), near - .01, near + .01)
    grid[..., 0] *= hull / r
    grid[..., 2] *= hull / r
    w = np.tile(_one(0) * .75 + _one(1) * .25, (grid.shape[0] * grid.shape[1], 1))
    out = [spot(sheet(name, grid, w, closed=True, cell=cell or PLAIN['black'], finish=finish, detail=1.))]
    if buckle:
        front = grid[1:3, 0].mean(0)
        out.append(block('buckle', front + [0, 0, .001], np.eye(3), [.020, high * .56, .004], w[0], edge=.002, cell=PLAIN[buckle], finish=GEAR, levels=(0, 1)))
    return out


def scarf(tailor, *, cell=None, seed=1):
    """A thick loose ring with an end that hangs down in front."""
    turn = np.arange(36) / 36 * 2 * np.pi
    bump = .004 * np.sin(turn * 5 + seed) + .003 * np.sin(turn * 11)
    a = np.linspace(0, 2 * np.pi, 9)[:-1]
    ring, way = around_neck(tailor, turn, 1.474 - .026 * np.cos(turn), .019)
    rows = [ring + way * np.cos(v)[..., None] * .022 + [0, 1, 0] * np.reshape(np.sin(v) * .032 + bump, (-1, 1)) for v in a]
    grid = np.array(rows + rows[:1])[::-1]
    out = [sheet('scarf', grid, tailor.follow(grid), closed=True, cell=cell or PLAIN['red'], finish=AS_PAINTED, detail=1.)]
    y = np.linspace(1.44, 1.16, 8)
    x = np.linspace(.030, .052, 8)
    path = tailor.solid.cast(np.stack([x, y, np.full(8, .4)], 1), [0, 0, -1], .012)
    out.append(ribbon('scarfend', path, np.tile([0, .1, 1.], (8, 1)), np.linspace(.07, .085, 8), .010, tailor.follow(path), cell=cell or PLAIN['red'], finish=AS_PAINTED, detail=.8))
    return out


def under(tailor, *, hem=.90, neck=None, cell=None, finish=AS_PAINTED, ease=.005, name='under'):
    """A plain shirt that shows where a jacket is open."""
    g = tailor.hull.copy()
    _, share = tailor.arm(g.points, g.weights)
    g = g.clip(np.where(share > .35, -1, g.points[:, 1] - hem))
    g = g.clip((neck or crew(.080, .077, .006))(g.points))
    g.grow(ease)
    g.smooth(4, .5)
    g.points = tailor.shape.push(g.points, ease)
    g.chart = np.stack([np.clip(.5 + g.points[:, 0] / .4, 0, 1), np.clip((1.5 - g.points[:, 1]) / (1.5 - hem), 0, 1)], 1)
    g.points = tailor.shape.push(g.points, ease + .004 * ramp(g.points[:, 1], 1.02, .96))
    for ring in g.loops():
        g.hem(ring, depth=.012, inset=.003)
    g.name, g.cell, g.finish, g.detail[:] = name, cell or PLAIN['white'], finish, .6
    return g


def glasses(tailor, eyes, *, cell=None):
    """Two rims and the side pieces. eyes: middle of both eyeballs."""
    cell = cell or PLAIN['black']
    w = np.eye(17)[4]
    out = []
    a = np.arange(14) / 14 * 2 * np.pi
    for middle, sign, side in ((eyes[0], 1, 'L'), (eyes[1], -1, 'R')):
        front = middle + [sign * .001, -.003, .0255]
        flat = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .8 * .0235, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .8 * .0175, -np.abs(np.cos(a)) * .002], 1)
        rows = [front + flat * k + [0, 0, z] for k, z in ((.94, 0), (.94, .003), (1.06, .003), (1.06, 0), (.94, 0))]
        out.append(sheet('rim' + side, np.array(rows)[::-1], w, closed=True, cell=cell, finish=GEAR, detail=.8, levels=(0, 1)))
        hinge = front + [sign * .0245, .005, -.001]
        ear = tailor.bare.onto(np.array([[sign * .078, middle[1] + .006, .040]]), .002)[0]
        out.append(tube('temple' + side, np.array([hinge, hinge * .5 + ear * .5 + [sign * .003, 0, 0], ear]), .0019, w, sides=4, cell=cell, finish=GEAR, detail=.5, levels=(0, 1)))
    a, b = (e + [0, .003, .027] for e in eyes)
    out.append(tube('bridge', np.array([a - [.022, 0, 0], (a + b) / 2 + [0, .003, .001], b + [.022, 0, 0]]), .0018, w, sides=4, cell=cell, finish=GEAR, detail=.5, levels=(0, 1)))
    return out
