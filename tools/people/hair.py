"""Hair: scalps lifted to a style, and long hair as sheets of combed strands."""
import inspect
import numpy as np
from scipy.ndimage import gaussian_filter1d
from anatomy import ramp
from atlas import HAIR, PLAIN
import hair_art
import hair_styles
import headwear
from loft import bezier, sheet, tube
from piece import AS_PAINTED, FAR, HAIR as FINISH, Piece, Shape, triangles, unit


def lumps(a, b, seed, waves=7):
    """Smooth random numbers over two coordinates, about -1 to 1."""
    rng = np.random.default_rng(seed)
    out = 0
    for _ in range(waves):
        out = out + np.sin(a * rng.uniform(.6, 1.5) + b * rng.uniform(-1, 1) + rng.uniform(0, 6.3))
    return out / np.sqrt(waves) * 1.1


class Scalp:
    """Where hair grows on this head, and a smooth skull below it."""

    def __init__(self, source, body, ref):
        # below: how far under the edge of a hat, where one is worn.
        self.body, self.ref, self.field, self.below = body, ref, None, None
        faces = triangles(source.faces['body'])
        p = ref.points
        head = (p[faces][:, :, 1] > 1.5).all(1)
        x, y, z = p.T
        self.turn = np.arctan2(x, z - .045)
        around = np.arctan2(x, z - .05) / (2 * np.pi) % 1
        chart = np.stack([around, np.clip((1.77 - y) / .27, 0, 1)], 1)
        self.head = Piece('hair', body.points, faces[head], chart, body.weights, cell=HAIR, finish=FINISH, period=1, detail=1.3)
        skull = Piece('skull', body.points, faces[(p[faces][:, :, 1] > 1.56).all(1)], chart, body.weights)
        skull = skull.compact().smooth(50, .6)
        self.skull = Shape(skull.points, skull.tris)
        self.skin = Shape(body.points, ref.head[(p[ref.head][:, :, 1] > 1.60).all(1)])
        self.middle = np.array([0, 1.655, body.points[np.unique(faces[head])][:, 2].mean() * .4 + .028])
        self.crown = self._crown(faces[(p[faces][:, :, 1] > 1.54).all(1)])

    def _crown(self, faces):
        """The head as hair lies on it: true to size but without the ears."""
        used, ref = np.unique(faces), self.ref.points
        g = Piece('crown', self.body.points, faces, ref[:, :2], self.body.weights).compact()
        first, (x, y, z) = g.points.copy(), ref[used].T
        ear = np.exp(-(((z - .030) / .034) ** 2 + ((y - 1.615) / .046) ** 2) ** 2 * .7)
        g.smooth(40, .6)
        normal, near = g.normal(), g.neighbours()
        weight, even = 1.001 - ear, ((first - g.points) * normal).sum(1)
        for _ in range(12):
            even = (near @ (even * weight) + even * weight) / (near @ weight + weight)
        # Only the ears are replaced: evening out also pulls points sideways,
        # and the bare head would show through its hair at the top.
        g.points = first + (g.points + normal * even[:, None] - first) * ear[:, None]
        g.points = g.points + g.normal() * .0006
        self.over = self.body.points.copy()
        self.over[used] = g.points
        return Shape(g.points, g.tris)

    def back(self, height, lift=.004):
        """Where a tail or a knot sits: the middle of the back of the head."""
        return self.crown.cast(np.array([[0, height + .02, -.30]]), unit(np.array([[0, -.08, 1.]])), lift)[0]

    def under(self, way):
        """What locks lie on in these directions from the middle of the head:
        the smooth skull, or the skin where that lies further out."""
        far = [((shape.cast(self.middle + way * .24, -way, 0) - self.middle) * way).sum(1) for shape in (self.skull, self.skin)]
        return self.middle + way * gaussian_filter1d(np.maximum(*far), 1.)[:, None]

    def line(self, *, front=1.717, corner=.024, side=1.650, nape=1.560, burn=.030, rough=.0035, seed=1):
        """Distance to the hairline, positive where hair grows."""
        x, y, z = self.ref.points.T
        a = np.abs(self.turn)
        top = front - corner * ramp(np.abs(x), .025, .062)
        edge = np.where(z > .06, top + (side - top) * ramp(z, .096, .056), nape + (side - nape) * ramp(z, -.02, .055))
        ear = np.exp(-(((z - .036) / .024) ** 2 + ((y - 1.618) / .036) ** 2)) * .055
        sideburn = burn * np.exp(-((z - .064) / .0075) ** 2)
        return y - edge - ear + sideburn + rough * lumps(self.turn * 34, y * 160, seed)

    def shell(self, field, lift, *, seed=1, strands=.0015, count=60, smooth=2, finish=FINISH, blend=.018, name='hair'):
        """Lifts the scalp. The hair grows out of the skin within `blend` metres."""
        g = self.head.copy()
        if self.field is None:
            self.field = field
        k = ramp(field, 0, blend)
        if self.below is not None:
            field = np.minimum(field, self.below)
        x, y, z = self.ref.points.T
        clump = strands * lumps(self.turn * count, y * 30, seed, 9) + strands * 1.4 * lumps(x * 150 + z * 60, z * 45, seed + 1, 8) * ramp(y, 1.68, 1.74)
        height = .0015 + (lift + clump) * k
        g.points = g.points + unit(g.points - self.middle) * (height * .55)[:, None] + g.normal() * (height * .45)[:, None]
        g = g.clip(field)
        g.smooth(smooth, .4)
        for ring in g.loops():
            if len(ring) > 6:
                g.hem(ring, depth=.004, inset=.005)
        g.weights = np.zeros((len(g.points), 17))
        g.weights[:, 4] = 1
        g.name = name
        return g


