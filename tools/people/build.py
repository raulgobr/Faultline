#!/usr/bin/env python3
"""Builds src/assets/people.bin, people.json and the two pictures.

Usage: python3 -I tools/people/build.py <makehuman checkout> [--out=src/assets] [--only=name,name] [--cache=folder] [--dense=1] [--jobs=3]

The checkout is the public repository makehumancommunity/makehuman. Only data
under CC0 is read, see ARTWORK.md. Needs numpy, scipy, Pillow and cwebp.
"""
import multiprocessing
import os
import sys
import time

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from source import Source, morph
import anatomy
import atlas
import body as rig
import cast
import export
import face
import figure
import hair
import outfit
import paint
import trim
import wear

TEXTURES = ('people-skin.webp', 'people-wear.webp')


def pair(entry):
    """'name' or ('name', options) -> name, options"""
    name, options = (entry, {}) if isinstance(entry, str) or entry is None else entry
    return name, {k: atlas.TEXT[v] if k == 'text' else v for k, v in options.items()}


def dress(source, ref, person, number):
    woman = person['sex'] == 'female'
    body = rig.Body(source, morph(source, woman=woman, **person['body']))
    tailor = wear.Tailor(source, body, seed=number + 1, build=.88 if woman else 1.)
    pieces = anatomy.skin_pieces(source, body, ref, atlas.FACES[number])
    if person.get('gloves'):
        anatomy.gloves(pieces, atlas.PLAIN[person['gloves']])
    if person.get('mask'):
        pieces.append(anatomy.balaclava(pieces[0], ref))
    pieces += anatomy.eye_pieces(source, body, person['eyes']) + anatomy.closed_eyes(body, ref, atlas.FACES[number])
    name, options = pair(person['wear'])
    pieces += outfit.OUTFITS[name](tailor, **options)
    name, options = pair(person['hair'])
    locks, field = hair.grow(source, body, ref, tailor, name, **options)
    pieces += locks
    if person.get('hat'):
        name, options = pair(person['hat'])
        pieces += outfit.HATS[name](tailor, **options)
    if person.get('glasses'):
        pieces += trim.glasses(tailor, anatomy.eye_middles(source, body))
    return body, pieces, field


def in_parallel(work, items, jobs):
    """Runs work on every item in a few forked processes, keeps the order."""
    global _work
    _work = work
    with multiprocessing.get_context('fork').Pool(jobs) as pool:
        return pool.map(_call, items, 1)


def _call(item):
    return _work(item)


def main(argv):
    options = dict(a[2:].split('=', 1) for a in argv if a.startswith('--') and '=' in a)
    folder = next(a for a in argv if not a.startswith('--'))
    out = options.get('out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets'))
    os.makedirs(out, exist_ok=True)
    source = Source(folder, options.get('cache'))
    ref = anatomy.Reference(source)
    only = options.get('only', '').split(',') if options.get('only') else None
    numbers = [k for k, person in enumerate(cast.PEOPLE) if not only or person['name'] in only]

    wanted = {id(cell): name for name, cell in paint.cells().items()}
    ground = face.Ground(ref, atlas.FACES[0])

    def make(number):
        person, began = cast.PEOPLE[number], time.time()
        body, pieces, field = dress(source, ref, person, number)
        report = []
        # Dense meshes take a second instead of ten, to look at clothes.
        meshes, dark = ([figure.whole(pieces)] * 3, {}) if 'dense' in options else figure.levels(pieces, body.joints, report=report, wanted=wanted)
        print(person['name'], [(len(v), len(t)) for v, t in meshes], f'{time.time() - began:.1f}s', *report[-1:], flush=True)
        return dict(name=person['name'], role=person['role'], sex=person['sex'], height=rig.HEIGHT, width=round(body.width, 4),
                    joints=np.round(body.joints, 4).tolist(), colors=person['colors'], meshes=meshes), {**dark, **paint.roots(ref, number, field)}
    made = in_parallel(make, numbers, int(options.get('jobs', 3)))
    models = [model for model, _ in made]
    dark = {}
    # What several people wear is only as dark as on the brightest of them.
    for _, more in made:
        dark = {**dark, **{name: np.maximum(image, dark.get(name, image)) for name, image in more.items()}}
    size = export.write(out, models, dict(
        version=1, vertexBytes=24, metres=export.METRES,
        atlas=dict(size=1024, columns=2, origin='top left', note='every model uses both pictures: u runs over them side by side, below .5 the first, above it the second'),
        tint=dict(neutral=128, space='display', note='finish 1 to 5: albedo = tint * texel * 2 in display values, 0, 6 and 7 as painted; colors holds the tints a model was made for'),
        finishes=['as painted', 'skin', 'hair', 'coat with its sleeves', 'trousers or skirt', 'shoes', 'eyes', 'gear'],
        bones=list(rig.BONES), parents=rig.PARENTS, textures=list(TEXTURES)))
    pictures = paint.paint(source, ground, cast.PEOPLE, dark).save(out, TEXTURES, (86, 84))
    print('people.bin', size, 'pictures', pictures)


if __name__ == '__main__':
    main(sys.argv[1:])
