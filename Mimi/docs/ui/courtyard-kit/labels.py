"""Generate the extra menu glyphs using the game's licensed font pipeline."""
from pathlib import Path
import json, runpy

directory = Path(__file__).resolve().parent
fonts = directory.parents[2] / "assets-wechat/fonts"
report = json.loads((fonts / "subset-report.json").read_text(encoding="utf8"))
tools = runpy.run_path(str(fonts / "tools/subset-fonts.py"))
source = next(row for row in report["fonts"] if row["family"] == "MimiRoundedSubset")
ttf = Path(source["source"])
assert tools["sha256"](ttf) == source["source_sha256"]
labels = "关卡猫咪衣橱商店重新打乱猫爪锤消一行消一列暂停休息继续游戏回到小院本波胜利下一波第关"
chars = sorted(set(labels) - set(report["charset"]["chars"]))
print(tools["subset_font"](ttf, directory / "labels.ttf", "CourtyardLabels", chars))