def short(s, *, top=.024, sides=.008, part=.030, quiff=.010, seed=1, strands=.0018, **line):
    """Combed over from a parting, short at the sides."""
    x, y, z = s.ref.points.T
    up = ramp(y, 1.665, 1.722)
    groove = np.exp(-((x - part) / .008) ** 2) * ramp(y, 1.70, 1.73) * ramp(z, -.03, .02)
    front = ramp(z, .045, .10) * up
    swept = 1 + .25 * np.sign(part) * np.clip((part - x) / .06, -1, 1)
    lift = sides + (top - sides) * up * swept - .012 * groove + quiff * front
    return [s.shell(s.line(seed=seed, **line), lift, seed=seed, strands=strands)]


def messy(s, *, seed=2, top=.030, **line):
    x, y, z = s.ref.points.T
    up = ramp(y, 1.655, 1.715)
    lift = .012 + (top - .012) * up + .007 * up * lumps(x * 75, z * 70, seed) + .010 * ramp(z, .06, .10) * up
    return [s.shell(s.line(front=1.708, nape=1.548, side=1.640, seed=seed, rough=.006, **line), lift, seed=seed, strands=.003, count=40, smooth=1)]


def buzz(s, *, seed=3, thick=.005, **line):
    y = s.ref.points[:, 1]
    return [s.shell(s.line(seed=seed, rough=.002, **line), thick * (.6 + .8 * ramp(y, 1.64, 1.72)), seed=seed, strands=.0006, blend=.02)]


def balding(s, *, seed=4):
    """A wreath of hair around a bare crown."""
    x, y, z = s.ref.points.T
    crown = 1.712 - .020 * ramp(z, -.02, .07) - y
    behind = (np.abs(s.turn) - 1.12) * .06
    field = np.minimum(np.minimum(s.line(front=1.66, corner=0, seed=seed), behind), crown + .003 * lumps(s.turn * 25, y * 50, seed))
    return [s.shell(field, np.full(len(x), .010), seed=seed, strands=.0018, blend=.014)]


