"""What civilians wear. Every outfit is a list of pieces from the skin outwards.

Tints: the outer top has the colour `coat`, trousers, skirts and leggings have
`trousers`, shoes have `shoes`. Everything else is painted as it looks.
"""
import numpy as np
import anatomy
import collar
import details
import garments
import gear
import trim
import waist
import wear
from atlas import BAG, LEGS, LIMB, PLAIN, SHOE, SLEEVES, STRAP, TOPS
from piece import AS_PAINTED, COAT, GEAR, KIND, SHOES, TROUSERS
from shoes import ANKLE, LOAFER, LOW_BOOT, OXFORD, PUMP, RUBBER, RUNNER, SNEAKER, bare_feet, shoes


def made_of(pieces, kind):
    for piece in pieces:
        piece.kind = KIND[kind]
    return pieces


def feet(t, kind=OXFORD, cell='leather', sole='rubber', lace='black', material='polished'):
    made = shoes(t, kind, cell=SHOE[cell], sole_cell=PLAIN[sole], lace=PLAIN[lace], material=material)
    # Trousers fall on the shoe itself, not on its laces.
    t.cover([p for p in made if p.name.startswith(('shoe.', 'sole', 'tongue'))])
    return made


def trainers(t, kind=SNEAKER, sole='white', lace='white'):
    return feet(t, kind, 'sneaker', sole, lace, 'leather')


def pumps(t):
    return bare_feet(t, LIMB) + feet(t, PUMP, 'heel', 'dark', material='polished')


def legs(t, kind='jeans', *, belt=None, metal='metal', waistline=True, **more):
    """Trousers with everything that is sewn on them, and a belt if one is asked for."""
    cut = dict(jeans=dict(tube=(.078, .063, .058), long=.055, creases='denim'), slim=dict(tube=(.074, .055, .048), long=.05, creases='denim'),
               chino=dict(tube=(.080, .067, .062), long=.06, creases='chino'), suit=dict(tube=(.080, .070, .067), long=.07, creases='tailored'))[kind]
    cell = LEGS['jeans' if kind == 'slim' else kind]
    made = made_of(t.trousers(cell=cell, **{**cut, **more}), dict(suit='wool', chino='cotton').get(kind, 'denim'))
    out = t.cover(made)
    sewn = details.trousers(t, made, rivets=kind in ('jeans', 'slim'), back_flap=kind in ('suit', 'chino'), button_cell='metal' if kind in ('jeans', 'slim') else 'black')
    if belt:
        sewn += trim.leather_belt(t, legs=made, cell=PLAIN[belt], metal=metal)
    elif waistline:
        # A band with loops, also where nobody wears a belt. Under a closed top
        # it is left out: nobody sees it there, and it could come through.
        band, face = waist.ring(t, 'waistband', made, 1.001, .036, thick=.0022, cell=cell, finish=TROUSERS, detail=1.3, kind=made[0].kind)
        band.chart = np.stack([.10 + .30 * band.chart[:, 0], .60 + .05 * band.chart[:, 1]], 1)
        band.period = 0
        sewn += [band] + waist.loops(face, .036, [.42, 1.35, 2.55, np.pi, 3.73, 4.93, 5.86], cell=cell, finish=TROUSERS, belt=.0025)
    for piece in sewn:
        if piece.name in ('waistband', 'belt'):
            over = piece.copy()
            over.points = over.points + anatomy.unit(over.points * [1, 0, 1]) * .0035
            t.waistband.append(over)
    return out + [p for p in sewn if belt is None or p.name != 'waistbutton']


def leggings(t, hem=.075, cell='knit'):
    return made_of(t.cover(t.trousers(cell=LEGS[cell], hem=hem, ease=.003, tube=(.05, .04, .034), long=.012, tilt=0, crumple=.0004, margin=.0022, creases='tight')), 'nylon')


def carried(t, clothes, bag, cell=None, trim_=None):
    """The bag that belongs to an outfit."""
    if not bag:
        return []
    paint = PLAIN[cell] if cell else BAG
    if bag == 'backpack':
        return garments.backpack(t, clothes, cell=paint)
    if bag == 'messenger':
        return garments.messenger(t, clothes, cell=paint, strap=PLAIN[cell] if cell else None)
    return garments.handbag(t, clothes, cell=paint, trim=trim_ or 'gold')


