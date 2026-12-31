"""Photographed skin, brows and irises from the CC0 data of MakeHuman.

The pictures belong to the base mesh, so every one of its faces knows its place
on them. They are laid onto our own charts here. Folders: data/skins,
data/eyebrows and data/eyes, where MakeHuman itself keeps them.
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from bake import raster
from piece import triangles

FINE = 2
_data = None


def data_folder(source=None):
    """The data of MakeHuman. Painters that never see a Source find it here."""
    global _data
    if source is not None:
        _data = source.data
    return _data


def picture(path):
    """Colours from 0 to 1, transparent pixels keep their colour."""
    with Image.open(path) as image:
        return np.asarray(image.convert('RGBA'), np.float32) / 255


def sample(image, place):
    """image at places from 0 to 1, v upwards as in the files of MakeHuman."""
    h, w = image.shape[:2]
    at = [(1 - place[..., 1]) * h - .5, place[..., 0] * w - .5]
    return np.stack([map_coordinates(image[..., k], at, order=1, mode='nearest') for k in range(image.shape[2])], -1)


def filled(values, drawn):
    near = distance_transform_edt(~drawn, return_distances=False, return_indices=True)
    return values[near[0], near[1]]


def places(cell, chart, uv, islands, fine=FINE, wrap=False):
    """Where every pixel of a cell lies on the pictures of the base mesh.
    Two islands of those pictures are never mixed: their border is a jump."""
    out, have = None, None
    for k in np.argsort(-np.bincount(islands)):
        mine = islands == k
        if not mine.any():
            continue
        part, drawn = raster(cell, chart[mine], uv[mine], fine, wrap=wrap)
        if out is None:
            out, have = part, drawn
        else:
            new = drawn & ~have
            out[new] = part[new]
            have |= drawn
    return filled(out, have)


class Skins:
    """The skins of MakeHuman on one cell. outer: faces of the base mesh and the
    chart position of its points."""

    def __init__(self, source, faces, chart, cell, *, wrap=False, fine=FINE, depth=None):
        self.folder = os.path.join(source.data, 'skins')
        all_faces, all_corners = triangles(source.faces['body']), triangles(source.corners['body'])
        code = lambda f: np.sort(f, 1) @ np.array([1, 20000, 400000000], dtype=np.int64)
        keep = np.isin(code(all_faces), code(faces))
        tris, corner = all_faces[keep], all_corners[keep]
        spots = chart[tris].copy()
        if wrap:
            spots[:, :, 0] -= np.round(spots[:, :, 0] - spots[:, :1, 0])
        pairs = corner[:, [0, 1, 1, 2]].reshape(-1, 2)
        _, part = connected_components(coo_matrix((np.ones(len(pairs)), pairs.T), shape=(len(source.uv),) * 2), directed=False)
        _, islands = np.unique(part[corner[:, 0]], return_inverse=True)
        if depth is not None:
            # What lies behind something else, the back of an ear, comes last.
            islands = islands + (islands.max() + 1) * depth(tris)
        self.place = places(cell, spots, source.uv[corner], islands, fine, wrap)
        self.known = {}

    def one(self, name):
        if name not in self.known:
            folder = os.path.join(self.folder, name)
            file = next(f for f in sorted(os.listdir(folder)) if f.endswith('.png'))
            self.known[name] = sample(picture(os.path.join(folder, file))[..., :3], self.place)
        return self.known[name]

    def mixed(self, recipe):
        """recipe: {skin: share}. Mixed like filters, so dark and light meet evenly."""
        total = sum(recipe.values())
        return np.exp(sum(np.log(np.maximum(self.one(name), .01)) * (share / total) for name, share in recipe.items()))


class Brows:
    """The twelve pairs of eyebrows, combed onto the chart of the reference head."""

    def __init__(self, source, ref, cell, fine=FINE):
        self.folder, self.ref, self.cell, self.fine = os.path.join(source.data, 'eyebrows'), ref, cell, fine

    def _bound(self, name):
        """The points of the brows on the reference head."""
        at, share, off, on = [], [], [], False
        with open(os.path.join(self.folder, name, name + '.mhclo'), encoding='utf8') as lines:
            for line in lines:
                p = line.split()
                if on and len(p) >= 9:
                    at.append([int(v) for v in p[:3]])
                    share.append([float(v) for v in p[3:6]])
                    off.append([float(v) for v in p[6:9]])
                elif p[:1] == ['verts']:
                    on = True
                elif on and p and not p[0].lstrip('-').isdigit():
                    break
        return (self.ref.points[np.array(at)] * np.array(share)[..., None]).sum(1) + np.array(off) * .1

    def mask(self, name, *, up=0., out=0., thick=1., turn=0.):
        """How much hair covers every pixel. thick stretches the brow in height,
        turn lifts its outer end, all in metres on the reference head."""
        points, uv, tris, corner = self._bound(name), [], [], []
        with open(os.path.join(self.folder, name, name + '.obj'), encoding='utf8') as lines:
            for line in lines:
                p = line.split()
                if p[:1] == ['vt']:
                    uv.append([float(v) for v in p[1:3]])
                elif p[:1] == ['f']:
                    ids = np.array([[int(v) - 1 for v in c.split('/')[:2]] for c in p[1:]])
                    for k in range(1, len(ids) - 1):
                        tris.append(ids[[0, k, k + 1], 0])
                        corner.append(ids[[0, k, k + 1], 1])
        tris, corner = np.array(tris), np.array(corner)
        side = np.sign(points[:, 0])
        middle = np.array([np.median(points[side == s], 0) for s in (-1, 1)])[(side > 0).astype(int)]
        d = points - middle
        points = middle + d * [1, thick, 1]
        points[:, 1] += up + turn * (np.abs(points[:, 0]) - .034) / .02
        points[:, 0] += side * out
        chart = self.ref._chart(points)
        place, drawn = raster(self.cell, chart[tris], np.array(uv)[corner], self.fine)
        folder = os.path.join(self.folder, name)
        alpha = picture(os.path.join(folder, name + '.png'))[..., 3:]
        return sample(alpha, place)[..., 0] * drawn


def iris(folder, name, size):
    """The front of an eyeball, cut out of a picture of MakeHuman."""
    image = picture(os.path.join(folder, 'eyes', 'materials', name + '_eye.png'))[..., :3]
    # The lower of the two eyes: its middle and radius as shares of the picture.
    s = (np.arange(size) + .5) / size * 2 - 1
    x, y = np.meshgrid(s, s)
    place = np.stack([.293 + x * .285, 1 - (.703 + y * .285)], -1)
    return sample(image, place)