def curls(s, *, seed=5, size=.034, **line):
    """Dense curly hair, round all over."""
    x, y, z = s.ref.points.T
    lift = size * (.55 + .45 * ramp(y, 1.60, 1.70)) + .0045 * lumps(s.turn * 22, y * 210, seed, 12) + .0045 * lumps(x * 190, z * 190, seed + 1, 12) * ramp(y, 1.66, 1.73)
    return [s.shell(s.line(front=1.715, side=1.640, nape=1.550, burn=.012, seed=seed, **line), lift, seed=seed, strands=.002, count=90, smooth=1, blend=.022)]


def before(shape, p, out, margin, rounds=14):
    """Moves points outwards only along `out`, so that locks keep hanging straight.
    No step is longer than the way to the surface: below a stiff collar a lock
    would otherwise jump far out in front of the chest."""
    for _ in range(rounds):
        p = p + out * np.maximum(0, margin - shape.distance(p)[0])[:, None]
    return p


def strands(s, tailor, side, *, part=.018, ends=(1.36, 1.27), lift=.017, face=52, curl=0., wave=.004, seed=6, columns=19, rows=17, volume=.0, tuck=False):
    """Long hair of one side: every column is a lock from the parting over the
    skull and down. ends: height where the front and the back locks end."""
    u = np.linspace(0, 1, columns)
    start = np.stack([np.full(columns, part - .012 * side), np.interp(u, [0, .45, 1], [.80, .98, .80]), np.interp(u, [0, .45, 1], [.60, .10, -.62])], 1)
    turn = np.radians(np.interp(u, [0, .12, .5, 1], [face, face + 14, 118, 181])) * side
    low = np.stack([np.sin(turn), np.full(columns, -.12), np.cos(turn)], 1)
    start, low = unit(start), unit(low)
    angle = np.arccos(np.clip((start * low).sum(1), -1, 1))[:, None]
    top = 8
    rng = np.random.default_rng(seed)
    ridge = lumps(u * 26, u * 0, seed, 6) * .0028 + rng.normal(0, .0009, columns)
    path = []
    for v in np.linspace(0, 1, top):
        way = (start * np.sin((1 - v) * angle) + low * np.sin(v * angle)) / np.sin(angle)
        high = .003 + (lift - .003) * ramp(np.array(v), 0, .35) + volume * ramp(np.array(v), .1, .8) + ridge * v
        path.append(s.under(way) + way * np.reshape(high, (-1, 1)))
    hang = path[-1]
    out = unit(hang * [1, 0, 1] - s.middle * [1, 0, 1])
    end = np.interp(u, [0, .2, 1], [ends[0], ends[0] * .8 + ends[1] * .2, ends[1]]) + .006 * lumps(u * 30, u, seed + 2, 5)
    for k in range(1, rows - top + 1):
        f = k / (rows - top)
        y = hang[:, 1] + (end - hang[:, 1]) * f
        bend = wave * np.sin(f * 9 + u * 4) + ridge * .8
        inward = -curl * f ** 3 - (.012 if tuck else 0) * f
        p = np.stack([hang[:, 0], y, hang[:, 2]], 1) + out * (bend + inward)[:, None]
        # Locks gather to a few points at the ends.
        lock = np.round(u * 4) / 4
        centre = np.stack([np.interp(lock, u, p[:, k]) for k in range(3)], 1)
        p = p + (centre - p) * [1, 0, 1] * (.75 * ramp(np.array(f), .55, 1.))
        # At the shoulders they part: some lie in front, the rest on the back.
        low = ramp(p[:, 1], 1.545, 1.485)[:, None]
        p[:, 0] = np.sign(p[:, 0]) * np.minimum(np.abs(p[:, 0]), .10 - .012 * low[:, 0])
        way = unit(out * (1 - low) + np.stack([0 * u, 0 * u, np.where(np.abs(turn) < 1.62, 1., -1.)], 1) * low)
        path.append(before(tailor.shape, p, way, .016))
    outer = np.array(path)
    for _ in range(3):
        outer[top + 1:-1] = outer[top + 1:-1] * .5 + (outer[top:-2] + outer[top + 2:]) * .25
        outer[-1] = outer[-2] * 2 - outer[-3]
    # Ends and edges are thin, in between the sheet has an inner side.
    v = np.linspace(0, 1, rows)
    thick = .011 * ramp(np.minimum(u, 1 - u * 0), 0, .10)[None] * ramp(1 - v, 0, .12)[:, None]
    toward = unit(outer - np.array([0, 0, s.middle[2]]) * [0, 0, 1] - outer * [0, 1, 0])
    inner = outer - toward * thick[..., None]
    grid = np.concatenate([outer, inner[::-1][1:rows - 5]])
    t = np.concatenate([v, v[::-1][1:rows - 5]])
    chart = np.stack([np.broadcast_to(u * .5 + (0 if side > 0 else .5), grid.shape[:2]), np.broadcast_to(t[:, None], grid.shape[:2])], -1)
    y = grid[..., 1].ravel()
    w = tailor.follow(grid)
    own = np.zeros_like(w)
    own[:, 4] = 1
    k = ramp(y, 1.44, 1.56)[:, None]
    return sheet('hair' + ('L' if side > 0 else 'R'), grid, own * k + w * (1 - k), flip=side < 0, chart=chart, cell=HAIR, finish=FINISH, detail=1.1)