def suit(t, *, tie=True, bottom=1.07, hem=.80, hang=.14, gap=.12, legs=(.080, .070, .067), inner='white', square=None, bag=None, bag_cell=None, heels=False, buttons='black'):
    out = (pumps(t) if heels else feet(t)) + globals()['legs'](t, 'suit', tube=legs, waistline=False)
    front = trim.shirt_front(t, bottom, cell=PLAIN[inner])
    front.kind = KIND['cotton' if tie else 'satin']
    t.cover([front])
    # A blouse has a plain band: tips would come through the lapels.
    out += [front, trim.shirt_collar(t, gap=gap, finish=AS_PAINTED, cell=PLAIN[inner], leaf=.82, spread=.008) if tie else
            trim.stand_collar(t, gap=.42, height=.036, out=.008, finish=AS_PAINTED, cell=PLAIN[inner])]
    out[-1].kind = front.kind
    if tie:
        out.append(trim.tie(t, bottom - .01, front))
        out[-1].kind = KIND['satin']
        t.cover(out[-1:])
    top = made_of(t.top(cell=TOPS['suit'], sleeve_cell=SLEEVES['suit'], hem=hem, neck=(.030, 0), front=wear.vee(bottom), flare=.05, hang=hang, arm=(.066, .057, .046), creases=('tailored', 'tailored')), 'wool')
    out += t.cover(top) + made_of(trim.lapels(t, bottom, cell=TOPS['suit']), 'wool')
    out += details.tailored(t, top, bottom=bottom, hem=hem, buttons_at=(bottom - .014, bottom - .110) if tie else (bottom - .014,), square=square, button_cell=buttons, flaps=(hem + .145, hem + .096))
    out += details.vent(t, top, hem) + details.shirt_cuffs(t, cell=inner)
    return out + carried(t, top, bag, bag_cell)


def tee(t, *, bag=None, bag_cell=None, watch=True, legs='slim', shoe=SNEAKER, hem=.90):
    out = trainers(t, shoe) + globals()['legs'](t, legs, waistline=False)
    neck = (.018, .012)
    top = made_of(t.top(cell=TOPS['tee'], sleeve_cell=SLEEVES['plain'], hem=hem, sleeve=.60, arm=(.064, .064, .064), sleeve_long=.02, hang=.24, neck=neck, creases=('loose', 'short')), 'cotton')
    out += t.cover(top) + [collar.rib(t, 'neckrib', neck=neck, cell=SLEEVES['plain'])]
    out[-1].kind = KIND['knit']
    return out + (details.watch(t) if watch else []) + carried(t, top, bag, bag_cell)


def hoodie(t, *, leggings=False, bag=None, bag_cell=None, phones=False, shoe=SNEAKER):
    out = trainers(t, shoe) + (globals()['leggings'](t) if leggings else legs(t, 'jeans', waistline=False))
    hem = .87 if leggings else .90
    top = made_of(t.top(cell=TOPS['hoodie'], sleeve_cell=SLEEVES['knit'], hem=hem, hang=.05, ease=.016, long=.07, pull=.012, arm=(.072, .062, .050), cuff=.037, sleeve_long=.10, creases=('loose', 'loose')), 'fleece')
    out += t.cover(top)
    out += details.kangaroo(t, top)
    out += details.cuffs(t, top, start=1.80, end=1.965, thick=.0030, buttons_=False, kind='knit', name='ribcuff')
    out += made_of([trim.hood(t, cell=TOPS['hoodie'])], 'fleece') + trim.strings(t)
    return out + (garments.headphones(t) if phones else []) + carried(t, top, bag, bag_cell)


def shirt(t, *, sleeve=2.0, legs='jeans', buckle='metal', gap=.36, belt='black', cuff=.036, watch=True, bag=None, bag_cell=None, material='polished'):
    """A shirt with a collar, tucked in."""
    out = feet(t, material=material) + globals()['legs'](t, dict(suit='chino').get(legs, legs), belt=belt, metal=buckle)
    long = sleeve > 1
    arm = (.068, .058, .046) if long else (.066, .070, .070)
    top = made_of(t.top(cell=TOPS['shirt'], sleeve_cell=SLEEVES['suit' if long else 'plain'], hem=1.012, sleeve=sleeve, arm=arm, cuff=cuff if long else None, sleeve_long=.07 if long else .02, long=.045,
                        hang=.16, tuck=True, neck=(.014, .006), front=wear.placket, creases=('tucked', 'loose' if long else 'short')), 'cotton')
    out += t.cover(top) + made_of([trim.shirt_collar(t, gap=gap, finish=COAT, cell=TOPS['shirt'])], 'cotton')
    out += details.placket(t, top)
    if long:
        out += details.cuffs(t, top)
    return out + (details.watch(t) if watch and not long else []) + carried(t, top, bag, bag_cell)


