#!/usr/bin/env python3
"""Build the physically based texture library in public/art/pbr/.

Every material becomes two seamless 1024 px WebP files that share a layer index:
  <name>-color.webp   base colour, sRGB
  <name>-detail.webp  R, G = tangent normal X, Y (OpenGL: +Y points to the top of the image)
                      B = roughness. Linear data, never decode it as sRGB.

The scans are downloaded files, so run the tool with -I and keep them outside the repository:
  python3 -I tools/art/build-pbr.py ~/scratch/pbr --fetch      download what is missing, then build
  python3 -I tools/art/build-pbr.py ~/scratch/pbr              rebuild from the same downloads
  python3 -I tools/art/build-pbr.py ~/scratch/pbr --only brick rust --sheet ~/scratch/sheet.jpg

Needs numpy, scipy, Pillow with WebP support and the cwebp command (package "webp").
"""

import argparse
import io
import json
import re
import subprocess
import tempfile
import urllib.request
import zipfile
from collections.abc import Callable, Iterator, Sequence
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.fft import fftfreq, irfft2, rfft2, rfftfreq
from scipy.ndimage import convolve1d
from scipy.sparse.linalg import LinearOperator, cg

REPO = Path(__file__).resolve().parents[2]
OUTPUT = REPO / 'public' / 'art' / 'pbr'
SIZE = 1024
MAX_ENTRY_BYTES = 80_000_000
MIN_NORMAL_Z = 0.2  # keeps the slope finite where a scan is vertical
MAX_SLOPE = 2.5  # 68 degrees; steeper texels would sparkle, and lossy coding could push XY past length 1
FEATURES = 5, 10, 20  # texels; sizes of the spots that catch the eye in a repeating tile
STREAK = 2, 128  # texels across and along a line that is too long to repeat unseen
Image.MAX_IMAGE_PIXELS = 30_000_000
Spot = tuple[int, int, int]


@dataclass(frozen=True)
class Material:
    name: str
    asset: str  # 'ambientcg:<id>' or 'polyhaven:<id>'
    author: str
    metres: float  # real-world length of one tile edge
    albedo: tuple[float, float, float]  # target mean base colour, linear RGB
    roughness: tuple[float, float]  # target mean and spread
    quality: tuple[int, int]  # WebP quality for colour and detail
    radius: int = 48  # blur radius in texels above which variation is drift
    reach: float = 0.3  # furthest a spot's log brightness may stray from the mean
    cavity: float = 0.0  # exponent for scanned occlusion folded into the colour
    tint: float = 1.0  # how much of the scanned hue variation to keep
    aligned: bool = False  # courses or boards follow the tile axes, keep long lines
    mirrored: bool = False  # the published normal map has X reversed
    spots: tuple[Spot, ...] = ()  # (x, y, radius) of landmarks picked by eye
    mends: int = 0  # how many more landmarks to find and clone over


