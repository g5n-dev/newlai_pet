**简体中文**　·　[English](README.en.md)

# 本地 Pets · 33 支舞

## 直接使用

解压[七只牛的 33 支舞合集](../../downloads/native/niulai-pets-33-v3.zip?raw=true)，把需要的 `niulai-*-encore-v2` 文件夹放到 `~/.codex/pets/`（macOS 或 Linux）或 `%USERPROFILE%\.codex\pets\`（Windows）。设置过 `CODEX_HOME` 时，使用它下面的 `pets/` 目录。若已装过同名科目三版、32 支舞版或较早的 33 支舞版，请先将旧目录完整移到宠物目录以外备份，再放入新目录。

合集包含本机宠物和舞步，跳舞无需编译。想开启额外的越框光效，可在仓库根目录用 Node.js 22 和 macOS 的 Xcode 命令行工具运行 `scripts/build_pet_effects.sh`，然后按下方「透明特效」一节配置。

在 Codex 里选名称以「33支舞」结尾的本机小牛，移开鼠标即可轮播。每只牛先抖耳朵，再从科目三跳到果妈摇，每轮 1,252 帧，约 2 分 6 秒。悬停扑屏，工作摇花手，复核跳科目三。注视、拖动和任务状态由客户端决定，可能暂时打断待机动画。客户端没有额外的选舞菜单。

连续待机约 **34 秒**，小牛会交叉运球、起跳出手，再转身顶肩，接上推山舞的双掌前推。约 **43 秒** 到 **1 分 22 秒** 是 BESTie《Love Options》的 80 拍静音改编。小牛伸出右臂，左手从右边分三拍收回，换边后再接翻腕、贴耳和回眸。篮球、花瓣、飘落的小爱心和睁眼时闪出的星星都在桌宠包里。想直接选舞或慢放，可打开[舞厅](../README.md)。

33 支舞的顺序不变。《Love Options》沿用原来的入口，完整跳一遍后接海草舞。需要回退时，可从[上一版存档](https://github.com/g5n-dev/newlai_pet/tree/0a479be7917f12bd1385cbd7aa9e16ab106d35d5/downloads/native)取回旧安装包和对应的校验值。

| 拖动方向 | 动作 | 拖动方向 | 动作 |
| --- | --- | --- | --- |
| 左 | 左滑步 | 右 | 右滑步 |
| 上 | 海草舞 | 下 | 电摇嘲讽 |
| 左上 | 打车摇 | 右上 | 骑马舞 |
| 左下 | 激光雨 | 右下 | 推山舞（铁山靠顶肩） |

## 文件和兼容性

- 七只小牛分别读取本地科目三版的原画。摇花手、科目三和扑屏沿用各自的原始姿势。其它舞步使用单独标定的头、躯干和四肢，保持正常比例。
- 保留已有的 `niulai-*-encore-v2` 目录名和本机标识。更新后的 `pet.json` 标明 v3，图集大小为 1536 × 3536。客户端需要支持 17 行图集和动态 WebP 背景。这是本地扩展，其他客户端可能只显示首帧。
- 首帧包含完整图集，后续只更新待机行的前四格。各格使用同一时刻的动作，切换待机列时不会倒退。其它状态和十六向注视保留独立画格。
- 画格内的装饰随图集播放。macOS 辅助程序会在画格外加上光效、花瓣和爱心，跟随本机小牛的位置与大小。它使用自己的计时器，任务切换或重新启动后，越框光效与舞步可能有时间差。开启系统「减少动态效果」时辅助程序会隐藏特效。
- 特效层可穿透点击，无主窗口，不会注册登录项。它读取本机桌宠的选择、显示状态、尺寸和位置，以及窗口的几何信息。它不截屏、不上传文件。退出特效不影响本机舞步。

## 从源文件构建

在仓库根目录运行。需要 macOS 13 或更高版本、Xcode 命令行工具、Python 3.11+、Node.js 22+、Chrome、pkg-config、libpng、libwebp 和 FFmpeg。stage 依赖由 npm 安装，Playwright 需要能从 stage 目录解析。若 Chrome 安装在其它位置，请指定 CHROME_PATH。

```sh
npm ci --prefix stage
node --test stage/tests/*.test.mjs
scripts/build_native_dances.sh
python3 scripts/package_native_dances.py
python3 scripts/package_native_dances.py --check
```

构建只写入工作目录。默认输出为 `.pet-runs/direct/normal` 的逐帧素材、`.pet-runs/direct/verified` 的图集和解码报告，以及 `dist/Pets/原画核对` 的对照图与开关。构建脚本不会替换正在使用的宠物。

首页的开场动图和完整舞段也会输出到 `dist/Pets/原画核对`。推山舞的开场是前八拍，《Love Options》的开场包含左右两组八拍。检查后，将对应的 GIF 放进 [docs/previews](../../docs/previews/)。预览和桌宠包共用逐帧素材与播放时长。

## 核对、安装和还原

在本机完成构建后，可用安装脚本升级已安装的七只科目三版、32 支舞版或 916 帧的 33 支舞版。脚本会逐一核对目录与文件摘要。遇到未知修改、缺失的角色或不匹配的原图时会停止。先运行无参数的预检，再按需安装。`--use-current` 仅在能识别当前所选牛时将其指向同一只本地牛。

```sh
python3 scripts/install_native_dances.py
python3 scripts/install_native_dances.py --install --use-current
python3 scripts/install_native_dances.py --check --use-current
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node stage/native/browser-check.cjs
```

升级时会显示备份目录，位置在 `~/.codex/pet-backups/`，也支持自定义的 CODEX_HOME。还原时请把下方占位路径替换成当次备份目录。还原前会核对现有文件、备份与记录，并为当前版本另做备份。

```sh
python3 scripts/install_native_dances.py --restore "$HOME/.codex/pet-backups/niulai-direct-日期和编号"
```

## 透明特效

初次配置时可将构建出的特效应用放入用户目录。已有同名程序时先保留旧版并退出该程序。

```sh
support="$HOME/Library/Application Support/Niulai/PetEffects"
mkdir -p "$support"
test -e "$support/牛来特效.app" || ditto ".pet-runs/direct/牛来特效.app" "$support/牛来特效.app"
"$support/牛来特效.app/Contents/MacOS/NiulaiEffects" --check
"$support/牛来特效.app/Contents/MacOS/NiulaiEffects" --probe
```

双击 `dist/Pets/原画核对/启动特效.command` 即可开启。双击同目录的 `只关特效.command` 即可停止。注销或重启 Mac 后，需要再次启动越框特效。舞步保存在本机 Pets 里。

[返回牛来牧场](../../README.md)
