"""Bake the three transparent water loops over CarrotTown/arena-simple.png."""

from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw


ART = Path(__file__).resolve().parents[1] / "Assets/Resources/BattleArt/B4/CarrotTown"
TILE_WIDTH, TILE_HEIGHT = 128, 172
COLUMNS, FRAMES = 12, 36

# Source-image pixels, measured from its top-left. Stream knots are (x, y, half-width).
# Each corner uses a different current, ripple and reflection phase within the same sheet.
CORNERS = (
    ((53, 368), ((132, 377, 2.5), (138, 389, 4.0), (140, 405, 4.0), (140, 420, 3.5)),
     (138, 419, 25, 8), ((108, 436), (94, 466)), (0, 0, 2)),
    ((72, 1394), ((99, 1400, 3.5), (110, 1419, 5.5), (115, 1443, 6.0), (117, 1471, 5.5)),
     (117, 1471, 31, 13), ((132, 1495), (181, 1539)), (3, 4, 14)),
    ((741, 1394), ((842, 1400, 3.5), (831, 1419, 5.5), (827, 1444, 6.0), (826, 1471, 5.5)),
     (826, 1471, 31, 13), ((806, 1495), (762, 1540)), (6, 8, 26)),
)


def draw_stream(draw, origin, knots, frame):
    ox, oy = origin
    top, bottom = knots[0][1], knots[-1][1]
    for (ax, ay, aw), (bx, by, bw) in zip(knots, knots[1:]):
        for y in range(ay, by, 2):
            age = (y - top) / (bottom - top)
            part = (y - ay) / (by - ay)
            center = ax + (bx - ax) * part
            width = aw + (bw - aw) * part
            opacity = min((y - top + 2) / 8, (bottom - y) / 5, 1)
            for lane in (-1, 0, 1):
                # Light runs down the inner strands. Leave the painted silhouette in place.
                phase = (age * 2.1 - frame / 9 + lane * .25) % 1
                crest = cos(phase * 2 * pi)
                x = round(center + lane * width * .64) - ox
                if crest > .18:
                    color = (166, 250, 255, round((53 + 103 * crest ** 2) * opacity))
                else:
                    color = (5, 143, 211, round((48 - 56 * crest) * opacity))
                draw.rectangle((x, y - oy, x + int(width > 4), y - oy + 1), fill=color)


def draw_ripple(draw, origin, pool, frame):
    ox, oy = origin
    x, y, rx, ry = pool
    age = (frame % 12) / 12
    expansion = .35 + .65 * (1 - (1 - age) ** 1.3)
    strength = sin(pi * age) ** 1.2
    # Broken arcs on the near side sit in front of the falling water.
    for start, end, brightness in ((12, 69, .70), (82, 143, 1), (151, 174, .54)):
        points = []
        for degrees in range(start, end + 1, 4):
            angle = degrees * pi / 180
            points.append((round(x + cos(angle) * rx * expansion) - ox,
                           round(y + 3 + sin(angle) * ry * expansion) - oy))
        draw.line(points, fill=(151, 248, 251, round(148 * strength * brightness)), width=2)


def draw_glint(draw, origin, path, frame):
    if frame >= 9:
        return
    ox, oy = origin
    (ax, ay), (bx, by) = path
    age = frame / 8
    x = round(ax + (bx - ax) * age) - ox
    y = round(ay + (by - ay) * age) - oy
    strength = sin(pi * age) ** 1.3
    reach = round(4 + 7 * strength)
    draw.line(((x - reach, y + 1), (x - 3, y + 1), (x + 2, y), (x + reach, y)),
              fill=(136, 248, 255, round(176 * strength)), width=2)
    draw.line(((x - 1, y + 1), (x + 4, y + 1)), fill=(210, 255, 253, round(155 * strength)))


def water_mask(background, origin):
    x, y = origin
    crop = background.crop((x, y, x + TILE_WIDTH, y + TILE_HEIGHT))
    # This also masks the pipe lip, stone banks and planters when their bounds cross a tile.
    mask = Image.new("L", crop.size)
    pixels = crop.load()
    colors = (pixels[x, y] for y in range(crop.height) for x in range(crop.width))
    mask.putdata([255 if g - r > 24 and b - r > 35 else 0 for r, g, b in colors])
    return mask


def main():
    with Image.open(ART / "arena-simple.png") as art:
        background = art.convert("RGB")
    rows = FRAMES * len(CORNERS) // COLUMNS
    sheet = Image.new("RGBA", (TILE_WIDTH * COLUMNS, TILE_HEIGHT * rows))
    for corner, (origin, knots, pool, path, phases) in enumerate(CORNERS):
        mask = water_mask(background, origin)
        for frame in range(FRAMES):
            tile = Image.new("RGBA", (TILE_WIDTH, TILE_HEIGHT))
            draw = ImageDraw.Draw(tile)
            draw_stream(draw, origin, knots, frame + phases[0])
            draw_ripple(draw, origin, pool, frame + phases[1])
            draw_glint(draw, origin, path, (frame - phases[2]) % FRAMES)
            alpha = Image.new("L", tile.size)
            alpha.paste(tile.getchannel("A"), mask=mask)
            tile.putalpha(alpha)
            index = corner * FRAMES + frame
            sheet.paste(tile, (index % COLUMNS * TILE_WIDTH, index // COLUMNS * TILE_HEIGHT))
    sheet.save(ART / "arena-water.png", optimize=True)


if __name__ == "__main__":
    main()