def apron(t, *, apron='green', shorts=False):
    """A shirt with rolled sleeves behind the counter."""
    out = feet(t, LOW_BOOT, 'boot', material='leather') + legs(t, 'chino')
    trousers = [p for p in out if p.name.startswith('legs')]
    top = made_of(t.top(cell=TOPS['shirt'], sleeve_cell=SLEEVES['plain'], hem=1.012, sleeve=1.32, arm=(.068, .060, .056), sleeve_long=.06, long=.045, hang=.16, tuck=True, neck=(.014, .006),
                        front=wear.placket, creases=('tucked', 'loose')), 'cotton')
    out += t.cover(top) + made_of([trim.shirt_collar(t, gap=.30, finish=COAT, cell=TOPS['shirt'])], 'cotton') + details.placket(t, top, low=1.18, pocket=False)
    out += details.cuffs(t, top, start=1.22, end=1.335, thick=.0055, buttons_=False, name='rolled')
    under = trousers + top[:1]
    style = dict(cell=PLAIN[apron], finish=AS_PAINTED, kind='canvas')
    skirt = garments.wrap(t, 'apron', under, np.linspace(1.085, .56, 15), angles=(-1.75, 1.75), lift=.010, flare=.020, waves=(5, .010), columns=40, **style)
    S = details.surface.trunk(t, top)
    bib = np.array([[(.5 + (.088 + .052 * k ** 2) * u, 1.315 - .235 * k) for u in np.linspace(-1, 1, 9)] for k in np.linspace(0, 1, 8)])
    out += [skirt, details.applied('bib', S, bib, thick=.0055, levels=(0, 1, 2, 3), **style)]
    t.cover([skirt])
    pocket = np.array([[(.5 + .070 * u, y) for u in np.linspace(-1, 1, 7)] for y in (.93, .915, .80, .775)])
    A = details.surface.Surface([skirt], t.around_trunk, lambda p: p[:, 1], 1.02)
    out.append(details.applied('apronpocket', A, pocket, thick=.0035, levels=(0,), **style))
    for side in (-1, 1):
        # The band around the neck and the one that is tied behind.
        path, n, w = details.surface.line(S, [(.5 + side * .084, 1.312), (.5 + side * .072, 1.375), (.5 + side * .072, 1.425)], 8, .003)
        out.append(garments.padded(f'neckband{side}', path, n, np.full(8, .020), np.full(8, .0025), w, levels=(0, 1), **style))
    band, face = waist.ring(t, 'apronband', under, 1.075, .026, thick=.009, sink=-.004, levels=(0, 1), **style)
    return out + [band] + details.watch(t)


def polo(t, *, shorts=False, watch=True, bag=None, bag_cell=None, belt='brown'):
    out = trainers(t) if shorts else feet(t, LOAFER, material='suede')
    out += legs(t, 'chino', belt=belt, **(dict(hem=.50, tube=(.088, .090, .090), long=.03) if shorts else {}))
    top = made_of(t.top(cell=TOPS['tee'], sleeve_cell=SLEEVES['plain'], hem=1.012, sleeve=.62, arm=(.066, .066, .064), sleeve_long=.02, long=.045, hang=.18, tuck=True, neck=(.014, .006),
                        front=lambda p: wear.placket(p, 1.36), creases=('tucked', 'short')), 'knit')
    out += t.cover(top) + made_of([collar.polo(t, gap=.30, cell=SLEEVES['plain'])], 'knit')
    out += details.placket(t, top, high=1.366, low=1.250, heights=(1.340, 1.285), pocket=False)
    out += details.cuffs(t, top, start=.52, end=.605, thick=.0020, buttons_=False, name='polocuff', kind='knit')
    return out + (details.watch(t) if watch else []) + carried(t, top, bag, bag_cell)


def waistcoat(t, *, inner='white', watch=True, bag=None, bag_cell=None):
    """A shirt with a tie and a waistcoat over it. The waistcoat has the tint."""
    out = feet(t) + legs(t, 'suit', waistline=False)
    shirt_ = made_of(t.top(name='under', cell=PLAIN[inner], hem=1.012, finish=AS_PAINTED, arm=(.068, .058, .046), cuff=.036, sleeve_long=.07, long=.02, hang=.16, neck=(.014, .004), creases=(None, 'loose')), 'cotton')
    shirt_[1].cell = PLAIN[inner]
    out += t.cover(shirt_) + made_of([trim.shirt_collar(t, gap=.12, finish=AS_PAINTED, cell=PLAIN[inner], leaf=.9, spread=.008)], 'cotton')
    out.append(trim.tie(t, 1.12, shirt_[0]))
    out[-1].kind = KIND['satin']
    t.cover(out[-1:])
    out += details.cuffs(t, shirt_)
    vest = made_of(t.top(cell=TOPS['suit'], hem=.945, sleeve=.10, neck=(.034, .0), front=wear.vee(1.19, half=.058), arm=(.060, .056, .05), arm_ease=.002, hang=.30, ease=.006, long=.0, crumple=.0006, creases=('tailored', None)), 'wool')
    out += t.cover(vest)
    S, body = details.surface.trunk(t, vest), vest[0]
    y = np.linspace(1.195, .955, 7)
    out.append(details.patch('front', S, np.stack([np.stack([np.full(7, .497) + k * .030, y], 1) for k in (0, .5, 1)], 1), body, thick=.0020))
    out += details.buttons(S, .506, (1.175, 1.125, 1.075, 1.025, .980), radius=.0064, cell='black', lift=.0020)
    for side in (-1, 1):
        for y_, wide in ((1.055, .080), (1.215, .060)) if side > 0 else ((1.055, .080),):
            a = .5 + side * .085
            out.append(details.patch(f'welt{side}{y_}', S, details.quad([(a, y_), (a + side * wide, y_ + .010), (a + side * wide, y_ - .006), (a, y_ - .016)], 4, 2), body, thick=.0022))
    return out + carried(t, vest, bag, bag_cell)


