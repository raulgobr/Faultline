"""Who has which head. Everybody is an adult and nobody is a real person.

A face is written as short steps on the morph targets of MakeHuman, in tenths:
'nose.hump+6' is six tenths of nose/nose-hump-incr, 'chin.width-3' three tenths
of chin/chin-width-decr. Eyes, cheeks and ears move on both sides, never quite
alike. 'look.' takes a movement of the face: a raised brow, half a smile.
"""
import numpy as np

W, A, S = 'caucasian', 'african', 'asian'
GROUPS = dict(nose=('nose', 'nose-'), mouth=('mouth', 'mouth-'), chin=('chin', 'chin-'), head=('head', 'head-'), front=('forehead', 'forehead-'),
              brow=('eyebrows', 'eyebrows-'), neck=('neck', 'neck-'), eye=('eyes', '{}-eye-'), cheek=('cheek', '{}-cheek-'), ear=('ears', '{}-ear-'))
# Names of the two ends of a slider where they are not incr and decr.
ENDS = {'nose.base': 'up down', 'nose.curve': 'convex concave', 'nose.compression': 'uncompress compress', 'nose.nostrils-angle': 'up down', 'nose.point': 'up down',
        'mouth.angles': 'up down', 'mouth.dimples': 'out in', 'mouth.laugh-lines': 'out in', 'mouth.lowerlip-ext': 'up down', 'mouth.lowerlip-middle': 'up down',
        'mouth.upperlip-ext': 'up down', 'mouth.upperlip-middle': 'up down', 'mouth.trans': 'up down', 'nose.trans': 'up down', 'eye.corner1': 'up down', 'eye.corner2': 'up down',
        'eye.epicanthus': 'out in', 'eye.eyefold': 'up down', 'eye.eyefold-angle': 'up down', 'eye.fold': 'convex concave', 'eye.push1': 'out in', 'eye.push2': 'out in',
        'eye.trans': 'out in', 'eye.lift': 'up down', 'cheek.trans': 'up down', 'ear.rot': 'forward backward', 'ear.trans': 'up down', 'front.trans': 'forward backward',
        'brow.angle': 'up down', 'brow.trans': 'up down', 'brow.depth': 'forward backward', 'head.angle': 'out in', 'neck.trans': 'forward backward'}
FILES = {'eye.fold': 'eyefold', 'eye.lift': 'trans', 'brow.depth': 'trans'}
WHOLE = ('oval', 'round', 'rectangular', 'square', 'triangular', 'invertedtriangular', 'diamond', 'triangle', 'shape-pointed', 'shape-round', 'shape-square', 'shape-triangle')


def targets(text, race, seed):
    """'nose.hump+6 eye.scale-2' -> {'nose/nose-hump-incr': .6, ...}"""
    rng, out = np.random.default_rng(seed), {}

    def add(name, k):
        out[name] = out.get(name, 0) + k
    for word in text.split():
        at = max(word.rfind('+'), word.rfind('-'))
        name, value = word[:at], float(word[at:]) / 10
        group, feature = name.split('.', 1)
        if group == 'look':
            for r, share in race.items():
                add(f'expression/units/{r}/{feature}', value * share)
            continue
        folder, stem = GROUPS[group]
        plus, minus = ENDS.get(name, 'incr decr').split()
        file = feature if feature in WHOLE else f'{FILES.get(name, feature)}-{plus if value > 0 else minus}'
        sides = 'lr' if '{}' in stem else ' '
        for side in sides:
            add(f'{folder}/{stem.format(side)}{file}', abs(value) * (1 if side == ' ' else rng.uniform(.80, 1.12)))
    # No face is the mirror image of itself.
    for part, count, most in (('brown', 2, .45), ('cheek', 2, .40), ('eye', 8, .35), ('jaw', 3, .45), ('mouth', 2, .30), ('nose', 4, .35), ('ear', 4, .5), ('temple', 2, .4)):
        for _ in range(1 if count < 4 else 2):
            add(f'asym/asym-{part}-{rng.integers(1, count + 1)}-{rng.choice(["l", "r"])}', rng.uniform(.15, 1) * most)
    return out


HEADS = {}