def long(s, tailor, **shape):
    y = s.ref.points[:, 1]
    cap = s.shell(s.line(front=1.714, side=1.640, corner=0, burn=0, rough=.0015), np.full(len(y), .005), strands=.0005)
    return [cap, strands(s, tailor, 1, **shape), strands(s, tailor, -1, **{**shape, 'seed': shape.get('seed', 6) + 5})]


def bob(s, tailor, **shape):
    return long(s, tailor, **{**dict(ends=(1.558, 1.535), curl=.022, lift=.018, wave=.002, volume=.006), **shape})


def pulled_back(s, seed, **line):
    x, y, z = s.ref.points.T
    comb = .0012 * lumps((y - 1.6) * 260 + np.abs(x) * 60, z * 8, seed, 8)
    return s.shell(s.line(front=1.717, burn=.018, nape=1.572, seed=seed, rough=.002, **line), .007 + comb + .004 * ramp(y, 1.68, 1.74), seed=seed, strands=.0006)


def bun(s, *, seed=7, size=.036, height=1.705):
    middle = s.skull.cast(np.array([[0, height + .03, -.30]]), unit(np.array([[0, -.10, 1.]])), .020)[0]
    a = np.linspace(0, np.pi, 9)
    b = np.arange(16) / 16 * 2 * np.pi
    twist = 1 + .055 * np.sin(b[None] * 3 + a[:, None] * 5)
    away = unit(np.array([0, .30, -1.]))
    up = unit(np.cross(away, [1., 0, 0]))
    grid = middle + (np.cos(a)[:, None, None] * away * .8 + np.sin(a)[:, None, None] * twist[..., None] * (np.sin(b)[:, None] * np.array([1., 0, 0]) + np.cos(b)[:, None] * up)) * size
    ball = sheet('bun', grid, _head(), closed=True, cell=HAIR, finish=FINISH, detail=1.)
    return [pulled_back(s, seed), outward(ball, middle)]


def ponytail(s, tailor, *, seed=8, end=1.43, height=1.690):
    root = s.skull.cast(np.array([[0, height + .02, -.30]]), unit(np.array([[0, -.08, 1.]])), .004)[0]
    path = bezier([root, root + [0, .012, -.034], root + [0, -.030, -.066], root + [.004, -.12, -.070], [.008, end, root[2] - .040]], 13)
    path = tailor.shape.push(path, .018)
    r = np.interp(np.linspace(0, 1, 13), [0, .08, .3, .7, 1], [.012, .016, .027, .022, .005])
    w = tailor.follow(path)
    k = ramp(path[:, 1], 1.44, 1.60)[:, None]
    tail = tube('tail', path, np.stack([r, r * .8], 1), _head() * k + (w * .5 + _head() * .5) * (1 - k), sides=9, up=(0, 0, -1), cell=HAIR, finish=FINISH, detail=1.)
    band = tube('band', [root + [0, .001, -.004], root + [0, .006, -.017]], .0165, _head(), sides=9, cell=PLAIN['black'], finish=AS_PAINTED, detail=.7)
    return [pulled_back(s, seed), tail, band]


