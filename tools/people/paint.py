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
from atlas import SIZE, SHEETS, EYE, HAIR, FACES, HAND, LIMB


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
    tone = {'brown': (.30, .17, .09), 'blue': (.30, .42, .55), 'green': (.33, .38, .24), 'grey': (.38, .42, .44)}[colour]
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
    groups = dict(TOPS=atlas.TOPS, LEGS=atlas.LEGS, SLEEVES=atlas.SLEEVES)
    return {f'{group}.{name}': cell for group, table in groups.items() for name, cell in table.items()}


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


def paint(source, ref, people, dark):
    canvas = Canvas()
    clothes(canvas, dark)
    eyes(canvas, source)
    for cell in [*FACES, HAND, LIMB]:
        canvas.put(cell, .5 + .03 * (noise((cell.h, cell.w), (24, 24), 5) - .5))
    strands = noise((HAIR.h * 2, HAIR.w * 2), (2, 170), 3) * .5 + noise((HAIR.h * 2, HAIR.w * 2), (3, 60), 4) * .5
    canvas.put(HAIR, .28 + .44 * strands)
    return canvas
