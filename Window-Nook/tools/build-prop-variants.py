"""Build local prop art and its runtime catalog from the approved sprite sheets."""

import argparse
import colorsys
from dataclasses import dataclass
from pathlib import Path
import json

import numpy as np
from PIL import Image, ImageColor, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art"
TILE = 144
ALPHA_MASK_SIZE = 24
RESAMPLE = Image.Resampling.LANCZOS

# Named paint, fabric, food and material colors are deliberately muted.
COLORS = {
    "red": ("朱红", "#d64743"), "ruby": ("宝石红", "#bd354c"),
    "blush": ("淡粉", "#eca1a0"), "rose": ("玫瑰粉", "#cf7894"),
    "pink": ("浅粉", "#e7a0bf"), "berry": ("莓红", "#a94c72"),
    "brick": ("砖红", "#bb6351"), "rust": ("红棕", "#bb724e"),
    "maroon": ("酒红", "#844353"), "coral": ("珊瑚橘", "#e77567"),
    "peach": ("蜜桃橘", "#eca56e"), "orange": ("暖橘", "#e3924c"),
    "amber": ("琥珀色", "#da9a4e"), "ochre": ("赭黄", "#b98b4a"),
    "gold": ("金黄", "#e7ba54"), "honey": ("蜜糖色", "#dca76d"),
    "lime": ("青柠绿", "#a9ba4b"), "green": ("青绿", "#81ae58"),
    "sage": ("鼠尾草绿", "#9bab7f"), "moss": ("苔绿色", "#718d57"),
    "olive": ("橄榄绿", "#8c9452"), "mint": ("薄荷绿", "#82bea3"),
    "teal": ("蓝绿色", "#5ea99c"), "turquoise": ("松石绿", "#59acab"),
    "sea": ("海盐蓝", "#76a9b0"), "sky": ("浅天蓝", "#9cc4df"),
    "blue": ("雾蓝", "#709dc5"), "navy": ("靛蓝", "#596c9c"),
    "slate": ("灰蓝", "#869cac"), "steel": ("银灰", "#a3a8aa"),
    "smoke": ("烟灰", "#92949e"), "gray": ("石灰色", "#aaa499"),
    "purple": ("紫色", "#9876bc"), "plum": ("梅紫", "#8f5b98"),
    "lavender": ("淡紫", "#b89ace"), "amethyst": ("紫水晶色", "#9771b8"),
    "white": ("白色", "#ece8e3"), "ivory": ("象牙白", "#eadbc6"),
    "cream": ("奶油白", "#f0d8b7"), "sand": ("沙米色", "#dbc09c"),
    "tan": ("浅棕", "#c8a985"), "wood": ("浅木色", "#c39367"),
    "walnut": ("胡桃棕", "#9d704f"), "bronze": ("古铜色", "#bc936a"),
    "brown": ("暖棕", "#ad7b56"), "cocoa": ("可可色", "#9b6958"),
    "terra": ("陶红", "#c57962"), "terracotta": ("陶棕", "#b98167"),
}
HUES = {
    "red": (5, 31), "orange": (28, 22), "yellow": (49, 23),
    "green": (102, 44), "teal": (166, 43), "blue": (210, 42),
    "purple": (282, 49), "brown": (25, 35),
}


@dataclass
class Style:
    path: str
    name: str
    form: str
    image: Image.Image | None = None


def rgba(path):
    with Image.open(path) as image:
        return image.convert("RGBA")


def normalized(value):
    return np.clip(value, 0, 1)


def hue_delta(hue, center):
    return (hue - center + .5) % 1 - .5


def selected_pixels(image, mask_name):
    hsv = np.asarray(image.convert("HSV")).astype(np.float32) / 255
    hue, saturation, value = np.moveaxis(hsv, 2, 0)
    solid = np.asarray(image.getchannel("A")) > 125
    bright = normalized((value - .35) / .18) * solid
    if mask_name == "frame":
        alpha = image.getchannel("A")
        radius = max(3, int(min(image.size) * .105))
        deep = np.asarray(alpha.filter(ImageFilter.MinFilter(radius * 2 + 1)))
        return hsv, bright * normalized((value - .55) / .21) * normalized((.52 - saturation) / .29) * (deep < 125)
    part, _, limits = mask_name.partition(":")
    if part == "cap":
        row = (np.arange(image.height)[:, None] + .5) / image.height
        band = normalized((float(limits) - row) / .025)
        return hsv, bright * band * normalized((value - .48) / .22)
    if part == "shell":
        row = (np.arange(image.height)[:, None] + .5) / image.height
        start, end = map(float, limits.split("-"))
        hsv, pigment = selected_pixels(image, "auto")
        band = normalized((row - start) / .025) * normalized((end - row) / .025)
        return hsv, pigment * band
    if mask_name == "package":
        return selected_pixels(image, "auto")
    if mask_name == "paper":
        return selected_pixels(image, "cream")
    if mask_name == "cream":
        return hsv, bright * normalized((value - .57) / .24) * normalized((.66 - saturation) / .42)
    if mask_name == "neutral":
        return hsv, bright * normalized((.48 - saturation) / .29) * normalized((.96 - value) / .14)

    if mask_name == "auto":
        candidate = solid * (value > .48) * (saturation > .26)
        bins = np.bincount((hue * 36).astype(int).clip(0, 35).ravel(),
                           weights=(candidate * saturation).ravel(), minlength=36)
        if bins.max() < solid.sum() * .055:
            return selected_pixels(image, "neutral" if np.median(value[solid]) < .73 else "cream")
        centers = np.roll(bins, -1) + bins + np.roll(bins, 1)
        center, spread = (np.argmax(centers) + .5) / 36, .105
    else:
        center, spread = (number / 360 for number in HUES[mask_name])

    weight = normalized((spread - np.abs(hue_delta(hue, center))) / (spread * .30))
    sat_floor = .05 if mask_name == "brown" else .13
    weight *= bright * normalized((saturation - sat_floor) / .24)
    return hsv, weight


