# 001 的题签与用字

2026-12-15 核对。因不同系统可用中文字形差异大，正文沿用系统字体，少数展题用接近宋体的字形统一笔画。留影外框的「海晏堂」和时辰盘外的选中时辰用毛笔字。两者均为现代排版选择，未摹用原版题字。「重見山河」朱印由本项目以路径刻画，表示现代作品的出处。

| 用途                 | 上游                                                     | 文件与许可                                                                                                                                                                                               | 输出                                                                   |
| -------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 题名、站名及题签小字 | Noto Serif SC 2.003-H1，Adobe 与 Google 的版权说明均保留 | [Google Fonts 源文件](https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf)及[OFL](https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifsc/OFL.txt) | West Court Text，[headings.woff2](../src/assets/headings.woff2)        |
| 留影大字与时辰题名   | Ma Shan Zheng 2.003，The Ma Shan Zheng Project Authors   | [Google Fonts 源文件](https://raw.githubusercontent.com/google/fonts/main/ofl/mashanzheng/MaShanZheng-Regular.ttf)及[OFL](https://raw.githubusercontent.com/google/fonts/main/ofl/mashanzheng/OFL.txt)   | West Court Brush，[inscription.woff2](../src/assets/inscription.woff2) |

两种字体均依 SIL OFL 1.1 对子集单独授权，保留上游署名、许可正文及字体内元数据。字体名已更改。门户和离线单文件带有同一份[许可](../../../apps/portal/haiyantang/licenses.txt)，运行时无需访问字体服务。

## 复算

在仓库外取两份 TTF，依次命名 notoserifsc.ttf 和 mashanzheng.ttf。用 Python 环境安装 fonttools 4.69.1 与 Brotli 1.2.1，在专题目录执行以下命令。

```sh
python scripts/lettering.py /path/to/fonts
```

[字表脚本](../scripts/lettering.py)先按内容 SHA-256 核对上游版本，再抽字、移除提示、固定标题字重 560、改名和压缩。上游有变时须重核文件权属与字形。用浏览器比较标题、长英文、旧照和遗址的所有站名及导出题签。缺字用系统回退，保留数字与拉丁文字的原排版。

## 题字实拍复查

第一次逐帧检查影片时，发现「池心承水杯」里出现了两种笔形。已在字表中补入「心承杯第四出循而灯火午片」十一字。走查南北两侧的定位题签、展台、图谱选择与水法演示时，又加入「偏合选择示近」六字，避免同一个词里混用回退字体。在加入时辰盘之前，分别在两个空目录重建，输出如下。

| 文件              |   字节 | SHA-256                                                            |
| ----------------- | -----: | ------------------------------------------------------------------ |
| headings.woff2    | 35,372 | `7796dffe6bcfe5c09f3a6b9219a9c60fe46197741ced26565801178edec63a41` |
| inscription.woff2 |  2,336 | `9ef69d586b8b7c668bfa8667174b1fcc4bd4766c6f39733e54c3012065b84ba8` |

[短片题词](../scripts/reel-camera.mjs)和[图谱](../src/zodiac-plate.ts)中的中文均由本地字形覆盖。印面「見」是手画笔画。[单幅题纸](../src/mounting.ts)与英文片名所用的数字和拉丁字母依系统衬线体回退。不同系统输出的字距和栅格化仍可能不同。

## 十二时辰

[时盘](../src/dial-face.ts)的地支和生肖采用宋体子集，盘外大字沿用题签的毛笔字。英文模式保留地支以便和版画旁的解说对照，动物名按英文排版。选「午」读时段，选盘心读「正午」。两个子集均保留独立字形与新名称，可随离线文件使用。

| 文件              |   字节 | SHA-256                                                            |
| ----------------- | -----: | ------------------------------------------------------------------ |
| headings.woff2    | 41,384 | `57466e54737d45f9bd5245d889329ed1cea0bbcb0c4278fde955e5c474582399` |
| inscription.woff2 | 12,868 | `6d050c2ce91ef1c79da3750459fb2d87853dc24a9fe8d110f3eeb22650036b3a` |
