#!/usr/bin/env python3
"""Build public/art/sky from three CC0 photographs by Poly Haven.

Usage: python3 tools/art/build-sky.py <folder for the 4k .hdr originals> [day gold rain]

Missing originals are downloaded into that folder and checked against their
published MD5. Needs numpy, scipy, Pillow and the cwebp command.

For every look the tool
  1. grades the photo to the D65 white of the screen,
  2. finds the sun, turns the panorama until the sun stands at the wanted
     azimuth, lifts the disc out of the picture and measures its energy,
  3. fades the horizon into an even haze and drops the ground half,
  4. scales sun and sky together, so their measured ratio survives,
  5. packs the sky in two layers (see ENCODING) and measures the light from
     the file as a browser will decode it, not from the original.
"""
import hashlib
import io
import json
import re
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.optimize import linprog

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / 'public/art/sky'
DATA = ROOT / 'src/render/environment-data.js'
WIDTH, HEIGHT, HALF = 2048, 1024, 512
LUMA = np.array([.2126, .7152, .0722])

# A lossy WebP keeps about 219 brightness steps and half resolution colour.
# In a clear blue sky that shows as blocks and contour lines, and as coloured
# specks along the clouds. Two things prevent it:
# - Every channel is stretched so that the way from sky to cloud becomes a grey
#   ramp (low, span). Grey is stored in full resolution, the colour planes stay
#   almost empty.
# - The photographed ground is thrown away in any case, so its half of the file
#   carries what the upper half got wrong, amplified. That is worth three bits.
GAMMA = 2.2
FINE_GAIN = 16
NEUTRAL = 128 / 255
SKY_ROWS = 505          # rows below this one are haze made by the decoder
# Degrees below the horizon until the ground colour wins, away from the sun and
# below it. Low sun lights the haze in front of it, so it reaches further down
# there. The soft step also keeps the light within reach of nine harmonics.
HAZE_FADE = (35., 75.)
ENCODING = (
    'Rows 0-511 are the upper half of an equirectangular panorama: u=0.5 looks down -Z, u grows '
    'towards +X, row 0 is the zenith. c=((x*(1+knee/peak)/(x+knee))^(1/gamma)-low)/span for linear radiance x. '
    'Rows 512-1023 hold 128/255+(exact c-stored c)*fineGain for the pixel 512 rows higher. '
    'Decode: t=(low+span*(c+(fine-128/255)/fineGain))^gamma, x=knee*t/(1+knee/peak-t). '
    'From row skyRows down use row skyRows-1, averaged over 25 columns 3 apart, mixed into ground by '
    '1-exp(-(a/fade)^2)*(1-smoothstep(45,90,a)), a in degrees below that row and fade going from '
    'hazeFade[0] opposite the sun to hazeFade[1] under it.')

SOURCES = {
    'day': dict(
        id='kloofendal_48d_partly_cloudy_puresky', title='Kloofendal 48d Partly Cloudy (Pure Sky)',
        author='Greg Zaal, sky edit by Jarod Guest', quality=90,
        # 30 degrees off the avenues, over the left shoulder of the opening view.
        azimuth=-150., total=4., disc=1.7, peak=56.,
        # Shot at 5400 K. Half way to D65, and the violet cast of the blue moved to azure.
        balance=(1., .955, .88), azure=.06, haze=(.97, 1.01, 1.03)),
    'gold': dict(
        id='table_mountain_1_puresky', title='Table Mountain 1 (Pure Sky)',
        author='Greg Zaal, sky edit by Jarod Guest', quality=88,
        azimuth=55.05, total=2., disc=2.2, peak=28.,
        # The full step from the camera's 5400 K to D65 brings back the evening colour.
        balance=(1., .885, .73), azure=0., haze=(1.16, .935, .9)),
    'rain': dict(
        id='overcast_soil_puresky', title='Overcast Soil (Pure Sky)',
        author='Sergej Majboroda, sky edit by Jarod Guest', quality=84,
        azimuth=30., total=.9, disc=0., peak=6.,
        # No direct sun reaches the ground in this photo. A tenth of the light is moved
        # into a veiled sun, so shapes keep a lit side under the thinning cloud.
        veiled=.1, balance=(.965, 1., 1.045), azure=0., haze=(1., 1., 1.)),
}
URL = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/{}_4k.hdr'
API = 'https://api.polyhaven.com/files/{}'


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={'User-Agent': 'sky-asset-fetcher/1.0'})
    with urllib.request.urlopen(request, timeout=120) as reply:
        return reply.read()


