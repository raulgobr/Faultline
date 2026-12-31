"""Dresses a body: every outfit is a list of pieces from the skin outwards."""
import numpy as np
import gear
import trim
import wear
from atlas import LEGS, PLAIN, SHOE, SLEEVES, TEXT, TOPS
from piece import AS_PAINTED, COAT, GEAR, HAIR, SHOES, TROUSERS
from shoes import ANKLE, BOOT, LEATHER, RUBBER, SNEAKER, shoes


def feet(t, kind=LEATHER, cell='leather', sole='rubber'):
    return t.cover(shoes(t, kind, cell=SHOE[cell], sole_cell=PLAIN[sole]))


def sneakers(t):
    return feet(t, SNEAKER, 'sneaker', 'white')


def suit(t, *, tie=True, bottom=1.07, hem=.80, hang=.14, gap=.12, legs=(.080, .072, .070), inner='white'):
    out = feet(t) + t.cover(t.trousers(cell=LEGS['suit'], tube=legs))
    front = trim.shirt_front(t, bottom, cell=PLAIN[inner])
    t.cover([front])
    # A blouse has a plain band: tips would come through the lapels.
    out += [front, trim.shirt_collar(t, gap=gap, finish=AS_PAINTED, cell=PLAIN[inner], leaf=.76, spread=.007) if tie else
            trim.stand_collar(t, gap=.42, height=.036, out=.008, finish=AS_PAINTED, cell=PLAIN[inner])]
    if tie:
        out.append(trim.tie(t, bottom - .01, front))
        t.cover(out[-1:])
    out += t.cover(t.top(cell=TOPS['suit'], sleeve_cell=SLEEVES['suit'], hem=hem, neck=(.030, 0), front=wear.vee(bottom), flare=.05, hang=hang, arm=(.066, .057, .046)))
    return out + trim.lapels(t, bottom, cell=TOPS['suit'])


def tee(t):
    out = sneakers(t) + t.cover(t.trousers(cell=LEGS['jeans'], tube=(.076, .060, .054), long=.05))
    return out + t.cover(t.top(cell=TOPS['tee'], sleeve_cell=SLEEVES['suit'], hem=.90, sleeve=.60, arm=(.064, .066, .066), sleeve_long=.02, hang=.24, neck=(.020, .014)))


def hoodie(t, *, leggings=False):
    if leggings:
        legs = t.trousers(cell=LEGS['suit'], hem=.10, ease=.003, tube=(.05, .04, .04), long=.012, tilt=0, crumple=.0005, margin=.0025)
    else:
        legs = t.trousers(cell=LEGS['jeans'])
    out = sneakers(t) + t.cover(legs)
    hem = .86 if leggings else .90
    out += t.cover(t.top(cell=TOPS['hoodie'], sleeve_cell=SLEEVES['knit'], hem=hem, hang=.05, ease=.016, long=.07, pull=.012, arm=(.072, .062, .050), cuff=.037, sleeve_long=.10))
    return out + [trim.hood(t, cell=TOPS['hoodie'])] + trim.strings(t)


def shirt(t, *, sleeve=2.0, legs='jeans', buckle='metal', gap=.36, belt='black', cuff=.036):
    """A shirt with a collar, tucked in."""
    out = feet(t) + t.cover(t.trousers(cell=LEGS[legs]))
    arm = (.068, .058, .046) if sleeve > 1 else (.066, .072, .072)
    out += t.cover(t.top(cell=TOPS['shirt'], sleeve_cell=SLEEVES['suit'], hem=1.012, sleeve=sleeve, arm=arm, cuff=cuff if sleeve > 1 else None, sleeve_long=.07 if sleeve > 1 else .02, long=.045,
                 hang=.16, tuck=True, neck=(.014, .006), front=wear.placket))
    out.append(trim.shirt_collar(t, gap=gap, finish=COAT, cell=TOPS['shirt']))
    return out + trim.belt(t, y=1.004, cell=PLAIN[belt], buckle=buckle)


def bomber(t):
    out = feet(t, ANKLE, 'boot') + t.cover(t.trousers(cell=LEGS['suit'], tube=(.080, .068, .062)))
    inner = trim.under(t, hem=1.0)
    t.cover([inner])
    out += [inner] + t.cover(t.top(cell=TOPS['jacket'], sleeve_cell=SLEEVES['knit'], hem=.93, front=wear.apart(.030, .050), hang=.06, ease=.017, long=.05, pull=.016,
                           arm=(.076, .066, .054), cuff=.039, sleeve_long=.09))
    return out + [trim.stand_collar(t, gap=.62, height=.036, cell=SLEEVES['knit'])]


def coat(t, *, bottom=1.12, hem=.47):
    out = feet(t, ANKLE, 'boot') + t.cover(t.trousers(cell=LEGS['suit'], tube=(.078, .066, .064)))
    out += t.cover([trim.under(t, hem=1.0, neck=(.016, 0), cell=PLAIN['cream'])])
    out += t.cover(t.top(cell=TOPS['coat'], sleeve_cell=SLEEVES['suit'], hem=hem, neck=(.030, 0), front=wear.vee(bottom, half=.066), flare=.16, hang=.18, ease=.016, arm=(.074, .066, .056), crumple=.001, long=.004))
    out += trim.lapels(t, bottom, half=.066, width=.088, cell=TOPS['coat'])
    return out + trim.belt(t, y=1.055, high=.045, thick=.008, cell=TOPS['coat'], finish=COAT, buckle='rubber') + trim.scarf(t)


