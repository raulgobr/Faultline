"""Writes the figures as src/assets/people.bin and people.json.

What a reader sees after unpacking (src/render/people-file.js) is a list of
corners of 24 bytes each and a list of triangles, for every level of every
model. In the file both lie as differences to the corner before, one column
after the other, which deflate packs to less than half.
"""
import json
import zlib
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


def pack(points, normals, uv, finish, kind, weights):
    out = np.zeros(len(points), VERTEX)
    out['position'] = np.clip(np.round(points / METRES * 32767), -32767, 32767)
    out['finish'] = finish
    out['normal'][:, :3] = np.clip(np.round(normals * 127), -127, 127)
    out['normal'][:, 3] = kind
    out['uv'] = np.clip(np.round(uv * 65535), 0, 65535)
    out['bones'], out['weights'] = four_weights(weights)
    return out


def in_order(vertices, tris):
    """Neighbouring triangles after each other, which the cache of the card and
    the packing like, and corners in the order in which they are first used."""
    place = vertices['position'].astype(np.int64) + 32768
    middle = place[tris].sum(1) // 3 >> 6
    code = np.zeros(len(tris), np.int64)
    for bit in range(10):
        for axis in range(3):
            code |= (middle[:, axis] >> bit & 1) << (bit * 3 + axis)
    # Pieces stay together: their corners share finish and kind.
    first = tris.min(1)
    tris = tris[np.lexsort((code, vertices['normal'][first, 3], vertices['finish'][first]))]
    used, at, back = np.unique(tris.ravel(), return_index=True, return_inverse=True)
    rank = np.argsort(np.argsort(at))
    order = used[np.argsort(at)]
    return vertices[order], rank[back.reshape(-1)].reshape(-1, 3)


def zigzag(x):
    """Small differences of either sign as small numbers, modulo 65536."""
    x = x.astype(np.int16)
    return ((x << 1) ^ (x >> 15)).astype(np.uint16)


def columns(vertices, tris):
    """The two lists as differences, low bytes and high bytes apart."""
    raw = np.frombuffer(vertices.tobytes(), '<u2').reshape(-1, 12)
    out = []
    step = lambda x: np.diff(x, axis=0, prepend=x[:1] * 0)
    for k in (0, 1, 2, 3, 6, 7):
        d = zigzag(step(raw[:, k]))
        out += [(d & 255).astype(np.uint8), (d >> 8).astype(np.uint8)]
    bytes_ = np.frombuffer(vertices.tobytes(), 'u1').reshape(-1, 24)
    out += [step(bytes_[:, k]) for k in (8, 9, 10, 11, 16, 17, 18, 19, 20, 21, 22, 23)]
    d = zigzag(step(tris.astype('<u2').ravel()))
    return b''.join(x.tobytes() for x in out + [(d & 255).astype(np.uint8), (d >> 8).astype(np.uint8)])


def write(folder, models, info):
    corners, faces, packed, listed, raw = 0, 0, [], [], ([], [])
    for model in models:
        lods = []
        for vertices, tris in model.pop('meshes'):
            vertices, tris = in_order(vertices, tris)
            assert len(vertices) < 65536 and tris.max() < len(vertices)
            lods.append({'vertices': [corners, len(vertices)], 'indices': [faces, tris.size]})
            corners += len(vertices) * VERTEX.itemsize
            faces += tris.size * 2
            packed.append(columns(vertices, tris))
            raw[0].append(vertices.tobytes())
            raw[1].append(tris.astype('<u2').tobytes())
        # The game counts its three levels from 0, the close-up stands beside them.
        listed.append({**model, 'close': lods[0], 'lods': lods[1:]})
    # All corners lie before all triangles.
    for model in listed:
        for lod in [model['close'], *model['lods']]:
            lod['indices'][0] += corners
    deflate = zlib.compressobj(9, zlib.DEFLATED, -15)
    data = deflate.compress(b''.join(packed)) + deflate.flush()
    with open(f'{folder}/people.bin', 'wb') as file:
        file.write(data)
    with open(f'{folder}/people.json', 'w', encoding='utf8') as file:
        # `check` is the CRC-32 of what a reader must get out of the file again.
        check = zlib.crc32(b''.join(raw[0] + raw[1]))
        json.dump({**info, 'packing': 'columns', 'split': corners, 'bytes': corners + faces, 'check': check, 'models': listed}, file, separators=(',', ':'))
        file.write('\n')
    return len(data), corners + faces
