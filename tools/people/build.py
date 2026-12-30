#!/usr/bin/env python3
"""Builds src/assets/people.bin, people.json and the two pictures.

Usage: python3 -I tools/people/build.py <makehuman checkout> [--out=src/assets] [--only=name,name] [--cache=folder]

The checkout is the public repository makehumancommunity/makehuman. Only data
under CC0 is read, see ARTWORK.md. Needs numpy, scipy, Pillow and cwebp.
"""
import os
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from atlas import FACES, TOPS, SLEEVES, LEGS, SHOE
from source import Source, morph
import anatomy
import body as rig
import cast
import export
import figure
import hair
import paint
import wear

TEXTURES = ('people-skin.webp', 'people-wear.webp')


def dress(source, ref, person, number):
    woman = person['sex'] == 'female'
    body = rig.Body(source, morph(source, woman=woman, **person['body']))
    tailor = wear.Tailor(source, body)
    pieces = anatomy.skin_pieces(source, body, ref, FACES[number])
    pieces += anatomy.eye_pieces(source, body, number % 4)
    pieces += tailor.top(cell=TOPS['suit'], sleeve_cell=SLEEVES['suit'], hem=.82 if not woman else .9)
    pieces += tailor.trousers(cell=LEGS['suit' if not woman else 'jeans'])
    pieces += tailor.shoes(cell=SHOE['leather'])
    pieces += hair.cap(source, body, ref)
    return body, pieces


def main(argv):
    options = dict(a[2:].split('=', 1) for a in argv if a.startswith('--') and '=' in a)
    folder = next(a for a in argv if not a.startswith('--'))
    out = options.get('out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets'))
    os.makedirs(out, exist_ok=True)
    source = Source(folder, options.get('cache'))
    ref = anatomy.Reference(source)
    only = options.get('only', '').split(',') if options.get('only') else None
    models = []
    for number, person in enumerate(cast.PEOPLE):
        if only and person['name'] not in only:
            continue
        began = time.time()
        body, pieces = dress(source, ref, person, number)
        report = []
        meshes = figure.levels(pieces, body.joints, report=report)
        models.append(dict(name=person['name'], role=person['role'], sex=person['sex'], height=rig.HEIGHT, width=round(body.width, 4),
                           joints=np.round(body.joints, 4).tolist(), colors=person['colors'], meshes=meshes))
        print(person['name'], [(len(v), len(t)) for v, t in meshes], f'{time.time() - began:.1f}s', report[0])
    size = export.write(out, models, dict(
        version=1, vertexBytes=24, metres=export.METRES,
        atlas=dict(size=1024, columns=2, origin='top left', note='every model uses both pictures: u runs over them side by side, below .5 the first, above it the second'),
        tint=dict(neutral=128, space='display', note='finish 1 to 5: albedo = tint * texel * 2 in display values, 0, 6 and 7 as painted; colors holds the tints a model was made for'),
        finishes=['as painted', 'skin', 'hair', 'coat with its sleeves', 'trousers or skirt', 'shoes', 'eyes', 'gear'],
        bones=list(rig.BONES), parents=rig.PARENTS, textures=list(TEXTURES)))
    pictures = paint.paint(source, ref, cast.PEOPLE).save(out, TEXTURES, (86, 84))
    print('people.bin', size, 'pictures', pictures)


if __name__ == '__main__':
    main(sys.argv[1:])
