"""Paint public/art/canopy.webp, the twig atlas every tree crown samples.

usage: python3 -I tools/art/canopy.py <folder with the unpacked leaf sets> <out.webp> [preview.png] [columns]

With columns, such as 23, only these are painted again. The others come from the preview.

The leaf scans are ambientCG LeafSet002, 010, 014, 024, 027 and 030 (CC0), at
2K-JPG, one folder each. The fan-shaped leaves are drawn here. Six rows hold six
species. Columns 0 and 1 are single twigs, 2 is a whole branchlet and 3 a bough.
Every column covers a real width in metres, and a leaf is drawn at its true size
in it. So the coarse crowns of flora-mesh.js show more leaves and not larger ones.
"""
import sys
import numpy as np
import scipy.ndimage as nd
from PIL import Image, ImageDraw, ImageFilter

CELL, SUPER = 512, 2
S = CELL * SUPER
LUMA = np.array([.29, .58, .13])


def cutouts(root, name, turn=0):
    """Split a scan into single leaves, stem down."""
    base = f'{root}/{name}/{name}_2K-JPG_'
    rgb = Image.open(base + 'Color.jpg').convert('RGB')
    mask = Image.open(base + 'Opacity.jpg').convert('L')
    label, count = nd.label(np.asarray(mask) > 128)
    leaves = []
    for i, box in enumerate(nd.find_objects(label)):
        if (label[box] == i + 1).sum() < 4000:
            continue
        area = (box[1].start, box[0].start, box[1].stop, box[0].stop)
        leaf = rgb.crop(area)
        leaf.putalpha(mask.crop(area))
        leaves.append(leaf.rotate(turn, expand=True))
    return leaves


def fan(rng):
    """A ginkgo leaf: a fan with radial veins, a wavy rim and one notch."""
    n = 360
    y, x = np.mgrid[0:n, 0:n].astype(float)
    dx, dy = (x - n / 2) / n, (n * .66 - y) / n
    r, a = np.hypot(dx, dy), np.arctan2(dx, dy)
    spread = rng.uniform(.98, 1.22)
    rim = .54 + .022 * np.sin(a * 9 + rng.uniform(0, 6)) + .012 * np.sin(a * 23)
    rim -= .2 * np.exp(-((a - rng.uniform(-.1, .1)) / .055) ** 2)
    rim *= 1 - .16 * (np.abs(a) / spread) ** 4
    blade = (r < rim) & (np.abs(a) < spread * (1 - .25 * np.exp(-r * 9)))
    stem = (np.abs(dx + .03 * dy) < .011) & (dy < .03) & (dy > -.33)
    vein = .5 + .5 * np.sin(a * 74)
    tone = .74 + .17 * vein + .2 * r
    gold = np.clip((r / .54) ** 3 * rng.uniform(.2, 1.1), 0, 1)[..., None]
    rgb = (np.array([.47, .60, .22]) * (1 - gold) + np.array([.80, .70, .22]) * gold) * tone[..., None]
    out = np.dstack([np.clip(rgb, 0, 1), (blade | stem).astype(float)])
    return Image.fromarray((out * 255).astype(np.uint8), 'RGBA')


def recolour(leaf, target, amount, keep=.34):
    """Move a scan toward a species colour and keep its veins and blemishes."""
    a = np.asarray(leaf).astype(float) / 255
    solid = a[..., 3] > .8
    lum = a[..., :3] @ LUMA
    shade = lum / max(.05, lum[solid].mean())
    tint = np.array(target) * (shade[..., None] * .8 + .2)
    a[..., :3] = np.clip(a[..., :3] * (1 - amount) + tint * amount, 0, 1) if amount < 1 else np.clip(
        tint * (1 - keep) + a[..., :3] * keep, 0, 1)
    return Image.fromarray((a * 255).astype(np.uint8), 'RGBA')


