#!/usr/bin/env python3
"""Verify the post-build art replacement in a WeChat build (and emit evidence).

Checks
   1. 27/27 art keys: mapping via assets/art/<key>.png.meta uuid -> <bundle>/native/<uuid>.<ext>.
  2. Each build native file matches the expected optimized file (sha256) and has the same pixel
     dimensions as the source; pic may be kept as the original PNG or replaced by pic.jpg (fmt 1).
  3. Transparency: alpha coverage (transparent / semi / opaque %) and alpha error vs source.
     Scheme B quantizes alpha (not bit-exact); scheme C / lossless keep it exact.
  4. Rendered quality: representative source rects rendered at 1x (520x1024) and 2x (1040x2048),
     composited over light/dark backgrounds, PSNR / luma SSIM / edge metrics vs source.
  5. Budget: art bundle, main package, total package vs 30 MiB / 4 MiB limits.
  6. Optional comparison sheets (source | build | diff x8) under --out/sheets.
Read-only for the build; writes only under --out (default experiments/asset-compression/verify/build).
"""
import argparse
import glob
import hashlib
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DEFAULT = os.path.join(ROOT, "experiments", "asset-compression", "verify", "build")
BGS = {
    "paper": np.array([255, 240, 218], float),
    "dark": np.array([12, 29, 82], float),
    "night": np.array([11, 21, 62], float),
    "sunset": np.array([255, 172, 41], float),
    "green": np.array([10, 113, 100], float),
    "cream": np.array([255, 246, 229], float),
    "board": np.array([183, 185, 137], float),
    "cosmos": np.array([24, 39, 108], float),
}
# Representative render specs taken from Game.ts / SunAndMoon.ts / BallAndBear.ts.
# rect = source crop [x,y,w,h]; out = logical (520x1024) size; bg = background(s) used by the game.
RENDERS = {
    "garden": [("orchard", [0,0,780,672], [390,336], ["paper"]), ("flowers", [0,800,780,120], [390,60], ["paper"])],
    "atlas": [("magic5_cosmos", [1053, 557, 454, 411], [475, 430], ["cosmos", "dark"]),
              ("magic3_cosmos", [7, 545, 502, 451], [643, 578], ["cosmos"])],
    "ball": [("ball_finale", [0, 0, 256, 256], [371, 371], ["green", "dark"]),
             ("ball_small", [0, 0, 256, 256], [60, 60], ["paper"])],
    "bat": [("pose_bat", [0, 0, 512, 512], [198, 198], ["paper"])],
    "bear": [("bear_mount", [0, 0, 887, 887], [324, 324], ["paper", "sunset"]),
             ("bear_punch", [887, 0, 887, 887], [207, 207], ["paper"])],
    "down": [("pose_down", [0, 0, 512, 512], [203, 203], ["paper"])],
    "embrace": [("embrace", [0, 0, 1254, 1254], [275, 275], ["paper", "dark"])],
    "finals": [("key0_finale", [0, 0, 603, 585], [516, 500], ["green", "dark"]),
               ("key1_mount", [640, 0, 606, 627], [497, 514], ["paper"])],
    "ginger": [("tiger2_launch", [993, 119, 541, 280], [239, 124], ["paper", "night"]),
               ("tiger0_rest", [22, 80, 459, 369], [211, 170], ["paper"])],
    "hop": [("pose_hop", [0, 0, 512, 512], [200, 200], ["paper"])],
    "hug": [("pose_hug", [0, 0, 512, 512], [223, 223], ["paper"])],
    "icons": [("icon_grid", [11, 19, 862, 859], [78, 78], ["cream", "board"]),
              ("icon_btn", [11, 19, 862, 859], [34, 34], ["cream"])],
    "homebg": [("background", [0, 0, 780, 1688], [390, 844], ["cream"])],
    "homehud": [("hud", [0, 0, 780, 260], [390, 130], ["paper"])],
    "homeplay": [("play", [0, 0, 540, 210], [270, 105], ["paper"])],
    "homenav": [("nav", [0, 0, 780, 244], [390, 122], ["paper"])],
    "levelPieces": [("box", [0, 0, 160, 160], [54, 54], ["paper"]),
                    ("ice", [160, 0, 160, 160], [54, 54], ["paper"]),
                    ("owl", [320, 160, 160, 160], [54, 54], ["paper"])],
    "idle": [("pose_idle", [0, 0, 512, 512], [233, 233], ["paper"])],
    "ink": [("ink_fx0", [0, 85, 520, 330], [400, 254], ["paper", "night"]),
            ("ink_fx5", [1020, 520, 516, 480], [346, 322], ["sunset", "dark"])],
    "parade": [("dance0", [0, 0, 510, 503], [197, 194], ["paper", "green"]),
               ("dance5", [1033, 543, 503, 478], [210, 200], ["paper"])],
    "pic": [("paper_top", [530, 0, 670, 156], [520, 80], ["paper"]),
            ("cat_pose", [540, 230, 300, 190], [209, 132], ["paper"]),
            ("tile", [18, 414, 81, 83], [78, 80], ["board"])],
    "poses2": [("scoop", [0, 0, 485, 489], [215, 217], ["paper", "night"]),
               ("wind", [499, 493, 475, 531], [202, 226], ["paper"])],
    "push": [("pose_push", [0, 0, 512, 512], [226, 226], ["paper"])],
    "ready": [("pose_ready", [0, 0, 512, 512], [200, 200], ["paper"])],
    "run": [("pose_run", [0, 0, 512, 512], [220, 220], ["paper"])],
    "sunset": [("orange3_blast", [38, 522, 453, 497], [600, 658], ["sunset", "dark"]),
               ("orange0_jab", [16, 63, 486, 400], [225, 185], ["paper", "night"])],
    "wash": [("paint4_burst", [501, 511, 493, 494], [882, 884], ["sunset", "dark"]),
             ("paint3_sunset", [6, 516, 483, 489], [633, 641], ["sunset"]),
             ("paint0_paw", [12, 6, 486, 493], [170, 172], ["paper", "night"])],
}
SHEETS = [("atlas", "magic5_cosmos"), ("wash", "paint4_burst"), ("ink", "ink_fx0"), ("sunset", "orange3_blast"),
          ("finals", "key0_finale"), ("ginger", "tiger2_launch"), ("icons", "icon_grid"),
          ("pic", "paper_top"), ("pic", "cat_pose"), ("embrace", "embrace"), ("parade", "dance0"),
          ("bear", "bear_mount")]


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


