**简体中文** · [English](niulai-interactive-daily-v2.en.md)　|　[返回牧场](../../README.md)

# 牛来·经典侧眼 · 日常版

先在宠物列表里找这只小牛。已有同款时，确认版本是否合适，避免重复安装。

点客户端名称查看步骤，在代码块右上角复制提示词。解压 ZIP 时保留整个文件夹，下载 WebP 时保存原文件。社区工具需要提前配置。

| 客户端 | 使用条件 | 下载 |
| --- | --- | --- |
| [Codex](#codex) | 本地 · 桌面端 | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [Codex CLI](#cli) | 本地 · 终端 · /pets | [ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) |
| [ChatGPT 桌面端](#desktop) | 本地 · macOS · Windows | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [ChatGPT 网页版](#web) | 上传 · 个性化 → 宠物 | [WebP · 9 行](../../gallery/v1/niulai-interactive-daily-v1.webp?raw=true) |
| [ChatGPT Work](#work) | 工具 · 需有 Pets 工具 | [WebP · 11 行](../../pets/niulai-interactive-daily-v2/spritesheet.webp?raw=true) |
| [DeepSeek Harness](#deepseek) | 社区 · dsh-pet | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [Claude Code](#claude) | 社区 · claude-pet · macOS | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [豆包电脑版](#doubao) | 社区 · DoubaoPet | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [Agent Pets](#agents) | 社区 · Cursor · Gemini CLI 等 | [ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) |

<a id="codex"></a>

## Codex 桌面端

先在「设置 → 宠物」里找这只小牛。如果还没安装，把 11 行版的文件夹解压到 ~/.codex/pets/。设置过 CODEX_HOME 时，请用它下面的 pets 目录。重启 Codex 后选择小牛。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看文档](https://learn.chatgpt.com/docs/pets)

```text
请帮我在 Codex 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请将完整的角色文件夹安装到 CODEX_HOME 下的 pets 目录（默认为 ~/.codex/pets/）。核对 pet.json 和 1536 × 2288 的 spritesheet.webp，再告诉我如何在 Codex 桌面端的「设置 → 宠物」中找到它。只安装到本机，不导入账号或分享。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  85b43603cb30e96fc9724ab96453618e60e74846a449d740751eb5bd4473ebe6
```

<a id="cli"></a>

## Codex CLI

用 /pets 搜索 niulai。找不到这只小牛时，把 9 行版解压到 Codex 的 pets 目录。请在 tmux 和 Zellij 之外使用 iTerm2 3.6 及以上版本，或支持 Kitty 图形协议或 Sixel 的终端。

[下载 ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) · [查看文档](https://learn.chatgpt.com/docs/pets#choose-a-terminal-pet)

```text
请帮我在 Codex CLI 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请核对 pet.json 和 1536 × 1872 的 spritesheet.webp。将 9 行版的完整文件夹放进 CODEX_HOME 下的 pets 目录（默认为 ~/.codex/pets/），不要再复制到 avatars。告诉我怎样在终端用 /pets 搜索 niulai。若无法验证预览，请说明。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v1
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v1.zip
SHA-256  b89119d8bb570604aadf22b96fe37987234c236ed30e0b58a0c85f6fe76cf2d5
```

<a id="desktop"></a>

## ChatGPT 桌面端

如果桌面端支持本地自定义宠物，打开「设置 → Pets → 创建宠物」。在新会话中附上 ZIP，粘贴下方提示词。完成后刷新列表，选中小牛，输入 /pet 唤出。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看文档](https://learn.chatgpt.com/docs/pets#create-a-custom-pet)

```text
请帮我在 ChatGPT 桌面端 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请先核对本机 hatch-pet 的安装目录。确认兼容后，把现有的小牛文件夹放进该目录。不要重画、创建云端宠物或发布。告诉我如何在「设置 → Pets」里刷新列表、选择小牛，再用 /pet 唤出。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  85b43603cb30e96fc9724ab96453618e60e74846a449d740751eb5bd4473ebe6
```

<a id="web"></a>

## ChatGPT 网页版

保存 9 行 WebP 原文件，在「设置 → 个性化 → 宠物」中点「上传宠物」并选中它。可以直接上传，下面的提示词只用于检查文件。

[下载 WebP · 9 行](../../gallery/v1/niulai-interactive-daily-v1.webp?raw=true) · [查看文档](https://learn.chatgpt.com/docs/pets#upload-a-custom-pet)

```text
请帮我在 ChatGPT 网页版 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请检查附件是否为静态、透明的 1536 × 1872 WebP，包含 8 列 9 行，文件不超过 20 MiB。告诉我如何在「设置 → 个性化 → 宠物」里上传。若没有入口，请说明。由我自行上传。
请使用附件原件，不要重画或转码。附件缺失或 SHA-256 不符时，请停下并说明原因。
文件  niulai-interactive-daily-v1.webp
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/gallery/v1/niulai-interactive-daily-v1.webp
SHA-256  f67d3d57d00f353621e06ca36372b5d122106c8af6d5e54cebb5d80010b15aed
```

<a id="work"></a>

## ChatGPT Work

在有 Pets 工具的 Work 会话中附上 11 行 WebP 原文件，粘贴下方提示词。先看预览，满意后再确认把小牛加入私人库。

[下载 WebP · 11 行](../../pets/niulai-interactive-daily-v2/spritesheet.webp?raw=true) · [查看文档](https://github.com/g5n-dev/newlai_pet/blob/main/docs/work-pets.json)

```text
请帮我在 ChatGPT Work 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查私人库的全部分页，包含名称带「终端」的条目。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请用 Pets 工具校验并预览附上的 1536 × 2288 透明 WebP，保留九组动作、中立姿势和十六向注视。展示抖耳、等待和扑屏。等我确认后再创建，不要替换、激活或分享。没有 Pets 工具时请说明。
请使用附件原件，不要重画或转码。附件缺失或 SHA-256 不符时，请停下并说明原因。
文件  niulai-interactive-daily-v2.webp
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/pets/niulai-interactive-daily-v2/spritesheet.webp
SHA-256  ddc3c823698b2c639bcb625599de7678a9cc499b3fb83c6498e203fd039f0d4d
```

<a id="deepseek"></a>

## DeepSeek Harness

启用 Luv061211/dsh-pet 后，在「设置 → Pet」中导入解压出来的小牛文件夹。没有文件夹选择器时，将它放进已配置的宠物目录并刷新。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看文档](https://github.com/Luv061211/dsh-pet/blob/master/docs/PET_PACKS.md)

```text
请帮我在 DeepSeek Harness 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请为已启用的 Luv061211/dsh-pet 导入这只小牛。核对 8 列 11 行的网格和 192 × 208 的单格尺寸，使用现有宠物目录并刷新「设置 → Pet」。如果只能在界面上导入，告诉我该选哪个文件夹。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  85b43603cb30e96fc9724ab96453618e60e74846a449d740751eb5bd4473ebe6
```

<a id="claude"></a>

## Claude Code

需要 macOS 上的 daghlny/claude-pet。把解压的小牛目录放到 ~/.claude-pet/pets/，在菜单中选择。使用 import 命令会立即切换。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看文档](https://github.com/daghlny/claude-pet)

```text
请帮我在 Claude Code 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请给 macOS 上已配置的 daghlny/claude-pet 添加这只小牛，用于 Claude Code 桌宠。使用 CLAUDE_PET_HOME 下的 pets，未设置时用 ~/.claude-pet/pets/。仅添加完整的小牛目录。不要执行会自动切换的 import 命令，不改 Claude Code 的 hooks 或 Buddy。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  85b43603cb30e96fc9724ab96453618e60e74846a449d740751eb5bd4473ebe6
```

<a id="doubao"></a>

## 豆包电脑版

使用独立的 DoubaoPet。解压到 macOS 的 ~/Library/Application Support/DoubaoPet/pets/ 或 Windows 的 %APPDATA%\DoubaoPet\pets\，在托盘「选择形象」。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看文档](https://github.com/pengchujin/doubao-desktop-pet)

```text
请帮我在 豆包电脑版 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请给已安装的 pengchujin/doubao-desktop-pet（DoubaoPet）添加小牛。macOS 放到 ~/Library/Application Support/DoubaoPet/pets/，Windows 放到 %APPDATA%\DoubaoPet\pets\。确认 pet.json 的 rows 为 11，单格 192 × 208，保留 frameCounts，再告诉我怎样在托盘选择形象。不要改动豆包应用。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  85b43603cb30e96fc9724ab96453618e60e74846a449d740751eb5bd4473ebe6
```

<a id="agents"></a>

## Agent Pets

如果 Cursor、Gemini CLI 或 OpenCode 已接入 Agent Pets，把 9 行版解压到 ~/.codex/pets/，然后在 Agent Pets 里选择小牛。

[下载 ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) · [查看文档](https://github.com/ifBars/agent-pets/blob/main/PET_CREATION.md)

```text
请帮我在 Agent Pets 中使用「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请为已安装的 ifBars/agent-pets 核对 1536 × 1872、8 列 9 行的兼容版图集。没有同款时，将整个文件夹放进 ~/.codex/pets/。告诉我如何在 Agent Pets 里选择它，保留各客户端现有的连接设置。
确认客户端支持后，优先用所附 ZIP，缺少时再从下方地址下载。核对 SHA-256、目录名和包内校验清单，保留全部文件。不要覆盖、删除或切换宠物，不要安装其他软件或运行包内脚本。无法操作本机时，请给我手动步骤。
目录  niulai-interactive-daily-v1
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v1.zip
SHA-256  b89119d8bb570604aadf22b96fe37987234c236ed30e0b58a0c85f6fe76cf2d5
```

---

[离线图鉴](../../downloads/niulai-gallery.zip?raw=true) · [校验清单](../../downloads/SHA256SUMS) · [随包许可](../../pets/niulai-interactive-daily-v2/LICENSE) · [素材说明](../../pets/niulai-interactive-daily-v2/SOURCE_ATTRIBUTION.md)
