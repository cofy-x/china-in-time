# 专题台账

[空白台账](../templates/scene/records.json) 只包含三个数组。检索线索先写在 [选题目录](../catalog/topics.json)，专题启动后，把实际查看过的材料、判断和准备发布的文件分别放入 `sources`、`claims` 和 `assets`。编号在专题内部唯一，保留历史 ID。

## 一份可通过检查的虚构样例

下例仅演示字段。图、尺寸和对象均为虚构。使用这个例子做测试时也保持虚构标识。实际台账的资产文件须真实存在。

```json
{
  "sources": [
    {
      "id": "S001",
      "title": "示例馆 · 虚构的院门立面图",
      "locator": "虚构馆藏 EX-01，图 2 左缘",
      "period": "示例甲期，制图年代另核",
      "detail": "示例记录，2026-12-14 核对。只可见一侧门柱，无比例尺。",
      "rights": "reference-only"
    }
  ],
  "claims": [
    {
      "id": "C001",
      "subject": "gate.post.left",
      "period": "示例甲期",
      "statement": "立面图中可见左侧门柱。",
      "grade": "A",
      "sources": ["S001"],
      "basis": "图 2 左缘能辨认柱身轮廓，不能据此确定柱高。"
    },
    {
      "id": "C002",
      "subject": "gate.post.left.finish",
      "period": "示例甲期",
      "statement": "演示模型使用无彩色表面。",
      "grade": "C",
      "sources": [],
      "basis": "没有可校准的颜色资料，选择中性材质以显示轮廓。"
    }
  ],
  "assets": [
    {
      "id": "A001",
      "file": "src/assets/gate.glb",
      "origin": "original",
      "credit": "示例模型作者",
      "license": "MIT",
      "sources": [],
      "claims": ["C001", "C002"]
    }
  ]
}
```

## 字段约定

- **来源**　`S001` 起。`title` 写机构和题名。`locator` 给永久链接、馆藏号或可复核书目。`period` 区分记录与描绘年代。`detail` 记页码、图号、核对日期和限制。`rights` 可用 `unknown`、`reference-only`、`redistributable`。最后一种须加 `permission` 记录可核验的许可或经脱敏的授权依据。
- **论断**　`C001` 起。`subject` 是稳定的对象或属性键，`statement` 是单个判断。`period` 界定适用范围，`basis` 解释理由。`grade` 按 [史料规范](../.x/historical-accuracy.md) 填写。A、B、D 至少关联一项来源。C 可以没有史料，须说明创作意图。D 另列 `alternatives` 字符串数组，给出至少两种独立解释，并在研究笔记中说明各自的出处。
- **资产**　`A001` 起。每个文件一条，`file` 是相对专题根目录的路径。`credit` 记录作者与必要署名，`license` 写适用许可。`claims` 关联其呈现的论断。`sources` 仅列**文件本身包含或改编的素材**，例如嵌入的录音和贴图。只作历史推理依据的图纸关联到论断。外部或混合素材设为 `external`，至少对应一项明确可再分发的来源。完全自行制作的文件用 `original`。
- 记录长篇推理、图像定位、许可细节或版本变化时，在 `docs/research.md` 或 `docs/blender/README.md` 通过 ID 引用。记录实际确认的事实，敏感原件不要提交。

`pnpm validate` 会检查字段、ID、引用、争议选项、资产路径、文件存在性与常用媒体漏登。授权真实性、许可兼容、历史准确性和审美质量需要人工复核。可用 `pnpm test` 检查反例。
