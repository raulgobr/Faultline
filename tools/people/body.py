"""Turns a morphed MakeHuman body into the game's rest pose with its 17 bones.

Rest pose: a neutral standing person of size 1 as src/game/crowd-pose.js draws
it, in metres. The arms hang down, the fingers are slightly curled.
"""
import numpy as np

BONES = ('pelvis', 'abdomen', 'chest', 'neck', 'head', 'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR',
         'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR')
PARENTS = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15]
PELVIS, ABDOMEN, CHEST, NECK, HEAD = range(5)
HEIGHT = 1.75
# The numbers of stance(), leg() and arm() in crowd-pose.js for speed 0.
HIP, TILT, THIGH, UPPER_ARM, ANKLE = .957, .05, .437, .303, .091
ARM = {'swing': .0325, 'flex': .17, 'out': .15, 'fold': .03}


def rest_joints(width=.4):
    """Origins of the 17 bones, plus the ends of hands and feet, for size 1."""
    c, s = np.cos(TILT), np.sin(TILT)
    spine = lambda d: np.array([0, HIP + d * c, d * s])
    joints = np.zeros((17, 3))
    joints[PELVIS] = spine(0)
    joints[ABDOMEN] = spine(.11)
    joints[CHEST] = spine(.27)
    joints[NECK] = spine(.53)
    joints[HEAD] = joints[NECK] + [0, .176 * np.cos(TILT * .45), .026 + .176 * np.sin(TILT * .45)]
    swing, bend = ARM['swing'], ARM['swing'] + ARM['flex']
    for side, arm, leg in ((1, 5, 11), (-1, 8, 14)):
        shoulder = spine(.447) + [side * .462 * width, 0, 0]
        elbow = shoulder + UPPER_ARM * np.array([side * ARM['out'], -np.cos(swing), np.sin(swing)])
        wrist = elbow + UPPER_ARM * np.array([-side * ARM['fold'], -np.cos(bend) * .985, np.sin(bend) * .985])
        joints[arm:arm + 3] = shoulder, elbow, wrist
        hip, ankle = np.array([side * .09, HIP, 0]), np.array([side * .09, ANKLE, 0])
        forward = np.array([side * .12, 0, 1]) / np.hypot(.12, 1)
        knee = (hip + ankle) / 2 + forward * np.sqrt(THIGH ** 2 - (HIP - ANKLE) ** 2 / 4)
        joints[leg:leg + 3] = hip, knee, ankle
    return joints


def bone_of(name):
    """MakeHuman has 163 bones, the game 17. Returns [(bone, share)]."""
    stem, _, side = name.partition('.')
    right = side == 'R'
    arm, leg = (8, 14) if right else (5, 11)
    if stem in ('root', 'pelvis'):
        return [(PELVIS, 1)]
    if stem in ('spine05', 'spine04'):
        return [(ABDOMEN, 1)]
    if stem.startswith(('spine', 'breast', 'clavicle')):
        return [(CHEST, 1)]
    if stem.startswith('neck'):
        return [(NECK, 1)]
    if stem.startswith('shoulder'):
        return [(CHEST, .45), (arm, .55)]
    if stem.startswith('upperarm'):
        return [(arm, 1)]
    if stem.startswith('lowerarm'):
        return [(arm + 1, 1)]
    if stem.startswith(('wrist', 'metacarpal', 'finger')):
        return [(arm + 2, 1)]
    if stem.startswith('upperleg'):
        return [(leg, 1)]
    if stem.startswith('lowerleg'):
        return [(leg + 1, 1)]
    if stem.startswith(('foot', 'toe')):
        return [(leg + 2, 1)]
    return [(HEAD, 1)]


def rotation(axis, angle):
    axis = np.asarray(axis, float)
    axis = axis / max(1e-12, np.linalg.norm(axis))
    x, y, z = axis
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * (k @ k)


