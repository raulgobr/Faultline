"""Hair as solid shells around the skull."""
import numpy as np
from piece import Piece, HAIR as FINISH, triangles
from anatomy import ramp
from atlas import HAIR


def crop(source, body, ref, thick=.012):
    """Short hair: the scalp, lifted. The hairline runs from the forehead over
    the ears to the nape."""
    faces = triangles(source.faces['body'])
    p = ref.points
    faces = faces[(p[faces][:, :, 1] > 1.5).all(1)]
    x, y, z = p.T
    front = 1.703 - .020 * ramp(np.abs(x), .03, .065)
    side = 1.655
    nape = 1.56
    line = np.where(z > .06, front + (side - front) * ramp(z, .10, .055), nape + (side - nape) * ramp(z, -.02, .055))
    ear = np.exp(-(((z - .040) / .022) ** 2 + ((y - 1.625) / .036) ** 2))
    field = y - line - ear * .05
    a = np.arctan2(x, z - .05) / (2 * np.pi) % 1
    chart = np.stack([a, np.clip((1.76 - y) / .25, 0, 1)], 1)
    g = Piece('hair', body.points, faces, chart, body.weights, cell=HAIR, finish=FINISH, period=1, detail=1.3)
    g.lift = field
    full = np.zeros(len(p))
    g = g.clip(field)
    return g, thick


def cap(source, body, ref, thick=.012):
    g, thick = crop(source, body, ref, thick)
    q = g.points
    y = q[:, 1]
    g.grow(.003 + thick * ramp(y, 1.60, 1.71))
    g.smooth(3, .4)
    for ring in g.loops():
        if len(ring) > 6:
            g.hem(ring, depth=.004, inset=.006)
    g.weights = np.zeros((len(g.points), 17))
    g.weights[:, 4] = 1
    return [g]