def dress(t):
    out = feet(t, ANKLE, 'boot') + t.cover(t.trousers(cell=LEGS['suit'], hem=.60, ease=.002, tube=(.05, .04, .04), long=.0, crumple=0., margin=.002))
    return out + t.cover(t.top(name='dress', cell=TOPS['dress'], hem=.50, sleeve=.45, arm=(.062, .066, .068), sleeve_long=.02, hang=.50, ease=.006, flare=.34, wave=(7, .075), long=.0,
                       neck=(.026, .038), crumple=.001))


def officer(t):
    out = feet(t, LEATHER) + t.cover(t.trousers(cell=LEGS['suit']))
    out += t.cover(t.top(cell=TOPS['shirt'], sleeve_cell=SLEEVES['suit'], hem=.996, arm=(.070, .060, .048), cuff=.037, sleeve_long=.07, long=.04, hang=.16, tuck=True, neck=(.014, .006), front=wear.placket))
    collar = trim.shirt_collar(t, gap=.20, finish=COAT, cell=TOPS['shirt'])
    carrier, front, _ = gear.vest(t, text=TEXT['police'], pouches='patrol')
    out += [collar] + carrier + gear.radio(t)
    out.append(front.pouch('shield', .075, 1.205, [.017, .022, .003], cell=PLAIN['gold'], finish=GEAR, edge=.003))
    small = [.024, .036, .017]
    return out + gear.hip_belt(t, y=.995, pouches=[(48, small, .008), (80, [.028, .044, .020], .012), (118, small, .008), (-52, small, .008), (-128, [.030, .040, .020], .010), (180, small, .006)], holster=-90)


def combat(t, *, camo=False, text=None, pack=False):
    cells = ('camo', 'camo', 'camo') if camo else ('suit', 'shirt', 'suit')
    paint = dict(finish=AS_PAINTED) if camo else {}
    legs = t.cover(t.trousers(cell=LEGS[cells[0]], hem=.215, tube=(.092, .080, .078), long=.09, blouse=.060, **paint))
    out = feet(t, BOOT, 'boot') + legs
    out += t.cover(t.top(cell=TOPS[cells[1]], sleeve_cell=SLEEVES[cells[2]], hem=.88, arm=(.074, .064, .052), cuff=.040, sleeve_long=.09, long=.05, hang=.12, ease=.012, **paint))
    out.append(trim.stand_collar(t, gap=.22, height=.034, out=.010, cell=TOPS[cells[1]], **paint))
    carrier, front, _ = gear.vest(t, text=text, pouches='rifle')
    out += carrier + gear.pads(t, legs) + gear.radio(t, x=.095, y=1.345)
    dark = dict(cell=PLAIN['web'], finish=SHOES)
    out += gear.hip_belt(t, y=.945, pouches=[(62, [.034, .052, .022], .020), (100, [.036, .050, .024], .020), (-128, [.036, .048, .024], .016)], holster=-92, **dark)
    return out + (gear.backpack(t) if pack else [])


def turnout(t):
    out = feet(t, RUBBER, 'boot')
    legs = t.trousers(cell=LEGS['work'], tube=(.100, .094, .092), long=.06, hem=.055, tilt=.02, crumple=.004, margin=.008, ease=.012)
    out += gear.bands(t.cover(legs), gear.level(.30, .055, ''))
    top = t.top(cell=TOPS['work'], sleeve_cell=SLEEVES['work'], hem=.76, arm=(.084, .076, .064), sleeve_long=.10, long=.03, hang=.06, ease=.022, flare=.05, crumple=.004, margin=.010)
    t.cover(top)
    out += gear.bands(top, gear.level(.835, .055), gear.level(1.17, .055), gear.along_arm(t, 1.62, .055))
    out.append(trim.stand_collar(t, gap=.16, height=.058, out=.016, cell=TOPS['work']))
    return out + gear.tank(t)


def medic(t):
    out = feet(t, ANKLE, 'boot')
    legs = t.trousers(cell=LEGS['work'], tube=(.086, .074, .070))
    out += gear.bands(t.cover(legs), gear.level(.34, .05, ''))
    top = t.top(cell=TOPS['work'], sleeve_cell=SLEEVES['work'], hem=.86, arm=(.076, .066, .055), sleeve_long=.07, long=.03, hang=.08, ease=.015, crumple=.003)
    t.cover(top)
    out += gear.bands(top, gear.level(.985, .05), gear.level(1.13, .05), gear.along_arm(t, 1.55, .05), gear.along_arm(t, .62, .05))
    out.append(trim.stand_collar(t, gap=.20, height=.044, out=.013, cell=TOPS['work']))
    back = gear.Plate(t, 'panel', -1, top=1.345, bottom=1.235, half=.115, thick=.004)
    out.append(back.label('textback', 1.285, .215, .054, TEXT['medic']))
    return out + gear.radio(t, x=.10, y=1.30)


OUTFITS = dict(suit=suit, tee=tee, hoodie=hoodie, shirt=shirt, bomber=bomber, coat=coat, dress=dress, officer=officer, combat=combat, turnout=turnout, medic=medic)
HATS = dict(cap=gear.peaked_cap, helmet=gear.combat_helmet, fire=gear.fire_helmet)
