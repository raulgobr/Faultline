"""Strands of hair on cards, painted around .5, and the holes between them.

Every cell is one lock from the root (top row) to the tip. Its strands gather
to a few points, some end early, and the deep ones are darker than those on top.
Roots are dark and tips light, the shader brings the colour.
"""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter
from anatomy import ramp
from atlas import CARDS, Cell

FINE = 3


def row(y, height, widths, pad=2):
    x, out = 0, []
    for w in widths:
        out.append(Cell(CARDS.sheet, x, y, w, height, pad))
        x += w
    return out


# Long locks, short ones, single wisps, curls and frizz.
LONG = row(0, 384, [128] * 8)
SHORT = row(480, 256, [96] * 8)
WISP = [Cell(CARDS.sheet, 768 + 64 * i, 480, 64, 256, 2) for i in range(4)]
CURL = row(736, 288, [96] * 5)
# A rope of three locks, and hair without any gap for thick plaits.
BRAID = [Cell(CARDS.sheet, 480 + 32 * i, 736, 32, 288, 2) for i in range(2)]
PLAIT = Cell(CARDS.sheet, 544, 736, 32, 288, 2)
FRIZZ = [Cell(CARDS.sheet, 576 + 112 * i, 736, 112, 288, 2) for i in range(4)]
# Runs around the head once: whole in its upper part, single hairs at the bottom.
SCALP = Cell(CARDS.sheet, 0, 384, 1024, 96, 2)
WHOLE = .30


class Lock:
    """One picture under construction, FINE times as large as its cell."""

    def __init__(self, cell, seed):
        self.w, self.h = cell.w * FINE, cell.h * FINE
        self.cell, self.rng = cell, np.random.default_rng(seed)
        self.value, self.cover = np.zeros((self.h, self.w)), np.zeros((self.h, self.w), bool)
        self.t = (np.arange(self.h) + .5) / self.h

    def strand(self, x, half, tone, end):
        """x: way of the strand from -1 to 1 for every row, half: its half width in pixels of the cell."""
        rows = np.nonzero(self.t < end)[0]
        middle = (x[rows] * .5 + .5) * self.w
        thin = half * FINE * np.clip((1 - self.t[rows] / end) * 9, .25, 1) ** .5
        light = np.broadcast_to(tone, self.t.shape)[rows]
        for o in range(-int(half * FINE) - 1, int(half * FINE) + 2):
            column = np.floor(middle).astype(int) + o
            away = np.abs(column + .5 - middle) / thin
            on = (away < 1) & (column >= 0) & (column < self.w)
            self.value[rows[on], column[on]] = (light * (1.08 - .42 * away ** 2))[on]
            self.cover[rows[on], column[on]] = True

    def done(self):
        """Averaged down to the size of the cell: tone and coverage."""
        shape = (self.cell.h, FINE, self.cell.w, FINE)
        cover = self.cover.reshape(shape).mean((1, 3))
        tone = (self.value * self.cover).reshape(shape).sum((1, 3)) / np.maximum(self.cover.reshape(shape).sum((1, 3)), 1)
        # The gaps carry the tone of the nearest strand, mips would go dark there.
        near = distance_transform_edt(cover < .02, return_distances=False, return_indices=True)
        return tone[near[0], near[1]], cover


def gathered(lock, count, *, points=5, spread=.80, gather=.75, wave=.02, turns=1.5, half=(.55, 1.15), tips=(.72, 1.), deep=.46, noise=.13):
    """Straight or wavy hair whose strands run together to a few points."""
    rng, t = lock.rng, lock.t
    goals = np.linspace(-spread, spread, points) * rng.uniform(.75, 1., points) + rng.normal(0, .05, points)
    reach = rng.uniform(tips[0], tips[1], points)
    phase = rng.uniform(0, 6.28, points)
    for j in range(count):
        start = rng.uniform(-spread, spread)
        k = np.argmin(np.abs(goals - start + rng.normal(0, .16, points)))
        end = reach[k] * rng.uniform(.80, 1.)
        way = np.clip(t / end, 0, 1)
        goal = goals[k] + (start - goals[k]) * rng.uniform(.04, .34)
        x = start + (goal - start) * gather * way ** 1.6
        x = x + wave * np.sin(phase[k] + rng.normal(0, .35) + t * 6.28 * turns) * (.3 + way)
        x = x + rng.normal(0, .012) * np.sin(t * rng.uniform(4, 14) + rng.uniform(0, 6.28))
        high = j / count
        tone = (deep + (1 - deep) * high ** .8) * (1 + rng.normal(0, noise))
        lock.strand(np.clip(x, -.97, .97), rng.uniform(*half), tone * (.74 + .36 * ramp(t, .0, .55) + .10 * way ** 3), end)
    return lock


