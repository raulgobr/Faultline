"""Shoes: rings around the foot at growing heights, with a sole of their own."""
import numpy as np
from anatomy import ramp
from atlas import PLAIN, SHOE
from loft import sheet
from piece import SHOES, GEAR, AS_PAINTED

# (height, toe, heel, width) per ring, in metres for a foot of 27 cm, from the
# ankle. The first two rings are the sole.
LEATHER = dict(sole=.020, rings=[(.018, .197, -.063, .090), (.034, .196, -.067, .095), (.047, .180, -.067, .092), (.060, .148, -.066, .086), (.073, .112, -.064, .079),
                                 (.087, .080, -.062, .073), (.101, .060, -.060, .069), (.085, .052, -.052, .060)], over=.005)
SNEAKER = dict(sole=.030, rings=[(.028, .196, -.064, .094), (.043, .194, -.068, .098), (.058, .172, -.068, .095), (.071, .136, -.067, .088), (.085, .102, -.066, .082),
                                 (.099, .076, -.065, .077), (.114, .062, -.064, .074), (.095, .053, -.055, .064)], over=.006)
BOOT = dict(sole=.034, rings=[(.032, .200, -.068, .096), (.048, .198, -.072, .101), (.064, .180, -.072, .099), (.079, .146, -.071, .093), (.095, .108, -.070, .088),
                              (.113, .078, -.069, .086), (.140, .064, -.068, .088), (.175, .061, -.071, .096), (.210, .062, -.077, .104), (.235, .062, -.080, .108),
                              (.220, .054, -.072, .096)], over=.007)
ANKLE = dict(sole=.028, rings=[(.026, .197, -.066, .092), (.040, .196, -.070, .097), (.054, .178, -.070, .094), (.068, .146, -.069, .088), (.083, .106, -.067, .082),
                               (.100, .074, -.064, .076), (.122, .058, -.060, .072), (.146, .055, -.060, .076), (.130, .046, -.050, .064)], over=.006)
RUBBER = dict(BOOT, rings=BOOT['rings'][:-4] + [(.175, .060, -.068, .092), (.230, .056, -.070, .094), (.270, .052, -.070, .094), (.255, .046, -.062, .084)])


def outline(count):
    """The sole from above: along from 0 at the heel to 1 at the toe, across
    from -.5 on the inner side to .5 on the outer side."""
    knots = np.array([(0, 0), (.03, .22), (.13, .36), (.30, .34), (.45, .35), (.66, .50), (.80, .47), (.91, .33), (.985, .12), (1, -.08), (.965, -.28), (.87, -.43),
                      (.72, -.50), (.55, -.40), (.40, -.31), (.27, -.31), (.12, -.35), (.03, -.22)])
    closed = np.concatenate([knots[-2:], knots, knots[:3]])
    t = np.linspace(0, len(knots), count, endpoint=False)
    i = t.astype(int)
    f = (t - i)[:, None]
    a, b, c, d = (closed[i + k] for k in (1, 2, 3, 4))
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def shoes(tailor, kind, *, cell=None, sole_cell=None, sole_finish=AS_PAINTED, finish=SHOES, name='shoe', count=30):
    body, joints = tailor.body, tailor.joints
    shape = outline(count)
    round_ = np.stack([.5 - .5 * np.cos(np.arange(count) / count * 2 * np.pi), .5 * np.sin(np.arange(count) / count * 2 * np.pi)], 1)
    out = []
    for side, sign, leg in (('L', 1, 11), ('R', -1, 14)):
        ankle = joints[leg + 2]
        skin = body.points[(body.weights[:, leg + 2] > .5)]
        ahead = np.array([np.sin(sign * .13), 0, np.cos(.13)])
        across = np.array([np.cos(.13), 0, -np.sin(sign * .13)]) * sign
        reach = (skin - ankle) @ ahead
        size = np.clip((np.percentile(reach, 99.8) - reach.min() + .012) / .262, .86, 1.05)

        def ring(y, toe, heel, width, k=0.):
            """k: 0 the outline of the sole, 1 a plain oval like a shaft."""
            q = shape * (1 - k) + round_ * k
            along = heel * size + q[:, 0] * (toe - heel) * size
            return ankle * [1, 0, 1] + ahead * along[:, None] + across * (q[:, 1] * width * size)[:, None] + [0, y, 0]

        def weights(grid):
            y = grid[..., 1].ravel()
            w = np.zeros((len(y), 17))
            w[:, leg + 1] = ramp(y, .085, .155)
            w[:, leg + 2] = 1 - w[:, leg + 1]
            return w
        rings = kind['rings']
        # From the opening down to the sole, so that the faces look outwards.
        rings = rings[::-1]
        upper = np.array([ring(y, a, b, w, ramp(y, .035, .10)) for y, a, b, w in rings])
        y0, toe, heel, width = rings[-2]
        over = kind['over']
        # The tip of the sole is lifted a little, like in every worn shoe.
        sole = [ring(0, toe + over - .012, heel - over + .008, width + over * 2 - .008), ring(.005, toe + over, heel - over, width + over * 2),
                ring(kind['sole'] - .003, toe + over, heel - over, width + over * 2), ring(kind['sole'], toe - .002, heel + .002, width - .004)]
        sole = np.array(sole[::-1])
        lift = ramp((sole - ankle) @ ahead, .11, .21) * .012
        sole[..., 1] += lift * np.array([.3, .4, .9, 1])[:, None]
        t = (upper[..., 1] - rings[-1][0]) / (max(r[0] for r in rings) - rings[-1][0])
        s = np.clip(((upper - ankle) @ ahead - heel * size) / ((toe - heel) * size), 0, 1)
        flip = sign > 0
        out.append(sheet(f'{name}.{side}', upper, weights(upper), closed=True, flip=flip, chart=np.stack([s, 1 - t], -1), cell=cell or SHOE['leather'], finish=finish, detail=1.3))
        out[-1].period = 0
        base = np.concatenate([sole, np.broadcast_to(sole[-1].mean(0), (1, count, 3))])
        out.append(sheet(f'sole{side}.{side}', base, weights(base * 0), closed=True, flip=flip, cell=sole_cell or PLAIN['rubber'], finish=sole_finish, detail=1.))
    return out