def knitwear(t, *, legs='chino', watch=False, bag=None, bag_cell=None, collared=True, scarf=None):
    """A jumper with cables over a shirt."""
    out = feet(t, LOW_BOOT, 'boot', material='suede') + globals()['legs'](t, legs, waistline=False)
    neck = (.022, .010)
    if collared:
        inner = trim.under(t, hem=1.20, neck=(.012, .0))
        inner.kind = KIND['cotton']
        t.cover([inner])
        t.lay(inner)
        out += [inner] + made_of([trim.shirt_collar(t, gap=.16, finish=AS_PAINTED, cell=PLAIN['white'], leaf=.9, spread=.010)], 'cotton')
    top = made_of(t.top(cell=TOPS['knit'], sleeve_cell=SLEEVES['knit'], hem=.895, hang=.10, ease=.013, long=.05, pull=.008, arm=(.070, .061, .050), cuff=.038, sleeve_long=.09, neck=neck, creases=('loose', 'loose')), 'knit')
    out += t.cover(top) + made_of([collar.rib(t, 'neckrib', neck=neck, high=.022, thick=.0050, cell=SLEEVES['knit'])], 'knit')
    out += details.cuffs(t, top, start=1.78, end=1.965, thick=.0036, buttons_=False, name='ribcuff')
    if scarf:
        out += made_of(trim.scarf(t, cell=PLAIN[scarf]), 'wool')
    return out + carried(t, top, bag, bag_cell)


def cardigan(t, *, inner='cream', bag=None, bag_cell=None, pumps_=True, chain=True):
    out = (pumps(t) if pumps_ else trainers(t)) + leggings(t, .085)
    below = trim.under(t, hem=.93, neck=(.024, .020), cell=PLAIN[inner])
    below.kind = KIND['cotton']
    t.cover([below])
    top = made_of(t.top(cell=TOPS['knit'], sleeve_cell=SLEEVES['knit'], hem=.66, front=wear.apart(.055, .060), neck=(.026, 0), hang=.12, ease=.014, long=.04, arm=(.070, .060, .050), sleeve_long=.09, flare=.06, creases=('heavy', 'loose')), 'knit')
    out += [below] + t.cover(top)
    S = details.surface.trunk(t, top)
    # The band along both edges carries the buttons.
    for side in (-1, 1):
        turn = lambda y: .5 + side * np.interp(y, [.7, 1.1, 1.45], [.0092 * 6.6, .062, .066])
        y = np.linspace(1.42, .67, 16)
        out.append(garments.padded(f'band{side}', *(lambda p, n, w: (p, n, np.full(16, .036), np.full(16, .0045), w))(*S.at(turn(y) + side * .012, y, .0005)), cell=SLEEVES['knit'], finish=COAT, kind='knit', levels=(0, 1)))
        rows = details.quad([(.5 + side * .10, .925), (.5 + side * .205, .930), (.5 + side * .205, .800), (.5 + side * .10, .795)], 6, 5)
        out.append(details.patch(f'pocket{side}', S, rows, top[0], thick=.0040))
        out.append(details.patch(f'pocketedge{side}', S, rows[:2], top[0], thick=.0060))
    out += details.cuffs(t, top, start=1.80, end=1.965, thick=.0034, buttons_=False, name='ribcuff')
    return out + (details.necklace(t) if chain else []) + carried(t, top, bag, bag_cell)


def bomber(t, *, bag=None, bag_cell=None, inner='white', legs='chino', kind='nylon'):
    out = feet(t, ANKLE, 'boot', material='suede') + globals()['legs'](t, legs, tube=(.080, .066, .060))
    below = trim.under(t, hem=.985, cell=PLAIN[inner])
    below.kind = KIND['cotton']
    t.cover([below])
    top = made_of(t.top(cell=TOPS['jacket'], sleeve_cell=SLEEVES['plain'], hem=.93, front=wear.apart(.030, .050), hang=.06, ease=.017, long=.05, pull=.016, arm=(.076, .066, .054), cuff=.039, sleeve_long=.09,
                        creases=('loose', 'loose')), kind)
    out += [below] + t.cover(top)
    out += made_of([trim.stand_collar(t, gap=.62, height=.036, cell=SLEEVES['knit'])], 'knit')
    out += details.cuffs(t, top, start=1.80, end=1.965, thick=.0030, cell=SLEEVES['knit'], buttons_=False, kind='knit', name='ribcuff')
    S = details.surface.trunk(t, top)
    for side in (-1, 1):
        # Teeth along both edges, slanted pockets with a zip.
        y = np.linspace(1.425, .945, 10)
        x = np.interp(y, [.7, 1.1, 1.45], [.0345, .030, .050])
        turn = .5 + side * (np.arcsin(np.clip(x / .135, -1, 1)) / (2 * np.pi) + .004)
        out.append(details.strip(f'edgezip{side}', S, np.stack([turn, y], 1), .008, count=16, thick=.0035, cell=PLAIN['metal'], finish=GEAR, kind='metal', levels=(0,)))
        a, b = (.5 + side * .118, 1.095), (.5 + side * .168, .995)
        out.append(details.patch(f'slit{side}', S, details.quad([(a[0], a[1]), (a[0] + side * .014, a[1] + .004), (b[0] + side * .014, b[1] + .004), (b[0], b[1])], 2, 5), top[0], thick=.0040))
        out.append(details.strip(f'slitzip{side}', S, [(a[0] + side * .006, a[1] - .002), (b[0] + side * .006, b[1] + .004)], .0045, count=6, thick=.0052, cell=PLAIN['metal'], finish=GEAR, kind='metal', levels=(0,)))
    return out + carried(t, top, bag, bag_cell)