def recolor(image, mask_name, target):
    hsv, weight = selected_pixels(image, mask_name)
    focus = weight >= .56
    if focus.sum() < 30:
        return None
    target_h, target_s, target_v = colorsys.rgb_to_hsv(*(channel / 255 for channel in ImageColor.getrgb(target)))
    source_s = np.median(hsv[:, :, 1][focus])
    source_v = np.median(hsv[:, :, 2][focus])
    adjusted = hsv.copy()
    adjusted[:, :, 0] = target_h
    adjusted[:, :, 1] = normalized(target_s + (hsv[:, :, 1] - source_s) * .68)
    adjusted[:, :, 2] = normalized(target_v + (hsv[:, :, 2] - source_v) * .85)
    tinted = Image.fromarray(np.uint8(adjusted * 255 + .5), mode="HSV").convert("RGB")
    result = image.copy()
    result.paste(tinted, mask=Image.fromarray(np.uint8(weight * 255 + .5), mode="L"))
    result.putalpha(image.getchannel("A"))
    return result


def cell_cuts(projection):
    length = projection.size
    cuts = [0]
    for quarter in range(1, 4):
        center = round(length * quarter / 4)
        margin = round(length * .04)
        options = np.arange(center - margin, center + margin + 1)
        cut = options[np.argmin(projection[options] + np.abs(options - center) * .017)]
        cuts.append(int(cut))
    return cuts + [length]


def extract_cells(sheet_path):
    sheet = rgba(sheet_path)
    alpha = np.asarray(sheet.getchannel("A")) >= 155
    if alpha[:15, :15].any():
        raise ValueError(f"{sheet_path.name} does not have transparent gutters")
    xs = cell_cuts(alpha.sum(axis=0))
    ys = cell_cuts(alpha.sum(axis=1))
    sprites = []
    for row in range(4):
        for col in range(4):
            box = (xs[col], ys[row], xs[col + 1], ys[row + 1])
            cell = sheet.crop(box)
            opaque = np.asarray(cell.getchannel("A")) >= 145
            xx = np.flatnonzero(opaque.sum(axis=0) > 2)
            yy = np.flatnonzero(opaque.sum(axis=1) > 2)
            if len(xx) < 35 or len(yy) < 35:
                raise ValueError(f"{sheet_path.name} has a missing prop at {row + 1}/{col + 1}")
            sprites.append(cell.crop((max(0, xx[0] - 2), max(0, yy[0] - 2),
                                      min(cell.width, xx[-1] + 3), min(cell.height, yy[-1] + 3))))
    return sprites


def silhouette(image):
    alpha = np.asarray(image.getchannel("A"))
    y = np.floor((np.arange(ALPHA_MASK_SIZE) + .5) * image.height / ALPHA_MASK_SIZE).astype(int)
    x = np.floor((np.arange(ALPHA_MASK_SIZE) + .5) * image.width / ALPHA_MASK_SIZE).astype(int)
    occupied = alpha[y[:, None], x[None, :]] >= 128
    assert occupied.any()
    rows = (occupied * (1 << np.arange(ALPHA_MASK_SIZE))).sum(axis=1)
    return [round(image.height / image.width, 5), rows.tolist()]