ACG = 'ambientCG'
# fmt: off
MATERIALS = (
    Material('asphalt', 'ambientcg:Asphalt020S', ACG, 1.85, (.095, .095, .092), (.87, .06), (76, 60),
             radius=24, mends=4),
    Material('asphaltPatched', 'ambientcg:Asphalt021', ACG, 1.85, (.085, .085, .082), (.89, .06), (76, 60),
             radius=32, tint=.6, spots=((112, 215, 60), (178, 200, 40), (690, 215, 110)), mends=6),
    Material('concrete', 'polyhaven:concrete_floor_worn_001', 'Dimitrios Savva, Rico Cilliers', 3.,
             (.32, .315, .30), (.80, .06), (84, 83), mirrored=True, mends=16),
    Material('concreteRough', 'ambientcg:Concrete025', ACG, .8, (.31, .305, .292), (.93, .05), (71, 52),
             radius=32, mends=8),
    Material('sidewalk', 'polyhaven:granular_concrete', 'Dario Barresi, Michael Jenkins', 2.4,
             (.30, .292, .272), (.86, .05), (76, 60), radius=40, mends=4),
    Material('brick', 'ambientcg:Bricks101', ACG, 2., (.27, .135, .09), (.87, .06), (80, 75),
             radius=64, reach=.16, aligned=True, spots=((818, 576, 44), (200, 532, 74))),
    Material('limestone', 'polyhaven:plastered_wall', 'Amal Kumar', 2., (.53, .50, .44), (.84, .05), (82, 66),
             radius=40, tint=.45, mends=6),
    Material('metalPanel', 'ambientcg:Metal041A', ACG, 2., (.42, .425, .42), (.45, .05), (92, 92),
             radius=64, mends=4),
    Material('roofing', 'ambientcg:Gravel035', ACG, 1.9, (.20, .20, .188), (.92, .05), (72, 55),
             radius=32, cavity=.4, mends=6),
    Material('grass', 'ambientcg:Grass004', ACG, 1.4, (.075, .115, .032), (.82, .07), (69, 49), radius=40),
    Material('soil', 'polyhaven:brown_mud_dry', 'Rob Tuytel', 1.3, (.185, .135, .085), (.95, .04), (65, 50),
             radius=24, reach=.25, cavity=.4, mends=14),
    Material('rubble', 'polyhaven:concrete_debris', 'Amal Kumar', 2., (.28, .265, .24), (.94, .04), (76, 53),
             radius=36, reach=.14, cavity=.5, mends=16),
    Material('bark', 'polyhaven:bark_willow_02', 'Charlotte Baglioni', 2.15, (.155, .125, .098), (.92, .05), (74, 57),
             radius=36, cavity=.5, tint=.6, mends=10),
    Material('woodPlanks', 'polyhaven:brown_planks_03', 'Rob Tuytel', 1., (.175, .155, .128), (.82, .07), (78, 72),
             reach=.14, aligned=True, spots=((30, 48, 40),)),
    Material('rust', 'polyhaven:rust_coarse_01', 'Dimitrios Savva, Rico Cilliers', 2.2,
             (.215, .085, .036), (.80, .08), (78, 72), radius=36, reach=.2, mends=14),
    Material('plasterInterior', 'polyhaven:white_stucco', 'Amal Kumar', 2., (.62, .61, .585), (.80, .04), (85, 73),
             radius=64),
)
# fmt: on


# --- sources ---------------------------------------------------------------------------------

MAP_NAMES = {
    'color': r'_Color\.jpg$|_diff_2k\.jpg$',
    'normal': r'_NormalGL\.jpg$|_nor_gl_2k\.png$',
    'roughness': r'_Roughness\.jpg$|_rough_2k\.png$',
    'occlusion': r'_AmbientOcclusion\.jpg$|_ao_2k\.png$',
}


def request(url: str) -> bytes:
    if not url.startswith('https://'):
        raise ValueError(f'refusing to fetch {url}')
    query = urllib.request.Request(url, headers={'User-Agent': 'pbr-texture-fetch/1.0'})
    with urllib.request.urlopen(query, timeout=300) as reply:
        return reply.read()


def source_urls(asset: str) -> dict[str, str]:
    """Map file names to download URLs for one asset at 2K."""
    site, name = asset.split(':')
    if site == 'ambientcg':
        archive = f'{name}_2K-JPG.zip'
        return {archive: f'https://ambientcg.com/get?file={archive}'}
    files = json.loads(request(f'https://api.polyhaven.com/files/{name}'))
    kinds = {'Diffuse': 'jpg', 'nor_gl': 'png', 'Rough': 'png', 'AO': 'png'}
    urls = [files[kind]['2k'][suffix]['url'] for kind, suffix in kinds.items() if kind in files]
    if any(not url.startswith('https://dl.polyhaven.org/') for url in urls):
        raise ValueError(f'{asset}: unexpected download host')
    return {url.rsplit('/', 1)[1]: url for url in urls}


def source_folder(downloads: Path, asset: str) -> Path:
    site, name = asset.split(':')
    return downloads / f'{ {"ambientcg": "acg", "polyhaven": "ph"}[site] }_{name}'