def leather(t, **more):
    """A biker jacket with a zip that runs to one side."""
    out = feet(t, LOW_BOOT, 'boot', material='leather') + legs(t, 'slim', belt='black')
    below = trim.under(t, hem=.985, cell=PLAIN['dark'])
    below.kind = KIND['cotton']
    t.cover([below])
    bottom = 1.16
    top = made_of(t.top(cell=TOPS['jacket'], sleeve_cell=SLEEVES['plain'], hem=.945, neck=(.030, 0), front=wear.vee(bottom, half=.070), hang=.08, ease=.012, long=.04, pull=.010, arm=(.070, .060, .049), sleeve_long=.09, creases=('loose', 'loose')), 'leather')
    out += [below] + t.cover(top) + made_of(trim.lapels(t, bottom, half=.070, width=.092, cell=TOPS['jacket']), 'leather')
    S, body = details.surface.trunk(t, top), top[0]
    out.append(details.strip('zip', S, [(.500, bottom - .01), (.512, 1.05), (.520, .955)], .010, count=10, thick=.0034, cell=PLAIN['metal'], finish=GEAR, kind='metal', levels=(0,)))
    for side in (-1, 1):
        a, b = (.5 + side * .100, 1.085), (.5 + side * .178, 1.030)
        out.append(details.strip(f'pocketzip{side}', S, [a, b], .010, count=6, thick=.0032, cell=PLAIN['metal'], finish=GEAR, kind='metal', levels=(0,)))
    band, face = waist.ring(t, 'jacketbelt', top[:1], .965, .036, thick=.0040, cell=TOPS['jacket'], finish=COAT, kind='leather', detail=1.4)
    band.chart = np.stack([.06 + .1 * band.chart[:, 0], .40 + .1 * band.chart[:, 1]], 1)
    band.period = 0
    out += [band] + waist.buckle(face, .036, strap=None)
    for side in (-1, 1):
        path, n, w = S.at(np.array([.5 + side * .115] * 4), np.array([1.455, 1.44, 1.42, 1.40]), .003)
    return out


def denim(t, *, inner='white', bag=None, bag_cell=None):
    """A denim jacket worn open."""
    out = feet(t, LOW_BOOT, 'boot', material='suede') + legs(t, 'slim')
    below = trim.under(t, hem=.96, cell=PLAIN[inner])
    below.kind = KIND['cotton']
    t.cover([below])
    top = made_of(t.top(cell=TOPS['denim'], sleeve_cell=SLEEVES['plain'], hem=.955, front=wear.apart(.045, .052), hang=.10, ease=.013, long=.05, arm=(.070, .061, .050), cuff=.038, sleeve_long=.09, neck=(.018, 0), creases=('loose', 'loose')), 'denim')
    out += [below] + t.cover(top) + made_of([trim.shirt_collar(t, gap=.52, finish=COAT, cell=TOPS['denim'], leaf=1.15, spread=.016, out=.010)], 'denim')
    S, body = details.surface.trunk(t, top), top[0]
    for side in (-1, 1):
        y = np.linspace(1.40, .965, 9)
        x = np.interp(y, [.7, 1.1, 1.45], [.05, .045, .052])
        turn = .5 + side * np.arcsin(np.clip(x / .135, -1, 1)) / (2 * np.pi)
        rows = np.stack([np.stack([turn + side * k * .030, y], 1) for k in (.05, .5, 1)], 1)
        out.append(details.patch(f'front{side}', S, rows, body, thick=.0024))
        if side > 0:
            out += [details.button(f'stud{k}', S, np.interp(h, y[::-1], turn[::-1]) + .013, h, radius=.0080, thick=.0036, lift=.0022, cell=PLAIN['metal'], finish=GEAR, kind='metal', levels=(0,), exact=True) for k, h in enumerate((1.375, 1.29, 1.205, 1.12, 1.035, .975))]
        out += details.chest_pocket(S, body, side, f'pocket{side}', top=1.275, wide=(.098, .182), deep=.115, flapped=True, cell='metal')
    out += details.cuffs(t, top, button_cell='metal')
    return out + carried(t, top, bag, bag_cell)


