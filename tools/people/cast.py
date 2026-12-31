"""Who the people are. Everybody is an adult.

body: sliders of the base mesh. hair, wear, hat: a style and its options.
head: who of heads.py lends the face, and with it age, ancestry and the tones
of skin and hair. clothes: what the wardrobe of the game may take somebody for.
bag: the model carries one, so the game hangs no other on it.
colors: the tints that a model was made for.
"""
import heads


def person(name, role, sex, body, eyes, hair, wear, colors, **more):
    keys = ('skin', 'hair', 'coat', 'trousers', 'shoes')
    return dict(name=name, role=role, sex=sex, body=body, eyes=eyes, hair=hair, wear=wear, colors=dict(zip(keys, colors.split())), **more)


BROWN, BLUE, GREEN, GREY = range(4)
W, A, S = 'caucasian', 'african', 'asian'

PEOPLE = [
    person('consultant', 'civilian', 'male', dict(age=.66, muscle=.55, weight=.55, race={W: 1}), BLUE, ('short', dict(part=.034)), ('suit', {}),
           '#c69a80 #4a3a30 #2a3342 #2a3342 #1d1a19'),
    person('manager', 'civilian', 'female', dict(age=.62, muscle=.5, weight=.42, race={W: 1}, cup=.4, firm=.6), GREEN, ('bun', {}),
           ('suit', dict(tie=False, bottom=1.12, hem=.86, hang=.30, legs=(.074, .062, .058), inner='cream')), '#cda389 #94703f #6b6f78 #2e3036 #2a2322', glasses=True),
    person('designer', 'civilian', 'female', dict(age=.53, muscle=.5, weight=.42, race={S: 1}, cup=.4, firm=.65), BROWN, ('long', {}), ('tee', {}),
           '#cea586 #1d1917 #b6473c #42597a #dedbd4'),
    person('teacher', 'civilian', 'female', dict(age=.56, muscle=.52, weight=.55, race={A: 1}, cup=.55, firm=.6), BROWN, ('curls', {}), ('dress', {}),
           '#7d4f36 #1b1615 #3f6b63 #2b2b2e #5a3a28'),
    person('retiree', 'civilian', 'female', dict(age=.84, muscle=.42, weight=.72, race={W: 1}, cup=.55, firm=.3), GREY, ('bob', {}), ('coat', {}),
           '#cba089 #96918b #8d7a62 #35343a #3a2d26'),
    person('runner', 'civilian', 'female', dict(age=.54, muscle=.55, weight=.80, race={W: .5, S: .2, A: .3}, cup=.6, firm=.6), BROWN, ('ponytail', {}), ('hoodie', dict(leggings=True)),
           '#c08e70 #55301f #8c6a93 #26272c #c9ccd2'),
    person('engineer', 'civilian', 'male', dict(age=.58, muscle=.66, weight=.55, race={A: 1}), BROWN, ('fade', {}), ('shirt', {}),
           '#6e452f #171413 #8fa9c4 #35465f #4a3123', beard=.75),
    person('courier', 'civilian', 'male', dict(age=.60, muscle=.6, weight=.62, race={W: .55, S: .25, A: .2}), BROWN, ('crop', {}), ('bomber', {}),
           '#b98662 #1f1815 #4d5140 #6d6250 #3b2a20', beard=.4),
    person('student', 'civilian', 'male', dict(age=.51, muscle=.48, weight=.36, race={S: .6, W: .4}), BROWN, ('messy', {}), ('hoodie', {}),
           '#c99f80 #2b1f19 #56665c #323f56 #cfccc6'),
    person('pensioner', 'civilian', 'male', dict(age=.86, muscle=.42, weight=.95, race={W: 1}, detail={'stomach/stomach-pregnant-incr': .55}), BLUE, ('balding', {}), ('shirt', dict(sleeve=.72, legs='suit', belt='tan')),
           '#ca987f #8d8983 #7f3f3b #7b7260 #40302a', glasses=True),
    person('officer', 'officer', 'male', dict(age=.60, muscle=.70, weight=.60, race={W: .8, A: .2}), GREEN, ('buzz', {}), ('officer', {}),
           '#c8967a #33261f #28344c #1f2736 #15161a', hat='cap'),
    person('trooper', 'trooper', 'male', dict(age=.58, muscle=.78, weight=.58, race={W: 1}), GREY, None, ('combat', dict(text='police', plates=True, drop=True)),
           '#c4967c #33261f #2b2f36 #2b2f36 #1b1d21', hat=('helmet', dict(visor=True)), mask=True, gloves='black'),
    person('soldier', 'soldier', 'male', dict(age=.56, muscle=.74, weight=.55, race={A: .6, W: .4}), BROWN, ('buzz', {}), ('combat', dict(camo=True, pack=True)),
           '#8f5f45 #1d1715 #5e6148 #5e6148 #6f6248', hat='helmet', gloves='black'),
    person('firefighter', 'firefighter', 'male', dict(age=.62, muscle=.72, weight=.62, race={W: .7, S: .3}), BROWN, ('buzz', {}), ('turnout', {}),
           '#c99a7d #2a201b #54493a #54493a #1a1a1b', hat='fire', beard=.45, gloves='black'),
    person('medic', 'medic', 'female', dict(age=.58, muscle=.56, weight=.48, race={W: .4, S: .6}, cup=.4, firm=.6), BROWN, ('ponytail', dict(seed=11)), ('medic', {}),
           '#cda082 #2c1f1a #c9c62f #252c3c #18191c', gloves='blue'),
    person('radioman', 'soldier', 'male', dict(muscle=.62, weight=.48), BLUE, ('buzz', {}), ('combat', dict(camo=True, pack=True, load='radio')),
           '- - #5e6148 #5e6148 #6f6248', head='tomas', hat=('helmet', dict(cups=True)), gloves='black'),
    person('sergeant', 'soldier', 'male', dict(muscle=.72, weight=.62), BROWN, ('buzz', {}), ('combat', dict(camo=True, load='lead')),
           '- - #5e6148 #5e6148 #6f6248', head='reggie', hat='fieldcap', gloves='black'),
    person('gunner', 'soldier', 'male', dict(muscle=.80, weight=.68), BROWN, ('buzz', {}), ('combat', dict(camo=True, load='belt', plates=True)),
           '- - #5e6148 #5e6148 #6f6248', head='bo', hat=('helmet', dict(goggles=True)), gloves='black'),
    # Ten more for the streets.
    person('analyst', 'civilian', 'female', dict(cup=.5, firm=.6), BROWN, ('wavy', {}), ('skirt', dict(bag='handbag')),
           '- - #e8e2d6 #34383f #2b2322', head='priya', clothes='dress', bag=True),
    person('tailor', 'civilian', 'male', dict(), BROWN, ('receding', {}), ('waistcoat', {}),
           '- - #5b4a3c #3f3a37 #2e211b', head='omar', clothes='suit'),
    person('gallerist', 'civilian', 'female', dict(cup=.35, firm=.45), GREY, ('bob', dict(seed=3)), ('coat', dict(scarf='red')),
           '- - #6d6259 #2c2d31 #241d1b', head='ingrid', clothes='coat'),
    person('professor', 'civilian', 'male', dict(), BROWN, ('back', {}), ('knitwear', {}),
           '- - #5f6b52 #6b5d4a #45301f', head='hiro', clothes='jacket'),
    person('singer', 'civilian', 'female', dict(cup=.75, firm=.4), BROWN, ('curls', dict(seed=8)), ('cardigan', dict(bag='messenger')),
           '- - #7a3f58 #2d2c33 #3b2a28', head='joan', clothes='coat', bag=True),
    person('cyclist', 'civilian', 'male', dict(), BLUE, ('messy', dict(seed=3)), ('puffer', dict(bag='backpack')),
           '- - #b3642c #3d4650 #37322d', head='tomas', clothes='jacket', bag=True),
    person('musician', 'civilian', 'female', dict(cup=.45, firm=.6), BROWN, ('long', dict(seed=7)), ('leather', {}),
           '- - #26221f #2b2e36 #1c1918', head='nadia', clothes='jacket'),
    person('barber', 'civilian', 'male', dict(), BROWN, None, ('denim', {}),
           '- - #5d7389 #25262a #4a3426', head='reggie', clothes='jacket'),
    person('builder', 'civilian', 'male', dict(), BROWN, ('short', dict(part=.02, top=.022, seed=15)), ('worker', {}),
           '- - #4f5a4a #4a4436 #5a452c', head='bo', clothes='jacket', hat='hardhat'),
    person('athlete', 'civilian', 'female', dict(muscle=.66, cup=.4, firm=.7), BROWN, ('braids', {}), ('sport', {}),
           '- - #d2603f #27292e #d8d6d0', head='aisha', clothes='tee'),
]
PEOPLE = [heads.fill(p) for p in PEOPLE]


def slots():
    """The number of the face picture of everybody. Who has the same head as
    somebody under a mask or in another service shares the picture."""
    names = list(dict.fromkeys(p.get('head', p['name']) for p in PEOPLE))
    return [names.index(p.get('head', p['name'])) for p in PEOPLE]