def fetch(downloads: Path, asset: str) -> None:
    """Download one asset into its own new folder."""
    folder = source_folder(downloads, asset)
    if folder.exists():
        return
    data = {name: request(url) for name, url in source_urls(asset).items()}
    folder.mkdir(parents=True)
    for name, body in data.items():
        (folder / Path(name).name).write_bytes(body)
    print(f'fetched {asset} ({sum(map(len, data.values())) / 1e6:.0f} MB)')


def source_files(folder: Path) -> Iterator[tuple[str, bytes]]:
    """Yield (name, bytes) for every candidate map. Archives are read in place, never unpacked."""
    for path in sorted(folder.iterdir()):
        if path.suffix != '.zip':
            yield path.name, path.read_bytes()
            continue
        with zipfile.ZipFile(path) as archive:
            for entry in archive.infolist():
                if entry.file_size <= MAX_ENTRY_BYTES:
                    yield entry.filename, archive.read(entry)


def load_maps(folder: Path) -> dict[str, np.ndarray]:
    """Decode the maps of one scan to floats between 0 and 1."""
    maps = {}
    for name, body in source_files(folder):
        kind = next((kind for kind, pattern in MAP_NAMES.items() if re.search(pattern, name)), None)
        if kind is None:
            continue
        image = Image.open(io.BytesIO(body))
        if kind in ('color', 'normal'):
            maps[kind] = np.asarray(image.convert('RGB'), np.float32) / 255
        else:
            values = np.asarray(image, np.float32) / (65535 if image.mode.startswith('I') else 255)
            maps[kind] = values if values.ndim == 2 else values[..., 0]
    missing = {'color', 'normal', 'roughness'} - maps.keys()
    if missing:
        raise FileNotFoundError(f'{folder}: no {", ".join(sorted(missing))} map')
    return maps


# --- processing ------------------------------------------------------------------------------


def to_linear(srgb: np.ndarray) -> np.ndarray:
    return np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)


def to_srgb(linear: np.ndarray) -> np.ndarray:
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.maximum(linear, 0) ** (1 / 2.4) - 0.055)


def shrink(plane: np.ndarray) -> np.ndarray:
    """Resize one channel to SIZE. Wrapping the borders first keeps the tile seamless."""
    step = plane.shape[0] // SIZE
    if plane.shape != (SIZE * step, SIZE * step):
        raise ValueError(f'expected a square multiple of {SIZE}, got {plane.shape}')
    margin = 8
    padded = np.pad(plane, margin * step, mode='wrap').astype(np.float32)
    small = Image.fromarray(padded).resize((SIZE + 2 * margin,) * 2, Image.LANCZOS)
    return np.asarray(small)[margin:-margin, margin:-margin]


def per_channel(function: Callable[[np.ndarray], np.ndarray], image: np.ndarray) -> np.ndarray:
    return np.dstack([function(image[..., channel]) for channel in range(image.shape[2])])


def broad(image: np.ndarray, down: float, across: float | None = None) -> np.ndarray:
    """Gaussian blur of a tile on the torus. The radii are in texels, round when only one is given."""
    across = down if across is None else across
    squared = (down * fftfreq(SIZE)[:, None]) ** 2 + (across * rfftfreq(SIZE)) ** 2
    response = np.exp(-2 * np.pi**2 * squared).astype(np.float32)[..., None]
    return irfft2(rfft2(image, axes=(0, 1)) * response, (SIZE, SIZE), axes=(0, 1))


def drift(image: np.ndarray, radius: float) -> np.ndarray:
    """Broad variation in tone and hue. Lone bright or coloured spots are clipped to avoid halos."""
    grey = image.mean(2, keepdims=True)
    total = np.zeros_like(image)
    for part in (grey, image - grey):
        reach = 1.5 * part.std((0, 1))
        middle = part.mean((0, 1))
        total = total + broad(np.clip(part, middle - reach, middle + reach), radius)
    return total


