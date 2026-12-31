"""Who the people are. Everybody is an adult.

body: sliders of the base mesh. hair, wear, hat: a style and its options.
colors: the tints that a model was made for.
"""


def person(name, role, sex, body, eyes, hair, wear, colors, **more):
    keys = ('skin', 'hair', 'coat', 'trousers', 'shoes')
    return dict(name=name, role=role, sex=sex, body=body, eyes=eyes, hair=hair, wear=wear, colors=dict(zip(keys, colors.split())), **more)


BROWN, BLUE, GREEN, GREY = range(4)
W, A, S = 'caucasian', 'african', 'asian'

PEOPLE = [
    person('consultant', 'civilian', 'male', dict(age=.66, muscle=.55, weight=.55, race={W: 1}), BLUE, ('short', dict(part=.034)), ('suit', {}),
           '#cfa58c #4a3a30 #2a3342 #2a3342 #1d1a19'),
    person('manager', 'civilian', 'female', dict(age=.62, muscle=.5, weight=.42, race={W: 1}, cup=.4, firm=.6), GREEN, ('bun', {}),
           ('suit', dict(tie=False, bottom=1.12, hem=.86, hang=.30, legs=(.074, .062, .058), inner='cream')), '#dcb49c #94703f #6b6f78 #2e3036 #2a2322', glasses=True),
    person('designer', 'civilian', 'female', dict(age=.53, muscle=.5, weight=.42, race={S: 1}, cup=.4, firm=.65), BROWN, ('long', {}), ('tee', {}),
           '#dcb597 #1d1917 #b6473c #42597a #dedbd4'),
    person('teacher', 'civilian', 'female', dict(age=.56, muscle=.52, weight=.55, race={A: 1}, cup=.55, firm=.6), BROWN, ('curls', {}), ('dress', {}),
           '#7d4f36 #1b1615 #3f6b63 #2b2b2e #5a3a28'),
    person('retiree', 'civilian', 'female', dict(age=.84, muscle=.42, weight=.72, race={W: 1}, cup=.55, firm=.3), GREY, ('bob', {}), ('coat', {}),
           '#d9b09b #96918b #8d7a62 #35343a #3a2d26'),
    person('runner', 'civilian', 'female', dict(age=.54, muscle=.55, weight=.80, race={W: .5, S: .2, A: .3}, cup=.6, firm=.6), BROWN, ('ponytail', {}), ('hoodie', dict(leggings=True)),
           '#c08e70 #55301f #8c6a93 #26272c #c9ccd2'),
    person('engineer', 'civilian', 'male', dict(age=.58, muscle=.66, weight=.55, race={A: 1}), BROWN, ('buzz', {}), ('shirt', {}),
           '#6e452f #171413 #8fa9c4 #35465f #4a3123', beard=.75),
    person('courier', 'civilian', 'male', dict(age=.60, muscle=.6, weight=.62, race={W: .55, S: .25, A: .2}), BROWN, ('short', dict(part=-.030, top=.030, quiff=.014, seed=9)), ('bomber', {}),
           '#b98662 #1f1815 #4d5140 #6d6250 #3b2a20', beard=.4),
    person('student', 'civilian', 'male', dict(age=.51, muscle=.48, weight=.36, race={S: .6, W: .4}), BROWN, ('messy', {}), ('hoodie', {}),
           '#d3a98a #2b1f19 #56665c #323f56 #cfccc6'),
    person('pensioner', 'civilian', 'male', dict(age=.86, muscle=.42, weight=.95, race={W: 1}, detail={'stomach/stomach-pregnant-incr': .55}), BLUE, ('balding', {}), ('shirt', dict(sleeve=.72, legs='suit', belt='tan')),
           '#d6a48c #8d8983 #7f3f3b #7b7260 #40302a', glasses=True),
    person('officer', 'officer', 'male', dict(age=.60, muscle=.70, weight=.60, race={W: .8, A: .2}), GREEN, ('buzz', {}), ('officer', {}),
           '#c8967a #33261f #28344c #1f2736 #15161a', hat='cap'),
    person('trooper', 'trooper', 'male', dict(age=.58, muscle=.78, weight=.58, race={W: 1}), GREY, None, ('combat', dict(text='police')),
           '#cd9f86 #33261f #2b2f36 #2b2f36 #1b1d21', hat=('helmet', dict(goggles=True)), mask=True, gloves='black'),
    person('soldier', 'soldier', 'male', dict(age=.56, muscle=.74, weight=.55, race={A: .6, W: .4}), BROWN, ('buzz', {}), ('combat', dict(camo=True, pack=True)),
           '#8f5f45 #1d1715 #5e6148 #5e6148 #6f6248', hat='helmet', gloves='tan'),
    person('firefighter', 'firefighter', 'male', dict(age=.62, muscle=.72, weight=.62, race={W: .7, S: .3}), BROWN, ('buzz', {}), ('turnout', {}),
           '#c99a7d #2a201b #54493a #54493a #1a1a1b', hat='fire', beard=.45, gloves='black'),
    person('medic', 'medic', 'female', dict(age=.58, muscle=.56, weight=.48, race={W: .4, S: .6}, cup=.4, firm=.6), BROWN, ('ponytail', dict(seed=11)), ('medic', {}),
           '#d8ab8e #2c1f1a #c9c62f #252c3c #18191c', gloves='blue'),
]
