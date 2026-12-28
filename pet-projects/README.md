# 牧场的角色与动作

图鉴按角色展示，下载按版本分开。每个角色在 [collection.json](../gallery/collection.json) 中占一项。`sourceId` 记录基础样本并兼容旧的预览地址，`id` 和 `danceId` 分别指向日常版、舞蹈版的安装目录。

## 从造型到表演

| 角色 | 造型依据 | 基础表演 | 完成图集 |
| --- | --- | --- | --- |
| 放空版 | [经授权导入的原有桌宠](../pets/niulai-fangkong-daily-v2/SOURCE_ATTRIBUTION.md) | 举拳、歪头、背身扭胯 | [日常](../pets/niulai-fangkong-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-fangkong-dance-v2/assets/contact-sheet.png) |
| 问号脸 | [横向问号、粉色光脚](niulai-bw-blank-v2/project.json) | [歪头举拳](niulai-bw-blank-v2/motion-plan.json) | [日常](../pets/niulai-bw-blank-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-bw-blank-dance-v2/assets/contact-sheet.png) |
| 爱心鼻 | [黑白花纹、心形鼻斑](niulai-bw-cool-v2/project.json) | [眯眼侧看、敲键盘](niulai-bw-cool-v2/motion-plan.json) | [日常](../pets/niulai-bw-cool-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-bw-cool-dance-v2/assets/contact-sheet.png) |
| 高地卷 | [长卷毛、横向弯角](niulai-highland-v2/project.json) | [拨开刘海偷看](niulai-highland-v2/motion-plan.json) | [日常](../pets/niulai-highland-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-highland-dance-v2/assets/contact-sheet.png) |
| 困困包 | [蜂蜜色绒毛、垂耳](niulai-dozy-v2/project.json) | [打盹、揉眼招手](niulai-dozy-v2/motion-plan.json) | [日常](../pets/niulai-dozy-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-dozy-dance-v2/assets/contact-sheet.png) |
| 扭扭舞 | [上翘呆毛、半眯眼](niulai-groove-v2/project.json) | [背身扭胯、交叉推手](niulai-groove-v2/motion-plan.json) | [日常](../pets/niulai-groove-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-groove-dance-v2/assets/contact-sheet.png) |
| 经典侧眼 | [橘毛牛互动版](niulai-interactive-v2/project.json) | [空气键盘、抱臂跺蹄](niulai-interactive-v2/motion-plan.json) | [日常](../pets/niulai-interactive-daily-v2/assets/contact-sheet.png) · [舞蹈](../pets/niulai-interactive-dance-v2/assets/contact-sheet.png) |

角色目录的 `project.json` 和 `motion-plan.json` 描述基础样本。[舞蹈及专属动作表](dance.json) 记录新版每一拍的姿势和需要保持稳定的部位。已有图集的放空版直接沿用授权样本。旧的互动版继续作为 Pet Factory 的公开制作样例。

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

从仓库根目录运行以下命令。构建下载包只依赖 Python 标准库，建议使用 Python 3.10 或更高版本。各版本已经随仓库提供，无需重画角色。

```bash
python3 scripts/build_gallery.py --portable
python3 scripts/build_gallery.py --portable --check
python3 -m unittest discover -s tests
```

- `downloads/` 包含单只、合集和离线图鉴的 ZIP 文件。每个安装目录只含清单、透明图集、说明、许可、署名和校验值。可在 `downloads/` 运行 `shasum -a 256 -c SHA256SUMS`。
- 构建脚本生成 `gallery/catalog.js` 与 `gallery/pack-data.js`。从本地打开根目录 `index.html` 时，浏览器在多选下载时才读取打包数据。经 HTTP 加载时只读取选中角色的安装包。
- `dist/niulai-gallery.html` 可独立离线使用，和 `downloads/niulai-gallery.zip` 中的文件相同。预览直接使用安装包里的 WebP 字节。
- 安装 Pillow 后会额外检查实际图集、每个动作的帧数、两版的共用行、爱心鼻的红色面积与手势位置。

浏览器测试使用 Node.js、Playwright 和 Chromium。运行 `node tests/gallery.spec.cjs`，会检查两版的 254 种非空下载组合、十六向注视、单次扑屏、齐舞、串烧、触控以及九种窗口宽度。可通过 `CHROME_PATH` 指定浏览器，通过 `GALLERY_TEST_URL` 加测静态站点。

## 维护图鉴

1. 按 [Pet Factory 制作指南](../docs/pet-factory/quickstart.md)准备角色与动作。每个版本使用独立 ID，完成逐行动画、底色去边、四个基准方向、三人隔离盲测、十六向连续性和最终视觉验收。
2. 在 `pets/<id>/` 保存各版的图集、预览和验收记录。维护者若持有已审核的生产目录，可用 `python3 scripts/package_editions.py --runs <工作目录> <版本ID>` 重新打包。此过程会比较基础样本与成品的每一格。生产目录包含 `sources/` 下的基础样本以及 `daily/<角色>/` 和 `dance/<角色>/` 下的成品与审查记录。参考原件、草稿和临时工作目录不随仓库分发。
3. 更新 `gallery/collection.json`。列表顺序决定展示位置，`action` 是招牌动作，`signatureName` 是短名称，`lines` 是每个状态的台词。`waitingName` 和 `jumpName` 能替换专属动作按钮的文字。同步更新动作表及测试中的角色数量。
4. 重建并校验下载目录。用浏览器打开本地 `index.html`。在地址末尾加 `#niulai-bw-cool-dance-v2/waiting/4` 可停在爱心鼻张开双手的那一帧。`#niulai-fangkong-v2/running/6` 仍会定位到放空版原来的举拳姿势。

构建只写入仓库内的产物。美术和署名按各包内的 `LICENSE` 和 `SOURCE_ATTRIBUTION.md` 处理。