class Sprite:
    def __init__(self, size=S):
        self.size = size
        self.rgb = np.zeros((size, size, 3))
        self.a = np.zeros((size, size))

    def paste(self, image, x, y, bright, shadow=.42, tone=1.):
        """Lay one leaf over the others and darken what it covers."""
        w, h = image.size
        x0, y0 = int(x - w / 2), int(y - h / 2)
        cx0, cy0, cx1, cy1 = max(0, x0), max(0, y0), min(self.size, x0 + w), min(self.size, y0 + h)
        if cx1 <= cx0 or cy1 <= cy0:
            return
        src = np.asarray(image).astype(float)[cy0 - y0:cy1 - y0, cx0 - x0:cx1 - x0] / 255
        view = np.s_[cy0:cy1, cx0:cx1]
        blur = min(7, 2 + w * .04)
        soft = nd.gaussian_filter(np.pad(src[..., 3], 8), blur)[4:-12, 8:-8]
        self.rgb[view] *= 1 - shadow * soft[..., None]
        k = src[..., 3:4]
        self.rgb[view] = self.rgb[view] * (1 - k) + np.clip(src[..., :3] * bright * tone, 0, 1) * k
        self.a[view] = self.a[view] * (1 - k[..., 0]) + k[..., 0]

    def stem(self, points, width, colour):
        layer = Image.new('L', (self.size, self.size))
        draw = ImageDraw.Draw(layer)
        for i in range(len(points) - 1):
            t = i / max(1, len(points) - 1)
            draw.line([tuple(points[i]), tuple(points[i + 1])], 255, max(2, int(width * (1 - .62 * t))))
        k = np.asarray(layer.filter(ImageFilter.GaussianBlur(.8))).astype(float)[..., None] / 255
        self.rgb = self.rgb * (1 - k) + np.array(colour) * k
        self.a = np.maximum(self.a, k[..., 0])


def posed(leaf, length, squash, angle):
    """Scale to a length, narrow for a leaf seen from the side, then turn about its stem."""
    w, h = leaf.size
    k = length / h
    small = leaf.resize((max(3, int(w * k * squash)), max(3, int(h * k))), Image.LANCZOS)
    return small.rotate(-np.degrees(angle), expand=True, resample=Image.BICUBIC)


def hue(rng):
    """No two leaves of a twig have the same green."""
    warm = rng.normal(0, .07)
    return np.array([1 + warm * 1.3, 1 + warm * .25, 1 - warm * .8])


def shrunk(leaves, height):
    """The scans at no more than the size they are needed in: every leaf is scaled once more later."""
    out = []
    for leaf in leaves:
        k = height / leaf.height
        out.append(leaf if k >= 1 else leaf.resize((max(2, int(leaf.width * k)), int(height)), Image.LANCZOS))
    return out


def curve(start, angle, length, bend, n=14):
    pts, x, y = [np.array(start, float)], *start
    for i in range(n):
        a = angle + bend * (i / n)
        x, y = x + np.sin(a) * length / n, y - np.cos(a) * length / n
        pts.append(np.array([x, y]))
    return pts


def twig(leaves, rng, size, shoots, step, splay, bark, full=1.):
    """One main stem with side shoots. Leaves sit at nodes and overlap from back to front."""
    out = Sprite()
    leaves = shrunk(leaves, size * 1.3)
    stems = [(curve((S * .5, S * .985), rng.uniform(-.09, .09), S * .80, rng.uniform(-.3, .3)), S * .017)]
    for i in range(shoots):
        t = .10 + .72 * (i + rng.uniform(.1, .7)) / shoots
        node = stems[0][0][int(t * 14)]
        side = 1 if i % 2 else -1
        reach = S * (.50 - .27 * t) * rng.uniform(.9, 1.1)
        stems.append((curve(node, side * rng.uniform(.78, 1.24), reach, -side * rng.uniform(.1, .5)), S * .009))
    placed = []
    for pts, width in stems:
        total = sum(np.linalg.norm(pts[i + 1] - pts[i]) for i in range(len(pts) - 1))
        count = max(2, int(total / (size * step)))
        for i in range(count + 1):
            u = (i + rng.uniform(-.2, .2)) / count
            if width > S * .012 and u < .12:
                continue
            u = min(1, max(.04, u))
            k = min(len(pts) - 2, int(u * (len(pts) - 1)))
            d = pts[k + 1] - pts[k]
            heading = np.arctan2(d[0], -d[1])
            end = i == count
            for side in ([0] if end else [-1, 1]):
                if not end and rng.random() > full:
                    continue
                a = heading + side * rng.uniform(*splay) + rng.uniform(-.16, .16)
                length = size * rng.uniform(.74, 1.12) * (1.06 if end else 1)
                placed.append((rng.random(), pts[k], a, length))
    placed.sort(key=lambda p: p[0])
    for pts, width in stems:
        out.stem(pts, width, bark)
    for depth, at, a, length in placed:
        leaf = posed(leaves[rng.integers(len(leaves))], length, rng.uniform(.56, 1), a)
        x, y = at[0] + np.sin(a) * length * .5, at[1] - np.cos(a) * length * .5
        out.paste(leaf, x, y, (.62 + .50 * depth) * rng.uniform(.88, 1.12), tone=hue(rng))
    return out