def ringlet(lock, count, *, turns=4.5, size=.42, half=(.5, 1.05), tips=(.86, 1.), deep=.40):
    """A lock that winds like a corkscrew: its front is light, its back dark."""
    rng, t = lock.rng, lock.t
    phase = rng.uniform(0, 6.28)
    for j in range(count):
        own, shift = rng.normal(0, .42), rng.normal(0, .17)
        end = rng.uniform(*tips)
        angle = phase + own + 6.28 * turns * t * (1 + .06 * np.sin(t * 5 + phase))
        grow = .35 + .65 * ramp(t, 0, .25)
        x = size * grow * np.sin(angle) * rng.uniform(.75, 1.15) + shift * (1 - .5 * t)
        front = .5 + .5 * np.cos(angle)
        tone = (deep + (1 - deep) * (.35 * j / count + .65 * front)) * (1 + rng.normal(0, .12))
        lock.strand(np.clip(x, -.97, .97), rng.uniform(*half), tone * (.78 + .30 * ramp(t, 0, .5)), end)
    return lock


def frizzy(lock, count):
    """Small tight curls that thin out towards the edge."""
    rng, t = lock.rng, lock.t
    for j in range(count):
        size, turns = rng.uniform(.05, .17), rng.uniform(7, 15)
        end = 1 - .72 * rng.random() ** 2.4
        middle = rng.uniform(-.86, .86)
        x = middle + size * np.sin(rng.uniform(0, 6.28) + 6.28 * turns * t) + rng.uniform(-.25, .25) * t
        tone = (.42 + .58 * j / count) * (1 + rng.normal(0, .16)) * (.62 + .50 * t)
        lock.strand(np.clip(x, -.97, .97), rng.uniform(.5, .95), tone, end)
    return lock


def rope(lock, count=26, turns=9.):
    """Three locks plaited together, seen from the front."""
    rng, t = lock.rng, lock.t
    high = np.full(lock.value.shape, -9.)
    for k in range(3):
        angle = 6.28 * (turns * t + k / 3)
        middle, depth = .46 * np.sin(angle), np.cos(angle * 2 + .4)
        lean = np.cos(angle)
        for j in range(count):
            o = (j + .5) / count * 2 - 1
            x = middle + o * .34
            one = Lock(lock.cell, 0)
            one.strand(np.clip(x, -.96, .96), .62, (1.02 - .55 * abs(o) ** 1.6) * (.86 + .14 * depth) * (1 + .22 * np.sin(j * 2.3 + 40 * t * lean)) * rng.uniform(.88, 1.1), 1.)
            rows = one.cover & (depth[:, None] - .3 * abs(o) > high)
            lock.value[rows], lock.cover[rows] = one.value[rows], True
            high = np.where(rows, depth[:, None] - .3 * abs(o), high)
    return lock


def solid(lock, count=60):
    lock.value[:], lock.cover[:] = .5, True
    return gathered(lock, count, spread=.98, gather=.0, wave=.02, tips=(1.2, 1.4), half=(.5, .9))


def scalp(lock, count):
    """The skin of the head between the roots, with a frayed hairline."""
    rng, t = lock.rng, lock.t
    lock.value[:], lock.cover[:] = .40, True
    lock.cover[int(.62 * lock.h):] = False
    for _ in range(count):
        end = 1 - .40 * rng.random() ** 1.3
        lock.strand(rng.uniform(-1, 1) + rng.normal(0, .003) * t, rng.uniform(.6, 1.1), rng.uniform(.34, .74) * np.ones_like(t), end)
    return lock


def locks():
    """Every cell with its tone and coverage."""
    yield SCALP, scalp(Lock(SCALP, 90), 1500).done()
    for k, cell in enumerate(LONG):
        yield cell, gathered(Lock(cell, 100 + k), 150, points=4 + k % 3, wave=(.02, .05, .02, .09, .03, .12, .02, .07)[k], turns=1.2 + .25 * k, gather=.72, tips=(.80, 1.)).done()
    for k, cell in enumerate(SHORT):
        yield cell, gathered(Lock(cell, 200 + k), 84, points=3 + k % 3, wave=.03 + .02 * (k % 3), turns=.7, gather=.85, half=(.6, 1.35), tips=(.66, 1.)).done()
    for k, cell in enumerate(WISP):
        yield cell, gathered(Lock(cell, 300 + k), 13, points=3, spread=.7, wave=.10, turns=.8, gather=.35, half=(.42, .7), tips=(.6, 1.), deep=.7).done()
    for k, cell in enumerate(CURL):
        yield cell, ringlet(Lock(cell, 400 + k), 58, turns=3.2 + .5 * k, size=.40 + .03 * (k % 3)).done()
    for k, cell in enumerate(BRAID):
        yield cell, rope(Lock(cell, 450 + k), turns=8. + 2 * k).done()
    yield PLAIT, solid(Lock(PLAIT, 460)).done()
    for k, cell in enumerate(FRIZZ):
        yield cell, frizzy(Lock(cell, 500 + k), 105).done()


def picture():
    """The cell of all cards: tone around .5, and how much is covered."""
    tones, covers = np.full((CARDS.h, CARDS.w), .42), np.zeros((CARDS.h, CARDS.w))
    for cell, (tone, cover) in locks():
        at = slice(cell.y - CARDS.y, cell.y - CARDS.y + cell.h), slice(cell.x - CARDS.x, cell.x - CARDS.x + cell.w)
        tones[at] = .5 * np.clip(tone, .1, 1.7)
        # A clear border, so that small mips do not take in the neighbour.
        edge = np.ones((cell.h, cell.w))
        if cell is not SCALP:
            edge[:, [0, -1]] = 0
        edge[-1] = 0
        covers[at] = cover * edge
    return tones, covers