def coat(t, *, bottom=1.12, hem=.50, scarf='red', bag=None, bag_cell=None, belted=True):
    out = feet(t, ANKLE, 'boot') + legs(t, 'suit', waistline=False, tube=(.078, .064, .060))
    below = trim.under(t, hem=1.0, neck=(.016, 0), cell=PLAIN['cream'])
    t.cover([below])
    out.append(below)
    top = made_of(t.top(cell=TOPS['coat'], sleeve_cell=SLEEVES['suit'], hem=hem, neck=(.030, 0), front=wear.vee(bottom, half=.066), flare=.14, wave=(5, .020), hang=.18, ease=.016, arm=(.074, .066, .056), crumple=.001, long=.004, creases=('heavy', 'heavy')), 'wool')
    out += t.cover(top) + made_of(trim.lapels(t, bottom, half=.066, width=.088, cell=TOPS['coat']), 'wool')
    S = details.surface.trunk(t, top)
    y = np.linspace(bottom - .01, hem + .006, 14)
    out.append(details.patch('front', S, np.stack([np.stack([np.full(14, .492) + k * .038, y], 1) for k in (0, .5, 1)], 1), top[0], thick=.0032))
    for k, h in enumerate((1.095, .955, .835)):
        for side in (-1, 1):
            out.append(details.button(f'button{k}{side}', S, .512 + side * .040, h, radius=.0125, thick=.0045, lift=.0030 if side > 0 else .0005, cell=PLAIN['dark'], finish=AS_PAINTED, kind='plastic', levels=(0,), exact=True, sides=10))
    for side in (-1, 1):
        out += details.flap(f'flap{side}', S, top[0], side, .105, .215, .920, .862, thick=.0034)
    if belted:
        band, face = waist.ring(t, 'coatbelt', top[:1], 1.052, .046, thick=.0055, cell=TOPS['coat'], finish=COAT, kind='wool', detail=1.4)
        band.chart = np.stack([.04 + .12 * band.chart[:, 0], .30 + .06 * band.chart[:, 1]], 1)
        band.period = 0
        out += [band] + waist.buckle(face, .046, metal='brown', wide=.050, strap=PLAIN['brown'] if False else None)
        t.cover([band])
    out += details.vent(t, top, hem, high=.24)
    if scarf:
        out += made_of(trim.scarf(t, cell=PLAIN[scarf]), 'wool')
    return out + carried(t, top, bag, bag_cell)


def dress(t, *, bag=None, bag_cell=None, belt='brown', chain=True, hem=.50):
    out = pumps(t) + t.cover(t.trousers(cell=LEGS['knit'], hem=.62, ease=.002, tube=(.05, .04, .04), long=.0, crumple=0., margin=.002))
    top = made_of(t.top(name='dress', cell=TOPS['dress'], sleeve_cell=SLEEVES['plain'], hem=hem, sleeve=.45, arm=(.062, .066, .068), sleeve_long=.02, hang=.50, ease=.006, flare=.36, wave=(8, .085), long=.0, neck=(.026, .038), crumple=.001,
                        creases=('tailored', 'short')), 'cotton')
    out += t.cover(top)
    if belt:
        band, face = waist.ring(t, 'belt', top[:1], 1.062, .026, thick=.0030, cell=PLAIN[belt], finish=GEAR, kind='leather', detail=1.5)
        out += [band] + waist.buckle(face, .026, metal='gold', wide=.030, strap=PLAIN[belt])
    return out + (details.necklace(t) if chain else []) + carried(t, top, bag, bag_cell)


def skirt(t, *, bag='handbag', bag_cell='brown', hem=.56, bow=True, sheer=True):
    """A blouse with a bow, tucked into a narrow skirt."""
    out = pumps(t)
    hips = [garments.wrap(t, 'legs', [_skin(t)], np.linspace(1.035, hem, 22), lift=.0065, flare=.006, waves=(5, .003), cell=LEGS['knit'], kind='wool', columns=72)]
    out += t.cover(hips)
    top = made_of(t.top(cell=TOPS['shirt'], sleeve_cell=SLEEVES['suit'], hem=1.022, arm=(.068, .058, .047), cuff=.036, sleeve_long=.08, long=.045, hang=.20, tuck=True, neck=(.012, .004), creases=('tucked', 'loose')), 'satin')
    out += t.cover(top) + details.placket(t, top, high=1.40, pocket=False) + details.cuffs(t, top)
    band, face = waist.ring(t, 'waistband', hips, 1.018, .032, thick=.0026, cell=LEGS['knit'], finish=TROUSERS, kind='wool', detail=1.4)
    band.period, band.chart = 0, np.stack([.1 + .3 * band.chart[:, 0], .6 + .05 * band.chart[:, 1]], 1)
    out += [band] + made_of([trim.stand_collar(t, gap=.05, height=.030, out=.007, cell=TOPS['shirt'])], 'satin')
    if bow:
        out += made_of(ribbon_bow(t, top), 'satin')
    return out + carried(t, top, bag, bag_cell)


