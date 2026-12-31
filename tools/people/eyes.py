"""Eyes and teeth for the close-up: eyeballs with a cornea, lashes, the moist
rim of the lower lid, and what shows between parted lips."""
import numpy as np
from atlas import EYE, LASH, MOUTH, TEETH
from piece import AS_PAINTED, CLOSE, EYES, HAIR, Piece, triangles, unit
import body as rig

# Rings of the eyeball as angles from its axis, in degrees. The fourth is the
# edge of the iris: 6.2 mm on the eyeball of MakeHuman, true to life.
RINGS = np.radians([0, 9, 17, 24, 28, 38, 54, 72, 90])
AROUND = 18
LIMBUS = np.radians(24)
HEAD_BONE = np.eye(17)[4]


def lattice(faces):
    """Row and column of every point of a strip of quads."""
    place, todo = {}, [0]
    a, b, c, d = faces[0]
    place.update({a: (0, 0), b: (1, 0), c: (1, 1), d: (0, 1)})
    edges = {}
    for k, quad in enumerate(faces):
        for i in range(4):
            edges.setdefault(frozenset((quad[i], quad[(i + 1) % 4])), []).append(k)
    done = {0}
    while todo:
        k = todo.pop()
        quad = faces[k]
        for i in range(4):
            p, q = quad[i], quad[(i + 1) % 4]
            for other in edges[frozenset((p, q))]:
                if other in done:
                    continue
                away = np.subtract(place[p], place[quad[(i - 1) % 4]])
                ring = list(faces[other])
                at = ring.index(p)
                step = 1 if ring[(at + 1) % 4] != q else -1
                far_p, far_q = ring[(at + step) % 4], ring[(at + 2) % 4]
                place[far_p] = tuple(np.add(place[p], away))
                place[far_q] = tuple(np.add(place[q], away))
                done.add(other)
                todo.append(other)
    ids = np.array(list(place))
    rc = np.array([place[i] for i in ids])
    rc -= rc.min(0)
    grid = np.full(rc.max(0) + 1, -1)
    grid[rc[:, 0], rc[:, 1]] = ids
    return grid if grid.shape[0] > grid.shape[1] else grid.T


def ball(source, body, side):
    ids = np.unique(source.faces[f'helper-{side}-eye'])
    p = body.points[ids]
    middle = (p.min(0) + p.max(0)) / 2
    return middle, np.linalg.norm(p - middle, axis=1).mean()


def eyeball(source, body, side, cell, gaze, levels):
    """gaze: yaw and pitch in degrees. The chart starts at the nose on both sides."""
    middle, radius = ball(source, body, side)
    sign = 1 if side == 'l' else -1
    a = np.arange(AROUND) / AROUND * 2 * np.pi
    ring = np.repeat(RINGS[1:], AROUND)
    turn = np.tile(a, len(RINGS) - 1)
    d = np.concatenate([[[0, 0, 1.]], np.stack([np.sin(ring) * np.cos(turn), np.sin(ring) * np.sin(turn), np.cos(ring)], 1)])
    angle = np.concatenate([[0], ring])
    chart = np.stack([.5 + sign * d[:, 0] * .485, .5 - d[:, 1] * .485], 1)
    # The cornea stands out half a millimetre and catches the light like more.
    dome = np.clip(1 - (angle / LIMBUS) ** 2, 0, 1)
    points = d * (radius * (1 + .034 * dome))[:, None]
    slope = np.where(angle < LIMBUS, .30 * angle / LIMBUS, 0) - .22 * np.exp(-((angle - LIMBUS * 1.06) / .06) ** 2)
    normal = unit(d + slope[:, None] * unit(d * [1, 1, 0]))
    view = rig.rotation([0, 1, 0], np.radians(gaze[0])) @ rig.rotation([1, 0, 0], np.radians(-gaze[1]))
    points, normal = points @ view.T + middle, normal @ view.T
    i = np.arange(AROUND)
    j = (i + 1) % AROUND
    tris = [np.stack([0 * i, 1 + i, 1 + j], 1)]
    for k in range(len(RINGS) - 2):
        p, q = 1 + k * AROUND, 1 + (k + 1) * AROUND
        tris += [np.stack([p + i, q + i, q + j], 1), np.stack([p + i, q + j, p + j], 1)]
    return Piece('eye.' + side, points, np.concatenate(tris), chart, np.tile(HEAD_BONE, (len(points), 1)), cell=cell, finish=EYES,
                 exact=True, levels=levels, normals=normal, hide=False)