def head(name, sex, years, race, tone, hair, eyes, face, *, muscle=.55, weight=.5, **more):
    seed = 40 + len(HEADS) * 7
    HEADS[name] = dict(name=name, sex=sex, years=years, race=race, tone=tone, hair=hair, eyes=eyes, seed=seed, muscle=muscle, weight=weight,
                       detail=targets(face, race, seed), **more)


M, F = 'male', 'female'
head('anton', M, 44, {W: 1}, '#c89b82', '#4a3a30', 'blue', 'head.square+5 chin.width+4 chin.prominent+4 nose.scale-horiz+2 nose.width2+3 brow.trans-3 eye.scale-1 cheek.bones+3 mouth.upperlip-volume-3 '
     'look.eyebrows-left-down+2 look.mouth-corner-puller+1 ear.scale+1', beard=('stubble', .55), brows=('eyebrow009', 1.05), style=('short', dict(part=.034)), folds=.6)
head('ruth', F, 41, {W: 1}, '#cfa58c', '#7d4a30', 'green', 'head.oval+5 cheek.bones+5 cheek.volume-3 nose.hump+3 nose.scale-horiz-3 nose.point-width-3 chin.width-3 chin.height+2 mouth.scale-horiz+2 '
     'look.mouth-corner-puller+2 look.eye-left-opened-up+1 eye.corner2+2', brows=('eyebrow001', 1.), lips=(.35, '#a4504c'), freckles=.35, glasses='round', style=('bun', {}))
head('mei', F, 27, {S: 1}, '#d2a98a', '#1d1917', 'brown', 'head.round+5 cheek.volume+3 nose.scale-vert-2 nose.point+3 nose.curve-3 mouth.lowerlip-volume+4 mouth.scale-horiz-2 chin.height-3 chin.triangle+3 '
     'eye.scale+2 eye.corner2+2 look.mouth-corner-puller+1', brows=('eyebrow005', .9), lips=(.55, '#b8545a'), blush=.7, liner=.8, style=('long', {}))
head('adaeze', F, 33, {A: 1}, '#80523a', '#1b1615', 'darkbrown', 'head.invertedtriangular+4 cheek.bones+6 nose.nostrils-width+2 mouth.lowerlip-volume+3 mouth.upperlip-volume+3 mouth.cupidsbow+4 chin.width-4 '
     'front.nubian+3 eye.scale+2 look.eyebrows-left-up+2 look.eyebrows-right-up+2', brows=('eyebrow002', 1.), lips=(.75, '#7c2f3a'), liner=.9, style=('curls', {}))
head('margaret', F, 72, {W: 1}, '#cfa692', '#a6a19a', 'greyblue', 'head.fat+3 head.age+4 neck.double+4 cheek.trans-5 nose.point-3 nose.volume+2 mouth.upperlip-volume-4 mouth.lowerlip-volume-3 mouth.angles-3 '
     'eye.bag+5 eye.eyefold-4 ear.lobe+4 look.mouth-corner-puller+1', brows=('eyebrow006', .8), lips=(.35, '#a8595a'), folds=1., spots=.7, blush=.4, style=('bob', {}))
head('lucia', F, 30, {W: .6, S: .2, A: .2}, '#c2906f', '#3a231a', 'brown', 'head.round+3 cheek.volume+5 eye.scale+4 nose.scale-horiz+2 nose.point+2 mouth.scale-horiz+3 mouth.lowerlip-volume+4 mouth.upperlip-volume+3 '
     'mouth.dimples-4 chin.cleft+3 look.mouth-corner-puller+3', weight=.68, brows=('eyebrow001', 1.1), lips=(.45, '#a8473f'), moles=[(.031, 1.586, .0011)], liner=.6, style=('ponytail', {}))
head('kwame', M, 36, {A: 1}, '#6e452f', '#171413', 'darkbrown', 'head.rectangular+4 chin.bones+5 chin.width+4 nose.scale-horiz+3 nose.nostrils-width+3 mouth.scale-horiz+2 brow.trans-2 cheek.bones+3 neck.scale-horiz+3 '
     'look.eyebrows-right-inner-up+1', muscle=.68, beard=('short', .95), brows=('eyebrow012', 1.2), style=('buzz', {}))
head('diego', M, 34, {W: .55, S: .25, A: .2}, '#b98662', '#1f1815', 'brown', 'head.diamond+4 nose.hump+4 nose.scale-vert+2 cheek.bones+4 cheek.inner-3 chin.prominent+3 eye.corner2-2 mouth.lowerlip-volume+2 '
     'look.eyebrows-left-up+3', muscle=.6, beard=('goatee', .9), brows=('eyebrow008', 1.1), style=('short', dict(part=-.030, top=.030, quiff=.014, seed=9)))