def read_json(p):
    with open(p, encoding="utf-8-sig") as f:
        return json.load(f)


def find_src(explicit=None):
    for p in ([explicit] if explicit else []) + [os.path.join(ROOT, "assets", "art"), os.path.join(ROOT, "assets", "resources", "art")]:
        if p and glob.glob(os.path.join(p, "*.png")):
            return os.path.abspath(p)
    sys.exit("source art dir not found")


def find_bundle(build):
    for rel in ("subpackages/art", "assets/art", "assets/resources"):
        d = os.path.join(build, rel)
        if os.path.exists(os.path.join(d, "native")) and os.path.exists(os.path.join(d, "config.json")):
            return d
    sys.exit("art bundle not found under " + build)


def psnr(a, b, mask=None):
    d = (a.astype(np.float32) - b.astype(np.float32)) ** 2
    mse = d[mask].mean() if mask is not None else d.mean()
    return 99.0 if mse <= 1e-12 else float(10 * np.log10(255.0 * 255.0 / mse))


def box_filter(x, k=8):
    pad = k // 2
    xp = np.pad(x, ((pad, pad), (pad, pad)), mode="edge")
    ii = np.zeros((xp.shape[0] + 1, xp.shape[1] + 1), np.float64)
    ii[1:, 1:] = np.cumsum(np.cumsum(xp, axis=0), axis=1)
    H, W = x.shape
    s = ii[k:k + H, k:k + W] - ii[0:H, k:k + W] - ii[k:k + H, 0:W] + ii[0:H, 0:W]
    return s / (k * k)