def _head():
    out = np.zeros(17)
    out[4] = 1
    return out


def outward(piece, middle):
    p = piece.points[piece.tris]
    if (np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) * (p.mean(1) - middle)).sum() < 0:
        piece.tris = piece.tris[:, ::-1].copy()
    return piece


def swept(s, *, seed=12, top=.020, sides=.010, **line):
    """Combed straight back, down to the collar."""
    return short(s, top=top, sides=sides, part=9, quiff=.004, seed=seed, **{**dict(front=1.719, nape=1.545, corner=.020), **line})


def wavy(s, tailor, **shape):
    return long(s, tailor, **{**dict(wave=.011, volume=.007, ends=(1.40, 1.34), part=-.018), **shape})


# Name: the shell for the far levels, its options, and those of the hairline.
SHELLS = dict(
    short=(short, dict(top=.019, sides=.009, quiff=.008)), crop=(messy, dict(top=.022)), messy=(messy, dict(top=.030)),
    fade=(short, dict(top=.015, sides=.003, part=9, quiff=.002)), buzz=(buzz, {}), balding=(balding, {}),
    receding=(short, dict(top=.012, sides=.007, part=9, quiff=0, front=1.741, corner=.056)), back=(swept, {}), curly=(curls, dict(size=.025)),
    pixie=(short, dict(top=.021, sides=.011, part=-.026, quiff=.010)), curls=(curls, dict(size=.040)), afro=(curls, dict(size=.060)),
    bun=(bun, {}), long=(long, {}), wavy=(wavy, {}), bob=(bob, {}), ponytail=(ponytail, {}), tied=(ponytail, dict(height=1.680, end=1.575)),
    braids=(long, dict(ends=(1.40, 1.36), lift=.014)))


def taken(function, options):
    """Those options that a function knows, also what its **line and **shape pass on."""
    known = set(inspect.signature(function).parameters)
    for rest, further in (('line', Scalp.line), ('shape', strands), ('more', hair_styles.long)):
        if rest in known:
            known |= set(inspect.signature(further).parameters)
    return {key: value for key, value in options.items() if key in known}


def grow(source, body, ref, tailor, style, worn=None, **options):
    """The pieces, and for every point of the body how far inside the hairline it is.
    options: of the close-up in hair_styles.py, of the shell or of the hairline.
    worn: soft headwear from headwear.py, the hair then only shows below its edge."""
    if style is None:
        return [], None
    s = Scalp(source, body, ref)
    soft = headwear.WORN[worn](s) if worn else []
    shell, own = SHELLS[style]
    near = hair_styles.STYLES[style]
    # Heights and lengths of the two levels are measured in other ways.
    shared = {key: value for key, value in options.items() if key not in ('top', 'side', 'end', 'size', 'quiff', 'height')}
    pieces = shell(s, *([tailor] if 'tailor' in inspect.signature(shell).parameters else []), **{**own, **taken(shell, shared)})
    for piece in pieces:
        if piece.finish == FINISH:
            # From afar the outline of the hair says more than folds in the cloth.
            piece.levels, piece.detail = FAR, piece.detail * 1.4
    return pieces + soft + hair_styles.close(s, tailor, style, **taken(near, options)), s.field


def pictures(canvas, dark):
    """The cells of HAIR: combed hair for shells, and cards of loose strands."""
    import atlas
    import paint
    if canvas.wants(atlas.HAIR):
        image = paint.locks(atlas.HAIR)
        # As dark as the cards, with dark roots and light tips, or hair would
        # change its colour on the way from the close-up to the shell.
        canvas.put(atlas.HAIR, image * np.linspace(.66, .99, len(image))[:, None, None])
    if canvas.wants(atlas.CARDS):
        tone, cover = hair_art.picture()
        canvas.put(atlas.CARDS, tone, cover=cover)
