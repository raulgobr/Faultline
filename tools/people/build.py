#!/usr/bin/env python3
"""Builds src/assets/people.bin, people.json and the six pictures.

Usage: python3 -I tools/people/build.py <makehuman checkout> [--out=src/assets] [--only=name,name] [--cache=folder] [--jobs=3]
  --only     a few people, and only the cells that they use are painted. Always give --out as well then.
  --dense=1  skips the reduction: a second instead of ten, to look at shapes
  --paint=0  skips the pictures, --mesh=0 is for a look at the pictures: dense meshes, no baked shade

The checkout is the public repository makehumancommunity/makehuman. Only data
under CC0 is read, see ARTWORK.md. Needs numpy, scipy and Pillow.
"""
import multiprocessing
import os
import pickle
import sys
import time
import traceback

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from source import Source, morph
import anatomy
import atlas
import body as rig
import canvas as easel
import cast
import export
import fabric
import face
import figure
import gear
import hair
import outfit
import paint
import spectacles
import wear

# The colour of all sheets, then the relief of all, and how well each is kept.
SHEETS = ('people-skin', 'people-wear', 'people-hair')
TEXTURES = tuple(name + '.webp' for name in SHEETS) + tuple(name + '-relief.webp' for name in SHEETS)
QUALITY = (86, 82, 84, 80, 78, 88)
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'assets')
FINISHES = ['as painted', 'skin', 'hair', 'coat with its sleeves', 'trousers or skirt', 'shoes', 'eyes', 'gear']


def pair(entry):
    """'name' or ('name', options) -> name, options"""
    name, options = (entry, {}) if isinstance(entry, str) or entry is None else entry
    return name, {k: atlas.TEXT[v] if k == 'text' else v for k, v in options.items()}


def dress(source, ref, person, number, slot):
    woman = person['sex'] == 'female'
    body = rig.Body(source, morph(source, woman=woman, **person['body']))
    # Eyes, lashes and lips differ from head to head.
    body.person = person
    tailor = wear.Tailor(source, body, seed=number + 1, build=.88 if woman else 1.)
    pieces = anatomy.skin_pieces(source, body, ref, atlas.FACES[slot])
    if person.get('gloves'):
        anatomy.gloves(pieces, atlas.PLAIN[person['gloves']])
    if person.get('mask'):
        pieces.append(anatomy.balaclava(pieces[0], ref))
    pieces += anatomy.eye_pieces(source, body, person['eyes']) + anatomy.closed_eyes(body, ref, atlas.FACES[slot])
    name, options = pair(person['wear'])
    pieces += outfit.OUTFITS[name](tailor, **options)
    name, options = pair(person['hair'])
    locks, field = hair.grow(source, body, ref, tailor, name, **options)
    pieces += locks
    if person.get('hat'):
        name, options = pair(person['hat'])
        pieces += outfit.HATS[name](tailor, **options)
    if person.get('glasses'):
        pieces += spectacles.wear(tailor, anatomy.eye_middles(source, body), person['glasses'])
    return body, pieces, field


def in_parallel(work, items, jobs):
    """Runs work on every item in a few forked processes, keeps the order."""
    if jobs < 2 or len(items) < 2:
        return [work(item) for item in items]
    global _work
    # The forks know all of it already, only numbers travel to them.
    _work = lambda i: work(items[i])
    with multiprocessing.get_context('fork').Pool(jobs) as pool:
        return pool.map(_call, range(len(items)), 1)


def _call(i):
    return _work(i)


def kept(folder, name, make):
    """The result for somebody from an earlier run, or a new one that is kept.
    A mistake in one person must not cost the work on all others."""
    path = f'{folder}/{name}.pickle'
    if os.path.exists(path):
        with open(path, 'rb') as file:
            return pickle.load(file)
    try:
        result = make()
    except Exception:
        print('FAILED', name, traceback.format_exc(), flush=True)
        raise
    with open(path, 'wb') as file:
        pickle.dump(result, file)
    return result