def original_catalog(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def prepare_forms(source_dir, forms, used):
    poses, masks, new_forms = {}, {}, {}
    for family, rows in forms.items():
        for row, sprite in zip(rows, extract_cells(source_dir / f"{family}.png"), strict=True):
            if row is None:
                continue
            slug, name, width, angle, *crop = row
            if slug not in used:
                continue
            if crop:
                sprite = sprite.crop(crop[0])
            identity = f"styles/{slug}"
            sprite.thumbnail((180, 180), RESAMPLE)
            sprite.save(ART / f"{identity}.webp", quality=92, method=3)
            poses[identity] = [width, angle]
            masks[identity] = silhouette(sprite)
            new_forms[slug] = Style(identity, name, identity, sprite)
    return new_forms, poses, masks


def assemble_atlas(type_name, styles):
    if not styles:
        return {}
    width, height = 4 * TILE, ((len(styles) + 3) // 4) * TILE
    canvas = Image.new("RGBA", (width, height))
    coords = {}
    for index, entry in enumerate(styles):
        image = entry.image.copy()
        image.thumbnail((TILE - 6, TILE - 6), RESAMPLE)
        x = index % 4 * TILE + (TILE - image.width) // 2
        y = index // 4 * TILE + (TILE - image.height) // 2
        canvas.paste(image, (x, y))
        coords[entry.path] = [type_name, x, y, image.width, image.height, width, height]
    canvas.save(ART / f"palettes/{type_name}.webp", quality=89, method=3)
    return coords


def visual_change(original, tinted, accepted):
    rgb = np.asarray(tinted).astype(np.float32)[:, :, :3]
    opaque = np.asarray(original.getchannel("A")) > 120
    for other in (original, *accepted):
        before = np.asarray(other).astype(np.float32)[:, :, :3]
        difference = np.sqrt(np.mean((rgb[opaque] - before[opaque]) ** 2))
        if difference < 3.8:
            return False
    return True


def expanded_category(type_name, original, config, new_forms):
    folder = original["art"]
    base = [Style(f"{folder}/{key}", name, f"{folder}/{key}") for key, name, *_ in original["variants"]]
    added = [new_forms[key] for key in config.get("forms", [])]
    colors = []
    recipes = []
    policy = config.get("colorPolicy")
    if policy == "fixed" and config["colors"]:
        raise ValueError(f"{type_name} has fixed colors and cannot use recolors")
    for row in config["colors"]:
        stem, noun, mask_name, targets = row.split("|")
        if policy == "packaging" and mask_name.partition(":")[0] not in {"cap", "shell", "package", "paper"}:
            raise ValueError(f"{type_name}/{stem} must preserve the visible contents")
        path = new_forms[stem].path if stem in new_forms else f"{folder}/{stem}"
        image = new_forms[stem].image.copy() if stem in new_forms else rgba(ART / f"{path}.png")
        image.thumbnail((TILE - 6, TILE - 6), RESAMPLE)
        recipes.append((stem, noun, mask_name, targets.split(","), path, image, []))
    for turn in range(max((len(recipe[3]) for recipe in recipes), default=0)):
        for stem, noun, mask_name, targets, path, image, accepted in recipes:
            if len(base) + len(added) + len(colors) == 20:
                break
            if turn >= len(targets):
                continue
            slug = targets[turn]
            color, paint = COLORS[slug]
            tinted = recolor(image, mask_name, paint)
            if tinted is None or not visual_change(image, tinted, accepted):
                continue
            accepted.append(tinted)
            colors.append(Style(f"palette/{type_name}/{stem}-{slug}", color + noun, path, tinted))
    styles = base + added + colors
    if len(styles) != 20 or len({entry.path for entry in styles}) != 20:
        raise ValueError(f"{type_name}: only {len(styles)} distinct accepted styles")
    return [[item.path, item.name, item.form] for item in styles], assemble_atlas(type_name, colors)


def write_catalog(categories, cells, poses, masks):
    data = {"categories": categories, "cells": cells, "poses": poses, "masks": masks}
    output = ["// Generated by tools/build-prop-variants.py.", "(function () {", "  'use strict';", "  const assetData = {"]
    for label, rows in data.items():
        output.append(f"    {label}: {{")
        for key, row in rows.items():
            output.append(f"      {json.dumps(key)}: {json.dumps(row, ensure_ascii=False, separators=(',', ':'))},")
        output.append("    },")
    output += ["  };", "  if (typeof module === 'object' && module.exports) module.exports = assetData;",
               "  else window.WindowNookPropVariants = assetData;", "}());", ""]
    (ROOT / "prop-variants.js").write_text("\n".join(output), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("original", type=Path, help="JSON mapping with original types' art and sprite names")
    parser.add_argument("--sheets", type=Path, default=ROOT / "tools/source-art/styled")
    args = parser.parse_args()
    config = json.loads((ROOT / "tools/prop-variants.json").read_text(encoding="utf-8-sig"))
    original = original_catalog(args.original)
    assert set(config["groups"]) == set(original), "Missing category recipe"
    for folder in ("styles", "palettes"):
        (ART / folder).mkdir(exist_ok=True)
    used = {stem for category in config["groups"].values() for stem in category.get("forms", [])}
    forms, poses, masks = prepare_forms(args.sheets, config["forms"], used)
    categories, cells, rejected = {}, {}, []
    for name, group in config["groups"].items():
        try:
            categories[name], coordinates = expanded_category(name, original[name], group, forms)
            cells.update(coordinates)
        except ValueError as error:
            rejected.append(str(error))
    if rejected:
        raise SystemExit("\n".join(rejected))
    write_catalog(categories, cells, poses, masks)
    print(f"{len(categories)} categories, {len(categories) * 20} styles including {len(cells)} painted variants and {len(poses)} new forms")


if __name__ == "__main__":
    main()