def bough(rgb, a, rng, share):
    """A bough is a dozen finished branchlets, smaller by `share`, that fan out from its foot."""
    out = Sprite(CELL)
    sprig = Image.fromarray((np.dstack([rgb, a]) * 255 + .5).astype(np.uint8), 'RGBA')
    side = int(CELL * share)
    small = sprig.resize((side, side), Image.LANCZOS)
    places = [(x, y) for y in (.76, .50, .26) for x in (.24, .5, .76)] + [(.38, .63), (.62, .63), (.38, .38), (.62, .38)]
    order = rng.permutation(len(places))
    for depth, k in enumerate(order):
        x, y = np.array(places[k]) + rng.normal(0, .035, 2)
        lean = np.degrees(np.arctan2(x - .5, 1.15 - y)) * 1.1 + rng.normal(0, 14)
        leaf = small.transpose(Image.FLIP_LEFT_RIGHT) if rng.random() < .5 else small
        leaf = leaf.rotate(-lean, expand=True, resample=Image.BICUBIC)
        out.paste(leaf, x * CELL, y * CELL, (.62 + .50 * depth / len(places)) * rng.uniform(.9, 1.1), .38, hue(rng))
    return out


def spread(rgb, a):
    """Carry leaf colour into the clear texels so that no mip level fades to black or white."""
    weight, colour = a.copy(), rgb * a[..., None]
    total, sums = weight.copy() * 1.0, colour.copy()
    for sigma in (1.5, 4, 10, 26, 60):
        # Wide blurs are made on a small copy.
        n = 1 if sigma < 9 else 4
        blur = lambda x: nd.zoom(nd.gaussian_filter(x[::n, ::n], sigma / n), n, order=1) if n > 1 else nd.gaussian_filter(x, sigma)
        w = blur(weight)
        c = np.dstack([blur(colour[..., i]) for i in range(3)])
        fill = np.clip(1 - total, 0, 1)
        gain = np.clip(w * 40, 0, 1) * fill
        sums += c / np.maximum(w, 1e-6)[..., None] * gain[..., None]
        total += gain
    return sums / np.maximum(total, 1e-6)[..., None]


def towards(rgb, solid, target):
    """Meet the brightness of the target and half of its hue: all of it would turn stems blue."""
    mean = rgb[solid].mean(0)
    light = (np.array(target) @ LUMA) / (mean @ LUMA)
    return np.clip(rgb * light * (np.array(target) / mean / light) ** .4, 0, 1)


def finish(sprite, target):
    k = Image.fromarray((np.clip(sprite.a, 0, 1) * 255).astype(np.uint8)).resize((CELL, CELL), Image.BOX)
    a = np.asarray(k).astype(float) / 255
    pre = [Image.fromarray((np.clip(sprite.rgb[..., i] * sprite.a, 0, 1) * 65535).astype(np.int32), 'I')
           .convert('F').resize((CELL, CELL), Image.BOX) for i in range(3)]
    rgb = np.dstack([np.asarray(p) for p in pre]) / 65535 / np.maximum(a, 1e-4)[..., None]
    rgb = towards(rgb, a > .7, target)
    edge = np.minimum.reduce(np.meshgrid(*[np.minimum(np.arange(CELL), CELL - 1 - np.arange(CELL))] * 2))
    a = np.clip((a - .5) * 1.25 + .54, 0, 1) * np.clip((edge - 2) / 3, 0, 1)
    return spread(rgb, a), a