def _skin(t):
    """The bare trunk and legs as one piece, to span a skirt over them."""
    from piece import Piece
    body = t.body
    w = body.weights
    tris = t.skin[(w[t.skin][:, :, 5:11].sum(2) < .2).all(1)]
    return Piece('bare', body.points, tris, np.zeros((len(body.points), 2)), w).compact()


def ribbon_bow(t, top):
    S = details.surface.trunk(t, top)
    out = []
    middle, n, w = S.at(.5, 1.415, .012)
    for side in (-1, 1):
        loop = middle + np.array([[0, 0, 0], [.018, .012, .006], [.042, .010, .006], [.046, -.006, .008], [.022, -.008, .012], [0, 0, .006]]) * [side, 1, 1]
        out.append(garments.padded(f'bow{side}', garments.bezier(loop, 12), np.tile([0, .3, 1.], (12, 1)) + np.outer(np.sin(np.linspace(0, np.pi, 12)), [0, 1., 0]), np.full(12, .026), np.full(12, .003), np.tile(w, (12, 1)), cell=TOPS['shirt'], finish=COAT, levels=(0, 1)))
        path, m, v = details.surface.line(S, [(.5 + side * .004, 1.405), (.5 + side * .018, 1.33), (.5 + side * .026, 1.225 + side * .012)], 8, .004)
        out.append(garments.padded(f'bowend{side}', path, m, np.linspace(.018, .040, 8), np.full(8, .0025), v, cell=TOPS['shirt'], finish=COAT, levels=(0, 1)))
    out.append(garments.block('bowknot', middle + n * .008, np.eye(3), [.010, .012, .008], w, edge=.006, cell=TOPS['shirt'], finish=COAT, levels=(0, 1)))
    for p in out:
        p.chart = np.stack([.06 + .1 * p.chart[:, 0], .40 + .15 * p.chart[:, 1]], 1)
    return out


def puffer(t, *, legs='jeans', bag=None, bag_cell=None, scarf=None, hem=.86):
    out = feet(t, LOW_BOOT, 'boot', material='suede') + globals()['legs'](t, legs, waistline=False)
    top = made_of(t.top(cell=TOPS['puffer'], sleeve_cell=SLEEVES['puffer'], hem=hem, hang=.04, ease=.018, long=.0, crumple=.0005, pull=.010, arm=(.078, .070, .060), cuff=.040, sleeve_long=.0, margin=.010, after=garments.chambers()), 'nylon')
    out += t.cover(top)
    out += details.zipper(t, top, high=1.415, low=hem + .02, wide=.022, tape='black')
    tall = made_of([trim.stand_collar(t, gap=.10, height=.058, out=.018, lean=.010, thick=.016, cell=TOPS['puffer'])], 'nylon')
    out += tall
    S = details.surface.trunk(t, top)
    for side in (-1, 1):
        a, b = (.5 + side * .122, 1.080), (.5 + side * .160, .960)
        out.append(details.strip(f'slitzip{side}', S, [a, b], .011, count=9, thick=.0040, lift=.002, cell=PLAIN['black'], finish=AS_PAINTED, kind='tape', levels=(0,)))
    out += details.cuffs(t, top, start=1.86, end=1.97, thick=.0030, buttons_=False, name='ribcuff', kind='knit')
    if scarf:
        out += made_of(trim.scarf(t, cell=PLAIN[scarf]), 'wool')
    return out + carried(t, top, bag, bag_cell)


def raincoat(t, *, boots=True, bag=None, bag_cell=None, hem=.60, legs='jeans'):
    if boots:
        out = globals()['legs'](t, 'slim', hem=.215, tube=(.074, .055, .048))
        out = feet(t, RUBBER, 'boot', material='rubber') + out
    else:
        out = feet(t, LOW_BOOT, 'boot') + globals()['legs'](t, legs)
    top = made_of(t.top(cell=TOPS['coat'], sleeve_cell=SLEEVES['plain'], hem=hem, hang=.06, ease=.020, long=.02, flare=.10, wave=(5, .012), arm=(.080, .070, .060), sleeve_long=.06, creases=('heavy', 'heavy')), 'rubber')
    out += t.cover(top)
    S = details.surface.trunk(t, top)
    y = np.linspace(1.43, hem + .006, 16)
    out.append(details.patch('front', S, np.stack([np.stack([np.full(16, .484) + k * .040, y], 1) for k in (0, .5, 1)], 1), top[0], thick=.0040))
    out += details.buttons(S, .504, (1.40, 1.27, 1.14, 1.01, .88, .75), radius=.0075, cell='metal', kind='metal', lift=.0040, finish=GEAR)
    for side in (-1, 1):
        out += details.flap(f'flap{side}', S, top[0], side, .095, .215, .960, .895, thick=.0036)
        out.append(details.button(f'snap{side}', S, .5 + side * .155, .912, radius=.0060, thick=.0030, lift=.0036, cell=PLAIN['metal'], finish=GEAR, kind='metal', levels=(0,), exact=True))
    out += made_of([trim.hood(t, cell=TOPS['coat'], size=1.15)], 'rubber') + trim.strings(t, length=.10)
    out += details.cuffs(t, top, start=1.84, end=1.985, thick=.0028, name='strapcuff', button_cell='metal')
    return out + carried(t, top, bag, bag_cell)


