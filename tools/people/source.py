"""Reads the CC0 data of MakeHuman: base mesh, morph targets, weights, joints.

Only data files are read. The folder is untrusted: nothing in it is imported or
run. Positions are in decimetres with +Y up and the face towards +Z, left is +X.
"""
import json
import os
import numpy as np

GROUPS = ('body', 'helper-tights', 'helper-skirt', 'helper-hair', 'helper-l-eye', 'helper-r-eye',
          'helper-l-eyelashes-1', 'helper-l-eyelashes-2', 'helper-r-eyelashes-1', 'helper-r-eyelashes-2')


class Source:
    def __init__(self, root, cache=None):
        self.root = root
        self.data = os.path.join(root, 'makehuman', 'data')
        self.cache = cache
        self.targets = {}
        self._base()
        self._weights()

    def _base(self):
        points, uv, faces, corner, joints, group = [], [], {}, {}, {}, None
        with open(os.path.join(self.data, '3dobjs', 'base.obj'), encoding='utf8') as lines:
            for line in lines:
                p = line.split()
                if not p:
                    continue
                if p[0] == 'v':
                    points.append([float(x) for x in p[1:4]])
                elif p[0] == 'vt':
                    uv.append([float(x) for x in p[1:3]])
                elif p[0] == 'g':
                    group = p[1]
                elif p[0] == 'f':
                    ids = [x.split('/') for x in p[1:]]
                    ids = [(int(a[0]) - 1, int(a[1]) - 1) for a in ids]
                    if group.startswith('joint-'):
                        joints.setdefault(group[6:], set()).update(i for i, _ in ids)
                    elif group in GROUPS:
                        faces.setdefault(group, []).append([i for i, _ in ids])
                        corner.setdefault(group, []).append([j for _, j in ids])
        self.points = np.array(points)
        self.uv = np.array(uv)
        self.faces = {g: np.array(f) for g, f in faces.items()}
        self.corners = {g: np.array(f) for g, f in corner.items()}
        self.joints = {g: np.array(sorted(ids)) for g, ids in joints.items()}

    def _weights(self):
        with open(os.path.join(self.data, 'rigs', 'default_weights.mhw'), encoding='utf8') as file:
            table = json.load(file)['weights']
        self.bones = sorted(table)
        self.weights = np.zeros((len(self.points), len(self.bones)))
        for b, name in enumerate(self.bones):
            rows = table[name]
            if rows:
                rows = np.array(rows)
                self.weights[rows[:, 0].astype(int), b] = rows[:, 1]
        total = self.weights.sum(1, keepdims=True)
        self.weights /= np.where(total > 0, total, 1)

    def target(self, name):
        """The displacement of all points for one morph target, as a dense array."""
        if name in self.targets:
            return self.targets[name]
        store = self.cache and os.path.join(self.cache, name.replace('/', '__') + '.npz')
        if store and os.path.exists(store):
            with np.load(store) as z:
                ids, move = z['ids'], z['move']
        else:
            rows = []
            with open(os.path.join(self.data, 'targets', name + '.target'), encoding='utf8') as lines:
                for line in lines:
                    if line[0] != '#' and line.strip():
                        rows.append([float(x) for x in line.split()[:4]])
            rows = np.array(rows).reshape(-1, 4)
            ids, move = rows[:, 0].astype(int), rows[:, 1:]
            if store:
                # Several processes fill the folder: a file appears whole or not at all.
                part = f'{store}.{os.getpid()}.npz'
                np.savez(part, ids=ids, move=move.astype(np.float32))
                os.replace(part, store)
        self.targets[name] = (ids, move)
        return self.targets[name]

    def mask(self, *names):
        """How strongly the named targets move every point, 0 to 1."""
        out = np.zeros(len(self.points))
        for name in names:
            ids, move = self.target(name)
            length = np.linalg.norm(move, axis=1)
            out[ids] = np.maximum(out[ids], length / max(1e-9, np.percentile(length, 98)))
        return np.clip(out, 0, 1)


def steps(value, names):
    """Splits a slider between its three named stops: 0, .5 and 1."""
    low, middle, high = names
    if value < .5:
        return {low: 1 - value * 2, middle: value * 2}
    return {middle: 2 - value * 2, high: value * 2 - 1}


def morph(source, *, woman, age, muscle, weight, height=.5, ideal=.5, race=None, cup=.5, firm=.5, detail=None):
    """Mixes the whole-body targets, then adds single features by name.

    age: .5 is about 25 years, 1 is very old. Everybody is an adult, so lower
    values do not exist here. All other sliders run from 0 to 1.
    """
    assert .5 <= age <= 1
    sex = 'female' if woman else 'male'
    ages = {'young': 2 - age * 2, 'old': age * 2 - 1}
    muscles = steps(muscle, ('minmuscle', 'averagemuscle', 'maxmuscle'))
    weights = steps(weight, ('minweight', 'averageweight', 'maxweight'))
    points = source.points.copy()

    def add(name, k):
        if abs(k) > 1e-4:
            ids, move = source.target(name)
            np.add.at(points, ids, move * k)

    for a, ka in ages.items():
        for r, kr in (race or {'caucasian': 1}).items():
            add(f'macrodetails/{r}-{sex}-{a}', ka * kr)
        for m, km in muscles.items():
            for w, kw in weights.items():
                k = ka * km * kw
                name = f'{sex}-{a}-{m}-{w}'
                add(f'macrodetails/universal-{name}', k)
                tall = 'maxheight' if height > .5 else 'minheight'
                add(f'macrodetails/height/{name}-{tall}', k * abs(height * 2 - 1))
                shape = 'idealproportions' if ideal > .5 else 'uncommonproportions'
                add(f'macrodetails/proportions/{name}-{shape}', k * abs(ideal * 2 - 1))
                if woman:
                    for c, kc in steps(cup, ('mincup', 'averagecup', 'maxcup')).items():
                        for f, kf in steps(firm, ('minfirmness', 'averagefirmness', 'maxfirmness')).items():
                            if (c, f) != ('averagecup', 'averagefirmness'):
                                add(f'breast/{name}-{c}-{f}', k * kc * kf)
    for name, k in (detail or {}).items():
        add(name, k)
    return points
