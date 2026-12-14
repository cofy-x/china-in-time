# 参与重见山河

欢迎补充出处、指出时代错置、提出替代解释，也欢迎设计、建模、声音、工程和无障碍方面的贡献。历史判断的修改应当让别人有机会复核。

## 提交研究线索

1. 在 [选题目录](docs/ROADMAP.md) 确认编号和已有问题。新建议说明地点、时代、想让观众看到的一小段空间，以及第一份可查资料。
2. 提交 [史料与纠错](https://github.com/cofy-x/china-in-time/issues/new?template=evidence.yml) 时写清对象和具体细节。给出馆藏号、图版、书目、页码或公开链接。区分看得见的事实和你的解释。
3. 新选题可以从 [选题建议](https://github.com/cofy-x/china-in-time/issues/new?template=topic.yml) 进入。建议先控制在一个视域、一段街道或一个画卷片段。
4. 公开 Issue 请勿上传未授权图像、家庭照片、未经同意的口述史或个人信息。目录可以先收录合法公开的书目与出处。参与者可以使用中文或英文。

## 修改选题和代码

```sh
pnpm install --frozen-lockfile
node scripts/brief.ts 001
```

- 先读 [AGENTS.md](AGENTS.md) 和 [任务导航](.x/README.md)，在单独分支处理一个明确的问题。
- 只在 [catalog/topics.json](catalog/topics.json) 编辑选题内容。新增时取空闲的后续三位编号与稳定英文 slug，校对两种语言的范围。已停下的工作保留编号和暂停原因。更改推荐顺序时同步首页。
- 记录阶段变化时遵循 [交接流程](.x/workflow.md)。涉及来源、论断或二进制资产时参阅 [台账](docs/RECORDS.md) 和 [资产指南](.x/assets.md)。
- 规划目录由 Vite 构建。服务器和离线版本使用同一份数据。首个专题立项后再创建 `packages/scene-<slug>`，共用功能先经过实际使用验证。

提交前更新生成文档，格式化改动的文件并检查。使用 Node.js 24 和 pnpm 11.5.1。

```sh
pnpm roadmap
pnpm exec prettier --write catalog/topics.json
pnpm check
pnpm offline
git diff --check
```

格式检查覆盖工作区的文本文件，跳过原始请求、生成的目录和锁文件。不要手改生成文档。链接检查默认离线，只验证本仓库文件和锚点，以及目录外链的格式。机构网站有时会限制访问，请附足以重新检索的题名、机构和定位信息。

若修改界面，在桌面和手机宽度下测试两种语言、筛选、无结果、按编号重开、键盘输入和剪贴板不可用的情况。离线 HTML 必须能在断网后读取目录。涉及具体漫游的改动再完成 [浏览器与设备审查](.x/rendering.md)。

## 评审与署名

PR 里描述变更理由、证据边界、实际检查和剩余问题。涉及历史空间时附带前后机位的复核办法。涉及争议时保留多种解释，以具体证据说明取舍。确保有权按声明的条件贡献代码、文档和文件，保留第三方许可与署名。不要提交本机私有目录、密钥、测试输出或未经批准发布的资料。

## English

Start with the [English index](docs/ROADMAP.en.md). Propose one bounded change and identify the topic, period and affected detail. Cite a precise page, plate or collection record. Describe what it shows, any uncertainty and whether reuse is permitted. Do not attach private or restricted material. Run the checks above, include visual review for interface changes, and report any unverified claims or devices.
