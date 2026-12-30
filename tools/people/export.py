"""Writes the figures as src/assets/people.bin and people.json."""
import json
import numpy as np

METRES = 2.2
VERTEX = np.dtype([('position', '<i2', 3), ('finish', '<i2'), ('normal', 'i1', 4), ('uv', '<u2', 2), ('bones', 'u1', 4), ('weights', 'u1', 4)])
assert VERTEX.itemsize == 24


def four_weights(weights):
    """The four strongest bones per vertex as bytes that add up to 255."""
    order = np.argsort(-weights, axis=1, kind='stable')[:, :4]
    w = np.take_along_axis(weights, order, 1)
    w = np.where(w < .012, 0, w)
    w /= w.sum(1, keepdims=True)
    exact = w * 255
    whole = np.floor(exact).astype(int)
    rest = 255 - whole.sum(1)
    rank = np.argsort(np.argsort(-(exact - whole), axis=1, kind='stable'), axis=1)
    whole += rank < rest[:, None]
    order = np.where(whole > 0, order, 0)
    assert (whole.sum(1) == 255).all()
    return order.astype(np.uint8), whole.astype(np.uint8)


def pack(points, normals, uv, finish, weights):
    out = np.zeros(len(points), VERTEX)
    out['position'] = np.clip(np.round(points / METRES * 32767), -32767, 32767)
    out['finish'] = finish
    out['normal'][:, :3] = np.clip(np.round(normals * 127), -127, 127)
    out['uv'] = np.clip(np.round(uv * 65535), 0, 65535)
    out['bones'], out['weights'] = four_weights(weights)
    return out


def local_order(tris):
    """Neighbouring triangles after each other, which the card's cache likes."""
    order = np.lexsort((tris.max(1), tris.min(1)))
    return tris[order]


def write(folder, models, info):
    blob, offset, listed = [], 0, []

    def add(data):
        nonlocal offset
        raw = data.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        at = offset
        blob.append(raw)
        offset += len(raw)
        return at

    for model in models:
        lods = []
        for vertices, tris in model.pop('meshes'):
            assert len(vertices) < 65536 and tris.max() < len(vertices)
            lods.append({'vertices': [add(vertices), len(vertices)], 'indices': [add(tris.astype('<u2').ravel()), tris.size]})
        listed.append({**model, 'lods': lods})
    with open(f'{folder}/people.bin', 'wb') as file:
        file.write(b''.join(blob))
    with open(f'{folder}/people.json', 'w', encoding='utf8') as file:
        json.dump({**info, 'bytes': offset, 'models': listed}, file, separators=(',', ':'))
        file.write('\n')
    return offset
