#!/usr/bin/env python3
"""Contact sheet: sheet.py out.jpg cols width image[=label] ..."""
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, width = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
items = [a.split('=', 1) if '=' in a else [a, a.split('/')[-1].rsplit('.', 1)[0]] for a in sys.argv[4:]]
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', max(12, width // 34))
tiles = []
for path, label in items:
    im = Image.open(path).convert('RGB')
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    box = d.textbbox((0, 0), label, font=font)
    d.rectangle((0, 0, box[2] + 12, box[3] + 8), fill=(0, 0, 0))
    d.text((6, 3), label, fill=(255, 255, 255), font=font)
    tiles.append(im)
h = max(t.height for t in tiles)
rows = -(-len(tiles) // cols)
sheet = Image.new('RGB', (cols * width, rows * h))
for i, t in enumerate(tiles):
    sheet.paste(t, (i % cols * width, i // cols * h))
sheet.save(out, quality=88)
print(out, sheet.size)