def level(image: np.ndarray, material: Material) -> np.ndarray:
    """Strip broad drift, long straight streaks and uneven contrast.

    All three would show up as a grid once the tile repeats.
    """
    detail = image - drift(image, material.radius)
    detail = detail - detail.mean((0, 1))
    if not material.aligned:
        detail = detail - broad(detail, *STREAK) - broad(detail, *STREAK[::-1])
    energy = (detail**2).mean(2, keepdims=True)
    return detail * np.sqrt(energy.mean() / np.maximum(broad(energy, material.radius * 2), 1e-9))


def log_colour(maps: dict[str, np.ndarray], material: Material) -> np.ndarray:
    colour = np.log(np.maximum(per_channel(shrink, to_linear(maps['color'])), 1e-3))
    if material.cavity:
        colour = colour + material.cavity * np.log(np.clip(shrink(maps['occlusion']), 0.05, 1))[..., None]
    grey = colour.mean(2, keepdims=True)
    return grey + (colour - grey) * material.tint


def handedness(slope: np.ndarray) -> float:
    """Close to 1 for a true OpenGL normal map, negative when one axis is mirrored.

    The slopes of a real surface have no curl, so the two mixed derivatives must agree.
    """
    smooth = broad(slope, 1)
    x_along_up = np.roll(smooth[..., 0], 1, 0) - np.roll(smooth[..., 0], -1, 0)
    y_along_x = np.roll(smooth[..., 1], -1, 1) - np.roll(smooth[..., 1], 1, 1)
    return float(np.corrcoef(x_along_up.ravel(), y_along_x.ravel())[0, 1])


def slopes(maps: dict[str, np.ndarray], material: Material) -> np.ndarray:
    """Average slopes rather than unit vectors, which keeps the relief when texels are merged."""
    normal = (maps['normal'] * 2 - 1) * np.array([-1 if material.mirrored else 1, 1, 1], np.float32)
    normal = normal / np.maximum(np.linalg.norm(normal, axis=2, keepdims=True), 1e-4)
    slope = per_channel(shrink, normal[..., :2] / np.maximum(normal[..., 2:], MIN_NORMAL_Z))
    if handedness(slope) < 0:
        raise ValueError(f'{material.name}: one axis of the normal map is reversed, check Material.mirrored')
    return slope


