"""Puts pieces together to one figure and reduces it to three levels."""
import numpy as np
from piece import edges_of, vertex_normals, unit
import body as rig
import export
import light
from fit import fit
from reduce import reduce

LEVELS = (5000, 1400, 350)


def bent(points, weights, joints):
    """Two poses that use every joint. The reduction has to fit them as well."""
    x, z = [1, 0, 0], [0, 0, 1]
    turn = rig.rotation
    sit = {11: turn(x, -1.45), 14: turn(x, -1.45), 12: turn(x, 1.5), 15: turn(x, 1.5), 6: turn(x, -1.5), 9: turn(x, -1.5), 1: turn(x, .2), 3: turn(x, .25)}
    reach = {5: turn(z, 1.5), 8: turn(z, -1.5), 11: turn(x, .5), 14: turn(x, -.6), 15: turn(x, 1.), 13: turn(x, .4), 16: turn(x, -.3), 2: turn([0, 1, 0], .3)}
    return rig.pose(points, weights, joints, sit), rig.pose(points, weights, joints, reach)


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
        family = np.array([hash(self.pieces[k].name.split('.')[0]) % 100003 for k in range(len(self.pieces))])
        key = np.column_stack([np.round(self.points * 1e6).astype(np.int64), family[self.owner]])
        _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        self.group = first[back.reshape(-1)]
        self.tris = self.group[self.tris]
        total = np.zeros_like(self.normals)
        np.add.at(total, self.group, self.normals)
        self.normals = unit(total)[self.group]
        ok = (self.tris[:, 0] != self.tris[:, 1]) & (self.tris[:, 1] != self.tris[:, 2]) & (self.tris[:, 2] != self.tris[:, 0])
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
    finish = np.zeros(len(corner), int)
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
        chart = chart.reshape(-1, 2)
        uv[at] = p.cell.uv(chart[:, 0], chart[:, 1])
        finish[at] = p.finish
        if p.sharp:
            normal[at] = np.repeat(face_normal[at[::3] // 3], 3, 0)
    key = np.column_stack([corner, np.round(uv * 65535).astype(np.int64), finish, np.round(normal * 127).astype(np.int64)])
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    order = np.argsort(np.argsort(first))
    first = np.sort(first)
    index = order[back.reshape(-1)].reshape(-1, 3)
    c = corner[first]
    return export.pack(points[c], normal[first], uv[first], finish[first], mesh.weights[c]), index


def open_faces(mesh):
    """Faces that somebody can see, with two rings around them for movement."""
    keep = np.array([not p.hide for p in mesh.pieces])[mesh.label]
    family = {}
    layer = np.array([family.setdefault(p.name.split('.')[0], len(family)) for p in mesh.pieces])[mesh.label]
    _, seen = light.exposure(mesh.points, mesh.tris, layer)
    keep |= seen > .02
    for _ in range(2):
        near = np.zeros(len(mesh.points), bool)
        near[mesh.tris[keep].ravel()] = True
        keep = keep | near[mesh.tris].any(1)
    return keep


def levels(pieces, joints, targets=LEVELS, report=None):
    mesh = Mesh(pieces)
    keep = open_faces(mesh)
    mesh.tris, mesh.label = mesh.tris[keep], mesh.label[keep]
    one, two = bent(mesh.points, mesh.weights, joints)
    x = np.concatenate([mesh.points, one * .55, two * .55, mesh.normals * .012], 1)
    shows = np.array([[level in p.levels for p in pieces] for level in range(len(targets))])
    out = []
    for level, (tris, label, normals) in enumerate(reduce(x, mesh.tris, mesh.label, mesh.detail, targets, shows)):
        own = shows[level][mesh.label]
        points = fit((mesh.points, mesh.tris[own], mesh.label[own]), mesh.points, tris, label, step=(.009, .011, .013)[level], stiff=(.05, .04, .03)[level], far=(.004, .009, .016)[level])
        out.append(finish_mesh(mesh, points, tris, label, normals))
        if report is not None:
            report.append({pieces[k].name: int((label == k).sum()) for k in np.unique(label)})
    return out