def worker(t, *, vest='orange', knees=True):
    """A work jacket below a vest that shines in the light."""
    out = feet(t, LOW_BOOT, 'boot', sole='tan', lace='tan', material='leather')
    trousers = made_of(t.trousers(cell=LEGS['cargo'], tube=(.088, .078, .074), long=.08, creases='wide'), 'canvas')
    t.cover(trousers)
    out += details.trousers(t, trousers, back_flap=False) + gear.bands(trousers, gear.level(.34, .05, ''))
    top = made_of(t.top(cell=TOPS['jacket'], sleeve_cell=SLEEVES['plain'], hem=.90, hang=.08, ease=.012, long=.04, arm=(.074, .064, .053), cuff=.038, sleeve_long=.08, neck=(.014, 0), creases=('loose', 'loose')), 'canvas')
    out += t.cover(top) + made_of([trim.shirt_collar(t, gap=.20, finish=COAT, cell=TOPS['jacket'], leaf=1.1, spread=.014, out=.010)], 'canvas')
    out += details.cuffs(t, top)
    over = made_of(t.top(name='vest', cell=PLAIN[vest], finish=AS_PAINTED, hem=.875, sleeve=.10, neck=(.036, .06), hang=.05, ease=.016, long=.0, crumple=.001, arm=(.088, .07, .06), arm_ease=.014, margin=.012, creases=('heavy', None)), 'nylon')
    out += t.cover(over)
    out += gear.bands(over, gear.level(.965, .055, 'vest'), gear.level(1.115, .055, 'vest')) if False else tapes(t, over)
    out += details.zipper(t, over, high=1.30, low=.885, metal='black')
    return out


def tapes(t, over):
    """Reflective bands around the vest and over both shoulders."""
    S = details.surface.trunk(t, over)
    out = []
    a = np.linspace(0, 1, 49)
    for k, y in enumerate((.955, 1.105)):
        for d, wide, cell in ((0, .050, 'silver'),):
            grid = np.array([S.at(a, np.full(49, y + h), lift)[0] for h, lift in ((wide / 2, -.0005), (wide / 2, .0038), (-wide / 2, .0038), (-wide / 2, -.0005))])
            w = np.array([S.at(a, np.full(49, y))[2]] * 4)
            s, v = np.meshgrid(a * 6 % 1.0001, [0, .02, .98, 1])
            piece = details.sheet(f'tape{k}', grid, w.reshape(-1, 17), chart=np.stack([np.meshgrid(np.linspace(0, 1, 49), v[:, 0])[0], v], -1), cell=PLAIN[cell], finish=GEAR, kind='tape', levels=(0, 1, 2), detail=1.5)
            out.append(details.surface.outward(piece, S, (.5, y)))
    for side in (-1, 1):
        for front in (True, False):
            turn = (.5 + side * .105) if front else side * .105
            y = np.linspace(1.128, 1.415, 9)
            p, n, w = S.at(np.linspace(turn, turn - side * .012 * (1 if front else -1), 9), y, .0030)
            out.append(details.surface.outward(garments.ribbon(f'tape{side}{front}', p, n, .050, .0014, w, cell=PLAIN['silver'], finish=GEAR, kind='tape', levels=(0, 1, 2)), S, (turn, 1.25)))
    return out


def sport(t, *, phones=True, long=False):
    """A sports shirt with shorts over running shoes."""
    out = feet(t, RUNNER, 'sneaker', 'white', 'black', 'mesh')
    if long:
        out += leggings(t)
    out += made_of(t.cover(t.trousers(cell=LEGS['knit'], hem=.60 if not long else .72, tube=(.092, .10, .10), long=.02, ease=.010, creases='wide', fold=.7)), 'nylon')
    neck = (.016, .014)
    top = made_of(t.top(cell=TOPS['tee'], sleeve_cell=SLEEVES['plain'], hem=.895, sleeve=.50, arm=(.064, .064, .064), sleeve_long=.02, hang=.26, neck=neck, creases=('loose', 'short')), 'mesh')
    out += t.cover(top) + [collar.rib(t, 'neckrib', neck=neck, high=.013, cell=SLEEVES['plain'])]
    return out + details.watch(t, strap='black', face='screen', metal='black') + (garments.headphones(t, cell='white') if phones else [])


OUTFITS = dict(suit=suit, tee=tee, hoodie=hoodie, shirt=shirt, bomber=bomber, coat=coat, dress=dress, puffer=puffer, raincoat=raincoat, worker=worker, apron=apron, knitwear=knitwear,
               skirt=skirt, denim=denim, sport=sport, polo=polo, waistcoat=waistcoat, cardigan=cardigan, leather=leather)
HATS = dict(baseball=garments.cap, hardhat=garments.hardhat)
