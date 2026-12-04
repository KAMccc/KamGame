"""Bake the battle's recolored Foundry Strict clips from the publisher's 1.2.0 ZIP."""

import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile

from PIL import Image


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'Assets/Resources/BattleArt/PixelFx/Foundry'
NOTICE = ROOT / 'Assets/StreamingAssets/ThirdPartyNotices/pvfx-foundry.txt'

EMBER = ('#2d211c', '#523327', '#815037', '#b27648', '#d69b60', '#e6ba82', '#eed1a1')
COPPER = ('#29231f', '#4e3b2e', '#775638', '#a17a4d', '#c39b64', '#dfc18b')
DUST = ('#32312b', '#4c493b', '#665f4c', '#847963', '#a0957c', '#b5a98d')
MOSS = ('#272e27', '#3e4e39', '#596747', '#778359', '#99a479', '#bdc69a')
WARD = ('#263239', '#36505a', '#47747c', '#65959a', '#8bb7b6', '#bdd0c2')
FROST = ('#293841', '#374d5b', '#516e81', '#7293a4', '#99b7c4', '#c2d3d4')
BARK = ('#342926', '#584236', '#795b49', '#a17d62', '#bf9c7a', '#d7bc95')
PAPER = ('#3e332e', '#635144', '#87705b', '#a99476', '#ccbb9a', '#e1d2ad')

# Frame lists focus each one-shot on its readable shape at the game's shorter playback time.
CLIPS = (
    ('projectiles/fireball-flight', 'ember-flight', range(6), EMBER),
    ('projectiles/fireball-impact', 'ember-contact', (0, 1, 2, 3, 4, 6, 8, 10), EMBER),
    ('impacts/metal-clang', 'guard-contact', (0, 1, 2, 3, 5, 7), COPPER),
    ('smoke/landing-dust', 'tower-dust', (0, 1, 2, 3, 4, 6, 8, 10), DUST),
    ('impacts/block-guard', 'ward-block', (1, 2, 3, 4, 6, 8), WARD, (21, 26)),
    ('arcane/shield-shatter', 'ward-break', (5, 6, 7, 8, 10, 12, 14, 16), WARD, (27, 40)),
    ('melee/spear-thrust', 'blade-tip', (1, 2, 3, 4, 6, 8), COPPER, (40, 18)),
    ('melee/scythe-reap', 'banner-sweep', (1, 2, 3, 4, 6, 8), MOSS, (54, 56)),
    ('melee/shadow-claw', 'enemy-claw', (1, 2, 3, 4, 6, 8), BARK),
    ('impacts/punch-hit', 'heavy-contact', (1, 2, 3, 4, 6, 8), DUST),
    ('projectiles/acid-glob-impact', 'spore-contact', (1, 2, 3, 4, 6, 9, 12, 15), MOSS, (38, 38)),
    ('nature/bloom-heal', 'medicine-heal', (1, 3, 5, 7, 9, 12, 15, 18), MOSS),
    ('projectiles/acid-glob-flight', 'spore-flight', (0, 1, 2, 3, 4, 5), MOSS, (38, 16)),
    ('projectiles/ice-shard', 'chill-flight', (6, 7, 8, 9), FROST, (88, 25)),
    ('impacts/hit-spark', 'hurt-soft', (1, 2, 3, 5), DUST),
    ('impacts/wood-splinter', 'hurt-wood', (1, 2, 3, 4, 6, 8), BARK, (24, 23)),
    ('impacts/wood-splinter', 'pack-scraps', (1, 2, 3, 4, 6, 8), PAPER, (24, 23)),
    ('wind/sonic-boom', 'bell-echo', (1, 2, 3, 4, 6, 8, 10), COPPER, (54, 48)),
    ('impacts/rock-shatter', 'armor-pierce', (1, 2, 3, 4, 6, 9, 12), BARK, (30, 34)),
    ('wind/wind-blade', 'banner-tempo', (2, 3, 4, 5, 6, 7), MOSS, (34, 24)),
    ('arcane/mana-shield', 'ward-granted', (0, 3, 5, 8, 12, 15, 18), WARD, (40, 51)),
    ('ice/snowball-impact', 'chill-contact', (5, 6, 7, 8, 10, 12, 14), FROST, (52, 25)),
    ('shadow/shadow-cast', 'boss-call', (0, 2, 4, 5, 6, 8, 10, 12), BARK),
)


