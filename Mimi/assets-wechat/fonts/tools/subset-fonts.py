"""Build Mimi's small, licensed UI font subsets for WeChat mini-game.

Run with the bundled Python that has fontTools available (e.g. PYTHONPATH points
at a directory containing fontTools). Source TTFs are NOT copied into the game:
only subsets + licenses + this script + character list are kept in this folder.

    python subset-fonts.py --lxgw-source <LXGWWenKai-Medium.ttf> [--out <dir>]

Default sources:
  - TangYuan / ZCOOL: E:/Godot/Project/mimi/Assets/Fonts (old project, read-only)
  - LXGW WenKai Medium: pass --lxgw-source (release v1.530 asset)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile
from datetime import date
import sys
from pathlib import Path

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

HERE = Path(__file__).resolve().parent
FONT_DIR = HERE.parent
REPO = FONT_DIR.parent.parent  # E:/KamGame/Mimi

OLD_FONTS = Path(r"E:\Godot\Project\mimi\Assets\Fonts")

# Keep the original baseline plus any new Canvas literals.
EXTRA_PUNCT = "，。、；：？！“”‘’（）《》【】—…·￥"
ASCII = "".join(chr(c) for c in range(0x20, 0x7F))


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def required_chars() -> tuple[list[str], dict]:
    raw = subprocess.check_output(["node", str(REPO / "tools/font-coverage.cjs"), "--json"], cwd=REPO)
    data = json.loads(raw.decode("utf-8"))
    baseline = json.loads((REPO / "docs/wechat/evidence/mimi-characters.json").read_text(encoding="utf-8"))
    chars = set(data["unionForSubset"]["chars"]) | set(baseline["unionForSubset"]["chars"])
    data["unionForSubset"]["chars"] = "".join(sorted(chars))
    return sorted(chars | set(ASCII) | set(EXTRA_PUNCT)), data


def rename_font(font: TTFont, family: str) -> None:
    """Rename family/full/PS names while preserving copyright/license records."""
    keep = {0, 7, 8, 9, 10, 11, 12, 13, 14}  # copyright, trademark, license, etc.
    ids = {1, 3, 4, 6, 16, 17, 18, 20, 21, 22, 25}
    for rec in font["name"].names:
        if rec.nameID in keep:
            continue
        if rec.nameID in ids:
            if rec.nameID == 2:
                value = "Regular"
            elif rec.nameID == 17:
                value = "Regular"
            elif rec.nameID == 3:
                value = f"{family};Version 1.0;Mimi subset 2026-12-14"
            else:
                value = family
            rec.string = value


def merge_missing_glyphs(target: TTFont, chars: list[str], fill_source: Path) -> tuple[TTFont, str]:
    """Fill chars absent from target with glyphs from another OFL subset."""
    fallback = TTFont(str(fill_source), recalcTimestamp=False, recalcBBoxes=False)
    fallback_cmap = fallback.getBestCmap()
    absent = [c for c in chars if ord(c) not in fallback_cmap]
    if absent:
        fallback.close()
        target.close()
        raise SystemExit(f"{fill_source.name}: missing replacement glyphs {absent!r}")
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True
    options.layout_features = []
    options.recalc_bounds = False
    options.recalc_timestamp = False
    options.drop_tables += ["FFTM"]
    options.notdef_outline = True
    options.recommended_glyphs = False
    worker = subset.Subsetter(options=options)
    worker.populate(text="".join(chars))
    worker.subset(fallback)
    target_upem = target["head"].unitsPerEm
    if fallback["head"].unitsPerEm != target_upem:
        scale_upem(fallback, target_upem)
    fill_copyright = fallback["name"].getDebugName(0) or ""
    with tempfile.TemporaryDirectory() as tmp:
        target_path = Path(tmp) / "target.ttf"
        fill_path = Path(tmp) / "fill.ttf"
        target.save(str(target_path))
        fallback.save(str(fill_path))
        target.close()
        fallback.close()
        merged = Merger().merge([str(target_path), str(fill_path)])
    if fill_copyright:
        notice = "\n\n[LXGW WenKai merged glyphs]\n" + fill_copyright
        for rec in merged["name"].names:
            # Legacy Mac/GB name records cannot encode every CJK notice; use
            # Unicode platform records (and Windows UTF-16 records) instead.
            if rec.nameID != 0 or not (
                rec.platformID == 0 or (rec.platformID == 3 and rec.platEncID in (0, 1, 10))
            ):
                continue
            try:
                current = rec.toUnicode()
            except UnicodeDecodeError:
                continue
            if fill_copyright not in current:
                rec.string = current + notice
    return merged, fill_copyright


def subset_font(
    source: Path,
    output: Path,
    family: str,
    chars: list[str],
    allow_missing: bool = False,
    fill_missing_from: Path | None = None,
) -> dict:
    font = TTFont(str(source), recalcTimestamp=False, recalcBBoxes=False)
    original_cmap = set(font.getBestCmap())
    missing = [c for c in chars if ord(c) not in original_cmap]
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True
    options.layout_features = ["*"]
    options.recalc_bounds = False
    options.recalc_timestamp = False
    options.drop_tables += ["FFTM"]  # FontForge timestamps only; no glyph data.
    options.notdef_outline = True
    options.recommended_glyphs = True
    worker = subset.Subsetter(options=options)
    worker.populate(text="".join(chars))
    worker.subset(font)
    rename_font(font, family)
    filled = None
    if missing and fill_missing_from is not None:
        if not fill_missing_from.exists():
            font.close()
            raise SystemExit(
                f"missing fill font for {source.name}: {fill_missing_from} "
                "(generate the LXGW subset first or point to an existing one)"
            )
        font, _ = merge_missing_glyphs(font, missing, fill_missing_from)
        rename_font(font, family)
        filled = {
            "from": fill_missing_from.name,
            "from_sha256": sha256(fill_missing_from),
            "chars": "".join(missing),
        }
    output.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(output), reorderTables=True)
    font.close()

    result = TTFont(str(output), lazy=True)
    result_cmap = set(result.getBestCmap())
    lost = [c for c in chars if ord(c) not in result_cmap]
    result.close()
    if lost and not allow_missing:
        raise SystemExit(f"{output.name}: subset lost {len(lost)} required chars: {lost!r}")
    return {
        "source": str(source),
        "source_sha256": sha256(source),
        "source_size": source.stat().st_size,
        "output": output.name,
        "output_sha256": sha256(output),
        "output_size": output.stat().st_size,
        "family": family,
        "requested_chars": len(chars),
        "missing_from_source": "".join(missing),
        "missing_from_source_count": len(missing),
        "output_uncovered": "".join(lost),
        "output_uncovered_count": len(lost),
        "merged_glyphs": filled,
        "output_cmap_size": len(result_cmap),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(FONT_DIR))
    ap.add_argument("--lxgw-source", default=str(REPO / "docs/wechat/evidence/fonts-src/LXGWWenKai-Medium.ttf"))
    ap.add_argument("--skip-tangyuan", action="store_true")
    ap.add_argument("--skip-zcool", action="store_true")
    ap.add_argument("--skip-lxgw", action="store_true")
    args = ap.parse_args()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    chars, character_data = required_chars()
    report_file = out_dir / "subset-report.json"
    previous_fonts = []
    if report_file.exists():
        try:
            previous_fonts = json.loads(report_file.read_text(encoding="utf-8")).get("fonts", [])
        except (OSError, ValueError):
            previous_fonts = []
    report = {"generatedAt": date.today().isoformat(), "charset": {"count": len(chars), "chars": "".join(chars)}, "fonts": []}

    jobs = []
    if not args.skip_lxgw:
        jobs.append(
            dict(
                name="lxgw",
                source=Path(args.lxgw_source),
                output=out_dir / "mimi-kai-medium-subset.ttf",
                family="MimiKaiSubset",
                license=FONT_DIR / "OFL-LXGWWenKai.txt",
                license_out=out_dir / "OFL-LXGWWenKai.txt",
                note="LXGW WenKai Medium v1.530 subset; covers all 226 required chars; Medium (500) weight; recommended for the KaiTi look.",
                allow_missing=False,
            )
        )
    if not args.skip_tangyuan:
        jobs.append(
            dict(
                name="tangyuan",
                source=OLD_FONTS / "TangYuan/MaoKenTangYuan-beta0.12-20210702.ttf",
                output=out_dir / "mimi-rounded-subset.ttf",
                family="MimiRoundedSubset",
                license=OLD_FONTS / "TangYuan/LICENSE.txt",
                license_out=out_dir / "LICENSE-MaoKenTangYuan.txt",
                note="MaoKen TangYuan beta0.12 subset; rounded style; glyphs missing from the source (U+00B7, U+00BD, U+2212) are merged from the LXGW WenKai subset under OFL 1.1.",
                allow_missing=False,
                fill_missing_from=out_dir / "mimi-kai-medium-subset.ttf",
            )
        )
    if not args.skip_zcool:
        jobs.append(
            dict(
                name="zcool",
                source=OLD_FONTS / "ZCOOLKuaiLe/ZCOOLKuaiLe-Regular.ttf",
                output=out_dir / "mimi-playful-subset.ttf",
                family="MimiPlayfulSubset",
                license=OLD_FONTS / "ZCOOLKuaiLe/OFL.txt",
                license_out=out_dir / "OFL-ZCOOLKuaiLe.txt",
                note="ZCOOL KuaiLe subset; playful style; source lacks only U+00BD (used by debug slow-motion title '½').",
                allow_missing=True,
            )
        )

    for job in jobs:
        if not job["source"].exists():
            hint = ""
            if job["name"] == "lxgw":
                hint = (
                    "\nDownload LXGW WenKai Medium v1.530 from "
                    "https://github.com/lxgw/LxgwWenKai/releases/download/v1.530/LXGWWenKai-Medium.ttf "
                    "and verify SHA-256 f4b8a34d1f838fe411540cb7c97b1c384ac9738a876c4104500bc42508b2312a "
                    "(or pass --skip-lxgw)."
                )
            raise SystemExit(f"missing source font: {job['source']}{hint}")
        info = subset_font(
            job["source"],
            job["output"],
            job["family"],
            chars,
            job["allow_missing"],
            job.get("fill_missing_from"),
        )
        if job["license"].resolve() != job["license_out"].resolve():
            shutil.copyfile(job["license"], job["license_out"])
        info["license_in"] = str(job["license"])
        info["license_out"] = job["license_out"].name
        info["license_sha256"] = sha256(job["license_out"])
        info["note"] = job["note"]
        report["fonts"].append(info)
        # Windows consoles may not encode symbols such as U+00BD; keep the log ASCII-safe.
        print(json.dumps(info, ensure_ascii=True, indent=2))

    # Keep entries of skipped fonts so the report still describes every subset.
    generated = {entry["output"] for entry in report["fonts"]}
    for old in previous_fonts:
        if old.get("output") in generated:
            continue
        old.setdefault("output_uncovered", old.get("missing_from_source", ""))
        old.setdefault("output_uncovered_count", old.get("missing_from_source_count", 0))
        report["fonts"].append(old)

    # Character list for audit/regeneration.
    (out_dir / "mimi-characters.json").write_text(json.dumps(character_data, ensure_ascii=False, indent=2), encoding="utf-8")
    (out_dir / "charset.txt").write_text(
        f"Mimi WeChat font subset charset ({date.today().isoformat()})\n"
        f"required-from-scripts+art={len(character_data['unionForSubset']['chars'])}\n"
        f"baked-art-texts={' / '.join(character_data.get('bakedArtTexts', []))}\n"
        f"with-ASCII+punctuation={len(chars)}\n\n"
        + "".join(chars)
        + "\n",
        encoding="utf-8",
    )
    (out_dir / "subset-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
