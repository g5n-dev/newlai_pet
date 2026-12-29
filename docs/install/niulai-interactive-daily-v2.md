# 牛来·经典侧眼 · 日常版

[返回牧场](../../README.md) · [离线图鉴](../../downloads/niulai-gallery.zip?raw=true) · [校验清单](../../downloads/SHA256SUMS)

选择客户端名称，点代码块右上角的复制按钮。ZIP 用于本地安装，WebP 请保存原文件。社区条目需要提前配置对应工具。仅在获得授权的范围内使用，保留本版的 [LICENSE](../../pets/niulai-interactive-daily-v2/LICENSE) 和[素材说明](../../pets/niulai-interactive-daily-v2/SOURCE_ATTRIBUTION.md)。

| 客户端 | 使用条件 | 下载 |
| --- | --- | --- |
| [Codex](#codex) | 本地 · 桌面端 · 本地宠物 | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [Codex CLI](#cli) | 本地 · 终端 · /pets | [ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) |
| [ChatGPT 桌面端](#desktop) | 本地 · macOS · Windows | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [ChatGPT 网页版](#web) | 上传 · 个性化 → 宠物 | [WebP · 9 行](../../gallery/v1/niulai-interactive-daily-v1.webp?raw=true) |
| [ChatGPT Work](#work) | 工具 · 需有 Pets 工具 | [WebP · 11 行](../../pets/niulai-interactive-daily-v2/spritesheet.webp?raw=true) |
| [DeepSeek Harness](#deepseek) | 社区 · dsh-pet | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [Claude Code](#claude) | 社区 · claude-pet · macOS | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [豆包电脑版](#doubao) | 社区 · DoubaoPet | [ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) |
| [Agent Pets](#agents) | 社区 · Cursor · Gemini CLI 等 | [ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) |

**同一只牛先选一个版本。** 日常版和舞蹈版共用造型。9 行版保留 57 帧动作，11 行版另有中立姿势和十六向注视。安装前查看宠物列表，已有同款就复用。把兼容包放进 avatars 也可能让它出现在同一列表。

<a id="codex"></a>
### Codex

先在设置里找这只牛。没有同款时，将 11 行包解压到本机宠物目录，默认是 ~/.codex/pets/。刷新后查看，避免再导入一份。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看说明](https://learn.chatgpt.com/docs/pets)

```text
目标为 Codex，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请给 Codex 桌面端安装这只本地宠物。将小牛目录放入 CODEX_HOME 下的 pets，未设置时用用户主目录的 .codex/pets。核对 pet.json 和 1536 × 2288 的 spritesheet.webp，告诉我如何在设置里找到它。只安装到本机，不导入账号或分享。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  e3e9cb2f3112b816ea8c7ad970220de0c76c590a6c2a03b2f6716e4a78c12b4a
```

<a id="cli"></a>
### Codex CLI

先用 /pets 搜索 niulai，再检查桌面宠物列表。没有同款时才把 9 行包解压到 ~/.codex/pets/。放进 avatars 的副本也可能出现在桌面列表。终端需支持图形。

[下载 ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) · [查看说明](https://learn.chatgpt.com/docs/pets#choose-a-terminal-pet)

```text
目标为 Codex CLI，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请为 Codex CLI 安装 9 行版。核对 pet.json 和 1536 × 1872 的 spritesheet.webp。仅在没有同款时将完整目录放入 CODEX_HOME（默认 ~/.codex）下的 pets。不要在 avatars 另装一份。请说明如何在支持图形的终端用 /pets 搜索 niulai。若无法验证预览，请明确说明。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v1
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v1.zip
SHA-256  4243974aa12c1a3f204e07a499afd7e6236984fb319f7b8c2509bad39a48c466
```

<a id="desktop"></a>
### ChatGPT 桌面端

先在「设置 → Pets」中查找已有的角色。没有同款且支持本地 hatch-pet 时，点「创建宠物」，把提示词交给新会话，安装后刷新列表。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看说明](https://learn.chatgpt.com/docs/pets?surface=app)

```text
目标为 ChatGPT 桌面端，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
我想在 ChatGPT 桌面端的本地 Pets 列表里使用这只小牛。先核对当前 hatch-pet 的安装目录，在确认兼容时只将现成的小牛文件夹放进该目录。不要重画、另建云端宠物或发布。完成后提醒我在「设置 → Pets」刷新并选择，用 /pet 唤出。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  e3e9cb2f3112b816ea8c7ad970220de0c76c590a6c2a03b2f6716e4a78c12b4a
```

<a id="web"></a>
### ChatGPT 网页版

下载 9 行 WebP，打开「设置 → 个性化 → 宠物 → 上传宠物」，直接选原文件。仅在支持的网页对话中显示，上传无需提示词。

[下载 WebP · 9 行](../../gallery/v1/niulai-interactive-daily-v1.webp?raw=true) · [查看说明](https://learn.chatgpt.com/docs/pets)

```text
目标为 ChatGPT 网页版，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
我要在 ChatGPT 网页版上传这只自定义宠物。请检查我附上的透明 WebP 原文件，确认是 1536 × 1872、8 列 9 行、静态且不超过 20 MiB。请指导我在「设置 → 个性化 → 宠物」中上传原文件。若无此入口，请如实说明。不要代我上传。
只使用原文件，不重画或转码。若缺少附件或校验失败，请暂停并说明。请遵守该版本的使用许可。
文件  niulai-interactive-daily-v1.webp
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/gallery/v1/niulai-interactive-daily-v1.webp
SHA-256  f67d3d57d00f353621e06ca36372b5d122106c8af6d5e54cebb5d80010b15aed
```

<a id="work"></a>
### ChatGPT Work

在带 Pets 工具的 Work 会话里先查私人库，留意同一角色的「终端」版。没有同款时，附上 11 行 WebP 原文件和提示词，预览后再确认创建。

[下载 WebP · 11 行](../../pets/niulai-interactive-daily-v2/spritesheet.webp?raw=true) · [查看说明](https://github.com/g5n-dev/newlai_pet/blob/main/docs/work-pets.json)

```text
目标为 ChatGPT Work，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查私人库的全部分页，包含名称带「终端」的条目。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请用 ChatGPT Work 的 Pets 工具校验并预览我附上的小牛 v2 原始图集。使用现有 1536 × 2288 透明 WebP，保留九组动作、中立帧和十六向注视。先查有无同款，展示抖耳、等待和扑屏。等我确认后再创建，不要替换、激活或分享。没有 Pets 工具时请说明。
只使用原文件，不重画或转码。若缺少附件或校验失败，请暂停并说明。请遵守该版本的使用许可。
文件  niulai-interactive-daily-v2.webp
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/pets/niulai-interactive-daily-v2/spritesheet.webp
SHA-256  ddc3c823698b2c639bcb625599de7678a9cc499b3fb83c6498e203fd039f0d4d
```

<a id="deepseek"></a>
### DeepSeek Harness

需要 Luv061211 的 dsh-pet。解压后，在「设置 → Pet」选择小牛目录导入。没有目录选择器时放入已配置的宠物根目录并刷新。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看说明](https://github.com/Luv061211/dsh-pet/blob/master/docs/PET_PACKS.md)

```text
目标为 DeepSeek Harness，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请帮我为 DeepSeek Harness 已启用的 Luv061211/dsh-pet 导入这只小牛。核对清单的 8 列 11 行和 192 × 208 单格，使用已配置的宠物根目录，刷新「设置 → Pet」。若只提供图形导入，请告诉我该选哪个文件夹。不要假设普通 DeepSeek 聊天窗口有此功能。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  e3e9cb2f3112b816ea8c7ad970220de0c76c590a6c2a03b2f6716e4a78c12b4a
```

<a id="claude"></a>
### Claude Code

需要 macOS 上的 daghlny/claude-pet。把解压的小牛目录放到 ~/.claude-pet/pets/，在菜单中选择。使用 import 命令会立即切换。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看说明](https://github.com/daghlny/claude-pet)

```text
目标为 Claude Code，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请给 macOS 上已配置的 daghlny/claude-pet 添加这只小牛，用于 Claude Code 桌宠。使用 CLAUDE_PET_HOME 下的 pets，未设置时用 ~/.claude-pet/pets/。仅添加完整的小牛目录。不要执行会自动切换的 import 命令，不改 Claude Code 的 hooks 或 Buddy。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  e3e9cb2f3112b816ea8c7ad970220de0c76c590a6c2a03b2f6716e4a78c12b4a
```

<a id="doubao"></a>
### 豆包电脑版

使用独立的 DoubaoPet。解压到 macOS 的 ~/Library/Application Support/DoubaoPet/pets/ 或 Windows 的 %APPDATA%\DoubaoPet\pets\，在托盘「选择形象」。

[下载 ZIP · 11 行](../../downloads/niulai-interactive-daily-v2.zip?raw=true) · [查看说明](https://github.com/pengchujin/doubao-desktop-pet)

```text
目标为 豆包电脑版，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标客户端的宠物列表。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请给已安装的 pengchujin/doubao-desktop-pet（DoubaoPet）添加小牛。macOS 放到 ~/Library/Application Support/DoubaoPet/pets/，Windows 放到 %APPDATA%\DoubaoPet\pets\。确认 pet.json 的 rows 为 11，单格 192 × 208，保留 frameCounts，再告诉我怎样在托盘选择形象。不要改动豆包应用。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v2
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v2.zip
SHA-256  e3e9cb2f3112b816ea8c7ad970220de0c76c590a6c2a03b2f6716e4a78c12b4a
```

<a id="agents"></a>
### Agent Pets

适用于已接入 Agent Pets 的 Cursor、Gemini CLI、OpenCode 等。把 9 行包解压到 ~/.codex/pets/。若已有同款 11 行包，先确认需要兼容版，以免重复。

[下载 ZIP · 9 行](../../downloads/niulai-interactive-daily-v1.zip?raw=true) · [查看说明](https://github.com/ifBars/agent-pets/blob/main/PET_CREATION.md)

```text
目标为 Agent Pets，小牛是「牛来·经典侧眼 · 日常版」。
先按「牛来·经典侧眼」或 niulai-interactive- 前缀查重，检查目标宠物列表及 CODEX_HOME 下的 pets 和 avatars 两个目录。同一角色已有任一版本时，说明版本和兼容性，跳过新增。
请给已安装的 ifBars/agent-pets 添加 8 列 9 行的兼容版小牛。确认图集 1536 × 1872，使用 ~/.codex/pets/ 下的独立目录。先检查是否已经有同款 v2，有就先停下提示可能重复。请说明如何在 Agent Pets 选择它，不调整 Cursor、OpenCode、Gemini CLI 或其他客户端的连接设置。
先确认已具备对应的 Pet 功能和使用授权。优先用所附原包，缺少时可用下方地址。核对 SHA-256 和目录名，检查包内校验清单。保留 LICENSE 和 SOURCE_ATTRIBUTION.md。同名已存在时跳过。不要覆盖、删除、切换宠物、安装其他软件或运行包内脚本。无法操作本机时给我手动步骤。
目录  niulai-interactive-daily-v1
原件  https://raw.githubusercontent.com/g5n-dev/newlai_pet/main/downloads/niulai-interactive-daily-v1.zip
SHA-256  4243974aa12c1a3f204e07a499afd7e6236984fb319f7b8c2509bad39a48c466
```
