"""Paints the two pictures. Values are display colours from 0 to 1.

Skin, hair, coats, trousers and shoes are painted around .5 and tinted by the
shader (tint * texel * 2). Everything else has its final colour.
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import zoom
import atlas
import fabric
import face
from anatomy import ramp
from atlas import SIZE, SHEETS, EYE, HAIR, FACES, HAND, LIMB
from bake import raster


class Canvas:
    def __init__(self):
        self.sheets = [np.full((SIZE, SIZE, 3), .5) for _ in range(SHEETS)]

    def put(self, cell, image):
        """image: any whole multiple of the cell's size, averaged down."""
        k = image.shape[0] // cell.h
        if image.ndim == 2:
            image = np.repeat(image[..., None], 3, 2)
        small = image.reshape(cell.h, k, cell.w, k, image.shape[2]).mean((1, 3))
        self.sheets[cell.sheet][cell.y:cell.y + cell.h, cell.x:cell.x + cell.w] = small

    def save(self, folder, names, quality):
        total = 0
        for sheet, name, q in zip(self.sheets, names, quality):
            path = os.path.join(folder, name)
            Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=q, method=6)
            total += os.path.getsize(path)
        return total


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


def eyes(canvas, source):
    """The iris photograph of the source in four colours."""
    picture = Image.open(os.path.join(source.data, 'eyes', 'materials', 'brown_eye.png')).convert('RGB')
    image = np.asarray(picture, float) / 255
    for cell, colour in zip(EYE, ('brown', 'blue', 'green', 'grey')):
        canvas.put(cell, iris(image, colour, cell.w * 4))


def iris(image, colour, size):
    s = (np.arange(size) + .5) / size * 2 - 1
    x, y = np.meshgrid(s, s)
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    fibre = noise((size, size), (4, 4), 1) * 0
    fibre = .5 + .5 * np.sin(a * 41 + 3 * np.sin(a * 7)) * np.sin(a * 23 + 1)
    tone = {'brown': (.20, .115, .06), 'blue': (.21, .30, .41), 'green': (.22, .27, .17), 'grey': (.28, .32, .34)}[colour]
    out = np.ones((size, size, 3)) * np.array([.80, .77, .74])
    out *= (1 - .35 * np.clip(r - .55, 0, 1) ** 1.2)[..., None]
    out[..., 1:] *= (1 - .10 * np.clip(np.abs(x) - .4, 0, 1))[..., None]
    k = np.clip((.47 - r) / .03, 0, 1)[..., None]
    ring = np.clip((r - .33) / .14, 0, 1)
    ball = np.array(tone) * (.75 + .6 * fibre[..., None]) * (1.15 - .85 * ring[..., None] ** 2)
    out = out * (1 - k) + ball * k
    pupil = np.clip((.19 - r) / .03, 0, 1)[..., None]
    out = out * (1 - pupil) + .02 * pupil
    # Shade of the upper lid.
    return out * (1 - .5 * np.clip((-y - .15) / .5, 0, 1))[..., None]


def cells():
    """All cells that get baked shade, by name."""
    groups = dict(TOPS=atlas.TOPS, LEGS=atlas.LEGS, SLEEVES=atlas.SLEEVES, FACES=dict(enumerate(atlas.FACES)), SKIN=dict(hand=atlas.HAND))
    return {f'{group}.{name}': cell for group, table in groups.items() for name, cell in table.items()}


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


def clothes(canvas, dark):
    for group, table in (('TOPS', fabric.TOPS), ('LEGS', fabric.LEGS), ('SLEEVES', fabric.SLEEVES)):
        for name, cell in getattr(atlas, group).items():
            image = table[name](cell)
            key = f'{group}.{name}'
            if key in dark:
                image = image * finer(dark[key], image.shape[0] // cell.h)[..., None]
            canvas.put(cell, image)
    for name, cell in atlas.SHOE.items():
        canvas.put(cell, fabric.SHOE[name](cell))
    canvas.put(atlas.VEST, fabric.webbing(atlas.VEST))
    canvas.put(atlas.BELT, fabric.belt(atlas.BELT))
    canvas.put(atlas.TIE, fabric.stripes(atlas.TIE))
    for k, (name, cell) in enumerate(atlas.PLAIN.items()):
        canvas.put(cell, fabric.swatch(cell, name, 70 + k))
    for name, cell in atlas.TEXT.items():
        canvas.put(cell, fabric.lettering(cell, *fabric.WORDS[name]))


def paint(source, ground, people, dark):
    canvas = Canvas()
    clothes(canvas, dark)
    eyes(canvas, source)
    for number, person in enumerate(people):
        canvas.put(FACES[number], face.paint(ground, person, number, dark.get(f'FACES.{number}'), dark.get(f'ROOTS.{number}')))
    canvas.put(LIMB, limb(LIMB))
    canvas.put(HAND, hand(HAND, dark.get('SKIN.hand')))
    canvas.put(HAIR, locks(HAIR))
    return canvas


def limb(cell):
    return .5 * (1 + .05 * (noise((cell.h, cell.w), (24, 24), 5) - .5))[..., None] * np.ones(3)


def hand(cell, shade, fine=3):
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
        k *= face.warm(finer(np.clip(shade * 1.42 - .37, .12, 1.05), fine))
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
