"""Hands a mesh to reduce.mjs, which is fifty times quicker at this than numpy."""
import os
import subprocess
import numpy as np


def reduce(x, tris, label, importance, targets, shows):
    """x: points in all poses side by side, the first three columns at rest.
    label: piece of every face. shows[level, piece]: whether it is drawn there.
    Returns per level: faces, labels and normals of all points."""
    levels, pieces = shows.shape

    def block(values, kind):
        raw = np.ascontiguousarray(values).astype(kind).tobytes()
        return raw + b'\0' * (-len(raw) % 8)

    message = b''.join([block([len(x), x.shape[1], len(tris), levels, pieces, 0], '<i4'), block(x, '<f8'), block(tris, '<i4'), block(label, '<i4'),
                        block(importance, '<f8'), block(targets, '<i4'), block(shows, 'u1')])
    script = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reduce.mjs')
    done = subprocess.run(['node', '--max-old-space-size=1024', script], input=message, stdout=subprocess.PIPE, check=True).stdout
    out, at = [], 0
    for _ in range(levels):
        count = np.frombuffer(done, '<i4', 1, at)[0]
        at += 8
        faces = np.frombuffer(done, '<i4', count * 3, at).reshape(-1, 3)
        at += count * 12
        marks = np.frombuffer(done, '<i4', count, at)
        at += count * 4
        normal = np.frombuffer(done, '<f8', len(x) * 3, at).reshape(-1, 3)
        at += len(x) * 24
        out.append((faces.astype(int), marks.astype(int), normal / np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-12)))
    return out
