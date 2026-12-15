#!/usr/bin/env python3
"""Generate WeChat-ready art sets for Mimi without touching the source art.

Schemes
-------
B (recommended, default): pngquant 256-colour PNG for the 20 RGBA images + JPEG q95 4:4:4 for pic.
    The applier keeps pic.png by default; pass --with-pic-jpg to use pic.jpg.
C (quality upgrade, optional): JPEG q95 4:4:4 + lossless 8-bit alpha mask for the 20 RGBA images,
    JPEG q95 4:4:4 for pic (no mask). Needs the C-2/C-1 loader composition (see docs).
A (fallback, lossless): oxipng -o max for the 20 RGBA images + pic.jpg.

Outputs (default under <project>/assets-wechat):
    art/      scheme B files  (<key>.png x20, pic.jpg, manifest-b.json)
    art-c/    scheme C files  (<key>.jpg + <key>.mask.png x20, pic.jpg, manifest-c.json)
    art-a/    scheme A files  (<key>.png x20, pic.jpg, manifest-a.json)
    manifest.json  -> scheme B (the recommended set)

The script is idempotent: existing outputs are kept when the source hash and recipe match.
Source art is read-only (default: assets/art, fallback assets/resources/art).
"""
import argparse
import glob
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Per-asset settings (all 27 keys, from assets/scripts/Art.ts).
RECIPE = {
    "B": {"pngquant": "--quality=65-90 --speed 1 --strip", "pic_jpeg_q": 95, "pic_jpeg_444": True},
    "C": {"jpeg_q": 95, "jpeg_444": True, "mask": "rgba"},
    "A": {"oxipng": "-o max --strip safe --alpha"},
}
# The level-piece atlas has flat UI icons and no high-frequency illustration;
# pngquant's 65-90 quality gate rejects it even though a full palette output is
# visually clean.
PNGQUANT_OVERRIDES = {
    "levelPieces": "--quality=0-100 --speed 1 --strip",
}
PIC_SIZE = (1536, 1024)


def find_src(explicit=None):
    cands = [explicit] if explicit else [os.path.join(ROOT, "assets", "art"), os.path.join(ROOT, "assets", "resources", "art")]
    for p in cands:
        if p and glob.glob(os.path.join(p, "*.png")):
            return os.path.abspath(p)
    sys.exit("art source dir not found (looked for assets/art or assets/resources/art)")


