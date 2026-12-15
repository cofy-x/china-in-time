# 海晏堂 · 西前庭集成复核

2026-12-15，制作与验证均在本地。参见[制作记录](process.md)、[研究笔记](research.md)和[首轮图像存档](review-first.md)。本轮台账收录 76 条来源、148 条分期论断与 62 件资产。

![从西侧望东，雨后石面映出天光](review/west-finished.webp)

| 西门前的月色                             | 石贝壳下的细流                                    |
| ---------------------------------------- | ------------------------------------------------- |
| ![柱身与窗光](review/moon-finished.webp) | ![低视点看两次分流](review/cascade-finished.webp) |

![从前栏看池缘与生肖座列](review/return-finished.webp)

## 可重现检查

- 浏览器用 [六个站位](../src/layout.json)的 views，X 向南、Y 向东、Z 向上。浏览器画面为雨霁 1496 × 935 第一、第六站及月白第五站。石间飞泉用[第八幅](../src/water-views.ts)，1160 × 556，水时刻 0.25 秒。曝光 1.02。另查贴地、背光、南北侧、三期原位切换和隐藏构件后的遮挡。
- [编辑源与导出物](blender/README.md)合计 18 个哈希通过。重开三期与特写替换组未发现悬空组。三期地面网格、边界、路线与站位合计 423,715 次采样，乾隆层最小净距 0.2184 米。近看石雕另跑乾隆层。水路与飞沫检查见[水路记录](blender/water-check.md)。
- Chromium 156.0.8078.4，SwiftShader WebGL 2。生产预览测试桌面、触控模拟、窄屏与横屏。核看首站、分期、兽首、触控点选、时盘和回到漫游。单文件离线切换语言和分期、十二幅水法特写切换、移焦、收水与回退，脚本记录的网络请求为零。三期静帧与开场版画重新生成。
- [六站实测数据](metrics.json)取本地预览，1440 × 900。冷入可操作 7.622 秒，读取资源记录时传输量合计 5,607,223 字节。首次绘制含反射、阴影和额外通道 798 次调用。导览 151.587 秒，移动画幅 679 × 424，连续移动 2,852 个间隔，中位 33.3 毫秒，P95 为 50 毫秒。全部回调最长间隔 1,616.6 毫秒，恢复精细画面时仍会停顿。与其他浏览器检查并行，不能据此推算显卡或手机性能。早期测量另存[中期记录](metrics-stage.json)。
- 遮挡网格只给乾隆软件主画面使用。雨霁 1200 × 750 的 17 组、月白手机尺寸 15 组逐像素读回，无差异。按关闭、开启、开启、关闭的顺序强制重绘，去掉首次编译组后，两组总时长各约减 19%。这里量的是停步重绘。旧照、遗址不采用此路径。
- 未解决的局限有远台形态、晴昼远台影边、侧看花叶的面片感、单首投杯及水量推演。参阅[交接](../HANDOFF.md)。

## 随身的实机测试

在专题目录运行 `pnpm phone`。把 `dist/001-Haiyantang-Test.html` 在支持 WebGL 2 的手机浏览器里打开，选择开始测量。保持前台、方向和尺寸不变，等六站结束后另存文本。记下机型、系统、浏览器和画质。另一档重复，切档会重载。该页只在本机显示结果。尚未完成实体手机与扬声器复核。

## 复跑

先按[入口](../README.md)启动生产预览，再于专题目录运行。可指定 `CHROMIUM` 可执行文件。

```sh
pnpm review --software --out .local/desktop
pnpm review --software --mobile --out .local/mobile
pnpm review --software --tour --out .local/tour
pnpm review --software --dial --mobile --out .local/dial
pnpm review --software --portable --water --out .local/water
pnpm review --software --portable --out .local/file
```