def original(folder: Path, name: str) -> Path:
    path = folder / (name + '.hdr')
    if not path.exists():
        expected = json.loads(fetch(API.format(name)))['hdri']['4k']['hdr']['md5']
        data = fetch(URL.format(name))
        if hashlib.md5(data).hexdigest() != expected:
            raise SystemExit('Damaged download: ' + name)
        path.write_bytes(data)
    return path


def read_hdr(path: Path) -> np.ndarray:
    """Radiance RGBE with run-length encoded rows, as Poly Haven writes it."""
    data = path.read_bytes()
    start = data.index(b'\n\n') + 2
    end = data.index(b'\n', start)
    size = re.fullmatch(rb'-Y (\d+) \+X (\d+)', data[start:end])
    if not size:
        raise SystemExit('Unexpected orientation in ' + str(path))
    height, width = int(size[1]), int(size[2])
    raw = np.frombuffer(data, np.uint8)
    rows = np.empty((height, 4, width), np.uint8)
    at = end + 1
    for y in range(height):
        at += 4
        for channel in range(4):
            row, x = rows[y, channel], 0
            while x < width:
                count = data[at]
                if count > 128:
                    count -= 128
                    row[x:x + count] = data[at + 1]
                    at += 2
                else:
                    row[x:x + count] = raw[at + 1:at + 1 + count]
                    at += 1 + count
                x += count
    exponent = rows[:, 3].astype(np.int32)
    scale = np.where(exponent > 0, np.ldexp(1., exponent - 136), 0)
    return np.stack([(rows[:, c] + .5) * scale for c in range(3)], -1).astype(np.float32)


def sphere(width: int, height: int) -> tuple[np.ndarray, np.ndarray]:
    """Directions (+Y up, centre of the picture looks down -Z) and solid angles."""
    azimuth = (np.arange(width) + .5) / width * 2 * np.pi - np.pi
    polar = (np.arange(height) + .5) / height * np.pi
    ring = np.sin(polar)[:, None]
    d = np.stack([ring * np.sin(azimuth), np.repeat(np.cos(polar)[:, None], width, 1),
                  -ring * np.cos(azimuth)], -1)
    return d, (2 * np.pi / width * np.pi / height * np.sin(polar))[:, None]


def degrees_from(d: np.ndarray, direction: np.ndarray) -> np.ndarray:
    # The chord keeps its precision at small angles, acos of a dot product does not.
    return np.degrees(2 * np.arcsin(np.clip(np.linalg.norm(d - direction, axis=-1) / 2, 0, 1)))


def grade(rgb: np.ndarray, balance: tuple, azure: float) -> np.ndarray:
    rgb = rgb * np.array(balance)
    red = np.maximum(rgb[..., 0] - azure * (rgb[..., 2] - rgb[..., 0]), .25 * rgb[..., 0])
    return np.stack([red, rgb[..., 1], rgb[..., 2]], -1)


