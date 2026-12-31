"""The pictures while they are painted: colour and relief of all sheets.

Colour holds display values from 0 to 1. What the shader tints (skin, hair,
coats, trousers, shoes) is painted around .5, everything else as it looks.
Relief holds the slope of the surface in red and green and in blue how rough
it is, .5 for what the shader knows of the surface anyway. On cells of cards
blue says how much of the place is covered instead: 0 is a hole.
"""
import os
import numpy as np
from PIL import Image
from atlas import SIZE, SHEETS, WIDTHS

FLAT = (.5, .5, .5)


def smaller(image, h, w):
    """Averages a picture whose size is a whole multiple of the wanted one."""
    k, j = image.shape[0] // h, image.shape[1] // w
    assert image.shape[0] == h * k and image.shape[1] == w * j, (image.shape, h, w)
    return image.reshape(h, k, w, j, -1).mean((1, 3))


def slopes(height, metres):
    """Red and green of a relief from heights in metres on a grid with that spacing."""
    dy, dx = np.gradient(np.asarray(height, float))
    dx, dy = dx / metres[0], dy / metres[1]
    long = np.sqrt(1 + dx * dx + dy * dy)
    return np.stack([-dx / long, -dy / long], -1) * .5 + .5


class Canvas:
    """wanted: names or cells that somebody needs, None for all of them."""

    def __init__(self, wanted=None):
        self.wanted = None if wanted is None else {id(cell) for cell in wanted}
        self.parts = []

    def wants(self, cell):
        return self.wanted is None or id(cell) in self.wanted

    def put(self, cell, image, height=None, rough=None, cover=None):
        """image: colour or grey, any whole multiple of the cell's size.
        height: metres over the surface, also at any whole multiple.
        rough: -.5 to .5 on top of what the finish has. cover: 0 to 1, for cards."""
        if not self.wants(cell):
            return
        image = np.asarray(image, float)
        if image.ndim == 2:
            image = np.repeat(image[..., None], 3, 2)
        relief = np.ones((cell.h, cell.w, 3)) * FLAT
        if height is not None:
            k = np.shape(height)[0] // cell.h
            relief[..., :2] = smaller(slopes(height, [m / k for m in cell.pixel()]), cell.h, cell.w)
        blue = cover if cover is not None else None if rough is None else np.asarray(rough, float) + .5
        if blue is not None:
            relief[..., 2] = blue if np.ndim(blue) == 0 else smaller(np.asarray(blue, float), cell.h, cell.w)[..., 0]
        self.parts.append((cell.sheet, cell.x, cell.y, smaller(image, cell.h, cell.w)[..., :3].astype(np.float32), relief.astype(np.float32)))

    def add(self, other):
        self.parts += other.parts

    def save(self, folder, names, quality, method=6):
        """names: the colour of every sheet, then the relief of every sheet."""
        sheets = [np.full((SIZE, w, 3), .5, np.float32) for w in WIDTHS * 2]
        for sheet, x, y, colour, relief in self.parts:
            for at, image in ((sheet, colour), (sheet + SHEETS, relief)):
                sheets[at][y:y + image.shape[0], x:x + image.shape[1]] = image
        total = []
        for sheet, name, q in zip(sheets, names, quality):
            path = os.path.join(folder, name)
            Image.fromarray((np.clip(sheet, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=q, method=method)
            total.append(os.path.getsize(path))
        return total