def recolor(frame, palette):
    colors = [tuple(bytes.fromhex(color[1:])) for color in palette]
    remap = {}
    for _, pixel in frame.getcolors(frame.width * frame.height):
        r, g, b, a = pixel
        if a not in (0, 255):
            raise ValueError('A Strict clip contains translucent pixels')
        # Remap opaque colors by luminance while retaining the author's silhouette.
        value = (r * 54 + g * 183 + b * 19) // 256
        index = (value * (len(colors) - 1) + 127) // 255
        remap[pixel] = (*colors[index], a) if a else (0, 0, 0, 0)
    pixels = frame.tobytes()
    mapped = bytes(channel for i in range(0, len(pixels), 4) for channel in remap[tuple(pixels[i:i + 4])])
    return Image.frombytes('RGBA', frame.size, mapped)


def bake(pack, program, name, indexes, palette, anchor=None):
    folder = f'effects/{program}/strict/grid/'
    manifest = json.loads(pack.read(folder + 'manifest.json'))
    if manifest['tier'] != 'strict' or manifest['program'] != program:
        raise ValueError(f'Unexpected manifest for {program}')
    with Image.open(io.BytesIO(pack.read(folder + 'sprite-sheet.png'))) as source:
        sheet = source.convert('RGBA')

    frames = []
    for index in indexes:
        tile = manifest['frames'][index]['sheet']
        x, y = tile['x'], tile['y']
        frame = sheet.crop((x, y, x + tile['width'], y + tile['height']))
        frames.append(recolor(frame, palette))

    px, py = anchor or manifest['pivot']
    bounds = [frame.getbbox() for frame in frames if frame.getbbox()]
    if not bounds:
        raise ValueError(f'No visible content in {program}')
    left = min(px, *(box[0] for box in bounds))
    top = min(py, *(box[1] for box in bounds))
    right = max(px + 1, *(box[2] for box in bounds))
    bottom = max(py + 1, *(box[3] for box in bounds))
    width, height = right - left, bottom - top
    columns = min(4, len(frames))
    rows = (len(frames) + columns - 1) // columns
    atlas = Image.new('RGBA', (width * columns, height * rows))
    for i, frame in enumerate(frames):
        atlas.paste(frame.crop((left, top, right, bottom)), (i % columns * width, i // columns * height))

    atlas.save(OUT / f'{name}.png')
    metadata = (width, height, columns, len(frames), px - left, py - top)
    (OUT / f'{name}-frames.txt').write_text(' '.join(map(str, metadata)) + '\n', encoding='utf-8')
    print(f'{program} -> {name}: {len(frames)} frames, cell {width}x{height}, pivot {metadata[-2:]}')


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python Tools/mistwatch-pvfx-foundry.py path/to/PVFX-Foundry-1.2.0.zip')
    OUT.mkdir(parents=True, exist_ok=True)
    NOTICE.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(sys.argv[1]) as pack:
        for clip in CLIPS:
            bake(pack, *clip)
        origins = '\n'.join(f'  {name}: effects/{program}/strict/grid/' for program, name, *_ in CLIPS)
        docs = ['PVFX Foundry 1.2.0 Strict sprites by nerijs / Studio Deimos',
                'https://nerijs.itch.io/pvfx-foundry', origins, pack.read('LICENSE.txt').decode('utf-8').strip()]
        if 'THIRD_PARTY_NOTICES.txt' in pack.namelist():
            docs.append(pack.read('THIRD_PARTY_NOTICES.txt').decode('utf-8').strip())
        NOTICE.write_text('\n\n'.join(docs) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
