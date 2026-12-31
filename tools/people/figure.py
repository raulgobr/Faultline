"""Puts pieces together to one figure and reduces it to four levels."""
import numpy as np
from anatomy import ramp
from bake import raster, shade, unwrapped
from piece import Shape, edges_of, unit
from scipy.spatial import cKDTree
import body as rig
import export
import light
from fit import fit
from reduce import reduce

# The close-up, then the three levels for further away.
LEVELS = (20000, 5000, 1400, 350)
WAIST = .955
# Clothes always cover this height, shorts and skirts as well as dresses.
HIPS = (.69, 1.06)


def bent(points, weights, joints):
    """Two poses that use every joint. The reduction has to fit them as well."""
    x, z = [1, 0, 0], [0, 0, 1]
    turn = rig.rotation
    sit = {11: turn(x, -1.45), 14: turn(x, -1.45), 12: turn(x, 1.5), 15: turn(x, 1.5), 6: turn(x, -1.5), 9: turn(x, -1.5), 1: turn(x, .2), 3: turn(x, .25)}
    reach = {5: turn(z, 1.5), 8: turn(z, -1.5), 11: turn(x, .5), 14: turn(x, -.6), 15: turn(x, 1.), 13: turn(x, .4), 16: turn(x, -.3), 2: turn([0, 1, 0], .3)}
    return rig.pose(points, weights, joints, sit), rig.pose(points, weights, joints, reach)


CLOTH = ('legs', 'top', 'dress', 'shirtfront', 'under', 'glove')


def on_arm(weights):
    return weights[:, 5:11].sum(1)