def find_light(rgb: np.ndarray, veiled: float) -> np.ndarray:
    """Centre of the disc, or of the brightest opening in a closed cloud cover."""
    d, solid = sphere(rgb.shape[1], rgb.shape[0])
    light = rgb @ LUMA
    if veiled:
        light = ndimage.gaussian_filter(light, 12, mode='wrap')
    light[rgb.shape[0] // 2:] = 0
    y, x = np.unravel_index(np.argmax(light), light.shape)
    near = degrees_from(d, d[y, x]) < (6 if veiled else 1.2)
    weight = np.where(near, light, 0)
    weight = np.maximum(weight - .7 * light.max(), 0) if veiled else weight
    centre = (d * (weight * solid)[..., None]).sum((0, 1))
    return centre / np.linalg.norm(centre)


def turn(rgb: np.ndarray, sun: np.ndarray, azimuth: float) -> tuple[np.ndarray, np.ndarray]:
    """Shift whole columns, so nothing is resampled, and report where the sun landed."""
    width = rgb.shape[1]
    now = np.degrees(np.arctan2(sun[0], -sun[2]))
    shift = round((azimuth - now) / 360 * width)
    a = np.radians(shift / width * 360)
    turned = np.array([sun[0] * np.cos(a) - sun[2] * np.sin(a), sun[1],
                       sun[0] * np.sin(a) + sun[2] * np.cos(a)])
    return np.roll(rgb, shift, 1), turned


def lift_sun(rgb: np.ndarray, sun: np.ndarray, radius: float) -> tuple[np.ndarray, np.ndarray]:
    """Replace the disc by the sky around it. Returns the picture and the energy taken out."""
    d, solid = sphere(WIDTH, HEIGHT)
    angle = degrees_from(d, sun)
    inside, ring = angle < radius, (angle >= radius) & (angle < radius * 1.35)
    chord = np.linalg.norm(d[inside][:, None] - d[ring][None], axis=-1)
    weight = chord ** -3.
    out = rgb.copy()
    out[inside] = np.exp(weight @ np.log(rgb[ring]) / weight.sum(1, keepdims=True))
    return out, ((rgb - out) * solid[..., None])[inside].sum(0)


def even_horizon(rgb: np.ndarray, tint: tuple) -> np.ndarray:
    """Fade the last degrees into a haze that changes slowly around the city."""
    elevation = 90 - (np.arange(HALF) + .5) * 180 / HEIGHT
    # City air colours the lowest sky. The photographs come from clean country air.
    rgb = rgb[:HALF] * np.array(tint) ** np.exp(-(elevation / 13) ** 2)[:, None, None]
    band = rgb[int(HALF - 4.5 / 180 * HEIGHT):int(HALF - 1.2 / 180 * HEIGHT)]
    even = ndimage.gaussian_filter1d(np.exp(np.log(band).mean(0)), 26, axis=0, mode='wrap')
    t = np.clip((elevation - 1.3) / 4.2, 0, 1)
    share = (t * t * (3 - 2 * t))[:, None, None]
    return np.exp(np.log(rgb[:HALF]) * share + np.log(even)[None] * (1 - share))


def complete(sky: np.ndarray, ground: np.ndarray, sun: np.ndarray) -> np.ndarray:
    """What the decoder does below the horizon."""
    full = np.empty((HEIGHT, WIDTH, 3))
    full[:SKY_ROWS] = sky[:SKY_ROWS]
    below = np.arange(HEIGHT - SKY_ROWS)[:, None] * 180 / HEIGHT
    away = (np.arange(WIDTH) + .5) / WIDTH * 2 * np.pi - np.pi - np.arctan2(sun[0], -sun[2])
    fade = HAZE_FADE[0] + (HAZE_FADE[1] - HAZE_FADE[0]) * (.5 + .5 * np.cos(away))
    low = np.clip((below - 45) / 45, 0, 1)
    keep = (np.exp(-(below / fade) ** 2) * (1 - low * low * (3 - 2 * low)))[..., None]
    row = np.mean([np.roll(sky[SKY_ROWS - 1], 3 * k, 0) for k in range(-12, 13)], 0)
    full[SKY_ROWS:] = row[None] * keep + ground * (1 - keep)
    return full


def shrink(rgb: np.ndarray, step: int) -> np.ndarray:
    h, w = rgb.shape[0] // step, rgb.shape[1] // step
    return rgb.reshape(h, step, w, step, 3).mean((1, 3))


def irradiance(rgb: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """Brute force integral over every texel, divided by pi."""
    small = shrink(rgb, 8)
    d, solid = sphere(small.shape[1], small.shape[0])
    energy = (small * solid[..., None]).reshape(-1, 3)
    facing = np.maximum(normals @ d.reshape(-1, 3).T, 0)
    return facing @ energy / np.pi


def fibonacci(count: int) -> np.ndarray:
    i = np.arange(count) + .5
    y, a = 1 - 2 * i / count, i * np.pi * (3 - 5 ** .5)
    ring = np.sqrt(1 - y * y)
    return np.stack([ring * np.cos(a), y, ring * np.sin(a)], -1)


def basis(n: np.ndarray) -> np.ndarray:
    x, y, z = n[..., 0], n[..., 1], n[..., 2]
    return np.stack([np.ones_like(x), y, z, x, x * y, y * z, 3 * z * z - 1, x * z, x * x - y * y], -1)


def fit_harmonics(rgb: np.ndarray) -> tuple[np.ndarray, float]:
    """Nine colours with the smallest possible worst relative error over all normals."""
    normals = fibonacci(900)
    wanted, terms = irradiance(rgb, normals), basis(normals)
    result, worst = [], 0
    for c in range(3):
        b = wanted[:, c:c + 1]
        solution = linprog([0] * 9 + [1], A_ub=np.block([[terms, -b], [-terms, -b]]),
                           b_ub=np.concatenate([b, -b])[:, 0], bounds=[(None, None)] * 9 + [(0, None)])
        result.append(solution.x[:9])
        worst = max(worst, solution.x[9])
    return np.array(result).T, worst


def curve(x: np.ndarray, knee: float, peak: float) -> np.ndarray:
    return (np.clip(x, 0, peak) * (1 + knee / peak) / (x + knee)) ** (1 / GAMMA)


def uncurve(c: np.ndarray, knee: float, peak: float) -> np.ndarray:
    t = np.clip(c, 0, 1) ** GAMMA
    return knee * t / (1 + knee / peak - t)


def webp(layers: np.ndarray, quality: int) -> tuple[bytes, np.ndarray]:
    pixels = np.round(np.clip(layers, 0, 1) * 255).astype(np.uint8)
    with tempfile.TemporaryDirectory() as folder:
        source, target = Path(folder, 'in.png'), Path(folder, 'out.webp')
        Image.fromarray(pixels).save(source, compress_level=1)
        # One segment and no deblocking: the upper half then decodes the same
        # whatever the lower half contains.
        subprocess.run(['cwebp', '-quiet', '-q', str(quality), '-m', '6', '-sns', '0', '-segments', '1',
                        '-f', '0', '-sharp_yuv', '-metadata', 'none', str(source), '-o', str(target)], check=True)
        data = target.read_bytes()
    return data, np.asarray(Image.open(io.BytesIO(data)).convert('RGB')) / 255.


def grey_axis(exact: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Offset and stretch per channel that turn the main colour axis into grey."""
    sample = exact[::3, ::3].reshape(-1, 3)
    middle = sample.mean(0)
    axis = np.linalg.eigh(np.cov((sample - middle).T))[1][:, 2]
    axis = np.maximum(np.abs(axis), .2)
    along = (sample - middle) / axis
    first, last = np.percentile(along, .002), along.max()
    return middle + first * axis, (last - first) * axis


def unpack(image: np.ndarray, knee: float, peak: float, low: np.ndarray, span: np.ndarray) -> np.ndarray:
    return uncurve(low + span * (image[:HALF] + (image[HALF:] - NEUTRAL) / FINE_GAIN), knee, peak)


def pack(sky: np.ndarray, knee: float, peak: float, quality: int) -> tuple:
    exact = curve(sky, knee, peak)
    low, span = (np.round(v, 5) for v in grey_axis(exact))
    exact = np.clip((exact - low) / span, 0, 1)
    # Busy cloud hides coarse steps. Spend the fine layer on the smooth parts.
    tone = np.log(sky @ LUMA)
    busy = ndimage.uniform_filter(np.abs(tone - ndimage.uniform_filter(tone, 5)), 9)
    useful = np.clip((.05 - busy) / .035, 0, 1)[..., None]
    # Both ends of a row meet in the game, and the haze continues the last rows.
    useful[:, :8] = useful[:, -8:] = useful[SKY_ROWS - 12:] = 1
    fine, before = np.full_like(exact, NEUTRAL), None
    for _ in range(8):
        data, image = webp(np.concatenate([exact, fine]), quality)
        if before is not None and np.array_equal(before, image[:SKY_ROWS]):
            return data, image, low, span
        before = image[:SKY_ROWS]
        fine = NEUTRAL + (exact - image[:HALF]) * FINE_GAIN * useful
    raise SystemExit('The coarse layer did not settle')


def smooth_error(result: np.ndarray, wanted: np.ndarray) -> tuple[float, float]:
    tone = np.log(wanted @ LUMA)
    busy = ndimage.uniform_filter(np.abs(tone - ndimage.uniform_filter(tone, 9)), 15)
    calm = busy < .006
    calm[:12] = calm[SKY_ROWS - 4:] = False
    blur = (1.2, 1.2, 0)
    difference = ndimage.gaussian_filter(np.log(result), blur) - ndimage.gaussian_filter(np.log(wanted), blur)
    return float(np.sqrt((difference[calm] ** 2).mean())), float(calm.mean())


def colour_error(result: np.ndarray, wanted: np.ndarray) -> float:
    """Worst thousandth of the hue error, where clouds meet the blue."""
    ratio = [np.log(np.maximum(v, 1e-4) / np.maximum(v @ LUMA, 1e-4)[..., None]) for v in (result, wanted)]
    return float(np.percentile(np.abs(ratio[0] - ratio[1])[12:SKY_ROWS - 4].max(-1), 99.9))


def rounded(values: np.ndarray, digits: int = 5) -> list:
    return np.round(np.asarray(values, float), digits).tolist()


def build(look: str, folder: Path) -> dict:
    s = SOURCES[look]
    veiled = s.get('veiled', 0)
    photo = grade(read_hdr(original(folder, s['id'])), s['balance'], s['azure'])
    photo, sun = turn(photo, find_light(photo, veiled), s['azimuth'])
    photo = shrink(photo, 2)
    if veiled:
        lifted, taken = photo, np.zeros(3)
    else:
        lifted, taken = lift_sun(photo, sun, s['disc'])
    sky = even_horizon(lifted, s['haze'])
    # A grey-brown city under this light: albedo about 0.25, streets mostly in shade.
    up = np.array([[0., 1., 0.]])
    level = irradiance(complete(sky, np.zeros(3), sun), up)[0] + .6 * sun[1] * taken / np.pi
    ground = np.array([.296, .262, .226]) * level
    toward = irradiance(complete(sky, ground, sun), sun[None])[0]
    if veiled:
        opening = photo[degrees_from(sphere(WIDTH, HEIGHT)[0], sun) < 3].mean(0)
        taken = opening / (opening @ LUMA) * (toward @ LUMA) * veiled / (1 - veiled) * np.pi
    scale = s['total'] / ((taken / np.pi + toward) @ LUMA)
    sky, ground, colour = sky * scale, ground * scale, taken / np.pi * scale
    limit = np.minimum(1, s['peak'] / np.maximum(sky.max(-1), 1e-6))[..., None]
    sky = sky * limit
    knee = round(float(4.2 * np.median(sky[:SKY_ROWS] @ LUMA)), 3)
    data, image, low, span = pack(sky, knee, s['peak'], s['quality'])
    result = unpack(image, knee, s['peak'], low, span)
    full = complete(result, ground, sun)
    harmonics, worst = fit_harmonics(full)
    error, calm = smooth_error(result, sky)
    (ART / (look + '.webp')).write_bytes(data)
    probes = fibonacci(24)
    azimuth, elevation = np.degrees(np.arctan2(sun[0], -sun[2])), np.degrees(np.arcsin(sun[1]))
    print(f'{look}: {len(data) / 1024:.0f} KB, sun azimuth {azimuth:.2f} elevation {elevation:.2f}, '
          f'smooth error {100 * error:.2f}% over {100 * calm:.0f}% of the sky, worst colour error '
          f'{100 * colour_error(result, sky):.1f}%, harmonics within {100 * worst:.2f}%')
    toward = irradiance(full, sun[None])[0]
    height = sphere(WIDTH, HEIGHT)[0][..., 1]
    return {
        'file': look + '.webp', 'width': WIDTH, 'height': HEIGHT,
        'sun': rounded(sun, 6), 'sunAzimuth': round(float(azimuth), 2), 'sunElevation': round(float(elevation), 2),
        'sunColor': rounded(colour), 'sunIrradiance': rounded(colour * np.pi),
        'sh': rounded(harmonics),
        'skyIrradiance': {'up': rounded(irradiance(full, up)[0] * np.pi), 'towardSun': rounded(toward * np.pi)},
        'sunMeasured': not veiled,
        # Plain averages for fog and particles that need no picture.
        'zenith': rounded(full[height > .87].mean(0)), 'horizon': rounded(full[abs(height - .05) < .05].mean(0)),
        'ground': rounded(ground),
        'encoding': {'name': 'sky-two-layer', 'gamma': GAMMA, 'knee': knee, 'peak': s['peak'],
                     'low': rounded(low), 'span': rounded(span), 'fineGain': FINE_GAIN,
                     'skyRows': SKY_ROWS, 'hazeFade': list(HAZE_FADE), 'about': ENCODING},
        'probes': [{'normal': rounded(n), 'irradiance': rounded(e)} for n, e in zip(probes, irradiance(full, probes))],
        'source': s['title'], 'author': s['author'],
        'url': 'https://polyhaven.com/a/' + s['id'], 'license': 'CC0 1.0',
    }


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    ART.mkdir(parents=True, exist_ok=True)
    path = ART / 'manifest.json'
    manifest = json.loads(path.read_text()) if path.exists() else {}
    for look in sys.argv[2:] or SOURCES:
        manifest[look] = build(look, folder)
    manifest = {look: manifest[look] for look in SOURCES if look in manifest}
    text = json.dumps(manifest, indent=1)
    # Keep every vector on one line.
    text = re.sub(r'\[\s+([-\d.e,\s]+?)\s+\]', lambda m: '[' + re.sub(r'\s+', '', m[1]) + ']', text)
    path.write_text(text + '\n')
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text('// Written by tools/art/build-sky.py from the same numbers as public/art/sky/manifest.json.\n'
                    '// Bundled, so the offline file needs no fetch to know its light.\n'
                    'export const skies=' + text + '\n')


if __name__ == '__main__':
    main()
