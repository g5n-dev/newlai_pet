**简体中文**　·　[English](README.en.md)

# 牧场的角色与动作

图鉴按角色展示，下载按版本分开。每个角色在 [collection.json](../gallery/collection.json) 中占一项。`sourceId` 记录基础样本并兼容旧的预览地址，`id` 和 `danceId` 分别指向日常版、舞蹈版的安装目录。

七套 **科目三版** 在[独立清单](encore.json)里。每套只更新舞蹈版的六个复核格，复用其余动作、空格、中立姿势和十六向注视。见[动作配方与逐只预览](encore.md)、[舞厅和悬浮窗](../stage/README.md)。要重建科目三版，请先安装带 WebP 支持的 Pillow，再运行 `python3 scripts/build_encore.py`。普通图鉴构建可以直接使用已验收的图集。

## 从造型到表演

| 角色 | 造型依据 | 基础表演 | 完成图集 |
| --- | --- | --- | --- |
| 放空版 | [小粉拳、歪头和放空的眼神](niulai-fangkong-v2/SOURCE_ATTRIBUTION.md) | 举拳、歪头、背身扭胯 | [日常](../pets/niulai-fangkong-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-fangkong-dance-v2/assets/contact-sheet.png) |
| 问号脸 | [横向问号、粉色光脚](niulai-bw-blank-v2/project.json) | [歪头举拳](niulai-bw-blank-v2/motion-plan.json) | [日常](../pets/niulai-bw-blank-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-bw-blank-dance-v2/assets/contact-sheet.png) |
| 爱心鼻 | [黑白花纹、心形鼻斑](niulai-bw-cool-v2/project.json) | [眯眼侧看、敲键盘](niulai-bw-cool-v2/motion-plan.json) | [日常](../pets/niulai-bw-cool-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-bw-cool-dance-v2/assets/contact-sheet.png) |
| 高地卷 | [长卷毛、横向弯角](niulai-highland-v2/project.json) | [拨开刘海偷看](niulai-highland-v2/motion-plan.json) | [日常](../pets/niulai-highland-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-highland-dance-v2/assets/contact-sheet.png) |
| 困困包 | [蜂蜜色绒毛、垂耳](niulai-dozy-v2/project.json) | [打盹、揉眼招手](niulai-dozy-v2/motion-plan.json) | [日常](../pets/niulai-dozy-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-dozy-dance-v2/assets/contact-sheet.png) |
| 扭扭舞 | [上翘呆毛、半眯眼](niulai-groove-v2/project.json) | [背身扭胯、交叉推手](niulai-groove-v2/motion-plan.json) | [日常](../pets/niulai-groove-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-groove-dance-v2/assets/contact-sheet.png) |
| 经典侧眼 | [橘毛牛互动版](niulai-interactive-v2/project.json) | [空气键盘、抱臂跺蹄](niulai-interactive-v2/motion-plan.json) | [日常](../pets/niulai-interactive-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-interactive-dance-v2/assets/contact-sheet.png) |

角色目录的 `project.json` 和 `motion-plan.json` 描述基础样本。[舞蹈及专属动作表](dance.json) 记录新版每一拍的姿势和需要保持稳定的部位。放空版直接沿用已有图集。旧的互动版继续作为 Pet Factory 的公开制作样例。

制作日常版和舞蹈版时，`scripts/package_editions.py` 按 `project.json` 的 `distribution` 配置读取许可和素材说明。放空版没有制作配置，直接读取其角色目录中的 `LICENSE` 和 `SOURCE_ATTRIBUTION.md`。

| 状态 | 帧数 | 日常版 | 舞蹈版 |
| --- | ---: | --- | --- |
| `idle` | 6 | 左右抖耳、眨眼 | 相同 |
| `running-right` / `running-left` | 各 8 | 沿用角色步态 | 四拍滑步循环两次 |
| `waving` | 4 | 沿用招手动作 | 潜水摇 |
| `jumping` | 5 | 蹲下、起跳、两拍歪头近景、落地 | 相同 |
| `failed` | 8 | 各自的受挫反应 | 跺脚抱臂 |
| `waiting` | 6 | 各自的等待动作 | 扭胯摇 |
| `running` | 6 | 各自的工作动作 | 双腕交叉摇花手 |
| `review` | 6 | 各自的复核动作 | 左右摇肩、探头 |

