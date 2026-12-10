"""Bake the approved B4 monster key-pose sheets into transparent 1x Unity atlases."""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


# Each source sheet has four equal columns. The feet lines were measured against
# the painted shadows so that the drawn jump poses retain their height.
SHEETS = {
    "sprout": ((360, 793), 21, (14, 0, 14, 12, 0, 2, 19, 10)),
    "frog": ((329, 788), 21, (0, 0, 1, 13, 0, 0, 0, 1)),
    "beetle": ((295, 645, 1014), 67, (7, 13, 5, 8, 0, 0, 18, 0, 0, 0, 0, 0)),
    "root-king": ((255, 547, 837, 1127), 84, (0, 5, 0, 0, 0, 0, 13, 0, 0, 0, 0, 0, 0, 0, 0, 0)),
}
CELL = (112, 116)
FOOT_Y = 98
ELITE_SHEETS = {
    "plow-beast": ((262, 258, 259), 36),
    "thorn-wasp": ((248, 249, 247), 36),
}
SMALL_SHEETS = {
    "pod-bug": ((259, 250, 249), 26),
    "root-gnawer": ((245, 253, 268), 23),
    "bell-bloom": ((274, 273, 269), 29),
    "mud-snail": ((269, 260, 259), 24),
    "burst-pod": ((254, 247, 257), 26),
}


def cut_pose(image, col, row, rows, role):
    width, height = image.size
    x0 = round(col * width / 4)
    x1 = round((col + 1) * width / 4)
    y0 = round(row * height / rows)
    y1 = round((row + 1) * height / rows)
    crop = image.crop((x0, y0, x1, y1))
    rgb = np.asarray(crop).astype(np.int16)
    r, g, b = np.moveaxis(rgb, -1, 0)
    paper = (r > 235) & (g > 217) & (b > 193)
    no_ink = (r > 148) & (r - g >= 12) & (r - g <= 42) & (g - b >= 8) & (g - b <= 44)
    # The cast shadow is warm and unoutlined. Dark line work and coloured body
    # pixels seed the silhouette. Fill enclosed highlights and lighter facets.
    ink = ~(paper | no_ink)
    if role == "root-king" and row == 3 and col == 2:
        ink[:, round(ink.shape[1] * .78):] = False  # Root spikes are a separate effect.
    labels, count = ndimage.label(ink, np.ones((3, 3), dtype=np.uint8))
    sizes = np.bincount(labels.ravel(), minlength=count + 1)
    sizes[0] = 0
    keep = sizes >= ink.size * .018
    mask = ndimage.binary_fill_holes(keep[labels])
    ys, xs = np.nonzero(mask)
    if len(xs) < ink.size * .09:
        raise ValueError(f"Incomplete silhouette in {role} pose {row + 1}:{col + 1}")
    rgba = crop.convert("RGBA")
    rgba.putalpha(Image.fromarray(mask.astype(np.uint8) * 255))
    box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
    return rgba.crop(box), box, y0


def make_atlas(source, output, role, lines, height, shifts):
    art = Image.open(source).convert("RGB")
    poses = [cut_pose(art, col, row, len(lines), role) for row in range(len(lines)) for col in range(4)]
    baseline_pose = 4 if role in ("sprout", "frog") else 0
    scale = height / poses[baseline_pose][0].height
    cell_width, cell_height = CELL
    if role == "root-king":
        cell_width = 128
    atlas = Image.new("RGBA", (4 * cell_width, len(lines) * cell_height))
    for i, (pose, box, top) in enumerate(poses):
        y, x = divmod(i, 4)
        rgba = pose.resize((round(pose.width * scale), round(pose.height * scale)), Image.Resampling.LANCZOS)
        rgba.putalpha(rgba.getchannel("A").point(lambda alpha: 255 if alpha >= 110 else 0))
        left = cell_width // 2 - rgba.width // 2 + round(shifts[i] * scale)
        upper = FOOT_Y + round((top + box[1] - lines[y]) * scale)
        if left < 1 or upper < 1 or left + rgba.width >= cell_width or upper + rgba.height >= cell_height:
            raise ValueError(f"Clipped cell for {role} pose {y + 1}:{x + 1}")
        atlas.paste(rgba, (x * cell_width + left, y * cell_height + upper))
    atlas.save(output / f"{role}.png", optimize=True)
    print(f"{role}: {len(poses)} keyed poses, {height}px at rest")


def make_transparent_atlas(source, output, role, feet, height):
    art = Image.open(source).convert("RGBA")
    cell_width, cell_height = CELL
    atlas = Image.new("RGBA", (4 * cell_width, 3 * cell_height))
    scale = None
    for row, baseline in enumerate(feet):
        for col in range(4):
            left = col * art.width // 4
            right = (col + 1) * art.width // 4
            top = round(row * art.height / 3)
            bottom = round((row + 1) * art.height / 3)
            cell = art.crop((left, top, right, bottom))
            # Strip low-alpha generation haze and keep a clean pixel silhouette.
            cell.putalpha(cell.getchannel("A").point(lambda a: 255 if a >= 135 else 0))
            box = cell.getbbox()
            if box is None or box[0] == 0 or box[1] == 0 or box[2] == cell.width or box[3] == cell.height:
                raise ValueError(f"Missing or clipped {role} pose {row + 1}:{col + 1}")
            pose = cell.crop(box)
            if scale is None:
                scale = height / pose.height
            x = cell_width // 2 + round((box[0] - cell.width / 2) * scale)
            y = FOOT_Y + round((box[1] - baseline) * scale)
            pose = pose.resize((round(pose.width * scale), round(pose.height * scale)), Image.Resampling.LANCZOS)
            pose.putalpha(pose.getchannel("A").point(lambda a: 255 if a >= 110 else 0))
            if x < 0 or y < 0 or x + pose.width > cell_width or y + pose.height > cell_height:
                raise ValueError(f"Clipped atlas cell for {role} pose {row + 1}:{col + 1}")
            atlas.paste(pose, (col * cell_width + x, row * cell_height + y))
    atlas.save(output / f"{role}.png", optimize=True)
    print(f"{role}: 12 transparent poses, {height}px at rest")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the approved *-motion.png sheets")
    parser.add_argument("output", type=Path)
    kind = parser.add_mutually_exclusive_group()
    kind.add_argument("--elites", action="store_true", help="Bake the transparent elite source sheets")
    kind.add_argument("--smalls", action="store_true", help="Bake the transparent small monster source sheets")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    if args.elites or args.smalls:
        for role, (feet, height) in (ELITE_SHEETS if args.elites else SMALL_SHEETS).items():
            make_transparent_atlas(args.source / f"{role}-motion.png", args.output, role, feet, height)
        return
    for role, (lines, height, shifts) in SHEETS.items():
        make_atlas(args.source / f"{role}-motion.png", args.output, role, lines, height, shifts)


if __name__ == "__main__":
    main()
