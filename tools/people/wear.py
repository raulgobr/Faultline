"""Clothes: cut from the smooth hull of the body, widened and hemmed."""
import numpy as np
from piece import Piece, Shape, COAT, TROUSERS, SHOES, AS_PAINTED, triangles, unit
from anatomy import ramp
from atlas import TOPS, SLEEVES, LEGS, SHOE


class Tailor:
    """The hull of one body with the measures that every garment needs."""

    def __init__(self, source, body):
        self.body = body
        self.joints = body.joints
        skin = triangles(source.faces['body'])
        self.shape = Shape(body.points, skin)
        hull = Piece('cloth', body.points, triangles(source.faces['helper-tights']), np.zeros((len(body.points), 2)), body.weights, detail=1.).compact()
        self.hull = hull.subdivide()

    def arm(self, p, w):
        """0 at the shoulder, 1 at the elbow, 2 at the wrist, and how much arm it is."""
        j = self.joints
        left = p[:, 0] > 0
        t = np.zeros(len(p))
        for side, a in ((left, 5), (~left, 8)):
            u, v = j[a + 1] - j[a], j[a + 2] - j[a + 1]
            upper = (p - j[a]) @ u / (u @ u)
            lower = (p - j[a + 1]) @ v / (v @ v)
            t = np.where(side, np.where((upper < 1) & (lower < .3), np.minimum(upper, 1 + lower * 0), 1 + np.maximum(lower, 0)), t)
        return t, w[:, 5:11].sum(1)

    def around_arm(self, p):
        j = self.joints
        s = np.zeros(len(p))
        for left, a in ((True, 5), (False, 8)):
            side = (p[:, 0] > 0) == left
            t, _ = self.arm(p, np.zeros((len(p), 17)))
            k = np.clip(t, 0, 2)[:, None]
            axis = np.where(k < 1, j[a] + (j[a + 1] - j[a]) * k, j[a + 1] + (j[a + 2] - j[a + 1]) * (k - 1))
            d = p - axis
            angle = np.arctan2(d[:, 0] * (1 if left else -1), d[:, 2]) / (2 * np.pi)
            s = np.where(side, angle, s)
        return s % 1

    def around_trunk(self, p):
        # 0 in the middle of the back, .5 at the buttons.
        z0 = np.interp(p[:, 1], [.8, .957, 1.1, 1.4], [.0, .0, .005, .02])
        return (.5 + np.arctan2(p[:, 0], p[:, 2] - z0) / (2 * np.pi)) % 1

    def top(self, *, cell, sleeve_cell, hem=.88, sleeve=1.93, ease=.012, arm_ease=.010, collar=1.478, neck=None, finish=COAT, name='top', smooth=6, detail=1.):
        g = self.hull.copy()
        t, arm = self.arm(g.points, g.weights)
        g = g.clip(np.where(arm > .5, 1, g.points[:, 1] - hem))
        t, arm = self.arm(g.points, g.weights)
        g = g.clip(np.where(arm > .5, sleeve - t, 1))
        p = g.points
        line = collar - p[:, 1] if neck is None else neck(p)
        g = g.clip(np.where(np.abs(p[:, 0]) < .13, line, 1))
        t, arm = self.arm(g.points, g.weights)
        g.grow(ease * (1 - arm) + arm_ease * arm)
        g.smooth(smooth, .5)
        g.points = self.shape.push(g.points, ease * .45)
        for ring in g.loops():
            g.hem(ring, depth=.022, inset=.005)
        g.detail[:] = detail
        t, arm = self.arm(g.points, g.weights)
        body = g.clip(.5 - arm)
        sleeves = g.clip(arm - .5)
        top = collar + .02
        body.chart = np.stack([self.around_trunk(body.points), np.clip((top - body.points[:, 1]) / (top - hem + .03), 0, 1)], 1)
        t, _ = self.arm(sleeves.points, sleeves.weights)
        sleeves.chart = np.stack([self.around_arm(sleeves.points), np.clip((t + .3) / 2.4, 0, 1)], 1)
        for piece, c in ((body, cell), (sleeves, sleeve_cell)):
            piece.period, piece.cell, piece.finish = 1, c, finish
        body.name, sleeves.name = name + '.body', name + '.sleeves'
        return [body, sleeves]

    def trousers(self, *, cell, waist=1.0, hem=.075, ease=.010, finish=TROUSERS, name='legs', smooth=6, flare=.006):
        g = self.hull.copy()
        w = g.weights
        _, arm = self.arm(g.points, w)
        g = g.clip(np.where(arm > .3, -1, waist - g.points[:, 1]))
        g = g.clip(g.points[:, 1] - hem)
        y = g.points[:, 1]
        g.grow(ease + flare * ramp(y, .5, .1))
        g.smooth(smooth, .5)
        g.points = self.shape.push(g.points, ease * .4)
        for ring in g.loops():
            g.hem(ring, depth=.02, inset=.004)
        out = []
        for side, sign, leg in (('L', 1, 11), ('R', -1, 14)):
            half = g.clip(g.points[:, 0] * sign)
            j = self.joints
            y = half.points[:, 1]
            cx = np.interp(y, [j[leg + 2][1], j[leg + 1][1], j[leg][1], 1.05], [j[leg + 2][0], j[leg + 1][0], j[leg][0], .075 * sign])
            cz = np.interp(y, [j[leg + 2][1], j[leg + 1][1], j[leg][1], 1.05], [j[leg + 2][2], j[leg + 1][2], j[leg][2], 0])
            d = half.points - np.stack([cx, y, cz], 1)
            s = np.arctan2(d[:, 0] * sign, d[:, 2]) / (2 * np.pi) % 1
            half.chart = np.stack([s, np.clip((waist - y) / (waist - hem + .02), 0, 1)], 1)
            half.period, half.cell, half.finish, half.name = 1, cell, finish, name + '.' + side
            out.append(half)
        return out

    def shoes(self, *, cell, top=.105, sole=.012, ease=.007, finish=SHOES, name='shoe'):
        g = self.hull.copy()
        g = g.clip(np.where(g.weights[:, [13, 16]].sum(1) > .02, top - g.points[:, 1], -1))
        g.smooth(26, .6)
        g.grow(ease)
        p = g.points
        p[:, 1] = np.where(p[:, 1] < .02, np.minimum(p[:, 1], .02) * .0 + np.maximum(p[:, 1] * .3, 0), p[:, 1])
        for ring in g.loops():
            g.hem(ring, depth=.02, inset=.004)
        out = []
        for side, sign, leg in (('L', 1, 11), ('R', -1, 14)):
            f = (g.points[g.tris][:, :, 0] * sign > 0).all(1)
            half = g.keep(f)
            d = half.points - self.joints[leg + 2]
            half.chart = np.stack([np.clip(.3 + d[:, 2] / .26, 0, 1), np.clip(1 - half.points[:, 1] / .12, 0, 1)], 1)
            half.cell, half.finish, half.name = cell, finish, name + side
            out.append(half)
        return out