def lashes(source, body, side, levels, *, long=1.):
    """Cards along both lids, on the strips that MakeHuman keeps for them."""
    middle, _ = ball(source, body, side)
    out = []
    # Only the upper ones: below they are too fine for cards and get painted.
    for lid, top, bottom, reach in ((2, 0., .60, 1.),):
        grid = body.points[lattice(source.faces[f'helper-{side}-eyelashes-{lid}'])]
        away = lambda column: np.linalg.norm(grid[:, column] - middle, axis=1).mean()
        if away(0) > away(-1):
            grid = grid[:, ::-1]
        # From the nose outwards.
        if abs(grid[0, 0, 0]) > abs(grid[-1, 0, 0]):
            grid = grid[::-1]
        grid = grid[:, [0, grid.shape[1] // 2, -1]]
        grid = grid[:, :1] + (grid - grid[:, :1]) * reach * long
        rows, columns = grid.shape[:2]
        ids = np.arange(rows * columns).reshape(rows, columns)
        quads = np.stack([ids[:-1, :-1], ids[1:, :-1], ids[1:, 1:], ids[:-1, 1:]], -1).reshape(-1, 4)
        # Their front looks ahead on both sides, or one eye mirrors the sky.
        first = grid.reshape(-1, 3)[quads]
        if np.cross(first[:, 1] - first[:, 0], first[:, 2] - first[:, 0])[:, 2].sum() < 0:
            quads = quads[:, ::-1]
        s, t = np.meshgrid(np.linspace(.02, .98, rows), np.linspace(top + .01, bottom - .01, columns), indexing='ij')
        normal = np.tile(unit(np.array([0, -.55, .8])), (rows * columns, 1))
        out.append(Piece(f'lash{lid}.{side}', grid.reshape(-1, 3), triangles(quads), np.stack([s, t], -1).reshape(-1, 2), np.tile(HEAD_BONE, (rows * columns, 1)),
                         cell=LASH, finish=HAIR, kind='cards', cutout=True, levels=levels, normals=normal, hide=False))
    return out


def rim(source, body, side, cell, levels):
    """The moist edge between the lower lid and the eyeball: a thin bright line."""
    middle, radius = ball(source, body, side)
    grid = body.points[lattice(source.faces[f'helper-{side}-eyelashes-1'])]
    roots = grid[:, 0] if np.linalg.norm(grid[:, 0] - middle, axis=1).mean() < np.linalg.norm(grid[:, -1] - middle, axis=1).mean() else grid[:, -1]
    if roots[0, 0] > roots[-1, 0]:
        roots = roots[::-1]
    d = roots - middle
    low = middle + unit(d) * (radius * 1.052)
    up = middle + unit(d + [0, .0011, 0]) * (radius * 1.004)
    n = len(roots)
    i = np.arange(n - 1)
    p = np.concatenate([low, up])
    tris = np.concatenate([np.stack([i, i + 1, n + i + 1], 1), np.stack([i, n + i + 1, n + i], 1)])
    normal = np.concatenate([unit(unit(d) + [0, .5, 0])] * 2)
    # The corner of the cell outside the eyeball holds its colour.
    chart = np.tile([.03, .97], (2 * n, 1))
    return Piece('tear.' + side, p, tris, chart, np.tile(HEAD_BONE, (2 * n, 1)), cell=cell, finish=EYES, exact=True, levels=levels, normals=normal, hide=False)


def pieces(source, body, colour, *, gaze=(0, 0), long=1.):
    out = []
    for side in 'lr':
        # Both eyes look at a place about four metres ahead.
        turn = (gaze[0] + (-.5 if side == 'l' else .5), gaze[1])
        out += [eyeball(source, body, side, EYE[colour], turn, CLOSE), rim(source, body, side, EYE[colour], CLOSE), *lashes(source, body, side, CLOSE, long=long)]
    return out


def teeth(body, ring, *, back=.0052, up=.0008):
    """The upper row behind parted lips: a bent strip, its picture has the gaps.
    ring: the edge of the lips."""
    p = body.points[ring]
    wide, middle = np.abs(p[:, 0]).max(), p[np.abs(p[:, 0]) < .004]
    front, high = middle[:, 2].max(), middle[:, 1].max()
    s = np.linspace(-1, 1, 17)
    x = s * wide * .90
    z = front - back - .014 * np.abs(s) ** 2.2
    rows = [(.0035, -.0010), (.0, .0), (-.0050, .0003), (-.0078, -.0012)]
    grid = np.array([np.stack([x, np.full(17, high + up + y), z + dz], 1) for y, dz in rows])
    ids = np.arange(grid.shape[0] * 17).reshape(-1, 17)
    a, b, c, d = ids[:-1, :-1].ravel(), ids[1:, :-1].ravel(), ids[1:, 1:].ravel(), ids[:-1, 1:].ravel()
    chart = np.stack(np.meshgrid((s + 1) / 2, np.linspace(0, 1, len(rows))), -1).reshape(-1, 2)
    return Piece('teeth', grid.reshape(-1, 3), np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), chart,
                 np.tile(HEAD_BONE, (ids.size, 1)), cell=TEETH, finish=AS_PAINTED, kind='wet', exact=True, levels=CLOSE, hide=False)


def cavity(body, ring):
    """The dark behind parted lips: their edge drawn back into the mouth."""
    p, n = body.points[ring], len(ring)
    middle = p.mean(0)
    rows = [p, middle + (p - middle) * [1.0, 1.6, 1] - [0, 0, .006], middle + (p - middle) * [.8, 1.2, .6] - [0, 0, .020]]
    points = np.concatenate([*rows, [middle - [0, 0, .022]]])
    i = np.arange(n)
    j = (i + 1) % n
    tris = [np.concatenate([np.stack([k * n + i, k * n + j, k * n + n + j], 1), np.stack([k * n + i, k * n + n + j, k * n + n + i], 1)]) for k in range(2)]
    tris = np.concatenate([*tris, np.stack([2 * n + i, 2 * n + j, np.full(n, 3 * n)], 1)])
    # It is seen from the front.
    a, b, c = points[tris].transpose(1, 0, 2)
    inwards = (np.cross(b - a, c - a) * (middle - [0, 0, .010] - (a + b + c) / 3)).sum(1) > 0
    tris = np.where(inwards[:, None], tris, tris[:, ::-1])
    turn = np.arctan2(p[:, 1] - middle[1], p[:, 0] - middle[0])
    chart = np.concatenate([np.stack([.5 + np.cos(turn) * r, .5 - np.sin(turn) * r], 1) for r in (.49, .34, .16)] + [[[.5, .5]]])
    return Piece('mouth', points, tris, chart, np.tile(HEAD_BONE, (len(points), 1)), cell=MOUTH, finish=AS_PAINTED, kind='wet', exact=True, levels=CLOSE, hide=False)


# ------------------------------------------------------------------ pictures

def paint_eye(image, tone, size):
    """image: the eyeball of MakeHuman from the front, from the nose outwards.
    tone: factors on the colour of its iris."""
    s = (np.arange(size) + .5) / size * 2 - 1
    x, y = np.meshgrid(s / .97, s / .97)
    r = np.hypot(x, y)
    edge = np.sin(LIMBUS)
    out = image.copy()
    grey = out @ [.3, .6, .1]
    # White of the eye: never white, warmer and with veins towards the corners.
    white = np.array([.80, .765, .735]) * (.80 + .20 * step(grey, .45, .75))[..., None]
    veins = np.clip((out[..., 0] - out[..., 1] - .045) * 5, 0, 1) * step(np.abs(x), .42, .75)
    white *= 1 - veins[..., None] * [.05, .34, .32]
    white *= 1 - (.16 * step(np.abs(x), .45, .95))[..., None] * [.4, 1.1, 1.0]
    iris = out * np.asarray(tone)
    pattern = grey / max(1e-3, np.median(grey[(r > edge * .45) & (r < edge * .85)]))
    iris = np.asarray(tone) * np.clip(pattern, .35, 1.75)[..., None] ** .8
    # A dark ring outside, a warmer one around the pupil.
    iris *= (1 - .72 * step(r, edge * .76, edge * 1.0))[..., None]
    iris = iris * (1 - .35 * step(r, edge * .62, edge * .40)[..., None] * (1 - np.array([1.1, .82, .55])))
    inside = step(r, edge * 1.05, edge * .94)[..., None]
    out = white * (1 - inside) + iris * inside
    pupil = step(r, edge * .37, edge * .31)[..., None]
    out = out * (1 - pupil) + .012 * pupil
    # The pink corner at the nose.
    corner = step(x + .10 * np.abs(y + .12), -.60, -.74)[..., None]
    out = out * (1 - corner) + np.array([.66, .40, .36]) * (.8 + .3 * grey[..., None]) * corner
    # Lids and lashes shade it, from above far more than from below.
    out *= (1 - .62 * step(-y, -.02, .34))[..., None] * (1 - .30 * step(np.abs(x), .55, 1.05))[..., None]
    out *= (1 - .18 * step(y, .22, .42))[..., None]
    wet = r > 1.12
    out[wet] = [.84, .60, .55]
    return np.clip(out, 0, 1)


def step(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def paint_lashes(cell, fine=2):
    """Colour, no height, no roughness, and what is covered: curved hairs in small
    bunches. The lower part stays empty: those of the lower lid are painted."""
    s, t = cell.grid(fine)
    rng, cover = np.random.default_rng(5), np.zeros(s.shape)
    for top, bottom, count, wide in ((0., .60, 64, .0062),):
        down = (t - top) / (bottom - top)
        inside = (down > -.02) & (down < 1.02)
        root = np.linspace(.03, .975, count) + rng.normal(0, .005, count)
        bunch = np.repeat(rng.normal(0, .016, count // 3 + 1), 3)[:count]
        for x, off in zip(root, bunch):
            fan = (x - .40) * .16 + off
            long = (.55 + .42 * np.sin(np.clip(x, 0, 1) * 2.5)) * rng.uniform(.72, 1.0)
            path = x + fan * np.clip(down, 0, 1) ** 1.5
            half = wide * (1 - .80 * np.clip(down / long, 0, 1))
            hair = step(np.abs(s - path), half + .0022, half - .0006) * step(down, long, long * .93) * inside
            cover = np.maximum(cover, hair)
        # At the root they merge to a dark edge.
        cover = np.maximum(cover, step(down, .075, .03) * inside * step(np.abs(s - .5), .485, .46))
    return np.full(s.shape, .08), None, None, cover


def paint_mouth(cell, fine=2):
    """Looking into a mouth: pink at the lips, dark behind, a tongue below."""
    s, t = cell.grid(fine)
    r = np.hypot(s - .5, t - .5) * 2
    out = np.array([.40, .17, .16]) * step(r, .55, 1.)[..., None] + np.array([.045, .014, .014])
    tongue = step(np.hypot((s - .5) / .30, (t - .72) / .14), 1., .55)[..., None]
    return np.clip(out * (1 - tongue) + np.array([.30, .12, .12]) * tongue, 0, 1)


def paint_teeth(cell, fine=2):
    """The upper row: two wide teeth in the middle, gums above, dark below."""
    s, t = cell.grid(fine)
    # Front teeth are wider than those behind them.
    edges = np.array([0, .17, .31, .45, .58, .70, .81, .91, 1.2])
    a = np.abs(s - .5) * 2
    k = np.clip(np.searchsorted(edges, a, side='right') - 1, 0, len(edges) - 2)
    across = (a - edges[k]) / (edges[k + 1] - edges[k])
    gap = step(np.minimum(across, 1 - across), .10, .0)
    out = np.array([.78, .735, .66]) * (1 - .10 * t)[..., None] * (1 - .5 * gap[..., None])
    out *= (1 - .60 * step(a, .30, 1.0))[..., None]
    gum = step(t, .26 + .05 * np.cos(across * 2 * np.pi), .18)[..., None]
    out = out * (1 - gum) + np.array([.50, .24, .23]) * gum
    biting = step(t, .80 - .02 * (k % 2), .90)[..., None]
    return np.clip(out * (1 - .85 * biting), 0, 1), (.0006 * np.sin(np.clip(across, 0, 1) * np.pi) ** .5) * (1 - gum[..., 0])