def ssim_luma(a, b, k=8):
    la = (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]).astype(np.float64)
    lb = (0.299 * b[..., 0] + 0.587 * b[..., 1] + 0.114 * b[..., 2]).astype(np.float64)
    mu_a, mu_b = box_filter(la, k), box_filter(lb, k)
    sig_a = box_filter(la * la, k) - mu_a * mu_a
    sig_b = box_filter(lb * lb, k) - mu_b * mu_b
    sig_ab = box_filter(la * lb, k) - mu_a * mu_b
    C1, C2 = (0.01 * 255) ** 2, (0.03 * 255) ** 2
    s = ((2 * mu_a * mu_b + C1) * (2 * sig_ab + C2)) / ((mu_a ** 2 + mu_b ** 2 + C1) * (sig_a + sig_b + C2))
    return float(s.mean())


def composite(arr, bg):
    a = arr[..., 3:4].astype(np.float32) / 255.0
    return arr[..., :3].astype(np.float32) * a + bg.astype(np.float32) * (1 - a)


def render(arr, rect, out, ratio, bg_name):
    x, y, w, h = rect
    tw, th = max(1, round(out[0] * ratio)), max(1, round(out[1] * ratio))
    crop = arr[y:y + h, x:x + w]
    bg = BGS[bg_name]
    if (crop[..., 3] == 255).all():
        rgb = np.asarray(Image.fromarray(crop[..., :3], "RGB").resize((tw, th), Image.LANCZOS))
        return rgb, np.full((th, tw), 255, np.uint8)
    a = crop[..., 3:4].astype(np.float32) / 255.0
    pm = crop[..., :3].astype(np.float32) * a
    pm_r = np.asarray(Image.fromarray(np.clip(np.rint(pm), 0, 255).astype(np.uint8), "RGB").resize((tw, th), Image.LANCZOS), np.float32)
    a_r = np.asarray(Image.fromarray(crop[..., 3], "L").resize((tw, th), Image.LANCZOS), np.float32) / 255.0
    comp = pm_r + bg.astype(np.float32) * (1 - a_r[..., None])
    return np.clip(comp, 0, 255), np.asarray(Image.fromarray(crop[..., 3], "L").resize((tw, th), Image.LANCZOS))


def compare(o, c, em=None):
    d = np.abs(o.astype(np.float32) - c.astype(np.float32)).max(axis=2)
    out = {"psnr": psnr(o, c), "ssim": ssim_luma(o, c), "max_abs": float(d.max()), "pct_gt8": float((d > 8).mean() * 100)}
    if em is not None and em.any():
        out["edge_psnr"] = psnr(o, c, em)
        out["edge_p99"] = float(np.percentile(d[em], 99))
        out["edge_pct_gt8"] = float((d[em] > 8).mean() * 100)
    return out


def label(img, text):
    h = 18
    out = Image.new("RGB", (img.width, img.height + h), (24, 24, 24))
    out.paste(img, (0, h))
    ImageDraw.Draw(out).text((4, 3), text, fill=(240, 240, 240))
    return out


def sheet(name, spec_id, src_arr, build_arr, ratio=2, max_w=1200):
    spec = [s for s in RENDERS[name] if s[0] == spec_id][0]
    _, rect, out, bgs = spec
    blocks = []
    for bg in bgs:
        o, oa = render(src_arr, rect, out, ratio, bg)
        c, ca = render(build_arr, rect, out, ratio, bg)
        d = np.abs(o - c).max(axis=2)
        dimg = np.clip(d * 8, 0, 255).astype(np.uint8)
        m = compare(o, c, (oa > 0) & (oa < 250))
        panels = [
            label(Image.fromarray(np.clip(o, 0, 255).astype(np.uint8), "RGB"), f"orig [{bg}] 1:1 @{ratio}x"),
            label(Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), "RGB"), f"build {name} PSNR {m['psnr']:.2f} SSIM {m['ssim']:.4f}"),
            label(Image.fromarray(np.dstack([dimg] * 3), "RGB"), "diff x8"),
        ]
        W = sum(p.width for p in panels)
        H = max(p.height for p in panels)
        blk = Image.new("RGB", (W, H), (24, 24, 24))
        x = 0
        for p in panels:
            blk.paste(p, (x, 0)); x += p.width
        blocks.append(blk)
    W = max(b.width for b in blocks)
    H = sum(b.height for b in blocks)
    s = Image.new("RGB", (W, H), (24, 24, 24))
    y = 0
    for b in blocks:
        s.paste(b, (0, y)); y += b.height
    if s.width > max_w:
        s = s.resize((max_w, round(s.height * max_w / s.width)), Image.LANCZOS)
    return s


