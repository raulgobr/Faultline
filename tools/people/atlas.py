"""Where everything lies on the two pictures. One place for all cells.

The two atlases count as one wide picture: u runs from 0 to 1 over both of
them, side by side, and v from the top row down.
"""
import numpy as np

SIZE = 1024
SHEETS = 2


class Cell:
    """A rectangle in pixels. Charts reach 0 to 1 inside a border of `pad`."""

    def __init__(self, sheet, x, y, w, h, pad=4):
        self.sheet, self.x, self.y, self.w, self.h, self.pad = sheet, x, y, w, h, pad

    def uv(self, s, t):
        px = self.sheet * SIZE + self.x + self.pad + s * (self.w - 2 * self.pad)
        py = self.y + self.pad + t * (self.h - 2 * self.pad)
        return np.stack([px / (SIZE * SHEETS), py / SIZE], -1)

    def grid(self, scale=1):
        """Chart position of every pixel, or of every pixel of a finer copy."""
        w, h = self.w * scale, self.h * scale
        s = ((np.arange(w) + .5) / scale - self.pad) / (self.w - 2 * self.pad)
        t = ((np.arange(h) + .5) / scale - self.pad) / (self.h - 2 * self.pad)
        return np.meshgrid(s, t)


FACES = [Cell(0, 256 * (i % 4), 256 * (i // 4), 256, 256, 3) for i in range(15)]
HAND = Cell(0, 768, 768, 128, 128, 3)
LIMB = Cell(0, 896, 768, 128, 128, 3)
EYE = [Cell(0, 768 + 64 * i, 896, 64, 64, 2) for i in range(4)]
HAIR = Cell(0, 768, 960, 256, 64, 2)

TOPS = {name: Cell(1, 256 * (i % 4), 256 * (i // 4), 256, 256, 6) for i, name in enumerate(
    ('suit', 'coat', 'hoodie', 'jacket', 'shirt', 'dress', 'turnout', 'medic'))}
TOPS['camo'] = Cell(1, 0, 512, 256, 256, 6)
VEST = Cell(1, 256, 512, 256, 256, 6)
LEGS = {name: Cell(1, 512 + 128 * i, 512, 128, 256, 4) for i, name in enumerate(('jeans', 'suit', 'camo', 'turnout'))}
SLEEVES = {name: Cell(1, 128 * i, 768, 128, 128, 4) for i, name in enumerate(('suit', 'knit', 'camo', 'turnout'))}
SHOE = {name: Cell(1, 512 + 128 * i, 768, 128, 128, 3) for i, name in enumerate(('leather', 'sneaker', 'boot'))}
PLAIN = {name: Cell(1, 896 + 32 * (i % 4), 768 + 32 * (i // 4), 32, 32, 6) for i, name in enumerate(
    ('white', 'black', 'metal', 'web', 'green', 'silver', 'yellow', 'rubber', 'glass', 'gold', 'tan', 'red', 'navy', 'camo', 'skin', 'wood'))}
TEXT = {name: Cell(1, 256 * i, 960, 256, 64, 2) for i, name in enumerate(('police', 'fire', 'medic'))}
BELT = Cell(1, 768, 960, 256, 32, 2)
TIE = Cell(1, 0, 896, 64, 64, 3)
