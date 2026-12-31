"""Skin, eyes and hands: the parts of the body that clothes leave open."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from piece import AS_PAINTED, EYES, GEAR, Piece, SKIN, triangles, unit, vertex_normals
from atlas import EYE, HAND, LIMB, PLAIN
import body as rig
import complexion
import eyes
import light


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Reference:
    """An average head. Its shape tells every point where on a face it lies,
    whoever it belongs to, so one chart and one set of masks serve everybody."""

    def __init__(self, source):
        from source import morph
        self.source = source
        complexion.data_folder(source)
        mix = {'caucasian': 1 / 3, 'african': 1 / 3, 'asian': 1 / 3}
        a = morph(source, woman=False, age=.55, muscle=.5, weight=.5, race=mix)
        b = morph(source, woman=True, age=.55, muscle=.5, weight=.5, race=mix)
        body = rig.Body(source, a)
        other = rig.Body(source, b)
        self.points = (body.points + other.points) / 2
        self.weights = body.weights
        self.body = body
        self.chart = self._chart(self.points)
        self.eye_height = np.mean([m[1] for m in eye_middles(source, self)])
        self._skin(source)

    def _skin(self, source):
        """Leaves out mouth, throat, nose and eye sockets: what nobody sees."""
        head = head_faces(source, self.body, self)
        eyes = [triangles(source.faces[f'helper-{side}-eye']) for side in 'lr']
        tris = np.concatenate([head, *eyes])
        layer = np.repeat([0, 1], [len(head), len(tris) - len(head)])
        _, seen = light.exposure(self.points, tris, layer, count=70, cell=.0015, bias=.0011)
        outer = head[seen[:len(head)] > .05]
        pairs = outer[:, [0, 1, 1, 2]].reshape(-1, 2)
        _, part = connected_components(coo_matrix((np.ones(len(pairs)), pairs.T), shape=(len(self.points),) * 2), directed=False)
        outer = outer[part[outer[:, 0]] == np.bincount(part[outer[:, 0]]).argmax()]
        self.outer = outer
        # One more row, so that lips and lids have an edge that turns inwards.
        near = np.zeros(len(self.points), bool)
        near[outer.ravel()] = True
        loops = Piece('head', self.points, outer, self.chart, self.weights).loops()
        # The slit between the lips is closed with faces from one corner of the mouth.
        lips = max((ring for ring in loops if self.points[ring, 1].mean() > 1.5), key=len)
        lips = np.roll(lips, -np.argmax(self.points[lips, 0]))
        self.lips = lips
        self.slit = np.stack([np.full(len(lips) - 2, lips[0]), lips[2:], lips[1:-1]], 1)
        self.head = head[near[head].any(1) & ~np.isin(head, lips).any(1) | np.isin(head @ [1, 20000, 400000000], outer @ [1, 20000, 400000000])]
        middles = eye_middles(source, self)
        self.lid_rings = [min((ring for ring in loops if len(ring) > 12), key=lambda ring: np.linalg.norm(self.points[ring].mean(0) - m)) for m in middles]
        self.lids = [self.points[ring] for ring in self.lid_rings]

    def unrolled(self):
        """The outer skin and the openings of the eyes: faces, points, chart.
        The faces from outer_count on lie inside the eyes."""
        points, tris = [self.points], [self.outer]
        for ring in self.lid_rings:
            n = sum(len(p) for p in points)
            points.append(self.points[ring].mean(0)[None])
            tris.append(np.stack([ring, np.roll(ring, -1), np.full(len(ring), n)], 1))
        self.outer_count = len(self.outer)
        points = np.concatenate(points)
        return np.concatenate(tris), points, self._chart(points)

    def _chart(self, p):
        """A cylinder around the leaning axis of neck and skull. Eyes, nose and
        mouth get most of it, the ears less and the back of the head is squeezed."""
        x, y, z = p.T
        angle = np.arctan2(x, z - (.046 + (y - 1.62) * .24)) / np.pi
        s = .5 + np.sign(angle) * np.interp(np.abs(angle), [0, .26, .36, .58, 1], [0, .270, .345, .430, .5])
        # From the collar to the crown.
        rows = np.interp(y, [1.36, 1.47, 1.515, 1.540, 1.675, 1.700, 1.752], [1, .895, .825, .765, .205, .125, 0])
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
    points = body.points + muscles(body, ref)
    # Without a closed line between them, lips are parted and something lies behind.
    open_mouth = parted(body)
    head = ref.head if open_mouth else np.concatenate([ref.head, ref.slit])
    hand = body.weights[:, [7, 10]].sum(1)
    is_hand = (hand[faces] > .5).all(1) & ~is_head
    w = body.weights
    y = ref.points[:, 1]
    face = ramp(y, 1.50, 1.54) * ramp(ref.points[:, 2], .02, .08)
    ear = ramp(np.abs(ref.points[:, 0]), .066, .074) * ramp(np.abs(y - 1.62), .045, .035)
    out = [Piece('skin.head', points, head, ref.chart, w, cell=cell, finish=SKIN, period=1, detail=1.8 + 4.2 * np.maximum(face, ear)).compact()]
    out[0].source = np.unique(head)
    if open_mouth:
        out += [eyes.cavity(body, ref.lips), eyes.teeth(body, ref.lips)]
    for side, bone, sign in (('L', 7, 1), ('R', 10, -1)):
        f = faces[is_hand & (w[faces][:, :, bone] > .4).all(1)]
        joints = body.joints
        down = unit(joints[bone] - joints[bone - 1])
        q = body.points - joints[bone]
        t = (q @ down) / .2
        ahead = unit(np.cross([1, 0, 0], down))
        s = .5 + (q @ ahead) / .15
        out.append(Piece('skin.hand' + side, body.points, f, np.stack([np.clip(s, 0, 1), np.clip(t, 0, 1)], 1), w, cell=HAND, finish=SKIN, detail=1.25).compact())
    # Feet are never seen: everybody wears shoes.
    rest = faces[~is_head & ~is_hand & (body.points[faces][:, :, 1] > .085).all(1)]
    chart = np.stack([np.clip(.5 + body.points[:, 0], 0, 1), np.clip(1 - body.points[:, 1] / 1.75, 0, 1)], 1)
    out.append(Piece('skin.limb', points, rest, chart, w, cell=LIMB, finish=SKIN).compact())
    return out


def look_of(body):
    """The entry of heads.py for this body, if somebody has set it."""
    return getattr(body, 'person', {}).get('face', {})


def parted(body):
    return sum(k for name, k in look_of(body).get('detail', {}).items() if name.endswith('mouth-parling')) > .12


def muscles(body, ref):
    """Tendons, throat and collar bones, which the base mesh hardly has.
    Drawn on the reference by height and by the angle around the neck."""
    x, y, z = ref.points.T
    look, person = look_of(body), getattr(body, 'person', {})
    turn = np.arctan2(np.abs(x), z - (.005 + (y - 1.45) * .24))
    out = np.zeros(len(x))

    def ridge(a, b, wide, high):
        """From one (angle, height) to another, `wide` across, in metres."""
        nonlocal out
        a, b = np.array([a[0] * .055, a[1]]), np.array([b[0] * .055, b[1]])
        d = b - a
        px, py = turn * .055 - a[0], y - a[1]
        t = np.clip((px * d[0] + py * d[1]) / (d @ d), 0, 1)
        away = np.hypot(px - t * d[0], py - t * d[1])
        out += high * np.exp(-(away / wide) ** 2) * np.sin(np.pi * np.clip(.12 + .80 * t, 0, 1))
    slim = 1.25 - .7 * look.get('weight', .5) + .5 * ramp(look.get('years', 40), 50, 72)
    ridge((1.70, 1.568), (.20, 1.440), .0075, .0032 * slim)
    ridge((.95, 1.470), (.30, 1.436), .0060, .0016 * slim)
    if person.get('sex') == 'male':
        out += .0036 * np.exp(-(turn * .055 / .0075) ** 2 - ((y - 1.492) / .0095) ** 2)
    out -= .0040 * slim * np.exp(-(turn * .055 / .0095) ** 2 - ((y - 1.434) / .0085) ** 2)
    # Collar bones with the hollow above them.
    along = np.clip((np.abs(x) - .014) / .10, 0, 1)
    line = 1.421 + .028 * along
    front = ramp(z, .0, .04) * ramp(np.abs(x), .010, .022) * ramp(np.abs(x), .125, .105)
    out += slim * front * (.0036 * np.exp(-((y - line) / .0065) ** 2) - .0034 * np.exp(-((y - line - .0175) / .0090) ** 2))
    normal = vertex_normals(body.points, triangles(body.source.faces['body']))
    return normal * (out * ramp(y, 1.585, 1.560))[:, None]


def eye_pieces(source, body, colour):
    """For the close-up eyeballs with lashes, further away the plain old ones."""
    look = look_of(body)
    rng = np.random.default_rng(look.get('seed', 1))
    woman = getattr(body, 'person', {}).get('sex') == 'female'
    out = eyes.pieces(source, body, colour, gaze=look.get('gaze', (rng.uniform(-2, 2), rng.uniform(-1.5, 2.5))), long=(1.0 if woman else .72) + .15 * look.get('liner', 0.))
    for side in 'lr':
        faces = triangles(source.faces[f'helper-{side}-eye'])
        ids = np.unique(faces)
        p = body.points
        middle = (p[ids].min(0) + p[ids].max(0)) / 2
        radius = np.linalg.norm(p[ids] - middle, axis=1).mean()
        d = (p - middle) / radius
        front = faces[(d[faces][:, :, 2] > -.05).all(1)]
        # Pictures of eyes begin at the nose.
        chart = np.clip(.5 + np.stack([d[:, 0] * (1 if side == 'l' else -1), -d[:, 1]], 1) * .485, 0, 1)
        out.append(Piece('eye.far.' + side, p, front, chart, body.weights, cell=EYE[colour], finish=EYES, detail=6, levels=(1,), hide=False).compact())
    return out


def closed_eyes(body, ref, cell):
    """The far levels have no eyeballs: a painted eye fills the opening."""
    out = []
    for side, ring in zip('lr', ref.lid_rings):
        points = np.concatenate([body.points[ring], body.points[ring].mean(0)[None] + [0, 0, .0035]])
        chart = ref._chart(np.concatenate([ref.points[ring], ref.points[ring].mean(0)[None]]))
        n = len(ring)
        tris = np.stack([np.arange(n), np.roll(np.arange(n), -1), np.full(n, n)], 1)
        a, b, c = points[tris].transpose(1, 0, 2)
        if np.cross(b - a, c - a)[:, 2].sum() < 0:
            tris = tris[:, ::-1]
        w = np.zeros((n + 1, 17))
        w[:, 4] = 1
        out.append(Piece('skin.eye.' + side, points, tris, chart, w, cell=cell, finish=SKIN, detail=1.5, levels=(2, 3), hide=False))
    return out


def eye_middles(source, body):
    out = []
    for side in 'lr':
        p = body.points[np.unique(source.faces[f'helper-{side}-eye'])]
        out.append((p.min(0) + p.max(0)) / 2)
    return out


def gloves(pieces, cell):
    for piece in pieces:
        if piece.name.startswith('skin.hand'):
            piece.grow(.0028)
            piece.cell, piece.finish, piece.name = cell, GEAR, 'glove' + piece.name[-1]


def balaclava(head, ref):
    """A hood with a slot for the eyes."""
    g = head.copy()
    p = ref.points[head.source]
    eye = ref.eye_height
    turn = np.arctan2(p[:, 0], p[:, 2] - .01)
    slot = (np.abs(p[:, 1] - eye) / .0235) ** 4 + (np.abs(turn) / .92) ** 4 - 1
    g.smooth(1, .5)
    g.grow(.0045)
    g = g.clip(np.clip(slot, -1, 1))
    g = g.clip(g.points[:, 1] - 1.44)
    for ring in g.loops():
        g.hem(ring, depth=.004, inset=.003)
    g.name, g.cell, g.finish, g.detail[:] = 'mask', PLAIN['black'], AS_PAINTED, 1.6
    return g