def patch_mask(x: int, y: int, radius: float) -> np.ndarray:
    """Rounded square around a point on the torus: 1 inside, fading to 0 at the radius."""
    grid = np.arange(SIZE)
    across, down = (((grid - centre + SIZE // 2) % SIZE - SIZE // 2) / radius for centre in (x, y))
    edge = (across[None, :] ** 4 + down[:, None] ** 4) ** 0.25
    mask = np.clip((1 - edge) / 0.3, 0, 1)
    return (mask * mask * (3 - 2 * mask)).astype(np.float32)


def correlate(window: np.ndarray, image: np.ndarray) -> np.ndarray:
    """Sum of window * image for every shift of the image, on the torus."""
    return irfft2(np.conj(rfft2(window)) * rfft2(image), (SIZE, SIZE))


def strangeness(stack: np.ndarray, size: float) -> np.ndarray:
    """How far tone and contrast depart from the average look of the tile. The mean is 2."""
    tone = (broad(stack, size) ** 2).sum(2)
    grain = broad(((stack - broad(stack, size / 2)) ** 2).sum(2, keepdims=True), size)[..., 0]
    grain = np.log(grain / grain.mean()) ** 2
    return tone / tone.mean() + grain / grain.mean()


def worst_spot(stack: np.ndarray, done: Sequence[Spot]) -> Spot:
    """The place that would give the repeat away first, leaving out what was mended before."""
    maps = np.array([strangeness(stack[..., :5], size) for size in FEATURES])
    for x, y, radius in done:
        maps[:, patch_mask(x, y, radius) > 0.5] = 0
    index, y, x = np.unravel_index(maps.argmax(), maps.shape)
    return int(x), int(y), int(FEATURES[index] * 2.6 + 12)


def cover(stack: np.ndarray, spot: Spot) -> np.ndarray:
    """Hide a landmark under a clone of the best fitting ordinary patch of the same tile.

    A good donor continues the surroundings across the rim and has nothing striking in it.
    """
    x, y, radius = spot
    inside = patch_mask(x, y, radius)
    rim = np.clip(patch_mask(x, y, radius * 1.4) - inside, 0, 1)
    smooth = broad(stack, 3)
    mismatch = correlate(rim, (smooth**2).sum(2))
    for channel in range(stack.shape[2]):
        mismatch = mismatch - 2 * correlate(rim * smooth[..., channel], smooth[..., channel])
    mismatch = mismatch / rim.sum() / (smooth**2).sum(2).mean()
    cost = mismatch + 0.3 * correlate(inside, strangeness(stack, 12)) / inside.sum()
    cost[patch_mask(0, 0, radius * 2) > 0] = np.inf
    down, across = np.unravel_index(cost.argmin(), cost.shape)
    donor = np.roll(stack, (-down, -across), (0, 1))
    return stack + (donor - stack) * inside[..., None]


def mend(stack: np.ndarray, material: Material) -> np.ndarray:
    done = list(material.spots)
    for spot in done:
        stack = cover(stack, spot)
    for _ in range(material.mends):
        spot = worst_spot(stack, done)
        stack, done = cover(stack, spot), [*done, spot]
    return stack


def tame(image: np.ndarray, reach: float) -> np.ndarray:
    """Pull in areas that are much darker, lighter or more colourful than the rest of the tile.

    The base layer is a self-guided filter: it follows the edges of a stone or a brick, so the
    correction stops there too. A plain blur would leave a halo, and scaling would erase the grain.
    """
    mean = broad(image, 12)
    variance = broad(image**2, 12) - mean**2
    keep = variance / (variance + 2 * image.var((0, 1)))
    base = broad(keep, 12) * image + broad(mean * (1 - keep), 12)
    return image - base + reach * np.tanh(base / reach)


def surface(maps: dict[str, np.ndarray], material: Material) -> tuple[np.ndarray, np.ndarray]:
    """Turn a scan into an even tile: linear base colour, and normal XY plus roughness as 0..1."""
    parts = log_colour(maps, material), slopes(maps, material), shrink(maps['roughness'])[..., None]
    stack = mend(np.dstack([level(part, material) for part in parts]), material)

    colour = np.exp(tame(stack[..., :3], material.reach))
    colour = colour * (np.array(material.albedo) / colour.mean((0, 1)))

    slope = stack[..., 3:5] - stack[..., 3:5].mean((0, 1))
    steepness = np.sqrt((slope**2).sum(2, keepdims=True)) + 1e-6
    slope = slope * (MAX_SLOPE * np.tanh(steepness / MAX_SLOPE) / steepness)
    normal = slope / np.sqrt(1 + (slope**2).sum(2, keepdims=True))
    mean, spread = material.roughness
    rough = (stack[..., 5] - stack[..., 5].mean()) / max(stack[..., 5].std(), 1e-4) * spread + mean
    return np.clip(colour, 0, 1), np.clip(np.dstack([normal * 0.5 + 0.5, np.maximum(rough, 0.04)]), 0, 1)


# --- encoding --------------------------------------------------------------------------------

LUMA_GAIN = 255 / 219
CHROMA = np.array([[0, 1.596], [-0.391, -0.813], [2.018, 0]])  # what u and v add to R, G and B
FIT_WEIGHT = np.array([1, 1, 0.12]) / 2.12  # normal X, normal Y, roughness


def to_bytes(image: np.ndarray) -> np.ndarray:
    return np.round(np.clip(image, 0, 1) * 255).astype(np.uint8)


def chroma_smooth(plane: np.ndarray) -> np.ndarray:
    """Not wrapped: the decoder repeats the outermost samples, and the fit has to match it there."""
    kernel = 0.25, 0.5, 0.25
    return convolve1d(convolve1d(plane, kernel, 0, mode='nearest'), kernel, 1, mode='nearest')


def chroma_up(plane: np.ndarray) -> np.ndarray:
    """The bilinear chroma upsampling of libwebp's decoder."""
    return chroma_smooth(plane.repeat(2, 0).repeat(2, 1))


def chroma_down(plane: np.ndarray) -> np.ndarray:
    """Adjoint of chroma_up, scaled so a constant stays the same."""
    return chroma_smooth(plane).reshape(SIZE // 2, 2, SIZE // 2, 2).mean((1, 3))


def fit_planes(detail: np.ndarray) -> list[np.ndarray]:
    """Find the YUV 4:2:0 planes that decode closest to a detail map.

    Lossy WebP halves the chroma resolution. The usual conversion then smears normal X into normal Y
    and flattens the relief under a sun on one diagonal, at any quality setting. Solving for the
    planes keeps both axes equally sharp in the same number of bytes.
    """
    wanted = detail.astype(np.float64) * 255
    leftover = np.eye(3) - FIT_WEIGHT  # what remains of a colour once the best luma is taken out
    mix = leftover @ CHROMA
    weighted = FIT_WEIGHT[:, None] * mix
    normal, shape = mix.T @ weighted, (2, SIZE // 2, SIZE // 2)

    def apply(vector: np.ndarray) -> np.ndarray:
        u, v = (chroma_up(plane) for plane in vector.reshape(shape))
        return np.concatenate([chroma_down(row[0] * u + row[1] * v).ravel() for row in normal])

    residue = (wanted @ leftover.T) @ weighted
    goal = np.concatenate([chroma_down(residue[..., axis]).ravel() for axis in (0, 1)])
    solved, _ = cg(LinearOperator((goal.size, goal.size), apply), goal, maxiter=24)
    chroma = np.clip(np.round(solved.reshape(shape)), -112, 112)
    full = np.dstack([chroma_up(plane) for plane in chroma])
    luma = ((wanted - full @ CHROMA.T) @ FIT_WEIGHT) / LUMA_GAIN + 16
    return [np.clip(np.round(luma), 16, 235).astype(np.uint8), *(chroma + 128).astype(np.uint8)]


def cwebp(path: Path, quality: int, source: bytes, *options: str) -> int:
    with tempfile.NamedTemporaryFile(suffix='.raw') as scratch:
        scratch.write(source)
        scratch.flush()
        command = ['cwebp', '-quiet', '-m', '6', '-q', str(quality), *options, scratch.name, '-o', str(path)]
        subprocess.run(command, check=True)
    return path.stat().st_size


def write_colour(path: Path, colour: np.ndarray, quality: int) -> int:
    png = io.BytesIO()
    Image.fromarray(to_bytes(to_srgb(colour))).save(png, 'PNG', compress_level=1)
    return cwebp(path, quality, png.getvalue(), '-sharp_yuv')


def write_detail(path: Path, detail: np.ndarray, quality: int) -> int:
    planes = b''.join(plane.tobytes() for plane in fit_planes(detail))
    return cwebp(path, quality, planes, '-s', str(SIZE), str(SIZE))


def build(downloads: Path, material: Material, output: Path) -> None:
    colour, detail = surface(load_maps(source_folder(downloads, material.asset)), material)
    colour_bytes = write_colour(output / f'{material.name}-color.webp', colour, material.quality[0])
    detail_bytes = write_detail(output / f'{material.name}-detail.webp', detail, material.quality[1])
    print(f'{material.name:16s} colour {colour_bytes / 1000:5.0f} kB   detail {detail_bytes / 1000:5.0f} kB')


# --- outputs ---------------------------------------------------------------------------------


def read_webp(output: Path, material: Material, kind: str) -> np.ndarray:
    with Image.open(output / f'{material.name}-{kind}.webp') as image:
        return np.asarray(image.convert('RGB'), np.float32) / 255


def manifest_entry(output: Path, layer: int, material: Material) -> dict[str, object]:
    """Measure the averages on the decoded files, because those are what the renderer samples."""
    site, name = material.asset.split(':')
    colour = to_linear(read_webp(output, material, 'color')).mean((0, 1))
    page = {'ambientcg': f'https://ambientcg.com/a/{name}', 'polyhaven': f'https://polyhaven.com/a/{name}'}[site]
    return {
        'name': material.name,
        'layer': layer,
        'metres': material.metres,
        'averageColor': [round(float(value), 4) for value in colour],
        'averageRoughness': round(float(read_webp(output, material, 'detail')[..., 2].mean()), 4),
        'source': f'{ {"ambientcg": "ambientCG", "polyhaven": "Poly Haven"}[site] } {name}',
        'author': material.author,
        'url': page,
        'license': 'CC0-1.0',
    }


def lit(colour: np.ndarray, detail: np.ndarray, sun: tuple[float, float, float] = (-0.48, 0.52, 0.71)) -> np.ndarray:
    """Shade a tile from above with a low sun so relief and gloss can be judged by eye."""
    slope = detail[..., :2] * 2 - 1
    normal = np.dstack([slope, np.sqrt(np.clip(1 - (slope**2).sum(2), 0.02, 1))])
    towards = np.array(sun) / np.linalg.norm(sun)
    half = (towards + (0, 0, 1)) / np.linalg.norm(towards + (0, 0, 1))
    facing, sharp = np.clip(normal @ towards, 0, 1), np.clip(normal @ half, 0, 1)
    alpha = detail[..., 2] ** 4
    shine = alpha / (np.pi * (sharp**2 * (alpha - 1) + 1) ** 2) * 0.04 * facing
    light = to_linear(colour) * (facing * 1.15 + 0.3 * normal[..., 2])[..., None] + shine[..., None] * 0.3
    return to_srgb(np.clip(light, 0, 1))


def contact_sheet(output: Path, path: Path) -> None:
    """Two views per material: a 4 x 4 tiling to expose repeats and a 1:1 crop, both in sunlight."""
    cell, pad, columns = 480, 26, 4
    rows = -(-len(MATERIALS) // columns)
    sheet = Image.new('RGB', (columns * (cell + 8), rows * (cell * 2 + pad + 8)), (18, 19, 22))
    draw, font = ImageDraw.Draw(sheet), ImageFont.load_default(17)
    for layer, material in enumerate(MATERIALS):
        x, y = layer % columns * (cell + 8), layer // columns * (cell * 2 + pad + 8)
        shaded = lit(read_webp(output, material, 'color'), read_webp(output, material, 'detail'))
        view = Image.fromarray(to_bytes(shaded))
        tile = view.resize((cell // 4,) * 2, Image.LANCZOS)
        for step in range(16):
            sheet.paste(tile, (x + step % 4 * (cell // 4), y + pad + step // 4 * (cell // 4)))
        sheet.paste(view.crop((0, 0, cell, cell)), (x, y + pad + cell + 2))
        label = f'{layer} {material.name}  {material.metres:g} m  {material.asset}'
        draw.text((x + 4, y + 4), label, (240, 240, 240), font)
    path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(path, quality=90)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('downloads', type=Path, help='scratch folder with one directory per scan')
    parser.add_argument('--fetch', action='store_true', help='download missing scans first')
    parser.add_argument('--only', nargs='+', default=[], metavar='NAME', help='rebuild just these materials')
    parser.add_argument('--sheet', type=Path, help='also write a contact sheet here')
    options = parser.parse_args()
    downloads = options.downloads.expanduser().resolve()
    if downloads.is_relative_to(REPO):
        parser.error('keep the raw downloads outside the repository')
    unknown = set(options.only) - {material.name for material in MATERIALS}
    if unknown:
        parser.error(f'unknown material: {", ".join(sorted(unknown))}')

    OUTPUT.mkdir(parents=True, exist_ok=True)
    for material in MATERIALS:
        if options.only and material.name not in options.only:
            continue
        if options.fetch:
            fetch(downloads, material.asset)
        build(downloads, material, OUTPUT)
    entries = [manifest_entry(OUTPUT, layer, material) for layer, material in enumerate(MATERIALS)]
    (OUTPUT / 'manifest.json').write_text(json.dumps(entries, indent=2) + '\n')
    total = sum(path.stat().st_size for path in OUTPUT.glob('*.webp'))
    print(f'{len(entries)} materials, {total / 1e6:.2f} MB in {OUTPUT}')
    if options.sheet:
        contact_sheet(OUTPUT, options.sheet.expanduser())


if __name__ == '__main__':
    main()
