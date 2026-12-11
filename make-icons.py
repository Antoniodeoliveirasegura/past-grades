# Draws extension/icons/icon-{16,32,48,128}.png: black "PG" on a Boilermaker-gold rounded square, as in popup.html.
# Run: python3 make-icons.py   (needs Pillow). Store icons keep transparent padding; toolbar sizes use the full square.
import os
from PIL import Image, ImageDraw, ImageFont

FONT = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'  # shortcut: a macOS font, swap the path to build elsewhere
os.makedirs('extension/icons', exist_ok=True)
for size, pad in [(16, 0), (32, 1), (48, 3), (128, 16)]:  # 128: 96 px of art inside 16 px, as the Web Store asks
    s = 8  # drawn 8x, then scaled down, for smooth edges
    art = (size - 2 * pad) * s
    img = Image.new('RGBA', (size * s, size * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([pad * s, pad * s, pad * s + art - 1, pad * s + art - 1], radius=art * 0.22, fill='#cfb991')
    font = ImageFont.truetype(FONT, int(art * 0.5))
    d.text((size * s / 2, size * s / 2), 'PG', font=font, fill='#000', anchor='mm')
    img.resize((size, size), Image.LANCZOS).save(f'extension/icons/icon-{size}.png')
    print(f'icon-{size}.png')
