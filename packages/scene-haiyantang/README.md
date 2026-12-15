# 001 · 圆明园 · 海晏堂

**站在长春园池西，找到两列生肖之间的石贝壳。沿一侧曲阶登上西门前的平台，再回头看看同一座水池。**

**Yuanmingyuan · Haiyantang**

Find the carved shell between the two rows of zodiac figures. Follow the curving stairs to the west entrance, then turn back towards the pool.

![乾隆层的西面全景，由本项目三维模型生成](src/assets/qing-west.webp)

首段含停读约 3–5 分钟。复原范围止于海晏堂西前庭、双阶与二层西门外。故宫藏第十幅铜版画、按 MIT 著录为 1873 年的奥尔末照片和以 2021 年 2 月 17 日为主的遗址观察，分别对应三套推演。共用坐标和步道，只有第一期可以上楼。没有实测控制点的尺寸、材质、残件位置和水势均在作品内标明解释范围。

[在线游览](https://cofy-x.github.io/china-in-time/haiyantang/) · [Visit in English](https://cofy-x.github.io/china-in-time/haiyantang/?lang=en)

## 从本地进入

在仓库根目录使用 Node.js 24、pnpm 11 和支持 WebGL 2 的浏览器。已带运行资产，观看无需安装 Blender。下列入口供本地预览。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
```

[池西起点](http://127.0.0.1:4173/china-in-time/haiyantang/) · [十二兽首](http://127.0.0.1:4173/china-in-time/haiyantang/?view=3) · [西面旧照](http://127.0.0.1:4173/china-in-time/haiyantang/?phase=photo) · [遗址花板](http://127.0.0.1:4173/china-in-time/haiyantang/?phase=site&view=3) · [English](http://127.0.0.1:4173/china-in-time/haiyantang/?lang=en)

开发时可用 `pnpm dev`，默认端口为 5173，路径不变。后续改模按[导出说明](docs/blender/README.md)操作。

## 从池西出发

- **导览与漫游**　空格启停导览，数字键选站，Home 回起点。乾隆图景有六站，旧照与遗址各三站。拖动环顾，用 WASD、↑ ↓ 或手机左侧摇杆行走。滚轮、双指或加减键缩放。H 隐藏操作栏。指南里可减少动效、降低画质。无 WebGL 2 时仍可切换时期看静帧、读手记。
- **查证与对照**　点构件查依据，按 E 读本站手记。选“循图取景”，用 ← → 换落点，再选“近看模型”。按 C 进入对照，拖动分界线比较各期。从楼上进入对照会暂借池西机位，Esc 返回原处。
- **水法特写 · F**　乾隆图景中打开“水法演示”，可选马首出水、齐喷或静水。按 F 直接进入十二幅特写，从双鱼看至喷台，再回望西池。滑动或用 ← → 换景，点画面移焦，↑ ↓ 微调，选“复位焦点”恢复。拖时间条追看水珠。
- **拨时观水 · T**　拨动时盘或用 ← → 选一首。点圆心或按 N 看正午齐喷，拖动环看，V 切换远近，Esc 返回前庭。前庭水束落入大池，时盘中汇向承杯。两条水路都是推演，喷水报时的说法仍有争议。
- **生肖近观**　乾隆图景第三站可转动十二尊坐像，按 H 看兽首，移灯细看眼窝与衣褶。选龙后按 B 对看旧合影试案。按 P 印制《十二生肖图谱》。
- **光景、画意与留影**　按 L 选雨霁、晴昼或月白，按 I 切换原色、铜版与淡彩。天气和灯火属艺术演绎。按 P 将眼前景色或同一池西机位的《西面三景》保存为 PNG。对照与循图取景始终使用原色。
- **声景**　右上角开启合成环境声，默认静音。试着沿池边走到马首附近，再切换静水，听水声随方位与水势变化。

### Visiting Haiyantang

Allow 3–5 minutes for the six stops in the Qianlong view. The later views cover the first three stops. All three models use estimated dimensions.

- **Explore.** Press Space to start or pause the tour. Drag to look around, walk with WASD or the thumbstick, and pinch or scroll to zoom. Tap a feature for evidence, press E for notes or C to compare periods.
- **Follow the water.** In the Qianlong view, open the fountain menu or press F for twelve close-ups. Swipe or use ← → to change views, tap to focus and fine-tune with ↑ ↓. Drag the timeline to follow a drop.
- **Turn the dial.** Press T, then turn the dial to choose a figure. Tap the centre or press N for noon. Press V to change distance and Esc to return. The jets meet in the bowl here and fall into the pool in the court. Both routes are conjectural. Scheduled operation remains uncertain.
- **Look closer.** At stop 3, choose **Examine figures**. Drag to rotate, press H for the head and move the light across the carving. Press P for the zodiac plate.
- **Light, sound and prints.** Press L to change the light and I to cycle through colour, etching and tint. Turn on sound at the top right to hear the fountains as you walk. Press P in the court to save your view or a triptych of all three periods as a PNG.

## 单文件随身版 · Offline edition

在仓库根目录运行以下命令，生成后双击 `packages/scene-haiyantang/dist/001-Haiyantang.html`。

```sh
pnpm --dir packages/scene-haiyantang portable
```

三期模型、预览、脚本、样式与许可证均已内嵌。断网可漫游、看水法、读手记和保存图版，访问外部馆藏链接仍需联网。地址栏的 `#` 片段保留时期、站点等设置。随身版没有返回目录的按钮，目录可另用 `pnpm offline` 打包。

Run the command above from the repository root, then open `001-Haiyantang.html` in a WebGL 2 browser. Select **EN** or append `#lang=en` to the file URL. The tour, fountain studies, notes and PNG exports work offline. Links to the original collections require an internet connection.

如需实机复测，运行 `pnpm --dir packages/scene-haiyantang phone`，同目录另生成 `001-Haiyantang-Test.html`。按[实测方法](docs/review.md)在同一手机上各走一遍低画质和常规画质。结果只显示在本机。日常游览打开不带 Test 的文件。

## 接手路径

先读[本次交接](HANDOFF.md)与[复核记录](docs/review.md)。研究部分保留[初始请求](docs/original-prompt.md)、[后续要求及制作记录](docs/process.md)、[研究笔记](docs/research.md)、[尺度复算](docs/survey.md)和[来源、论断与资产](records.json)。制作部分见[实施方案](docs/implementation.md)、[Blender 编辑源](docs/blender/forecourt.blend)、[建模与导出](docs/blender/README.md)和[浏览器入口](src/index.ts)。