问号脸和爱心鼻的两个版本都替换了 `waiting`，爱心鼻另有专属 `jumping`。日常版相对基础样本更新 11 帧，两只黑白奶牛为 17 帧。舞蹈版共更新 57 帧。各版本的中立帧与十六向注视保持不变。可核对每个角色的 `validation/source-comparison.json`。

## 构建与测试

[Pets CI](https://github.com/g5n-dev/newlai_pet/actions/workflows/pet-validation.yml) 在每次推送后并行检查图集与安装包、舞步与浏览器播放、macOS 越框特效。点击仓库首页的状态徽章可查看运行记录。检查失败时对应提交会显示失败，仍可直接向 `main` 推送修复。

从仓库根目录运行以下命令。构建下载包只依赖 Python 标准库，建议使用 Python 3.10 或更高版本。完整测试需要支持 WebP 的 Pillow。各版本已经随仓库提供，无需重画角色。

```bash
python3 scripts/build_gallery.py --portable
python3 scripts/build_gallery.py --portable --check
python3 -m unittest discover -s tests
```

- `downloads/` 包含 14 个十一行标准包、14 个九行兼容包、两套标准包合集、离线图鉴和[轻量舞厅](../downloads/niulai-stage.zip?raw=true)。每个安装目录只含清单、透明图集、说明、许可、署名和校验值。可在 `downloads/` 运行 `shasum -a 256 -c SHA256SUMS`。
- 构建脚本生成 `gallery/catalog.js`、`gallery/clients.js`、`gallery/pack-data.js`、`gallery/compat-data.js` 和[逐只安装指南](../docs/install/)。双击根目录 `index.html` 时，浏览器在多选或保存原始 WebP 时才读取本地打包数据。经 HTTP 加载时直接下载相应文件。
- `dist/niulai-gallery.html` 可独立离线使用，和 `downloads/niulai-gallery.zip` 中的文件相同。预览直接使用安装包里的 WebP 字节。
- `dist/niulai-stage.html` 是只含 33 支立体舞的轻量离线版。完整图鉴有额外的「原画」分类和 [科目三组合包](../downloads/encore/niulai-encore-all.zip?raw=true)。
- 安装 Pillow 后会额外检查实际图集、每个动作的帧数、两版的共用行、爱心鼻的红色面积与手势位置。

浏览器测试使用 Node.js、Playwright 和 Chromium。按[播放器的构建步骤](../stage/README.md#开发与核对)安装依赖后，运行 `node tests/gallery.spec.cjs`，会检查两版的 254 种非空下载组合、客户端下载、提示词与剪贴板回退、十六向注视、单次扑屏、齐舞、串烧、触控及九种窗口宽度。可通过 `CHROME_PATH` 指定浏览器，通过 `GALLERY_TEST_URL` 加测静态站点。

## 维护客户端下载表

1. [clients.json](../gallery/clients.json) 记录客户端、启用条件、文档和导入流程。[clients.en.json](../gallery/clients.en.json) 按客户端 ID 和角色的 `sourceId` 提供英文文案。先核对实际宿主的读取格式，社区项目标注「社区」。`zip` 和 `atlas` 对应 11 行，`v1-zip` 和 `v1-atlas` 对应 9 行。重建图鉴时会同时生成中英文指南，两版共用下载路径和校验值，图鉴沿用中文提示词。
2. 仅在更换原始图集时，用安装了 Pillow 和 WebP 编码支持的 Python 运行 `python3 scripts/export_v1.py`。它逐行复制 57 帧并保留透明空格，省去 v2 的中立帧及注视行。用 `python3 scripts/export_v1.py --check` 比对逐格像素和 [双版本来源记录](../gallery/v1/sources.json)。未更换图集时可直接使用已入库的 WebP。
3. 对精确的发布文件运行 ChatGPT Pets 的 `validate_pet_spritesheet`。按 ID 在 [格式校验记录](../docs/work-pets.json) 保存返回的格式字段及文件 SHA-256。测试会检查图集与记录一致。格式通过只表示图集满足要求，不能代替特定客户端的实机测试。
4. 构建后同步[中文首页](../README.md)和[英文首页](../README.en.md)的选牛表、招牌动图和示例提示词。核对提示词中的下载地址与校验值，检查第三方说明及授权范围。图鉴在本地生成提示词，不上传文件、不创建云端宠物、不改客户端设置。

### 社区桌宠兼容性

以下结果来自断网 Chromium 中的组件测试。分别向对应项目的解析器或播放器传入 14 个标准版清单和原始图集。桌面窗口、真实会话事件及第三方软件的安装流程未纳入测试。

| 组件 | 已检查的行为 |
| --- | --- |
| [DeepSeek Harness · dsh-pet](https://github.com/Luv061211/dsh-pet/blob/c33823e85d2d416e12749550f405c4cbd0460b60/packages/pet/compat/src/manifest.ts#L24-L55) | 用原图解码后的宽高调用 `parsePetPackage`，逐包检查解析成功，并确认单格和网格尺寸。 |
| [Claude Code · claude-pet](https://github.com/daghlny/claude-pet/blob/2f0103fcfe94ece61d7fcba477b2cc3b926cddd2/src/renderer/pet.ts#L275-L289) | 8 列 11 行均进入 Codex 布局。检查 9 组状态的行号、有效帧范围和末帧索引。 |
| [豆包 · DoubaoPet](https://github.com/pengchujin/doubao-desktop-pet/blob/c5e2a709e0b5d53d42c6e2195ba27f0c2d7e3b5f/src/renderer/sprite-pet.js#L4-L35) | 单格应为 192 × 208。检查待机、招手、跳跃、失败、等待、工作、复核七个映射的行偏移和帧数。 |

[Agent Pets](https://github.com/ifBars/agent-pets/blob/main/PET_CREATION.md) 采用 8 列 9 行规范。另在只读测试目录中逐个解压 14 个兼容包，运行其 [validatePetPackage](https://github.com/ifBars/agent-pets/blob/9db7601aba9c5118f8b14b40fbb13ce6f8a5890b/src/main/validate-pet.ts) 与 [readPetFolder](https://github.com/ifBars/agent-pets/blob/9db7601aba9c5118f8b14b40fbb13ce6f8a5890b/src/main/pet-store.ts)。所有包均通过校验并能识别角色 ID。单元测试把兼容版每格与标准版对照，验证 798 帧动画逐像素一致，且所有未使用格完全透明。

## 维护图鉴

1. 按 [Pet Factory 制作指南](../docs/pet-factory/quickstart.md)准备角色与动作。每个版本使用独立 ID，完成逐行动画、底色去边、四个基准方向、三人隔离盲测、十六向连续性和最终视觉验收。
2. 在 `pets/<id>/` 保存各版的图集、预览和验收记录。维护者若持有已审核的生产目录，可用 `python3 scripts/package_editions.py --runs <工作目录> <版本ID>` 重新打包。此过程会比较基础样本与成品的每一格。生产目录包含 `sources/` 下的基础样本以及 `daily/<角色>/` 和 `dance/<角色>/` 下的成品与审查记录。参考原件、草稿和临时工作目录不随仓库分发。
3. 更新 `gallery/collection.json`。列表顺序决定展示位置，`action` 是招牌动作，`signatureName` 是短名称，`lines` 是每个状态的台词。`waitingName` 和 `jumpName` 能替换专属动作按钮的文字。同步更新动作表及测试中的角色数量。
4. 重建并校验下载目录。用浏览器打开本地 `index.html`。在地址末尾加 `#niulai-bw-cool-dance-v2/waiting/4` 可停在爱心鼻张开双手的那一帧。`#niulai-fangkong-v2/running/6` 仍会定位到放空版原来的举拳姿势。

构建只写入仓库内的产物。美术和署名按各包内的 `LICENSE` 和 `SOURCE_ATTRIBUTION.md` 处理。

[返回牛来牧场](../README.md)
