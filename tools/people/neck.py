"""The ring where the neck grows out of the shoulders. Collars, hoods and
scarves stand on it, whoever wears them."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from piece import unit

COUNT = 72


def neck_middle(y):
    """The neck leans forward: z of its middle at a height."""
    return .005 + (y - 1.45) * .24


class Neck:
    """Places next to the neck. turn: 0 in front, positive to the person's left."""

    def __init__(self, bare):
        turn = np.arange(COUNT) / COUNT * 2 * np.pi
        self.heights = np.arange(1.40, 1.565, .005)
        y, a = np.meshgrid(self.heights, turn, indexing='ij')
        way = np.stack([np.sin(a), 0 * a, np.cos(a)], -1)
        middle = np.stack([0 * a, y, neck_middle(y)], -1)
        self.radius = ((bare.cast(middle + way * .30, -way, 0) - middle) * way).sum(-1)
        free = (self.heights > 1.465) & (self.heights < 1.55)
        self.slim = gaussian_filter1d(self.radius[free].min(0), 1.5, mode='wrap')

    def _around(self, turn):
        x = np.mod(turn, 2 * np.pi) / (2 * np.pi) * COUNT
        i = np.floor(x).astype(int) % COUNT
        return i, (i + 1) % COUNT, x - np.floor(x)

    def polar(self, p):
        y = p[:, 2] - neck_middle(p[:, 1])
        return np.arctan2(p[:, 0], y), np.hypot(p[:, 0], y)

    def slim_at(self, turn):
        i, j, f = self._around(turn)
        return self.slim[i] * (1 - f) + self.slim[j] * f

    def foot(self, turn, out=.012):
        """Height at which the shoulders reach `out` from the neck."""
        wide = self.radius > self.slim + out
        # The highest row below 1.52 that is wide enough, then between two rows.
        low = np.where(wide & (self.heights[:, None] < 1.525), np.arange(len(self.heights))[:, None], 0).max(0)
        low = np.minimum(low, len(self.heights) - 2)
        k = np.arange(COUNT)
        a, b = self.radius[low, k], self.radius[low + 1, k]
        t = np.clip((a - self.slim - out) / np.maximum(a - b, 1e-6), 0, 1)
        ahead = np.cos(k / COUNT * 2 * np.pi)
        # In front the jaw is no shoulder, and behind the neck runs into the back
        # without any corner: a collar sits just above the shoulder blades there.
        y = np.clip(self.heights[low] + t * .005, 1.4625 - .0175 * ahead, np.interp(ahead, [.5, .9], [1.525, 1.462]))
        y = gaussian_filter1d(y, 2., mode='wrap')
        i, j, f = self._around(turn)
        return y[i] * (1 - f) + y[j] * f

    def reach(self, turn, y):
        """How far the skin lies from the middle of the neck."""
        i, j, f = self._around(turn)
        h = np.clip((y - self.heights[0]) / .005, 0, len(self.heights) - 1.001)
        r = np.floor(h).astype(int)
        g = h - r
        at = lambda k, c: self.radius[r + k, c]
        return (at(0, i) * (1 - f) + at(0, j) * f) * (1 - g) + (at(1, i) * (1 - f) + at(1, j) * f) * g

    def at(self, turn, up, out, base=.012):
        """A point `up` above the ring and `out` from the slim neck, never in the skin."""
        turn, up, out = np.broadcast_arrays(np.asarray(turn, float), up, out)
        y = self.foot(turn, base) + up
        r = self.slim_at(turn) + out
        r = np.where(up >= -.01, np.maximum(r, np.minimum(self.reach(turn, y) + .004, r + .02)), r)
        way = np.stack([np.sin(turn), 0 * turn, np.cos(turn)], -1)
        return np.stack([0 * turn, y, neck_middle(y)], -1) + way * r[..., None], way
