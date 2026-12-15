# 海晏堂 · 池中喷台

从贝壳沿画面中轴往下看。[台账](../../records.json) S001 故宫博物院故00009172-10/20《海晏堂西面》图版为 3245 × 2139 像素，以左上为原点，在约 (1626, 1502) 能看见两层口沿之间深浅交替。这里是池里的独立喷台，与[池西高饰](finial.md)及阶侧杯槽分开处理。

| 依据                           | 能读到什么                               | 造型边界                                                                         |
| ------------------------------ | ---------------------------------------- | -------------------------------------------------------------------------------- |
| C045 · A，S001、S036           | 贝壳前方沿中轴另设多层器座。             | 保留独立轮廓。图中透视不能给出原物尺寸。                                         |
| C057 · B，S001、S036 第 182 页 | 图十中轴水花密集，读作一簇较盛的喷花。   | 喷高、流量和水压无法从画面量取。                                                 |
| C087 · C，S001                 | 从杯腹的尖瓣、上层竖棱与小卷线推敲明暗。 | 图上无法数全纹样。两排各三十二瓣、八组对卷、背面、断面和十八道溢水都是造型选择。 |

[前庭脚本](../../scripts/court.py) 仅在 `qing` 调用 [urn.fountain()](../../scripts/urn.py)。旧照层不补这座器物。遗址层的池底圆片由 `court.py` 另作，按 C063 暂在工作中轴定位。两者的原位关系未定，详见[测量记录](../survey.md)。

## 修改入口

在 [forecourt.blend](forecourt.blend) 的 `qing • Court` 选择 `Fountain • lobed cup`。整件使用 `water.basin` 标识。编辑模式下可按相连几何选取单瓣、卷线或旋体，各片根部有意嵌接。`stone`、`marble`、`trim` 为工作材质，不能据名称认定石种。

1. `fountain()` 以 [layout.json](../../src/layout.json) 的 `fountain` 定位。原点 (0, −13.15, −0.61) 米，保留局部缩放 (0.79, 0.79, 0.785)。改剖面前先辨认局部值。世界标高由局部高度乘 0.785 再减 0.61 得到，半径乘 0.79。
2. `Course.turned` 沿剖面起底座、束腰、杯身、压边和顶冠。`lobes` 每棱四个周向采样，按 0、0.78、1、0.78 调整截面半径。下座取二十棱，上肩取十八棱，圆脚收束处减弱起伏。
3. `petals` 用五道六边截面堆出长瓣，再以四道菱形截面压出上排短脊。各绕三十二次，两排错半格。`curls` 在肩部每隔 45° 起一对反向小卷，中间压一颗小珠。卷线只负责轮廓与阴影。
4. 对照[水束脚本](../../src/fountains.ts)复查三个接合处。顶冠局部高度 2.87，实际顶高 1.64295 米。十八条上束从 Z = 1.628 米起，落在半径 0.500–0.575 米、Z = 1.120 米的内盘。杯口局部高度 2.30，实际口沿 Z = 1.1955 米。外缘十八条从半径 0.764 米、Z = 1.125 米起，落到大池 Z = −0.10 米。`fountainSurface` 的 1.216 米为水面表现基准，勿用它替换实体口沿标高。

## 复开检查

2026-12-15 在 Blender 5.2.5 LTS 只读打开编辑源。世界包围盒约 1.718 × 1.718 × 2.296 米，最低点 −0.653175 米。原生网格有 6,104 点、5,526 多边面、11,828 三角面，按边拆为 95 个连通片。片内无共顶点的三角面相交对为 0，相邻面数不等于二的边为 0。常规与移动 GLB 中沿 `water.basin` 统计索引，分别为 9,106 和 1,472 个三角面，各 3 个图元。

[雕刻检查](../../scripts/carving-check.py)已包含喷台，清期统计中的 `water` 为该件三角面数。可在专题目录再调用同一 `examine` 函数复查单件。修改脚本后先按[总装记录](README.md)重建。改动已经保存到 Blender 时，使用 `pnpm assets` 从现存编辑源导出。

```sh
blender --background --factory-startup --python-exit-code 1 -P scripts/carving-check.py
blender --background --factory-startup --disable-autoexec --python-exit-code 1 docs/blender/forecourt.blend --python-expr '
import bpy, runpy
check = runpy.run_path("scripts/carving-check.py")["examine"]
cup = bpy.data.objects["Fountain • lobed cup"]
assert cup["subject"] == "water.basin"
result = check(cup.data)
print(cup.dimensions[:], len(cup.data.vertices), len(cup.data.polygons), result)
assert result[2:] == (0, 0)
'
blender --background --factory-startup --python-exit-code 1 -P scripts/contacts.py -- --saved
node scripts/water-check.mjs
```

[水路复验](water-check.md)分别对照编辑源与两档 GLB。每套检查 18 条 `plume` 与 18 条 `spill`，密采样和三种画质分段均已通过。改形后另从西面检查顶冠是否与贝壳前唇混在一起，再从侧面核对瓣根和肩卷在水束之间的明暗。