def dir_size(d):
    return sum(os.path.getsize(os.path.join(r, f)) for r, _ds, fs in os.walk(d) for f in fs)


def main():
    ap = argparse.ArgumentParser(description="Verify post-build art replacement for Mimi.")
    ap.add_argument("--build", default=os.path.join(ROOT, "build", "wechatgame"))
    ap.add_argument("--src", default=None, help="source art dir (default assets/art)")
    ap.add_argument("--art", default=os.path.join(ROOT, "assets-wechat", "art"), help="optimized art set (default assets-wechat/art)")
    ap.add_argument("--out", default=OUT_DEFAULT)
    ap.add_argument("--no-sheets", action="store_true")
    ap.add_argument("--json", default=None)
    args = ap.parse_args()
    build = os.path.abspath(args.build)
    src_dir = find_src(args.src)
    art_dir = os.path.abspath(args.art)
    bundle = find_bundle(build)
    out_dir = os.path.abspath(args.out)
    sheets_dir = os.path.join(out_dir, "sheets")
    os.makedirs(out_dir, exist_ok=True)
    if not args.no_sheets:
        os.makedirs(sheets_dir, exist_ok=True)

    keys = sorted(os.path.basename(p)[:-4] for p in glob.glob(os.path.join(src_dir, "*.png")))
    errors = []
    warnings = []
    report = {"build": build, "bundle": bundle, "source_dir": src_dir, "art_dir": art_dir, "keys": {}, "errors": errors, "warnings": warnings}
    if len(keys) != 27:
        errors.append(f"expected 27 source keys, found {len(keys)}")

    def find_meta_uuid(key):
        m = read_json(os.path.join(src_dir, key + ".png.meta"))
        return m["uuid"]

    def find_native(uuid):
        for ext in (".png", ".jpg", ".jpeg"):
            p = os.path.join(bundle, "native", uuid[:2], uuid + ext)
            if os.path.exists(p):
                return p
        return None

    agg = {"1x": {"psnr": [], "ssim": [], "edge": []}, "2x": {"psnr": [], "ssim": [], "edge": []}}
    src_total = 0
    build_total = 0
    for key in keys:
        uuid = find_meta_uuid(key)
        src_p = os.path.join(src_dir, key + ".png")
        src_arr = np.asarray(Image.open(src_p).convert("RGBA"))
        src_bytes = os.path.getsize(src_p)
        src_total += src_bytes
        nat = find_native(uuid)
        rec = {"uuid": uuid, "source_bytes": src_bytes, "expected_art": None}
        if not nat:
            errors.append(f"missing native for {key} ({uuid})")
            report["keys"][key] = rec
            continue
        nat_arr = np.asarray(Image.open(nat).convert("RGBA"))
        nat_bytes = os.path.getsize(nat)
        build_total += nat_bytes
        is_pic = key == "pic"
        if is_pic and not nat.endswith(".jpg"):
            expected = src_p  # pic kept as the original PNG in the default B setup
        else:
            expected = os.path.join(art_dir, "pic.jpg" if is_pic else key + ".png")
        rec["native"] = os.path.relpath(nat, build)
        rec["native_bytes"] = nat_bytes
        rec["native_sha256"] = sha256(nat)
        rec["alpha_exact"] = bool((src_arr[..., 3] == nat_arr[..., 3]).all())
        am = np.abs(src_arr[..., 3].astype(np.int16) - nat_arr[..., 3].astype(np.int16))
        rec["alpha_maxdiff"] = int(am.max()) if src_arr[..., 3].min() < 255 else 0
        rec["alpha_psnr"] = psnr(src_arr[..., 3].astype(np.float32), nat_arr[..., 3].astype(np.float32)) if src_arr[..., 3].min() < 255 else None
        if not is_pic:
            sc = (src_arr[..., 3] == 0).mean() * 100
            nc = (nat_arr[..., 3] == 0).mean() * 100
            sn = ((src_arr[..., 3] > 0) & (src_arr[..., 3] < 255)).mean() * 100
            nn = ((nat_arr[..., 3] > 0) & (nat_arr[..., 3] < 255)).mean() * 100
            rec["coverage"] = {"src_zero_pct": round(float(sc), 2), "build_zero_pct": round(float(nc), 2),
                               "src_semi_pct": round(float(sn), 2), "build_semi_pct": round(float(nn), 2)}
            # faint-alpha pixels clipped to fully transparent by palette quantisation
            faint = (src_arr[..., 3] > 0) & (src_arr[..., 3] < 16)
            rec["faint_alpha_pct"] = round(float(faint.mean() * 100), 3)
            rec["faint_clipped_pct"] = round(float((faint & (nat_arr[..., 3] == 0)).mean() * 100), 3)
            rec["faint_clipped_ratio_pct"] = round(float((nat_arr[..., 3][faint] == 0).mean() * 100), 1) if faint.any() else 0.0
            if abs(nc - sc) > 3:
                errors.append(f"transparent coverage changed >3% for {key} ({sc:.2f}% -> {nc:.2f}%)")
            elif abs(nc - sc) > 1:
                warnings.append(f"{key}: transparent coverage changed {sc:.2f}% -> {nc:.2f}% (alpha quantisation)")
            if rec["faint_clipped_ratio_pct"] > 10:
                warnings.append(f"{key}: {rec['faint_clipped_ratio_pct']}% of faint-alpha pixels (1..15) were clipped to 0")
        if not os.path.exists(expected):
            rec["match"] = False
            errors.append(f"missing optimized file {expected}")
        else:
            rec["expected_art"] = os.path.relpath(expected, ROOT)
            rec["match"] = sha256(expected) == rec["native_sha256"]
            rec["expected_bytes"] = os.path.getsize(expected)
            if not rec["match"]:
                errors.append(f"{key}: build native does not match {expected}")
        if is_pic and nat.endswith(".jpg"):
            ip = os.path.join(bundle, "import", uuid[:2], uuid + ".json")
            try:
                ij = read_json(ip)
                rec["import_fmt"] = ij[5][0]["fmt"]
                if rec["import_fmt"] != "1":
                    errors.append("pic import fmt is not '1'")
            except Exception as e:  # noqa: BLE001
                errors.append(f"cannot read pic import json: {e}")
        if src_arr.shape != nat_arr.shape:
            errors.append(f"dimension mismatch for {key}: {src_arr.shape} vs {nat_arr.shape}")
            report["keys"][key] = rec
            continue
        has_alpha = not (src_arr[..., 3] == 255).all()
        worst = {"1x": {"psnr": 99.0, "ssim": 1.0, "edge": 99.0}, "2x": {"psnr": 99.0, "ssim": 1.0, "edge": 99.0}}
        rec["renders"] = {}
        for sid, rect, out, bgs in RENDERS[key]:
            for ratio in (1, 2):
                rr = {}
                for bg in bgs:
                    o, oa = render(src_arr, rect, out, ratio, bg)
                    c, ca = render(nat_arr, rect, out, ratio, bg)
                    em = (oa > 0) & (oa < 250) if has_alpha else None
                    m = compare(o, c, em)
                    rr[bg] = m
                    w = worst[f"{ratio}x"]
                    if m["psnr"] < w["psnr"]:
                        w["psnr"] = m["psnr"]
                        w["psnr_spec"] = sid
                    w["ssim"] = min(w["ssim"], m["ssim"])
                    if "edge_psnr" in m:
                        w["edge"] = min(w["edge"], m["edge_psnr"])
                rec["renders"][f"{sid}@{ratio}x"] = rr
        rec["worst"] = worst
        for rz in ("1x", "2x"):
            agg[rz]["psnr"].append(worst[rz]["psnr"])
            agg[rz]["ssim"].append(worst[rz]["ssim"])
            if worst[rz]["edge"] < 90:
                agg[rz]["edge"].append(worst[rz]["edge"])
        report["keys"][key] = rec
        print(f"checked {key:8} native={rec['native_bytes']:>8} B match={rec.get('match')} alphaExact={rec['alpha_exact']} 1x P{worst['1x']['psnr']:5.1f} S{worst['1x']['ssim']:.4f} 2x P{worst['2x']['psnr']:5.1f} S{worst['2x']['ssim']:.4f}", flush=True)

    # budget
    sub = dir_size(bundle)
    main = dir_size(build) - sub
    total = dir_size(build)
    report["budget"] = {
        "source_total_bytes": src_total,
        "native_total_bytes": build_total,
        "art_bundle_bytes": sub,
        "main_package_bytes": main,
        "total_package_bytes": total,
        "main_limit_bytes": 4 * 1024 * 1024,
        "total_limit_bytes": 30 * 1024 * 1024,
        "main_ok": main <= 4 * 1024 * 1024,
        "total_ok": total <= 30 * 1024 * 1024,
    }
    report["summary"] = {}
    for rz in ("1x", "2x"):
        if agg[rz]["psnr"]:
            report["summary"][rz] = {
                "images": len(agg[rz]["psnr"]),
                "mean_psnr": round(float(np.mean(agg[rz]["psnr"])), 2),
                "min_psnr": round(float(np.min(agg[rz]["psnr"])), 2),
                "mean_ssim": round(float(np.mean(agg[rz]["ssim"])), 5),
                "min_ssim": round(float(np.min(agg[rz]["ssim"])), 5),
                "min_edge_psnr": round(float(np.min(agg[rz]["edge"])), 2) if agg[rz]["edge"] else None,
            }
    if not report["budget"]["main_ok"]:
        errors.append("main package exceeds 4 MiB")
    if not report["budget"]["total_ok"]:
        errors.append("total package exceeds 30 MiB")

    # comparison sheets
    if not args.no_sheets:
        for name, sid in SHEETS:
            if name not in report["keys"] or "native" not in report["keys"][name]:
                continue
            nat = os.path.join(build, report["keys"][name]["native"])
            src_arr = np.asarray(Image.open(os.path.join(src_dir, name + ".png")).convert("RGBA"))
            nat_arr = np.asarray(Image.open(nat).convert("RGBA"))
            sh = sheet(name, sid, src_arr, nat_arr, ratio=2)
            p = os.path.join(sheets_dir, f"{name}__{sid}.png")
            sh.save(p, optimize=True)
            print("sheet", os.path.relpath(p, ROOT), sh.size, flush=True)

    report["ok"] = not errors
    jp = args.json or os.path.join(out_dir, "verify-report.json")
    os.makedirs(os.path.dirname(jp), exist_ok=True)
    with open(jp, "w", encoding="utf-8", newline="\n") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("\n=== SUMMARY ===")
    print("art bundle : %.2f MiB | main: %.2f MiB | total: %.2f MiB (limits: 4 / 30 MiB)" % (sub / 1048576, main / 1048576, total / 1048576))
    for rz in ("1x", "2x"):
        s = report["summary"].get(rz)
        if s:
            print(f"{rz}: images={s['images']} mean PSNR {s['mean_psnr']} min {s['min_psnr']} | mean SSIM {s['mean_ssim']} min {s['min_ssim']} | min edge PSNR {s['min_edge_psnr']}")
    print("report:", jp, "| status:", "OK" if not errors else f"{len(errors)} ERROR(S)")
    for w in warnings:
        print("  warn:", w)
    for e in errors:
        print("  -", e)
    sys.exit(0 if not errors else 1)


if __name__ == "__main__":
    main()
