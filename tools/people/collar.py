"""Collars that fold over. The leaf is laid down step by step from the fold: it
falls until it touches the shoulders and then follows them, like cloth does."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN
from loft import sheet
from piece import COAT, unit


def turns(gap, count):
    """Around the neck from one side of the opening to the other, and how far in front."""
    turn = np.linspace(gap, 2 * np.pi - gap, count)
    return turn, np.abs(turn / np.pi - 1)


def fall(ground, start, way, length, *, lift=.0035, lean=.40, steps=9, side=None):
    """Rows of points from `start` outwards and down over the ground. length and
    side (metres towards the left of the wearer) are per column."""
    p = start.copy()
    rows, step = [], (np.asarray(length) / steps)[:, None]
    go = unit(way * lean - [0, 1, 0])
    across = np.stack([way[:, 2], 0 * way[:, 0], -way[:, 0]], 1)
    drift = 0 if side is None else across * (np.asarray(side) / steps)[:, None]
    for _ in range(steps):
        q = p + go * step
        for _ in range(3):
            gap, normal = ground.distance(q)
            q = q + normal * np.maximum(0, lift - gap)[:, None]
            q = p + unit(q - p) * step
        go = unit(.55 * unit(q - p) + .45 * unit(way * lean - [0, 1, 0]))
        p = q + drift
        rows.append(p.copy())
    # Neighbours hold each other: no teeth along the edge.
    rows = np.array(rows)
    for _ in range(3):
        rows[:, 1:-1] = (rows[:, :-2] + 2 * rows[:, 1:-1] + rows[:, 2:]) / 4
    shape = rows.shape
    flat = rows.reshape(-1, 3)
    gap, normal = ground.distance(flat)
    return (flat + normal * np.maximum(0, lift - gap)[:, None]).reshape(shape)


def folded(tailor, name, turn, *, stand, leaf, out, foot=None, lift=.0035, lean=.45, side=0., thick=.0022, finish=COAT, cell=None, detail=2.2, steps=7, chart=None):
    """stand: height of the band under the fold, leaf: length of the outer part,
    out: distance of the band from the neck, side: how far the leaf leans to the
    left of the wearer at its end."""
    foot, ground = foot or out, tailor.ground
    at = lambda up, far: tailor.neck.at(turn, up, far, max(.012, foot))[0]
    _, way = tailor.neck.at(turn, stand, out, max(.012, foot))
    crest = at(stand + .0015, out + .0045)
    rows = [at(-.014, foot + .002), at(np.asarray(stand) * .5, out), at(np.asarray(stand) - .003, out + .0004), at(np.asarray(stand) + .0010, out + .0018), crest]
    outer = fall(ground, crest + way * .0035 - [0, .002, 0], way, np.broadcast_to(leaf, turn.shape), lift=lift, lean=lean, side=np.broadcast_to(side, turn.shape), steps=steps)
    edge = outer[-1]
    under = edge - tailor.ground.distance(edge)[1] * thick
    back = outer[-2] - tailor.ground.distance(outer[-2])[1] * thick * 1.2
    grid = np.stack([*rows, *outer, under, back])
    s = np.linspace(0, 1, len(turn))
    if chart is None:
        t = np.array([0, .10, .20, .24, .28, *np.linspace(.32, .96, steps), .985, 1.])
        chart = np.stack(np.meshgrid(s, t), -1)
    piece = sheet(name, grid, tailor.follow(grid), finish=finish, cell=cell, detail=detail, chart=chart)
    return piece


def closed_ends(piece, rows, columns, thick=.0018):
    """Gives both ends of a collar an edge, so that nobody looks between its layers."""
    ids = np.arange(rows * columns).reshape(rows, columns)
    extra = []
    for column, flip in ((ids[:, 0], False), (ids[:, -1], True)):
        # The outer rows against the band below them, like a ladder.
        i, j = 4, 4
        while i > 1 and j < rows - 3:
            t = [column[i], column[j + 1], column[i - 1]], [column[j + 1], column[i], column[j]]
            if j > i:
                extra += [x[::-1] if flip else x for x in t]
            else:
                extra.append(t[0][::-1] if flip else t[0])
            i, j = i - 1, j + 1
    piece.tris = np.concatenate([piece.tris, np.array(extra)])
    return piece


def shirt(tailor, *, gap=.10, name='collar', cell=None, finish=COAT, out=.0065, leaf=1., wide=.012, chart=None):
    """gap: half of the opening in front, as a turn. wide: how far the tips spread."""
    turn, front = turns(gap, 45)
    stand = .030 - .006 * np.sin(np.pi * front) - .004 * front ** 3
    long = (.041 + .030 * ramp(front, .66, 1.)) * leaf
    side = np.sign(np.pi - turn) * wide * ramp(front, .70, 1.)
    piece = folded(tailor, name, turn, stand=stand, leaf=long, out=out, side=side, cell=cell or PLAIN['white'], finish=finish, chart=chart)
    return closed_ends(piece, 14, 45)


def jacket(tailor, *, half=.062, name='lapelcollar', cell=None, finish=COAT, stand=.029, leaf=.046, chart=None):
    """The collar behind the lapels: its ends lie on them and leave a notch."""
    turn, front = turns(np.arctan2(half, .066) + .02, 41)
    stand = stand - .005 * np.sin(np.pi * front)
    long = leaf + .006 * ramp(front, .5, .8)
    side = np.sign(np.pi - turn) * .020 * ramp(front, .60, .80)
    return folded(tailor, name, turn, stand=stand, leaf=long, out=.0155, foot=.024, lift=.0060, thick=.0035, side=side, cell=cell, finish=finish, chart=chart)


def polo(tailor, *, gap=.26, cell=None, finish=COAT):
    turn, front = turns(gap, 39)
    stand = .022 - .004 * np.sin(np.pi * front)
    long = .036 + .018 * ramp(front, .70, 1.)
    side = np.sign(np.pi - turn) * .014 * ramp(front, .72, 1.)
    return closed_ends(folded(tailor, 'collar', turn, stand=stand, leaf=long, out=.008, side=side, cell=cell, finish=finish, lift=.0032), 14, 39)


def rib(tailor, name, *, neck, high=.017, thick=.0030, rows=4, cell=None, finish=COAT, detail=1.6, down=0.):
    """The knitted band around the neckline of a T-shirt or pullover. neck: the
    same values that the garment was cut with."""
    turn = np.arange(48) / 48 * 2 * np.pi
    wide, low = neck
    edge = tailor.neck.foot(turn, wide) - low * np.clip(np.cos(turn), 0, 1) ** 1.5
    base = tailor.neck.foot(turn, wide)
    outer = tailor.neck.at(turn, edge - base - high * .75, wide + .004, wide)[0]
    outer = tailor.ground.onto(outer, .0012)
    top, way = tailor.neck.at(turn, edge - base + high * .30, wide - .004, wide)
    grid = []
    for k in np.linspace(0, 1, rows):
        bulge = thick * np.sin(np.pi * np.clip(k * .9 + .1, 0, 1)) ** .5
        q = outer * (1 - k) + top * k
        n = unit(way + [0, 1.1, 0])
        grid.append(q + n * bulge)
    inner = top - way * .003 - [0, high * .6, 0]
    grid = np.stack([outer - way * .001 - [0, .001, 0], *grid, inner])[::-1]
    return sheet(name, grid, tailor.follow(grid), closed=True, cell=cell, finish=finish, detail=detail)