head('ken', M, 25, {S: .75, W: .25}, '#cda484', '#241b17', 'brown', 'head.oval+4 cheek.volume-3 chin.width-3 nose.scale-horiz-2 nose.greek+2 neck.scale-horiz-3 ear.wing+3 mouth.scale-horiz-1 look.mouth-parling+3', weight=.36, muscle=.48,
     beard=('stubble', .12), brows=('eyebrow005', 1), style=('messy', {}))
head('walter', M, 74, {W: 1}, '#cf9d88', '#96928c', 'blue', 'head.fat+6 head.round+3 neck.double+8 nose.scale-horiz+5 nose.volume+5 nose.point-3 cheek.trans-6 ear.scale+4 ear.lobe+6 eye.bag+7 eye.eyefold-5 head.age+3 '
     'mouth.upperlip-volume-5 look.eyebrows-left-inner-up+3 look.eyebrows-right-inner-up+3', weight=.9, muscle=.42, beard=('stubble', .3), brows=('eyebrow009', 0.85), folds=1., spots=1., ruddy=1., glasses='square', bald=1., style=('balding', {}))
head('frank', M, 47, {W: .85, A: .15}, '#c8947a', '#33261f', 'hazel', 'head.square+3 head.fat+2 neck.scale-horiz+6 chin.width+5 nose.width2+4 nose.hump+3 front.temple+3 eye.scale-2 brow.trans-2 mouth.scale-horiz+2 '
     'look.mouth-compression+2', muscle=.70, weight=.62, beard=('moustache', .95), brows=('eyebrow012', 1.2), folds=.7, ruddy=.5, style=('buzz', {}))
head('cole', M, 31, {W: 1}, '#c7997f', '#5a4331', 'grey', 'head.rectangular+3 chin.bones+4 chin.cleft+5 nose.scale-vert+2 nose.hump+2 cheek.bones+4 cheek.volume-3 brow.trans-3 neck.scale-horiz+4 look.eyebrows-left-down+3 look.eyebrows-right-down+3', muscle=.78,
     beard=('stubble', .5), brows=('eyebrow004', 1.1), scar=[(.030, 1.668), (.034, 1.660), (.0375, 1.6500)], style=('buzz', {}))
head('marcus', M, 29, {A: .6, W: .4}, '#94634a', '#1d1715', 'brownlight', 'head.oval+3 cheek.bones+4 nose.nostrils-width+2 nose.point+2 chin.triangle+3 eye.scale+2 mouth.lowerlip-volume+2 ear.wing+2', muscle=.74, beard=('stubble', .4),
     brows=('eyebrow004', 1), freckles=.6, style=('buzz', {}))
head('sean', M, 39, {W: 1}, '#d3a48c', '#7e3b1d', 'lightblue', 'head.square+4 head.fat+2 nose.scale-horiz+3 nose.point+3 cheek.volume+4 chin.width+4 neck.scale-horiz+6 brow.trans+1 mouth.upperlip-volume-3 look.mouth-corner-puller+2', muscle=.72, weight=.62,
     beard=('full', 1.), beard_tone='#8a4422', brows=('eyebrow012', 1.05), freckles=.9, ruddy=.8, style=('buzz', {}))
head('lin', F, 35, {S: .6, W: .4}, '#d0a688', '#2c1f1a', 'brownlight', 'head.diamond+4 cheek.bones+5 nose.scale-vert+2 nose.point-width-2 chin.width-2 mouth.scale-horiz+1 eye.corner2+3 look.eyebrows-left-inner-up+1', brows=('eyebrow004', 0.85),
     freckles=.7, lips=(.2, '#b0605a'), style=('ponytail', dict(seed=11)))
head('priya', F, 29, {W: .6, S: .2, A: .2}, '#a8734f', '#191312', 'darkbrown', 'head.oval+5 eye.scale+5 eye.height2+2 nose.hump+2 nose.scale-vert+1 mouth.lowerlip-volume+3 mouth.cupidsbow+3 chin.width-2 cheek.volume+1', brows=('eyebrow002', 1.1), liner=1.,
     lips=(.6, '#8c3b3e'), moles=[(-.012, 1.5560, .0010)], style=('long', dict(seed=5)))
