"""Where everything lies on the pictures. One place for all cells.

Three sheets count as one wide picture: skin and wear of 2048 pixels each and
hair, half as wide. u runs from 0 to 1 over all of them, side by side, and v
from the top row down. Each sheet has a relief picture of the same layout, see
canvas.py.
"""
import numpy as np

SIZE = 2048
WIDTHS = (2048, 2048, 1024)
SHEETS, WIDE = len(WIDTHS), sum(WIDTHS)


class Cell:
    """A rectangle in pixels. Charts reach 0 to 1 inside a border of `pad`.
    metres: how wide and high the chart is on the body, for the slopes of a relief."""

    def __init__(self, sheet, x, y, w, h, pad=6, metres=(.3, .3)):
        assert x + w <= WIDTHS[sheet] and y + h <= SIZE, (sheet, x, y, w, h)
        self.sheet, self.x, self.y, self.w, self.h, self.pad, self.metres = sheet, x, y, w, h, pad, metres

    def uv(self, s, t):
        px = sum(WIDTHS[:self.sheet]) + self.x + self.pad + s * (self.w - 2 * self.pad)
        py = self.y + self.pad + t * (self.h - 2 * self.pad)
        return np.stack([px / WIDE, py / SIZE], -1)

    def grid(self, scale=1):
        """Chart position of every pixel, or of every pixel of a finer copy."""
        w, h = self.w * scale, self.h * scale
        s = ((np.arange(w) + .5) / scale - self.pad) / (self.w - 2 * self.pad)
        t = ((np.arange(h) + .5) / scale - self.pad) / (self.h - 2 * self.pad)
        return np.meshgrid(s, t)

    def pixel(self):
        """Metres per pixel, across and down."""
        return self.metres[0] / (self.w - 2 * self.pad), self.metres[1] / (self.h - 2 * self.pad)


def row(sheet, names, x, y, w, h, columns, pad, metres):
    """Cells of one size, left to right and then down."""
    return {name: Cell(sheet, x + w * (i % columns), y + h * (i // columns), w, h, pad, metres) for i, name in enumerate(names)}


# Sheet 0, skin. Written by HEADS, except hands (CLOTHES).
FACES = list(row(0, range(25), 0, 0, 408, 344, 5, 4, (.60, .39)).values())
HAND = Cell(0, 0, 1720, 640, 328, 5, (.17, .20))
EYE = list(row(0, range(6), 640, 1720, 128, 128, 6, 3, (.024, .024)).values())
LIMB = Cell(0, 640, 1848, 256, 200, 5, (.5, .5))
LASH = Cell(0, 896, 1848, 256, 200, 3, (.04, .03))
MOUTH = Cell(0, 1152, 1848, 256, 200, 3, (.06, .05))
TEETH = Cell(0, 1408, 1720, 256, 128, 3, (.06, .03))
BROW = Cell(0, 1408, 1848, 256, 200, 3, (.05, .04))
BEARD = Cell(0, 1664, 1720, 384, 328, 3, (.2, .15))

# Sheet 1, wear. The first ten tops and four legs belong to CLOTHES, the rest to CREWS.
TOPS = row(1, ('suit', 'coat', 'hoodie', 'jacket', 'shirt', 'tee', 'dress', 'knit', 'puffer', 'denim',
               'uniform', 'camo', 'work', 'medic', 'vest', 'helmet'), 0, 0, 512, 320, 4, 8, (1.1, .75))
VEST, HELMET = TOPS.pop('vest'), TOPS.pop('helmet')
LEGS = row(1, ('jeans', 'suit', 'chino', 'knit', 'camo', 'work', 'medic', 'cargo'), 0, 1280, 256, 448, 8, 6, (.55, 1.0))
SLEEVES = row(1, ('suit', 'knit', 'plain', 'puffer', 'camo', 'work'), 0, 1728, 160, 192, 6, 5, (.36, .62))
SHOE = row(1, ('leather', 'sneaker', 'boot', 'heel', 'duty'), 960, 1728, 192, 192, 5, 4, (.30, .14))
TIE = Cell(1, 1920, 1728, 64, 192, 4, (.09, .5))
STRAP = Cell(1, 1984, 1728, 64, 192, 4, (.05, .3))
HAIR = Cell(1, 0, 1920, 512, 128, 4, (.6, .27))
PLAIN = row(1, ('white', 'black', 'metal', 'web', 'green', 'silver', 'yellow', 'rubber', 'glass', 'gold', 'tan', 'red', 'navy', 'camo', 'cream', 'blue',
                'grey', 'brown', 'orange', 'pink', 'chrome', 'leather', 'wood', 'screen', 'lens', 'skin', 'teeth', 'dark', 'spare1', 'spare2', 'spare3', 'spare4'),
            512, 1920, 32, 32, 16, 6, (.05, .05))
BELT = Cell(1, 512, 1984, 512, 64, 4, (1.0, .04))
TEXT = row(1, ('police', 'fire', 'medic', 'badge'), 1024, 1920, 256, 64, 2, 3, (.24, .06))
BAG = Cell(1, 1536, 1920, 256, 128, 4, (.5, .3))
KITBAG = Cell(1, 1792, 1920, 256, 128, 4, (.5, .3))

# Sheet 2, 1024 wide and 2048 high. The upper half is hair in cards with holes
# (HAIR divides it), the lower half is material for gear (CREWS) and clothes.
CARDS = Cell(2, 0, 0, 1024, 1024, 0, (.5, .5))
GEAR = row(2, ('nylon', 'webbing', 'leather', 'rubber', 'metal', 'tape', 'emblem', 'cloth'), 0, 1024, 512, 256, 2, 5, (.25, .125))


def named():
    """Every cell by name, like 'TOPS.suit', 'FACES.3' or 'HAND'."""
    out = {}
    for key, value in globals().items():
        if isinstance(value, Cell):
            out[key] = value
        elif key.isupper() and isinstance(value, (dict, list)):
            for name, cell in value.items() if isinstance(value, dict) else enumerate(value):
                out[f'{key}.{name}'] = cell
    return out