def find_tool(name, explicit_dir=None):
    """Locate pngquant / oxipng in --tools, tools/bin, experiments, PATH."""
    cands = []
    if explicit_dir:
        cands.append(explicit_dir)
    cands += [
        os.path.join(ROOT, "tools", "bin"),
        os.path.join(ROOT, "experiments", "asset-compression", "tools"),
        os.path.dirname(os.path.abspath(__file__)),
    ]
    exts = [".exe", ""] if os.name == "nt" else [""]
    for d in cands:
        if not d or not os.path.isdir(d):
            continue
        for root, _dirs, files in os.walk(d):
            for f in files:
                base, ext = os.path.splitext(f)
                if base.lower() == name.lower() and ext.lower() in exts:
                    return os.path.join(root, f)
    path = shutil.which(name)
    if path:
        return path
    return None


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def bleed_rgb(rgb, alpha, iters=24, thresh=8):
    """Extend visible colours into transparent pixels before JPEG so edges do not bleed junk."""
    rgb = rgb.astype(np.float32).copy()
    known = alpha > thresh
    if known.all():
        return rgb.astype(np.uint8)
    for _ in range(iters):
        acc = np.zeros_like(rgb)
        cnt = np.zeros(alpha.shape, np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            sh = np.roll(rgb, (dy, dx), axis=(0, 1))
            k = np.roll(known, (dy, dx), axis=(0, 1))
            if dy == -1:
                sh[-1] = 0; k[-1] = False
            elif dy == 1:
                sh[0] = 0; k[0] = False
            if dx == -1:
                sh[:, -1] = 0; k[:, -1] = False
            elif dx == 1:
                sh[:, 0] = 0; k[:, 0] = False
            acc += sh * k[..., None]
            cnt += k
        fill = (~known) & (cnt > 0)
        if not fill.any():
            break
        rgb[fill] = acc[fill] / cnt[fill][:, None]
        known |= fill
    if not known.all():
        rgb[~known] = rgb[known].mean(axis=0)
    return np.clip(np.rint(rgb), 0, 255).astype(np.uint8)


def run(cmd, **kw):
    p = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if p.returncode != 0:
        raise RuntimeError("command failed (%s): %s\n%s" % (p.returncode, " ".join(cmd), (p.stderr or "")[-600:]))
    return p


def encode_pic_jpeg(src_path, dst_path, q=95, four_four_four=True):
    im = Image.open(src_path).convert("RGB")
    im.save(dst_path, "JPEG", quality=q, optimize=True, subsampling=0 if four_four_four else 2, progressive=False)


def encode_c(src_dir, out_dir, keys, prebuilt=None):
    os.makedirs(out_dir, exist_ok=True)
    files = {}
    for key in keys:
        src = os.path.join(src_dir, key + ".png")
        if key == "pic":
            dst = os.path.join(out_dir, "pic.jpg")
            pre = os.path.join(prebuilt, "jpeg-bleed-q95-444", "pic.jpg") if prebuilt else None
            if pre and os.path.exists(pre):
                shutil.copyfile(pre, dst)
            else:
                encode_pic_jpeg(src, dst, 95, True)
            files[key] = {"file": "pic.jpg", "format": "jpeg", "mask": None, "bytes": os.path.getsize(dst)}
            continue
        arr = np.asarray(Image.open(src).convert("RGBA"))
        rgb = arr[..., :3]
        alpha = arr[..., 3]
        dst = os.path.join(out_dir, key + ".jpg")
        pre = os.path.join(prebuilt, "jpeg-bleed-q95-444", key + ".jpg") if prebuilt else None
        if pre and os.path.exists(pre):
            shutil.copyfile(pre, dst)
        else:
            bleed = bleed_rgb(rgb, alpha)
            Image.fromarray(bleed, "RGB").save(dst, "JPEG", quality=95, optimize=True, subsampling=0)
        mask = os.path.join(out_dir, key + ".mask.png")
        prem = os.path.join(prebuilt, "masks-alpha-rgba", key + ".mask.png") if prebuilt else None
        if prem and os.path.exists(prem):
            shutil.copyfile(prem, mask)
        else:
            z = np.zeros_like(alpha)
            Image.fromarray(np.dstack([z, z, z, alpha]), "RGBA").save(mask, optimize=True, compress_level=9)
        files[key] = {"file": key + ".jpg", "mask": key + ".mask.png", "format": "jpeg+mask",
                      "bytes": os.path.getsize(dst) + os.path.getsize(mask),
                      "jpg_bytes": os.path.getsize(dst), "mask_bytes": os.path.getsize(mask)}
    return files


def main():
    ap = argparse.ArgumentParser(description="Generate optimized Mimi art sets (idempotent).")
    ap.add_argument("--src", default=None, help="source art dir (default assets/art)")
    ap.add_argument("--out", default=os.path.join(ROOT, "assets-wechat"), help="output dir (default assets-wechat)")
    ap.add_argument("--scheme", default="B", choices=["B", "C", "A", "all"], help="which scheme(s) to generate (default B)")
    ap.add_argument("--tools", default=None, help="directory containing pngquant/oxipng (default auto-detect)")
    ap.add_argument("--prebuilt", default=None, help="optional experiments out dir to reuse existing encodes")
    ap.add_argument("--force", action="store_true", help="regenerate even if outputs are up to date")
    ap.add_argument("--with-pic-jpg", action="store_true", default=True, help="also encode pic.jpg (always generated)")
    args = ap.parse_args()

    src_dir = find_src(args.src)
    out_root = os.path.abspath(args.out)
    keys = sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(src_dir, "*.png")))
    if len(keys) != 27:
        sys.exit("expected 27 source PNGs in %s, found %d" % (src_dir, len(keys)))
    pngquant = find_tool("pngquant", args.tools)
    oxipng = find_tool("oxipng", args.tools)
    prebuilt = args.prebuilt
    # Never infer an experimental cache from the local workspace. Reuse
    # experimental encodes only by explicit opt-in; --force always re-encodes.
    if args.force:
        prebuilt = None
    schemes = ["B", "C", "A"] if args.scheme == "all" else [args.scheme]
    src_meta = {k: {"sha256": sha256(os.path.join(src_dir, k + ".png")), "bytes": os.path.getsize(os.path.join(src_dir, k + ".png"))} for k in keys}
    summary = {}
    for scheme in schemes:
        out_dir = os.path.join(out_root, {"B": "art", "C": "art-c", "A": "art-a"}[scheme])
        os.makedirs(out_dir, exist_ok=True)
        files = {}
        mpath = os.path.join(out_root, "manifest.json" if scheme == "B" else "manifest-%s.json" % scheme.lower())
        previous = {}
        if os.path.isfile(mpath):
            with open(mpath, encoding="utf-8") as f:
                previous = json.load(f)

        def needs_encode(key, dst):
            record = previous.get("files", {}).get(key, {})
            return (args.force or not os.path.isfile(dst)
                    or previous.get("recipe") != RECIPE[scheme]
                    or record.get("source_sha256") != src_meta[key]["sha256"]
                    or record.get("sha256") != sha256(dst))

        if scheme == "B":
            if not pngquant and not prebuilt:
                sys.exit("pngquant not found. Put pngquant.exe in tools/bin or pass --tools; see docs/wechat/asset-pipeline.md")
            for key in keys:
                src = os.path.join(src_dir, key + ".png")
                if key == "pic":
                    dst = os.path.join(out_dir, "pic.jpg")
                    if needs_encode(key, dst):
                        encode_pic_jpeg(src, dst, 95, True)
                    files[key] = {"file": "pic.jpg", "format": "jpeg", "mask": None, "bytes": os.path.getsize(dst)}
                    continue
                dst = os.path.join(out_dir, key + ".png")
                if needs_encode(key, dst):
                    pre = os.path.join(prebuilt, "pngquant-65-90", key + ".png") if prebuilt else None
                    if pre and os.path.exists(pre):
                        shutil.copyfile(pre, dst)
                    else:
                        quality = PNGQUANT_OVERRIDES.get(key, "--quality=65-90 --speed 1 --strip")
                        run([pngquant] + quality.split() + ["--force", "--output", dst, src])
                files[key] = {"file": key + ".png", "format": "png-palette", "mask": None, "bytes": os.path.getsize(dst)}
        elif scheme == "C":
            files = encode_c(src_dir, out_dir, keys, prebuilt)
        elif scheme == "A":
            if not oxipng and not prebuilt:
                sys.exit("oxipng not found. Put oxipng.exe in tools/bin or pass --tools")
            for key in keys:
                src = os.path.join(src_dir, key + ".png")
                if key == "pic":
                    dst = os.path.join(out_dir, "pic.jpg")
                    if needs_encode(key, dst):
                        encode_pic_jpeg(src, dst, 95, True)
                    files[key] = {"file": "pic.jpg", "format": "jpeg", "mask": None, "bytes": os.path.getsize(dst)}
                    continue
                dst = os.path.join(out_dir, key + ".png")
                if needs_encode(key, dst):
                    pre = os.path.join(prebuilt, "png-oxipng-max", key + ".png") if prebuilt else None
                    if pre and os.path.exists(pre):
                        shutil.copyfile(pre, dst)
                    else:
                        run([oxipng, "-o", "max", "--strip", "safe", "--alpha", "--out", dst, src])
                files[key] = {"file": key + ".png", "format": "png-lossless", "mask": None, "bytes": os.path.getsize(dst)}
        # manifest
        for key, f in files.items():
            f["sha256"] = sha256(os.path.join(out_dir, f["file"]))
            if f.get("mask"):
                f["mask_sha256"] = sha256(os.path.join(out_dir, f["mask"]))
            f["source_sha256"] = src_meta[key]["sha256"]
            f["source_bytes"] = src_meta[key]["bytes"]
        total = sum(f["bytes"] for f in files.values())
        manifest = {
            "project": "Mimi",
            "scheme": scheme,
            "recipe": RECIPE[scheme],
            "generated_at": time.strftime("%Y-%m-%d %H:%M:%S"),
            "source_dir": src_dir,
            "output_dir": out_dir,
            "source_total_bytes": sum(v["bytes"] for v in src_meta.values()),
            "total_bytes": total,
            "total_mib": round(total / 1048576, 3),
            "pic_note": "pic.jpg is generated for optional --with-pic-jpg; the applier keeps pic.png by default.",
            "keys": keys,
            "files": files,
        }
        with open(mpath, "w", encoding="utf-8", newline="\n") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=1)
            f.write("\n")
        summary[scheme] = {"total_bytes": total, "total_mib": manifest["total_mib"], "manifest": mpath}
        print("scheme %s -> %s : %d files, %.2f MiB (%d bytes)" % (scheme, out_dir, len(files), total / 1048576, total))
    # stable top-level README
    readme = os.path.join(out_root, "README.md")
    with open(readme, "w", encoding="utf-8", newline="\n") as f:
        f.write("# assets-wechat\n\nGenerated by `tools/optimize-art.py` (see `docs/wechat/asset-pipeline.md`).\n\n")
        f.write("- `art/`: recommended scheme B (20 pngquant PNG + optional pic.jpg). Apply with `node tools/optimize-art.cjs --build <build/wechatgame>`.\n")
        f.write("- `art-c/`: optional quality upgrade C (JPEG q95 4:4:4 + alpha masks). Needs loader composition; not applied by default.\n")
        f.write("- `art-a/`: lossless fallback A.\n")
        f.write("- `manifest*.json`: per-file sha256/size/source hash.\n")
    print("done", "at", time.strftime("%H:%M:%S"))


if __name__ == "__main__":
    main()