head('omar', M, 52, {W: .9, A: .1}, '#b98a69', '#3a332e', 'darkbrown', 'nose.hump+9 nose.scale-vert+4 nose.scale-depth+4 nose.point-4 head.rectangular+3 cheek.volume-2 brow.trans-2 eye.bag+4 eye.eyefold-2 mouth.lowerlip-volume+2 ear.scale+2 look.eyebrows-right-up+2',
     beard=('full', .9), beard_tone='#5b534d', brows=('eyebrow009', 1.15), folds=.8, style=('short', dict(part=-.02, top=.018, seed=4)))
head('ingrid', F, 55, {W: 1}, '#d4ab96', '#b59d7a', 'ice', 'head.rectangular+3 cheek.bones+7 cheek.volume-6 cheek.inner-3 nose.scale-horiz-4 nose.scale-vert+3 chin.prominent+3 mouth.upperlip-volume-4 mouth.scale-horiz+2 eye.eyefold-2 neck.scale-horiz-3 '
     'look.eyebrows-left-up+1', weight=.32, brows=('eyebrow006', .75), brow_tone='#8a7355', lips=(.45, '#a3504b'), folds=.75, spots=.3, style=('bob', dict(seed=3)))
head('hiro', M, 63, {S: 1}, '#c99f80', '#7c7772', 'brown', 'head.square+3 cheek.bones+4 eye.bag+7 eye.eyefold-5 nose.nostrils-width+2 nose.volume+2 cheek.trans-3 mouth.angles-2 ear.lobe+5 ear.scale+2 head.age+2', beard=('stubble', .25),
     brows=('eyebrow010', 1.2), folds=.9, spots=.6, glasses='thin', style=('short', dict(part=.03, top=.016, seed=6)))
head('joan', F, 62, {A: 1}, '#6d4632', '#6f6a66', 'darkbrown', 'head.round+5 head.fat+4 cheek.volume+5 neck.double+5 nose.scale-horiz+3 mouth.scale-horiz+3 mouth.laugh-lines-4 eye.bag+4 eye.eyefold-3 look.mouth-corner-puller+3', weight=.78, brows=('eyebrow002', .85),
     lips=(.5, '#6e2c34'), folds=.7, glasses='wide', style=('curls', dict(seed=8)))
head('tomas', M, 26, {W: 1}, '#d6ab95', '#a07a4c', 'bluegreen', 'head.rectangular+4 head.scale-horiz-3 cheek.volume-4 nose.scale-vert+3 nose.point+3 ear.wing+8 ear.scale+3 neck.scale-horiz-4 chin.width-2 look.eyebrows-left-inner-up+2 look.eyebrows-right-inner-up+2', weight=.34, muscle=.46,
     beard=('stubble', .22), brows=('eyebrow005', 0.9), brow_tone='#7a5b38', ruddy=.7, marks=.8, style=('messy', dict(seed=3)))
head('nadia', F, 38, {W: .9, S: .1}, '#c39372', '#231a17', 'hazel', 'nose.hump+7 nose.scale-vert+3 nose.point-width-2 head.diamond+3 cheek.bones+4 eye.scale+3 mouth.upperlip-volume+2 mouth.lowerlip-volume+4 chin.prominent+2 look.mouth-corner-puller+1', brows=('eyebrow008', 1), liner=1.,
     lips=(.7, '#8e2f33'), moles=[(-.036, 1.603, .0013), (.022, 1.547, .0008)], style=('long', dict(seed=7)))
head('reggie', M, 58, {A: 1}, '#5f3b2a', '#8f8b86', 'darkbrown', 'head.oval+2 front.nubian+4 nose.scale-horiz+4 nose.nostrils-width+4 mouth.lowerlip-volume+3 eye.bag+5 eye.eyefold-3 cheek.trans-2 ear.lobe+4 neck.scale-horiz+3 look.mouth-corner-puller+2', weight=.62,
     beard=('short', .62), beard_tone='#85807b', brows=('eyebrow010', 1.2), folds=.8, bald=1., style=None)
