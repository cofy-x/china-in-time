"""Build the two OFL subsets for the headings and album leaf.

Input directory contains the two unmodified TTFs named below. See docs/lettering.md.
Keep this separate from the JS and model builds. No font service at run time.
"""

import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

OUT = Path(__file__).resolve().parents[1] / "src" / "assets"
HEADINGS = (
    "海晏堂重见山河圆明园西洋楼前庭长春园"
    "池西望楼石贝壳十二兽首沿曲阶上行西门外凭栏回望"
    "枝隙里的西楼树影下的壳口遥看残座壳后余石凹腔与接缝残座与池底"
    "鼠牛虎兔龙蛇马羊猴鸡狗猪"
    "乾隆图景旧照遗址雨霁晴昼月白留影淡彩原色铜版画意"
    "数字拟景复原演绎前庭光景漫游指南分层观察水法考据手记"
    "池西贝壳生肖曲阶西门回望余石壳后池底石座石雕"
    "马首推演齐喷设想停水观察与"
    "面三景据图题记同机位取自铜版"
    "十二生肖图谱参照实物推想北列南列东由石贝壳向池西每首单独取景非同比例当代依传世轮廓数字研究造型试案"
    "传世有据属待核古今对读西面喷泉"
    "心承杯第四出循而灯火午片"
    "偏合选择示近"
    "世纪双鱼引泉伏狮环下盘分流中台特写艺术查尔德"
    "子丑寅卯辰巳午未申酉戌亥时刻正聚拨观近合齐放龙门翻"
)


def subset_typeface(folder, name, filename, expected, text, family, weight=None):
    path = folder / filename
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise RuntimeError(f"Unreviewed source version: {filename}")
    font = TTFont(path, recalcTimestamp=False)
    assert set(map(ord, text)) <= font.getBestCmap().keys()
    options = subset.Options()
    options.hinting = False
    options.name_IDs = ["*"]
    options.name_languages = [0x409]
    options.layout_features = []
    partial = subset.Subsetter(options=options)
    partial.populate(text=text)
    partial.subset(font)
    if weight:
        instantiateVariableFont(font, {"wght": weight}, inplace=True)
    # Give the modified font an independent family. Preserve author,
    # copyright, licensing and URLs in the name table.
    names = font["name"]
    for code in (1, 2, 3, 4, 6, 16, 17, 18, 21, 22, 25):
        names.removeNames(nameID=code)
    for code, label in [
        (1, family),
        (2, "Regular"),
        (3, family + " v1"),
        (4, family),
        (6, family.replace(" ", "") + "-Regular"),
    ]:
        names.setName(label, code, 3, 1, 0x409)
    font.flavor = "woff2"
    font.save(OUT / (name + ".woff2"))


if __name__ == "__main__":
    source = Path(sys.argv[1])
    subset_typeface(
        source,
        "headings",
        "notoserifsc.ttf",
        "050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9",
        HEADINGS,
        "West Court Text",
        560,
    )
    subset_typeface(
        source,
        "inscription",
        "mashanzheng.ttf",
        "6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb",
        "海晏堂子丑寅卯辰巳午未申酉戌亥鼠牛虎兔龙蛇马羊猴鸡狗猪正午齐喷",
        "West Court Brush",
    )
