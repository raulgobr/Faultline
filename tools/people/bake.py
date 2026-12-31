"""Transfers values from the points of a mesh to the pixels of a cell."""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from piece import unit


def unwrapped(piece):
    """Chart positions per corner. Rings do not jump at their seam."""
    chart = piece.chart[piece.tris].copy()
    if piece.period:
        chart[:, :, 0] -= np.round((chart[:, :, 0] - chart[:, :1, 0]) / piece.period) * piece.period
        chart[:, :, 0] -= np.floor(chart[:, :, 0].mean(1) / piece.period)[:, None] * piece.period
    return chart


def raster(cell, corners, values, scale=1, wrap=False):
    """corners: (faces, 3, 2) in the chart, values: (faces, 3, n).
    Returns the picture and where it was drawn. Gaps get the nearest pixel."""
    w, h = cell.w * scale, cell.h * scale
    size = np.array([cell.w - 2 * cell.pad, cell.h - 2 * cell.pad]) * scale
    pixel = corners * size + cell.pad * scale
    if wrap:
        # The border of a ring shows its other end.
        pixel = np.concatenate([pixel, pixel + [size[0], 0], pixel - [size[0], 0]])
        values = np.concatenate([values] * 3)
    keep = (pixel[..., 0].max(1) >= 0) & (pixel[..., 0].min(1) < w) & (pixel[..., 1].max(1) >= 0) & (pixel[..., 1].min(1) < h)
    pixel, values = pixel[keep], values[keep]
    long = np.maximum(np.linalg.norm(pixel - np.roll(pixel, 1, 1), axis=2).max(1), .01)
    steps = np.clip(np.ceil(long * 1.5).astype(int), 1, 400)
    total, weight = np.zeros((w * h, values.shape[2])), np.zeros(w * h)
    for n in np.unique(steps):
        ids = np.nonzero(steps == n)[0]
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1), indexing='ij')
        ok = i + j <= n
        u, v = (i[ok] / n)[None, :, None], (j[ok] / n)[None, :, None]
        for part in np.array_split(ids, max(1, len(ids) * ok.sum() // 400000 + 1)):
            mix = lambda x: (x[part, 0][:, None] * (1 - u - v) + x[part, 1][:, None] * u + x[part, 2][:, None] * v).reshape(-1, x.shape[2])
            p, q = mix(pixel), mix(values)
            x, y = np.floor(p[:, 0]).astype(int), np.floor(p[:, 1]).astype(int)
            inside = (x >= 0) & (x < w) & (y >= 0) & (y < h)
            at = y[inside] * w + x[inside]
            weight += np.bincount(at, minlength=w * h)
            for k in range(q.shape[1]):
                total[:, k] += np.bincount(at, q[inside, k], minlength=w * h)
    drawn = weight.reshape(h, w) > 0
    picture = (total / np.maximum(weight, 1)[:, None]).reshape(h, w, -1)
    if not drawn.all() and drawn.any():
        near = distance_transform_edt(~drawn, return_distances=False, return_indices=True)
        picture = picture[near[0], near[1]]
    return picture, drawn


def hollow(points, tris, normals, neighbours, rounds=2):
    """How much deeper a point lies than the points around it, in metres."""
    degree = np.maximum(np.asarray(neighbours.sum(1)).ravel(), 1)
    mean = points
    for _ in range(rounds):
        mean = (neighbours @ mean) / degree[:, None]
    return ((mean - points) * normals).sum(1)


def per_point(count, tris, values):
    """Averages values of faces at their points."""
    total, weight = np.zeros(count), np.zeros(count)
    for k in range(3):
        np.add.at(total, tris[:, k], values)
        np.add.at(weight, tris[:, k], 1)
    return total / np.maximum(weight, 1)


def shade(cell, piece, open_sky, *, folds=26., deep=.55, soft=.8):
    """Shade of one piece of cloth: darker where little light gets in and in
    the valleys of folds, a little lighter on their ridges. Around 1."""
    dent = hollow(piece.points, piece.tris, piece.normal(), piece.neighbours())
    sky = per_point(len(piece.points), piece.tris, open_sky)
    values = np.stack([sky, dent], 1)
    picture, _ = raster(cell, unwrapped(piece), values[piece.tris], wrap=bool(piece.period))
    sky = gaussian_filter(picture[..., 0], soft)
    dent = gaussian_filter(picture[..., 1], soft * .7)
    middle = np.percentile(sky, 70)
    dark = np.clip(sky / max(middle, 1e-3), .30, 1.12)
    return (1 - deep + deep * dark) * (1 - np.clip(dent * folds, -.10, .20))