def pictures(ref, numbers, dark, wanted, jobs):
    """Every module paints its own cells, every face is a task of its own."""
    ground = face.Ground(ref, atlas.FACES[0])

    slots = cast.slots()
    first = {slots[number]: number for number in reversed(numbers)}

    def one(slot, number):
        return lambda canvas: canvas.put(atlas.FACES[slot], *listed(face.paint(ground, cast.PEOPLE[number], slot, dark.get(f'FACES.{slot}'), dark.get(f'ROOTS.{slot}'))))
    listed = lambda image: image if isinstance(image, tuple) else (image,)
    tasks = [lambda canvas, module=module: module.pictures(canvas, dark) for module in (fabric, gear, hair, face)]
    tasks += [lambda canvas: paint.skin(canvas, dark)] + [one(*pair) for pair in first.items()]
    return paint.paint(tasks, easel.Canvas(wanted), jobs, in_parallel)


def main(argv):
    options = dict(a[2:].split('=', 1) for a in argv if a.startswith('--') and '=' in a)
    folder = next(a for a in argv if not a.startswith('--'))
    only = options['only'].split(',') if options.get('only') else None
    out, jobs = options.get('out', ASSETS), int(options.get('jobs', 3))
    if only and 'out' not in options:
        sys.exit('--only needs --out, or the whole cast would be lost')
    os.makedirs(out, exist_ok=True)
    source = Source(folder, options.get('cache'))
    ref = anatomy.Reference(source)
    numbers = [k for k, person in enumerate(cast.PEOPLE) if not only or person['name'] in only]
    wanted = {id(cell): name for name, cell in paint.cells().items()}
    slots = cast.slots()
    assert max(slots) < len(atlas.FACES), 'more heads than places for faces'
    dense = 'dense' in options or options.get('mesh') == '0'

    def make(number):
        person, began = cast.PEOPLE[number], time.time()
        body, pieces, field = dress(source, ref, person, number, slots[number])
        report, used = [], {id(p.cell) for p in pieces}
        meshes, dark = ([figure.whole(pieces, k) for k in range(4)], {}) if dense else figure.levels(pieces, body.joints, (person.get('close', figure.LEVELS[0]), *figure.LEVELS[1:]), report=report, wanted=wanted)
        print(person['name'], [(len(v), len(t)) for v, t in meshes], f'{time.time() - began:.1f}s', *report[:1 if only else 0], *report[-1:], flush=True)
        # Cells are other objects in another process, their names are not.
        cells = [name for name, cell in atlas.named().items() if id(cell) in used]
        return dict(name=person['name'], role=person['role'], sex=person['sex'], height=rig.HEIGHT, width=round(body.width, 4), old=bool(person['body']['age'] > .74),
                    clothes=person.get('clothes'), bag=bool(person.get('bag')), joints=np.round(body.joints, 4).tolist(), colors=person['colors'], meshes=meshes), {**dark, **paint.roots(ref, slots[number], field)}, cells
    # --keep=folder: whoever has a file there is not built again.
    keep = options.get('keep')
    if keep:
        os.makedirs(keep, exist_ok=True)
    made = in_parallel(lambda n: kept(keep, cast.PEOPLE[n]['name'], lambda: make(n)) if keep else make(n), numbers, jobs)
    dark, cells = {}, atlas.named()
    # What several people wear is only as dark as on the brightest of them.
    for _, more, _ in made:
        dark = {**dark, **{name: np.maximum(image, dark.get(name, image)) for name, image in more.items()}}
    size = export.write(out, [model for model, _, _ in made], dict(
        version=2, vertexBytes=24, metres=export.METRES,
        atlas=dict(size=atlas.SIZE, widths=list(atlas.WIDTHS), origin='top left', note='u runs over all sheets side by side'),
        tint=dict(neutral=128, space='display', note='finish 1 to 5: albedo = tint * texel * 2 in display values, 0, 6 and 7 as painted; colors holds the tints a model was made for'),
        finishes=FINISHES, bones=list(rig.BONES), parents=rig.PARENTS, textures=list(TEXTURES[:3]), relief=list(TEXTURES[3:])))
    print('people.bin', size)
    if options.get('paint') != '0':
        needed = [cells[name] for name in {name for _, _, used in made for name in used}] if only else None
        began = time.time()
        print('pictures', pictures(ref, numbers, dark, needed, jobs).save(out, TEXTURES, QUALITY, 2 if only else 6), f'{time.time() - began:.1f}s')


if __name__ == '__main__':
    main(sys.argv[1:])