head('sofia', F, 25, {W: .85, S: .15}, '#d0a083', '#5b3a26', 'hazel', 'head.invertedtriangular+3 eye.scale+3 nose.point+4 nose.curve-4 nose.scale-horiz-2 mouth.cupidsbow+3 mouth.lowerlip-volume+3 cheek.volume+1 look.mouth-parling+4 look.eyebrows-left-up+2', brows=('eyebrow008', .95),
     freckles=1., blush=.5, lips=(.25, '#bb5f58'), style=('messy', dict(seed=12)))
head('paul', M, 66, {W: 1}, '#cb9f8a', '#c4c0ba', 'lightblue', 'head.rectangular+4 cheek.volume-7 cheek.bones+4 nose.scale-vert+4 nose.hump+4 nose.point-2 ear.scale+5 ear.lobe+5 eye.bag+4 eye.eyefold-4 neck.scale-horiz-3 mouth.upperlip-volume-6 chin.prominent+3', weight=.34, muscle=.45,
     beard=('moustache', 1.), beard_tone='#cfcac3', brows=('eyebrow009', 0.8), brow_tone='#a8a29a', folds=1., spots=.9, style=('short', dict(part=.032, top=.02, seed=13)))
head('hana', F, 48, {S: 1}, '#cfa78b', '#2a211e', 'darkbrown', 'head.square+3 cheek.bones+3 nose.nostrils-width+1 mouth.upperlip-volume-3 eye.eyefold-2 eye.bag+2 chin.width+2 mouth.angles-1 look.eyebrows-right-inner-up+1', brows=('eyebrow005', .9), folds=.45, lips=(.35, '#a85751'),
     moles=[(.040, 1.594, .0012)], style=('bob', dict(seed=9)))
head('bo', M, 41, {W: .7, S: .3}, '#cb9c80', '#38291f', 'brownlight', 'head.round+7 head.fat+8 neck.double+8 cheek.volume+7 nose.point+2 nose.scale-horiz+3 mouth.scale-horiz-2 eye.scale-2 chin.width+3 ear.scale+1 look.mouth-corner-puller+1', weight=.95, muscle=.45,
     beard=('goatee', .8), brows=('eyebrow004', 1.), ruddy=.6, style=('short', dict(part=.02, top=.022, seed=15)))
head('aisha', F, 26, {A: .7, W: .3}, '#8f5f45', '#1c1513', 'brown', 'head.oval+4 cheek.volume+2 eye.scale+3 eye.corner2+3 nose.point+3 nose.scale-horiz-2 mouth.lowerlip-volume+2 mouth.upperlip-volume+2 chin.triangle+3 look.mouth-parling+3', brows=('eyebrow008', .9), liner=.7,
     lips=(.45, '#9a4a4a'), moles=[(.017, 1.5850, .0009)], style=('curls', dict(seed=4)))

# Which head the first fifteen people got, and heads for those who come next.
FIRST = dict(consultant='anton', manager='ruth', designer='mei', teacher='adaeze', retiree='margaret', runner='lucia', engineer='kwame', courier='diego', student='ken', pensioner='walter',
             officer='frank', trooper='cole', soldier='marcus', firefighter='sean', medic='lin')


def body(name, **more):
    """The sliders of source.morph for a head, with `detail` for the rest of the body."""
    h = HEADS[name]
    more = dict(more)
    detail = {**h['detail'], **more.pop('detail', {})}
    return {**dict(age=max(.5, .5 + (h['years'] - 25) / 130), muscle=h['muscle'], weight=h['weight'], race=h['race'], detail=detail), **more}


EYES = dict(brown=0, blue=1, green=2, grey=3, darkbrown=4, hazel=5, brownlight=5, greyblue=3, lightblue=1, ice=3, bluegreen=2)


def fill(person):
    """A person of cast.py with everything that belongs to the head. The head
    gives age, ancestry, face and the tones of skin and hair, the cast the rest."""
    name = person.get('head', FIRST.get(person['name']))
    if name is None:
        return person
    h = HEADS[name]
    assert h['sex'] == person['sex'], f"{person['name']} cannot wear the head of {name}"
    rest = {k: v for k, v in person['body'].items() if k not in ('race', 'age')}
    return {**person, 'head': name, 'face': h, 'eyes': EYES[h['eyes']], 'glasses': h.get('glasses') or person.get('glasses'),
            'body': body(name, **rest), 'colors': {**person['colors'], 'skin': h['tone'], 'hair': h['hair']}}
