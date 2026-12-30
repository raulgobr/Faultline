"""Skin, eyes and hands: the parts of the body that clothes leave open."""
import numpy as np
from piece import Piece, SKIN, EYES, triangles, unit
from atlas import HAND, LIMB, EYE
import body as rig


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Reference:
    """An average head. Its shape tells every point where on a face it lies,
    whoever it belongs to, so one chart and one set of masks serve everybody."""

    def __init__(self, source):
        from source import morph
        mix = {'caucasian': 1 / 3, 'african': 1 / 3, 'asian': 1 / 3}
        a = morph(source, woman=False, age=.55, muscle=.5, weight=.5, race=mix)
        b = morph(source, woman=True, age=.55, muscle=.5, weight=.5, race=mix)
        body = rig.Body(source, a)
        other = rig.Body(source, b)
        self.points = (body.points + other.points) / 2
        self.weights = body.weights
        self.body = body
        self.chart = self._chart(self.points)

    def _chart(self, p):
        """A cylinder around the leaning axis of neck and skull. The face gets
        two thirds of the width, the back of the head is squeezed."""
        x, y, z = p.T
        axis = .046 + (y - 1.62) * .24
        angle = np.arctan2(x, z - axis) / np.pi
        a = np.abs(angle)
        s = np.where(a < .46, a * .76, .3496 + (a - .46) * (.1504 / .54))
        s = .5 + np.sign(angle) * s
        # From the collar to the crown. Eyes, nose and mouth get more rows.
        rows = np.interp(y, [1.36, 1.47, 1.515, 1.70, 1.752], [1, .86, .76, .15, 0])
        return np.stack([s, rows], 1)


def head_faces(source, body, ref):
    faces = triangles(source.faces['body'])
    p = ref.points[faces]
    neck = (ref.weights[faces][:, :, [2, 3, 4]].sum(2) > .5).all(1)
    return faces[neck & (p[:, :, 1] > 1.355).all(1) & (np.abs(p[:, :, 0]) < .125).all(1) | (p[:, :, 1] > 1.5).all(1)]


def skin_pieces(source, body, ref, cell):
    faces = triangles(source.faces['body'])
    head = head_faces(source, body, ref)
    code = lambda f: np.sort(f, 1) @ np.array([1, 20000, 400000000], dtype=np.int64)
    is_head = np.isin(code(faces), code(head))
    hand = body.weights[:, [7, 10]].sum(1)
    is_hand = (hand[faces] > .5).all(1) & ~is_head
    w = body.weights
    y = ref.points[:, 1]
    face = ramp(y, 1.50, 1.54) * ramp(ref.points[:, 2], .02, .08)
    out = [Piece('skin.head', body.points, head, ref.chart, w, cell=cell, finish=SKIN, period=1, detail=1.6 + 2.6 * face).compact()]
    out[0].source = np.unique(head)
    for side, bone, sign in (('L', 7, 1), ('R', 10, -1)):
        f = faces[is_hand & (w[faces][:, :, bone] > .4).all(1)]
        joints = body.joints
        down = unit(joints[bone] - joints[bone - 1])
        q = body.points - joints[bone]
        t = (q @ down) / .2
        ahead = unit(np.cross([1, 0, 0], down))
        s = .5 + (q @ ahead) / .15
        out.append(Piece('skin.hand' + side, body.points, f, np.stack([np.clip(s, 0, 1), np.clip(t, 0, 1)], 1), w, cell=HAND, finish=SKIN, detail=1.25).compact())
    rest = faces[~is_head & ~is_hand]
    chart = np.stack([np.clip(.5 + body.points[:, 0], 0, 1), np.clip(1 - body.points[:, 1] / 1.75, 0, 1)], 1)
    out.append(Piece('skin.limb', body.points, rest, chart, w, cell=LIMB, finish=SKIN).compact())
    return out


def eye_pieces(source, body, colour):
    """The front half of both eyeballs."""
    out = []
    for side in 'lr':
        faces = triangles(source.faces[f'helper-{side}-eye'])
        ids = np.unique(faces)
        p = body.points
        middle = (p[ids].min(0) + p[ids].max(0)) / 2
        radius = np.linalg.norm(p[ids] - middle, axis=1).mean()
        d = (p - middle) / radius
        front = faces[(d[faces][:, :, 2] > -.05).all(1)]
        chart = np.clip(.5 + np.stack([d[:, 0], -d[:, 1]], 1) * .5, 0, 1)
        out.append(Piece('eye.' + side, p, front, chart, body.weights, cell=EYE[colour], finish=EYES, detail=6, levels=(0,), hide=False).compact())
    return out
