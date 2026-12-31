"""Paints the pictures. Values are display colours from 0 to 1.

Skin, hair, coats, trousers and shoes are painted around .5 and tinted by the
shader (tint * texel * 2). Everything else has its final colour. Which module
paints which cells is said in atlas.py; every one of them has a function
pictures(canvas, dark) that puts its cells on the canvas.
"""
import numpy as np
from scipy.ndimage import zoom
import atlas
from anatomy import ramp
from atlas import EYE, HAIR, FACES, HAND, LIMB
from bake import raster
from canvas import Canvas
from face import warm


def noise(shape, cells, seed):
    """Smooth noise between 0 and 1, cells = (rows, columns), tiles in both ways."""
    rng = np.random.default_rng(seed)
    r, c = cells
    grid = rng.random((r, c))
    y = np.arange(shape[0]) / shape[0] * r
    x = np.arange(shape[1]) / shape[1] * c
    i, j = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = y - i, x - j
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
    at = lambda a, b: grid[(i + a) % r][:, (j + b) % c]
    return at(0, 0) * (1 - fy) * (1 - fx) + at(1, 0) * fy * (1 - fx) + at(0, 1) * (1 - fy) * fx + at(1, 1) * fy * fx


def eyes(canvas, tones):
    for cell, tone in zip(EYE, tones):
        canvas.put(cell, iris(tone, cell.w * 4))


def iris(tone, size):
    """An eyeball from the front: white, iris with a dark rim, pupil."""
    s = (np.arange(size) + .5) / size * 2 - 1
    x, y = np.meshgrid(s, s)
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    fibre = .5 + .5 * np.sin(a * 41 + 3 * np.sin(a * 7)) * np.sin(a * 23 + 1)
    out = np.ones((size, size, 3)) * np.array([.70, .665, .635])
    out *= (1 - .35 * np.clip(r - .55, 0, 1) ** 1.2)[..., None]
    out[..., 1:] *= (1 - .10 * np.clip(np.abs(x) - .4, 0, 1))[..., None]
    k = np.clip((.47 - r) / .03, 0, 1)[..., None]
    ring = np.clip((r - .30) / .17, 0, 1)
    ball = np.array(tone) * (.80 + .45 * fibre[..., None]) * (1.12 - .97 * ring[..., None] ** 1.7)
    out = out * (1 - k) + ball * k
    pupil = np.clip((.19 - r) / .03, 0, 1)[..., None]
    out = out * (1 - pupil) + .02 * pupil
    # The upper lid and its lashes throw a shadow on it.
    return out * (1 - .60 * np.clip((.02 - y) / .45, 0, 1))[..., None]


def cells():
    """All cells that get baked shade, by name."""
    out = {}
    for name, cell in atlas.named().items():
        if name.split('.')[0] in ('TOPS', 'LEGS', 'SLEEVES', 'FACES', 'SHOE', 'VEST', 'HELMET', 'BAG', 'KITBAG'):
            out[name] = cell
    return {**out, 'SKIN.hand': atlas.HAND}


def roots(ref, number, field):
    """The distance to the hairline as a picture of this person's face."""
    if field is None:
        return {}
    tris, _, chart = ref.unrolled()
    tris = tris[:ref.outer_count]
    corners = chart[tris]
    corners[:, :, 0] -= np.round(corners[:, :, 0] - corners[:, :1, 0])
    picture, _ = raster(atlas.FACES[number], corners, field[tris][..., None], wrap=True)
    return {f'ROOTS.{number}': picture[..., 0].astype(np.float32)}


def finer(picture, scale):
    """Shade was baked at the size of the cell, cloth is painted larger."""
    return zoom(picture, scale, order=1, mode='nearest', grid_mode=True)