class Cover:
    """One garment that hides what is below it."""

    def __init__(self, pieces):
        base = np.cumsum([0] + [len(p.points) for p in pieces])
        points = np.concatenate([p.points for p in pieces])
        # Hems lie on the inside, the garment ends where they begin.
        tris = np.concatenate([(p.tris + b)[(p.fold[p.tris] < .5).all(1)] for p, b in zip(pieces, base)])
        # Hands hang inside the outline of a coat, but only sleeves cover arms.
        arm = on_arm(np.concatenate([p.weights for p in pieces]))[tris]
        parts = [tris[(arm < .7).all(1)], tris[(arm > .3).all(1)]]
        self.parts = [Shape(points, part) if len(part) else None for part in parts]
        _, first, back = np.unique(np.round(points * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
        e, count, _ = edges_of(first[back.reshape(-1)][tris])
        border = np.unique(e[count == 1])
        self.edge, self.rim = points[border], on_arm(np.concatenate([p.weights for p in pieces]))[border]

    def look(self, p, arm):
        """Signed distance to the cloth, direction away from the body, distance to the nearest point."""
        away, out, near = np.full(len(p), 9.), np.tile([0., 1, 0], (len(p), 1)), np.full(len(p), 9.)
        for shape, mine in zip(self.parts, (arm <= .5, arm > .5)):
            if shape is not None and mine.any():
                away[mine], out[mine] = shape.distance(p[mine])
                near[mine] = shape.tree.query(p[mine])[0]
        return away, out, near

    def over(self, p, arm):
        """Whether the cloth lies over these points. Next to its edge it does not."""
        away, _, near = self.look(p, arm)
        rim, _ = cKDTree(self.edge).query(p)
        return (away < .012) & (near < np.where(arm > .5, .05, .13)) & (near < rim - .0015)


def sink(lower, upper, *, drop=.045, deep=.012, stay=0.):
    """Keeps a lower layer from showing through the cloth above it: covered
    points move inwards, and what is far from any edge is not kept at all.
    Below the height `stay` everything is kept, because coats fall open there.
    Returns for each piece which of its faces are only kept for that reason."""
    families = list(dict.fromkeys(p.name.split('.')[0] for p in upper))
    covers = [Cover([p for p in upper if p.name.split('.')[0] == name]) for name in families]
    if not lower or not covers:
        return []
    # An edge below another garment is no place to look through.
    edges = []
    for cover in covers:
        hidden = np.zeros(len(cover.edge), bool)
        for other in covers:
            if other is not cover:
                hidden |= other.over(cover.edge, cover.rim)
        edges.append(cover.edge[~hidden])
    edge = cKDTree(np.concatenate(edges))
    inner = []
    for piece in lower:
        arm = on_arm(piece.weights)
        over = np.array([c.over(piece.points, arm) for c in covers])
        covered = over.any(0)
        far, _ = edge.query(piece.points)
        # Away from the cloth above, not along the own normal: hems are turned over.
        inwards = -np.array([c.look(piece.points, arm)[1] for c in covers])[over.argmax(0), np.arange(len(far))]
        piece.points = piece.points + inwards * (covered * (.001 + deep * ramp(far, .003, .035)))[:, None]
        piece.normals = None
        below = (covered & (far > drop))[piece.tris].all(1)
        gone = below & (piece.points[:, 1] > stay)[piece.tris].all(1)
        if gone.any() and not gone.all():
            become(piece, piece.keep(~gone))
            below = below[~gone]
        inner.append(below)
    return inner


def become(piece, other):
    for name in ('points', 'tris', 'chart', 'weights', 'detail', 'fold'):
        setattr(piece, name, getattr(other, name))


def near_only(pieces, lower, inner):
    """What only shows when a coat falls open is left out of the far level."""
    for piece, faces in zip(lower, inner):
        if faces.all():
            piece.levels = (0, 1, 2)
        elif faces.any():
            part = piece.keep(faces)
            part.name, part.levels = piece.name + '.inner', (0, 1, 2)
            pieces.append(part)
            become(piece, piece.keep(~faces))


def clear_hips(piece):
    """Everybody is dressed there. What is left of the skin in a crease would
    come through as soon as somebody runs or sits down."""
    low, high = HIPS
    y = piece.points[:, 1]
    there = (y > low) & (y < high) & (on_arm(piece.weights) < .5)
    gone = there[piece.tris].any(1)
    if gone.any() and not gone.all():
        become(piece, piece.keep(~gone))


FOOTWEAR = ('shoe', 'sole', 'cap', 'flap', 'tongue', 'lace', 'bow')


def tuck_boots(pieces, legs):
    """The shaft of a boot stays inside the trouser leg, unless the trousers
    are tucked into the boot."""
    if not legs:
        return
    cover = Cover(legs)
    for side in (-1, 1):
        worn = [p for p in pieces if p.name.startswith(FOOTWEAR) and 'button' not in p.name and np.sign(p.points[:, 0].mean()) == side and p.points[:, 1].max() < .35]
        if not worn:
            continue
        points = np.concatenate([p.points for p in worn])
        arm = np.zeros(len(points))
        below = cover.over(points, arm)
        if below.any() and (cover.look(points, arm)[0][below] < 0).mean() > .5:
            sink(worn, legs, drop=9., deep=.011)


def clear_back(piece):
    """Every top is closed at the back, so nobody sees the trousers above its
    hem there. Folds of the cloth would let them through."""
    hidden = (piece.points[:, 1] > WAIST + .01) & (piece.points[:, 2] < -.02)
    gone = hidden[piece.tris].all(1)
    if gone.any() and not gone.all():
        become(piece, piece.keep(~gone))


def layers(pieces):
    """Skin below everything, trousers and shirts below coats, tucked shirts
    below trousers."""
    family = lambda p: p.name.split('.')[0]
    part = lambda *names: [p for p in pieces if family(p) in names]
    top = part('top', 'dress')
    if top and min(p.points[:, 1].min() for p in top) < .955:
        sink(part('under', 'shirtfront'), top, drop=.06, deep=.014)
        legs = part('legs')
        near_only(pieces, legs, sink(legs, top, drop=.06, deep=.017, stay=WAIST))
        for piece in legs:
            clear_back(piece)
    elif top:
        sink(top, part('legs'), drop=.03, deep=.010)
    tuck_boots(pieces, part('legs'))
    skin = [p for p in pieces if p.name.startswith('skin')]
    # Lips and nostrils turn inwards, so nothing of them stays under a mask.
    sink([p for p in skin if p.name == 'skin.head'], part('mask'), drop=.012, deep=.004)
    sink(skin, [p for p in pieces if family(p).rstrip('LR') in CLOTH and family(p) != 'mask'])
    for piece in skin:
        clear_hips(piece)


class Mesh:
    """All pieces in one list of points. Pieces cut from one surface share them."""

    def __init__(self, pieces):
        self.pieces = pieces
        points, weights, detail, tris, label, normal = [], [], [], [], [], []
        base = 0
        for k, piece in enumerate(pieces):
            points.append(piece.points)
            weights.append(piece.weights)
            detail.append(piece.detail)
            normal.append(piece.normal())
            tris.append(piece.tris + base)
            label.append(np.full(len(piece.tris), k))
            base += len(piece.points)
        self.points, self.weights = np.concatenate(points), np.concatenate(weights)
        self.detail, self.normals = np.concatenate(detail), np.concatenate(normal)
        self.tris, self.label = np.concatenate(tris), np.concatenate(label)
        self.owner = np.concatenate([np.full(len(p.points), k) for k, p in enumerate(pieces)])
        self.local = np.concatenate([np.arange(len(p.points)) for p in pieces])
        self._weld()

    def _weld(self):
        """Joins equal points of pieces with the same family name before the dot."""
        names = [p.name.split('.')[0] for p in self.pieces]
        family = np.array([names.index(name) for name in names])
        key = np.column_stack([np.round(self.points * 1e6).astype(np.int64), family[self.owner]])
        _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        self.group = first[back.reshape(-1)]
        self.tris = self.group[self.tris]
        total = np.zeros_like(self.normals)
        np.add.at(total, self.group, self.normals)
        self.normals = unit(total)[self.group]
        ok = (self.tris[:, 0] != self.tris[:, 1]) & (self.tris[:, 1] != self.tris[:, 2]) & (self.tris[:, 2] != self.tris[:, 0])
        self.whole = ok
        self.tris, self.label = self.tris[ok], self.label[ok]
        # Chart lookup: (piece, joined point) -> own point of the piece.
        order = np.lexsort((self.group, self.owner))
        self.lookup = (self.owner[order] * len(self.points) + self.group[order], order)

    def own(self, label, ids):
        keys, order = self.lookup
        at = np.searchsorted(keys, label * len(self.points) + ids)
        assert (keys[at] == label * len(self.points) + ids).all()
        return order[at]


def finish_mesh(mesh, points, tris, label, normals):
    """Splits points where texture, finish or a sharp edge asks for it."""
    # Faces that vanish when positions are rounded to the file's grid.
    grid = np.round(points / export.METRES * 32767) * export.METRES / 32767
    area = np.linalg.norm(np.cross(grid[tris[:, 1]] - grid[tris[:, 0]], grid[tris[:, 2]] - grid[tris[:, 0]]), axis=1) / 2
    tris, label = tris[area > 2e-9], label[area > 2e-9]
    corner = tris.reshape(-1)
    piece = np.repeat(label, 3)
    own = mesh.own(piece, corner)
    s, t = np.zeros(len(corner)), np.zeros(len(corner))
    uv = np.zeros((len(corner), 2))
    finish, kind = np.zeros(len(corner), int), np.zeros(len(corner), int)
    normal = normals[corner].copy()
    face_normal = unit(np.cross(points[tris[:, 1]] - points[tris[:, 0]], points[tris[:, 2]] - points[tris[:, 0]]))
    for k, p in enumerate(mesh.pieces):
        at = np.nonzero(piece == k)[0]
        if not len(at):
            continue
        chart = p.chart[mesh.local[own[at]]].reshape(-1, 3, 2).copy()
        if p.period:
            first = chart[:, :1, 0]
            chart[:, :, 0] -= np.round((chart[:, :, 0] - first) / p.period) * p.period
            chart[:, :, 0] -= np.floor(chart[:, :, 0].mean(1) / p.period)[:, None] * p.period
        # A large face on the seam of a ring must not reach into the next cell.
        chart = np.clip(chart.reshape(-1, 2), -.012, 1.012)
        uv[at] = p.cell.uv(chart[:, 0], chart[:, 1])
        finish[at], kind[at] = p.finish, p.kind
        if p.sharp:
            normal[at] = np.repeat(face_normal[at[::3] // 3], 3, 0)
    key = np.column_stack([corner, np.round(uv * 65535).astype(np.int64), finish, kind, np.round(normal * 127).astype(np.int64)])
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    order = np.argsort(np.argsort(first))
    first = np.sort(first)
    index = order[back.reshape(-1)].reshape(-1, 3)
    c = corner[first]
    return export.pack(points[c], normal[first], uv[first], finish[first], kind[first], mesh.weights[c]), index


def seen_at_any_level(mesh, layer, solid):
    """What covers something near by may be missing further away: without its
    hood a head would be open from behind. So every level is looked at alone."""
    shown = {tuple(level in p.levels for p in mesh.pieces) for level in range(4)}
    seen = np.zeros(len(mesh.tris))
    for pieces in shown:
        own = solid & np.array(pieces)[mesh.label]
        seen[own] = np.maximum(seen[own], light.exposure(mesh.points, mesh.tris[own], layer[own], count=20)[1])
    return seen


def open_faces(mesh):
    """Faces that somebody can see, with two rings around them for movement, and
    how much sky every face sees."""
    keep = np.array([not p.hide for p in mesh.pieces])[mesh.label]
    family = {}
    layer = np.array([family.setdefault(p.name.split('.')[0], len(family)) for p in mesh.pieces])[mesh.label]
    # Cards with holes hide nothing and shade nothing.
    solid = ~np.array([p.cutout for p in mesh.pieces])[mesh.label]
    sky, seen = np.ones(len(mesh.tris)), np.ones(len(mesh.tris))
    sky[solid], seen[solid] = light.exposure(mesh.points, mesh.tris[solid], layer[solid])
    seen = np.maximum(seen, seen_at_any_level(mesh, layer, solid))
    # Trousers stay whole under a coat, somebody may sit or lie in it.
    legs = np.array([p.name.startswith('legs') for p in mesh.pieces])[mesh.label]
    keep |= legs & (mesh.points[mesh.tris][:, :, 1].min(1) < WAIST)
    keep |= seen > .02
    for _ in range(2):
        near = np.zeros(len(mesh.points), bool)
        near[mesh.tris[keep].ravel()] = True
        keep = keep | near[mesh.tris].any(1)
    return keep, np.where(seen > .02, sky, np.nan)


def shades(mesh, sky, wanted):
    """Pictures of the light on those pieces whose cells are asked for."""
    out = {}
    faces = np.full(len(mesh.whole), np.nan)
    faces[mesh.whole] = sky
    start = np.cumsum([0] + [len(p.tris) for p in mesh.pieces])
    for k, piece in enumerate(mesh.pieces):
        name = wanted.get(id(piece.cell))
        if name is None or name in out or 'tape' in piece.name:
            continue
        own = faces[start[k]:start[k + 1]]
        if np.isnan(own).all():
            continue
        out[name] = shade(piece.cell, piece, np.where(np.isnan(own), np.nanpercentile(own, 25), own)).astype(np.float32)
    return out


def whole(pieces, level=0):
    """The figure before anything is reduced or removed."""
    if level == 0:
        layers(pieces)
    mesh = Mesh([p for p in pieces if level in p.levels])
    return finish_mesh(mesh, mesh.points, mesh.tris, mesh.label, mesh.normals)


def exact_points(mesh):
    own = np.array([p.exact for p in mesh.pieces])[mesh.owner]
    out = np.zeros(len(own), bool)
    out[mesh.group[own]] = True
    return out | own


def corners(mesh):
    """How dear every point is to the reduction. Points below zero never move:
    the outermost ones, elbows, tips of the feet, the crown and the back of a
    bag, hold the outline. They belong to pieces that are still there far away."""
    lasting = np.array([{1, 2, 3} <= set(p.levels) for p in mesh.pieces])[mesh.label]
    detail, used = mesh.detail.copy(), np.unique(mesh.tris[lasting])
    exact = exact_points(mesh)
    detail[exact] = -np.maximum(np.abs(detail[exact]), .1)
    used = used[~exact[used]]
    p = mesh.points[used]
    detail[used[np.argmax(p[:, 1])]] *= -1
    for part in (p[:, 0] > 0, p[:, 0] < 0):
        ids, q = used[part], p[part]
        foot = q[:, 1] < .12
        for way, own in (([1, 0, 0], q[:, 1] > .9), ([0, 0, -1], q[:, 1] > .9), ([1, 0, 0], foot), ([0, 0, 1], foot), ([0, 0, -1], foot), ([0, -1, 0], foot)):
            way = np.multiply(way, [np.sign(q[0, 0]), 1, 1])
            best = ids[own][np.argmax(q[own] @ way)]
            detail[best] = -abs(detail[best])
    return detail


def stand(points, tris):
    """Puts both feet of a reduced figure down on the ground."""
    used = np.unique(tris)
    for part in (points[used, 0] > 0, points[used, 0] < 0):
        ids = used[part]
        points[ids, 1] -= points[ids, 1].min() * ramp(points[ids, 1], .10, .03)
    return points


def levels(pieces, joints, targets=LEVELS, report=None, wanted=None):
    """The four levels, and pictures of the shade on the cells in `wanted`."""
    layers(pieces)
    mesh = Mesh(pieces)
    keep, sky = open_faces(mesh)
    dark = shades(mesh, sky, wanted or {})
    mesh.tris, mesh.label = mesh.tris[keep], mesh.label[keep]
    one, two = bent(mesh.points, mesh.weights, joints)
    x = np.concatenate([mesh.points, one * .55, two * .55, mesh.normals * .012], 1)
    shows = np.array([[level in p.levels for p in pieces] for level in range(len(targets))])
    exact = exact_points(mesh)
    out = []
    for level, (tris, label, normals) in enumerate(reduce(x, mesh.tris, mesh.label, corners(mesh), targets, shows)):
        own = shows[level][mesh.label]
        points = fit((mesh.points, mesh.tris[own], mesh.label[own]), mesh.points, tris, label, step=(.0065, .009, .011, .013)[level], stiff=(.06, .05, .04, .03)[level],
                     far=(.002, .004, .009, .016)[level])
        points[exact], normals[exact] = mesh.points[exact], mesh.normals[exact]
        out.append(finish_mesh(mesh, stand(points, tris), tris, label, normals))
        if report is not None:
            report.append({pieces[k].name: int((label == k).sum()) for k in np.unique(label)})
    return out, dark