def between(a, b, share=1):
    """The shortest turn from direction a to direction b, or a part of it."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    axis = np.cross(a, b)
    return rotation(axis, np.arctan2(np.linalg.norm(axis), a @ b) * share)


class Affine:
    """x -> matrix @ (x - source) + target"""

    def __init__(self, matrix, source, target):
        self.m, self.s, self.t = matrix, np.asarray(source, float), np.asarray(target, float)

    def __call__(self, x):
        return (x - self.s) @ self.m.T + self.t

    def after(self, first):
        """This one applied to the result of the other."""
        return Affine(self.m @ first.m, first.s, self(first.t[None])[0])


def stretch(direction, along, across):
    d = direction / np.linalg.norm(direction)
    return across * np.eye(3) + (along - across) * np.outer(d, d)


class Body:
    """All points of the base mesh, helpers included, in the rest pose."""

    def __init__(self, source, points, *, curl=1., width=None, hand_twist=.0, thin=1.):
        self.source = source
        raw = points * .1
        joint = {name: raw[ids].mean(0) for name, ids in source.joints.items()}
        skin = np.unique(source.faces['body'])
        low, high = raw[skin, 1].min(), raw[skin, 1].max()
        self.scale = scale = HEIGHT / (high - low)
        natural = scale * (joint['l-shoulder'][0] - joint['r-shoulder'][0]) / 2
        self.width = float(np.clip(natural / .462, .35, .44)) if width is None else width
        self.joints = rest_joints(self.width)
        moves = self._moves(raw, joint, scale, high, curl, hand_twist)
        out = np.zeros_like(raw)
        for b, name in enumerate(source.bones):
            w = source.weights[:, b]
            ids = np.nonzero(w)[0]
            if len(ids):
                out[ids] += w[ids, None] * moves[name](raw[ids])
        self.points = out
        self.weights = np.zeros((len(raw), 17))
        for b, name in enumerate(source.bones):
            for bone, share in bone_of(name):
                self.weights[:, bone] += share * source.weights[:, b]
        ground = np.concatenate([out[skin][:, 1:2]]).min()
        self.sink = ground

    def _moves(self, raw, joint, scale, high, curl, hand_twist):
        J = self.joints
        moves = {}
        c, s = np.cos(TILT), np.sin(TILT)
        up = np.array([0, c, s])
        # The trunk keeps its shape. It is stretched along the spine so that
        # hips and shoulders both land on the joints of the game.
        hips = (joint['l-upper-leg'] + joint['r-upper-leg']) / 2
        shoulders = (joint['l-shoulder'] + joint['r-shoulder']) / 2
        line = shoulders - hips
        length = .447 / np.linalg.norm(line * [0, 1, 1])
        turn = between(line * [0, 1, 1], up)
        trunk = Affine(turn @ stretch(line * [0, 1, 1], length, scale), hips, J[PELVIS])
        self.trunk = trunk
        # The skull is never distorted. The crown ends at 1.75 m.
        skull = np.array([0, high, joint['head'][2]])
        head = Affine(np.eye(3) * scale, skull, [0, HEIGHT, J[HEAD][2] - .012])
        neck_from, neck_to = joint['neck'], joint['head']
        a, b = trunk(neck_from[None])[0], head(neck_to[None])[0]
        along = np.linalg.norm(b - a) / np.linalg.norm(neck_to - neck_from)
        neck = Affine(between(neck_to - neck_from, b - a) @ stretch(neck_to - neck_from, along, scale), neck_from, a)
        for name in self.source.bones:
            stem = name.partition('.')[0]
            bones = bone_of(name)
            if bones[0][0] in (PELVIS, ABDOMEN, CHEST):
                moves[name] = trunk
            elif bones[0][0] == NECK:
                moves[name] = neck
            else:
                moves[name] = head
        for side, S, arm, leg in (('l', 'L', 5, 11), ('r', 'R', 8, 14)):
            self._arm(moves, joint, scale, trunk, side, S, arm, curl, hand_twist)
            self._leg(moves, joint, scale, side, S, leg)
        return moves

    def _arm(self, moves, joint, scale, trunk, side, S, arm, curl, hand_twist):
        J, sign = self.joints, 1 if side == 'l' else -1
        a, b, c = (joint[f'{side}-{n}'] for n in ('shoulder', 'elbow', 'hand'))
        A, B, C = J[arm], J[arm + 1], J[arm + 2]
        upper_turn = between(b - a, B - A)
        upper = Affine(upper_turn @ stretch(b - a, np.linalg.norm(B - A) / np.linalg.norm(b - a), scale), a, A)
        # Turn the forearm with the upper arm first, then along its own way,
        # which keeps the inside of the elbow in front.
        inner = upper_turn @ (c - b)
        lower_turn = between(inner, C - B) @ upper_turn
        twist = rotation(C - B, sign * hand_twist)
        reach = np.linalg.norm(C - B) / np.linalg.norm(c - b)
        lower = Affine(rotation(C - B, sign * hand_twist * .35) @ lower_turn @ stretch(c - b, reach, scale), b, B)
        wrist_side = Affine(rotation(C - B, sign * hand_twist * .8) @ lower_turn @ stretch(c - b, reach, scale), b, B)
        hand = Affine(twist @ lower_turn * scale, c, C)
        half = Affine(between(b - a, B - A, .5) * scale, a, A)
        # The collar bone gives way a little when the arm comes down.
        blend = lambda m, n, k: Affine(m.m * (1 - k) + n.m * k, a, m(a[None])[0] * (1 - k) + n(a[None])[0] * k)
        moves[f'clavicle.{S}'] = blend(trunk, half, .22)
        moves[f'shoulder01.{S}'] = blend(trunk, half, .75)
        moves[f'upperarm01.{S}'] = blend(half, upper, .85)
        moves[f'upperarm02.{S}'] = upper
        moves[f'lowerarm01.{S}'] = lower
        moves[f'lowerarm02.{S}'] = wrist_side
        moves[f'wrist.{S}'] = hand
        for k in range(1, 5):
            moves[f'metacarpal{k}.{S}'] = hand
        self._fingers(moves, joint, side, S, hand, curl, sign)

    def _fingers(self, moves, joint, side, S, hand, curl, sign):
        point = lambda f, k: joint[f'{side}-finger-{f}-{k}']
        across = point(2, 1) - point(5, 1)
        reach = point(3, 1) - joint[f'{side}-hand']
        palm = np.cross(across, reach) * sign
        palm /= np.linalg.norm(palm)
        middle = point(3, 4) - point(3, 1)
        for f in range(1, 6):
            before = Affine(np.eye(3), np.zeros(3), np.zeros(3))
            for k in range(1, 4):
                a, b = point(f, k), point(f, k + 1)
                axis = np.cross(palm, b - a)
                if f == 1:
                    angle = (.10, .20, .26)[k - 1]
                    axis = np.cross(palm * .55 + across / np.linalg.norm(across) * -.8, b - a)
                else:
                    # The little finger curls most, the index finger least.
                    angle = (.30, .44, .32)[k - 1] * (.66 + .16 * (f - 2))
                turn = rotation(axis, angle * curl)
                if k == 1 and f == 1:
                    # A thumb at rest lies beside the index finger, it does not point ahead.
                    rest = reach / np.linalg.norm(reach) * .80 + across / np.linalg.norm(across) * .46 - palm * .34
                    turn = between(b - a, rest, .80) @ turn
                if k == 1 and f > 1:
                    flat = lambda v: v - palm * (v @ palm)
                    turn = turn @ between(flat(b - a), flat(b - a) * .55 + flat(middle) * .45)
                before = Affine(before.m @ turn, a, before(a[None])[0])
                moves[f'finger{f}-{k}.{S}'] = hand.after(before)

    def _leg(self, moves, joint, scale, side, S, leg):
        J = self.joints
        a, b, c = (joint[f'{side}-{n}'] for n in ('upper-leg', 'knee', 'ankle'))
        A, B, C = J[leg], J[leg + 1], J[leg + 2]
        turn = between(b - a, B - A)
        upper = Affine(turn @ stretch(b - a, np.linalg.norm(B - A) / np.linalg.norm(b - a), scale), a, A)
        lower = Affine(between(turn @ (c - b), C - B) @ turn @ stretch(c - b, np.linalg.norm(C - B) / np.linalg.norm(c - b), scale), b, B)
        # Feet stay flat on the ground and point almost straight ahead.
        toes = joint[f'{side}-foot-1'] - c
        heading = np.arctan2(toes[0], toes[2])
        want = (1 if side == 'l' else -1) * .13
        foot = Affine(rotation([0, 1, 0], want - heading) @ np.diag([scale, ANKLE / max(1e-6, c[1] - self._floor(joint)), scale]), c, C)
        for name in ('upperleg01', 'upperleg02'):
            moves[f'{name}.{S}'] = upper
        for name in ('lowerleg01', 'lowerleg02'):
            moves[f'{name}.{S}'] = lower
        for name in self.source.bones:
            if name.endswith('.' + S) and name.startswith(('foot', 'toe')):
                moves[name] = foot

    def _floor(self, joint):
        return joint['ground'][1]


def pose(points, weights, joints, turns, shift=None):
    """Linear blend skinning for tests: turns is {bone: 3x3 in the parent frame}."""
    m, t = [None] * 17, [None] * 17
    for b in range(17):
        r = turns.get(b, np.eye(3))
        p = PARENTS[b]
        if p < 0:
            m[b], t[b] = r, joints[b] + (0 if shift is None else shift)
        else:
            m[b] = m[p] @ r
            t[b] = m[p] @ (joints[b] - joints[p]) + t[p]
    out = np.zeros_like(points)
    for b in range(17):
        w = weights[:, b]
        ids = np.nonzero(w > 0)[0]
        if len(ids):
            out[ids] += w[ids, None] * ((points[ids] - joints[b]) @ m[b].T + t[b])
    return out