def table(canvas, dark, group, painters, shaded=True):
    """Paints cells of one group of the atlas. painters: name -> function of the
    cell that returns a colour, or colour, height and roughness."""
    for name, painter in painters.items():
        cell = getattr(atlas, group)[name]
        if not canvas.wants(cell):
            continue
        image = painter(cell)
        image, *relief = image if isinstance(image, tuple) else (image,)
        key = f'{group}.{name}'
        if shaded and key in dark:
            image = image * finer(dark[key], image.shape[0] // cell.h)[..., None]
        canvas.put(cell, image, *relief)


def skin(canvas, dark):
    if canvas.wants(LIMB):
        canvas.put(LIMB, *limb(LIMB))


def paint(tasks, canvas, jobs, in_parallel):
    """Runs painters side by side, each on an empty canvas of its own."""
    def work(task):
        part = Canvas(None)
        part.wanted = canvas.wanted
        task(part)
        return part.parts
    for parts in in_parallel(work, tasks, jobs):
        canvas.parts += parts
    return canvas


def limb(cell, fine=2):
    """Arms, legs and trunk, seen from the front: never one even tone, red and dry
    at elbows and knees, with the sun of last summer on the forearms."""
    s, t = cell.grid(fine)
    x, y = np.abs(s - .5), (1 - t) * 1.75
    k = np.ones(s.shape + (3,))
    mottled = noise(s.shape, (34, 26), 5) - .5 + .6 * (noise(s.shape, (90, 60), 8) - .5)
    k *= (1 + .07 * mottled)[..., None]
    k[..., 1:] *= (1 - .06 * np.clip(noise(s.shape, (22, 18), 9) - .45, 0, 1))[..., None]
    rough = lambda at, wide: np.exp(-((y - at) / wide) ** 2)
    joints = rough(1.13, .035) * ramp(x, .17, .21) + rough(.50, .040) * ramp(x, .19, .15)
    k *= 1 - joints[..., None] * [.02, .10, .11]
    sun = ramp(y, 1.16, 1.02) * ramp(x, .17, .21)
    k *= 1 - sun[..., None] * [.025, .055, .070]
    return .5 * k, None, .06 * joints + .03 * mottled


def hand(cell, shade, fine=2):
    """Back of the hand and palm share one picture: gaps between the fingers,
    folds over the joints, red knuckles, light nails."""
    s, t = cell.grid(fine)
    k = np.ones(s.shape + (3,))
    k *= (1 + .07 * (noise(s.shape, (30, 26), 6) - .5) + .05 * (noise(s.shape, (9, 9), 7) - .5))[..., None]
    red = np.exp(-((t - .52) / .05) ** 2) * .7 + np.exp(-((t - .70) / .035) ** 2) + ramp(t, .80, .92) * .8
    k *= 1 - red[..., None] * [.0, .085, .08]
    for middle in (.505, .685, .70, .805):
        fold = np.exp(-((t - middle - .006 * np.sin(s * 40)) / .0065) ** 2)
        k *= 1 - fold[..., None] * [.19, .27, .27]
    if shade is not None:
        k *= warm(finer(np.clip(shade * 1.42 - .37, .12, 1.05), fine))
    return .5 * k


def locks(cell, fine=4):
    """Combed hair: fine strands in locks that overlap, never quite straight."""
    s, t = cell.grid(fine)
    size = s.shape
    wave = .010 * (noise(size, (3, 24), 11) - .5) + .004 * (noise(size, (6, 90), 12) - .5)
    out = np.ones(size)
    for count, seed, deep in ((46, 13, .20), (83, 14, .16)):
        place = (s + wave + .5 * (noise(size, (1, 14), seed) - .5) / count) * count
        lock = np.floor(place)
        across = place - lock
        rng = np.random.default_rng(seed)
        tone, length = rng.random(count + 8), rng.random(count + 8)
        k = lock.astype(int) % (count + 8)
        gap = np.minimum(across, 1 - across)
        shown = .35 + .65 * ramp(np.abs(t - length[k]), .0, .30)
        out *= 1 - deep * 1.3 * ramp(gap, .16, .0) * shown
        out *= 1 + deep * (tone[k] - .5) * (1 - .5 * ramp(gap, .15, 0))
    column = (s + wave * 1.3) % 1
    for count, seed, deep in ((420, 15, .20), (900, 16, .14)):
        row = np.random.default_rng(seed).random((3, count))
        at = lambda r: np.interp(column.ravel() * count, np.arange(count), row[r]).reshape(size)
        blend = ramp(t, .2, .8)
        out *= 1 + deep * (at(0) * (1 - blend) + at(1) * blend - .5)
    out *= 1.06 - .20 * ramp(t, .35, 1.)
    return .5 * np.clip(out, .3, 1.5)[..., None] * [1.0, .995, .985]