def main(root, target, preview=None, columns='0123'):
    rng = np.random.default_rng(1914)
    maple, turned = cutouts(root, 'LeafSet010'), cutouts(root, 'LeafSet027')
    oak = cutouts(root, 'LeafSet030', 90)
    russet = [recolour(a, (.56, .36, .17), 1) for a in oak[::5]]
    green = [recolour(a, (.33, .45, .17), 1, .12) for a in oak]
    sprig = cutouts(root, 'LeafSet002')
    pear, elm = cutouts(root, 'LeafSet024')[:6], cutouts(root, 'LeafSet014')
    fans = [fan(rng) for _ in range(6)]
    brown, grey = (.30, .22, .15), (.36, .31, .25)
    gold = [recolour(turned[i], (.64, .54, .15), 1, .2) for i in (4, 6)]
    # leaves, length of one in metres, width of the three pictures in
    # metres, shoots of twig and branchlet, node spacing, splay, twig colour, mean colour
    rows = [
        (maple * 3 + [turned[4]] * 2 + gold, .150, (.46, .97, 2.05), (3, 12), .46, (.55, 1.25), grey, (.46, .53, .33)),
        (sprig[1:4] + [sprig[5]], .200, (.42, .88, 1.95), (1, 8), .34, (.45, 1.05), brown, (.53, .57, .33)),
        (green * 3 + russet[:2], .125, (.44, .92, 1.90), (4, 14), .36, (.45, 1.15), brown, (.40, .48, .30)),
        (fans, .070, (.36, .76, 1.50), (7, 24), .42, (.35, 1.35), grey, (.55, .56, .32)),
        (pear, .066, (.33, .69, 1.36), (5, 18), .44, (.45, 1.10), brown, (.38, .48, .31)),
        (elm, .085, (.38, .80, 1.70), (4, 16), .42, (.50, 1.10), brown, (.45, .54, .34)),
    ]
    rgb = np.zeros((CELL * len(rows), CELL * 4, 3))
    alpha = np.zeros(rgb.shape[:2])
    if len(columns) < 4:
        old = np.asarray(Image.open(preview).convert('RGBA')).astype(float) / 255
        rgb, alpha = old[..., :3].copy(), old[..., 3].copy()
    for j, (leaves, size, wide, shoots, step, splay, bark, mean) in enumerate(rows):
        mean = np.array(mean)
        near, mid, top = S * size / wide[0], S * size / wide[1], j * CELL
        cells = [
            (lambda: twig(leaves, rng, near, shoots[0], step, splay, bark, .97), mean * 1.04),
            (lambda: twig(leaves, rng, near, shoots[0] + 1, step, splay, bark, .94), mean * .98),
            (lambda: twig(leaves, rng, mid, shoots[1], step, splay, bark, .97), mean * .98),
            (lambda: bough(rgb[top:top + CELL, 2 * CELL:3 * CELL], alpha[top:top + CELL, 2 * CELL:3 * CELL], rng, wide[1] / wide[2]), mean * .98),
        ]
        for i, (paint, tone) in enumerate(cells):
            if str(i) not in columns:
                continue
            c, a = finish(paint(), tone)
            view = np.s_[j * CELL:(j + 1) * CELL, i * CELL:(i + 1) * CELL]
            rgb[view], alpha[view] = c, a
            if preview:
                Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), 'RGBA').save(preview, compress_level=1)
            print(j, i, 'cover', round(float((a > .45).mean()), 3), 'mean alpha', round(float(a.mean()), 3), flush=True)
    out = Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), 'RGBA')
    out.save(target, quality=62, alpha_quality=60, method=6, exact=True)


if __name__ == '__main__':
    main(*sys.argv[1:5])
