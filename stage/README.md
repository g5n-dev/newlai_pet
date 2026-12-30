**简体中文**　·　[English](README.en.md)

# 牛来舞厅

只想看舞，下载[轻量舞厅](../downloads/niulai-stage.zip?raw=true)，解压后用支持 WebGL 2 的浏览器打开 `niulai-stage.html`。所有演出均为静音。

想同时预览原画或下载桌宠，打开仓库根目录的 `index.html` 或解压[完整离线图鉴](../downloads/niulai-gallery.zip?raw=true)，在「日常版」「舞蹈版」旁边点 **破框舞厅**。

## 先看推山舞和《Love Options》

在 **推荐** 或 **经典** 里选一支舞。播放时可以直接选段，暂停后拖动进度条，每次挪四分之一拍。想多看一眼手腕和脚尖，把速度调到 **0.75×**。

**[推山舞（铁山靠）](../docs/previews/highland-shoulder.gif)** · 16 拍，122 BPM。高地卷先运四次球，中间交叉换手两次。双手收球、起跳投篮，落地顺势转身，顶肩后再换边。最后双掌向前推两次，接住回传的球。用 `#live/highland/shoulder` 可以直接看这一段。


**[BESTie《Love Options》](../docs/previews/bw-blank-love-options.gif)** · 80 拍，123 BPM。副歌的静音改编全长约 39 秒，开场两个八拍接副歌的八个八拍。下面的左右都以小牛自己的方向为准。面对它时，画面左边是它的右手。

| 拍数 | 播放器里的段落 | 看哪里 |
| --- | --- | --- |
| 1–8 | 轻轻连点 | 右臂舒展，左手伸到右侧，分三拍往左收。 |
| 9–16 | 换边轻点 | 左臂保持平伸，右手反向轻点。脚尖落地时，小牛跟着扭头、提胯。 |
| 17–24 | 翻腕摆胯 | 双手在脸旁打开，翻腕收回，重心左右交换。 |
| 25–32 | 交替点步 | 手脚轮流换边，单手向斜上方指。 |
| 33–40 | 比高贴耳 | 单手向上比两下，落到耳边，再朝两侧指。 |
| 41–48 | 屈膝绕胯 | 双膝轻弯，双手顺着身体下落，再翻腕打开。 |
| 49–56 | 举手展臂 | 左右手轮流举起，再一起向两边展开。 |
| 57–64 | 转身回眸 | 肩和腰先转，头跟着回望，再换边。 |
| 65–72 | 左右斜指 | 斜上方点一下，手收回脸旁，换另一只手。 |
| 73–80 | 合心收势 | 双手收拢在胸前，向外打开，再接回开场。 |

在本地页面地址末尾加 `#live/bw-blank/love-options` 看问号脸独舞，或加 `#live/bw-cool/love-options/group` 让[爱心鼻](../docs/previews/bw-cool-love-options.gif)领舞。串烧里，《Love Options》接在推山舞之后，跳完 80 拍再进入海草舞。

## 怎么玩

- **点头像** 可换领舞。开启 **齐舞** 时，领舞站前排中间，其他六只一起跳。
- **舞步特写** 会把正在跳的动作送到画框外。用它看科目三换脚、摇花手翻腕或铁山靠顶肩。**扑出画框** 会让领舞屈膝、伸手、扑近，再落回舞台。点小牛也能触发。
- **串烧** 会完整播放推山舞和《Love Options》，其余四拍舞步连放三遍。**自动破框** 在长舞段里只拉近镜头，不打断手势。短舞每三轮安排一次特写和一次扑屏。随时都可以手动扑屏。
- 《Love Options》里，花瓣随手势换边，小爱心从两边飘落。开场两组连点结束时，小牛都会眨一下眼。睁眼的一瞬间，眼角先闪出一颗金星，再带出一颗小星，斜着往上飘散。
- 关闭 **舞台特效** 可隐藏花瓣、爱心、星光和闪电，推山舞的篮球仍然可见。启用系统的减少动态效果时，打开页面会暂停并关闭自动破框。
- **原画** 使用[科目三版](../downloads/encore/niulai-encore-all.zip?raw=true)的实际图集。可点播九组动画及十六向注视。与立体动作分开串烧。轻量版 `dist/niulai-stage.html` 只含立体舞步。
- 键盘左右方向键切舞，`P` 扑屏，`Z` 舞步特写，`G` 齐舞，`F` 放大舞台，`Esc` 退出大舞台或回到图鉴。空格可播放或暂停，焦点在按钮上时会触发按钮。
- 页面地址保存领舞、舞步和是否齐舞，例如 `index.html#live/bw-cool/kemu3/group` 或 `index.html#live/highland/ink-running`。原画动作的编号以 `ink-` 开头。

## Mac 悬浮窗

在装有 Xcode 命令行开发工具和 macOS SDK 的 Mac 上，从仓库根目录执行下列命令。

```bash
scripts/build_stage_mac.sh --check
open dist/牛来舞厅.app
```

程序面向 macOS 13 及以上，包含 Apple 芯片与 Intel 两个架构，使用本机临时签名，未做 Apple 公证。应用只用本地 WebKit 读取内置资源。启动后在菜单栏找牛头图标，程序没有常驻 Dock 图标或登录启动项。

- **立体点舞** 提供 33 支舞。**桌宠原画** 可选择安装包里的动作。菜单里的 **带着舞步冲出来** 与网页版的 **舞步特写** 对应。
- 默认让点击穿透到原窗口。选 **移动小牛…** 后可拖动一次，松手锁定并恢复穿透。也能在 **桌面位置** 选择显示器和停靠点。
- **贴左出屏** 和 **贴右出屏** 把透明画布的一部分放到显示区域以外，手、角和星光可探出边缘。齐舞和三重分身会自动往里挪，给两侧留位置。
- **暂时隐藏** 会停下渲染，**退出牛来舞厅** 会关闭应用。悬浮窗与 Codex 的宠物选择相互独立。它不会设置开机启动、修改账号或自动替换桌宠。

## 33 支立体舞

动作按照小牛的体型重新编排，舞名用于点播。节奏、动作幅度和光效均可在源码中调整。

| 分类 | 动作 |
| --- | --- |
| 招牌 | 科目三、摇花手 |
| 社会摇 | 青海摇、西安摇、电摇嘲讽、悲伤摇、分手摇、开心摇、车臣摇、醉酒摇、激光雨、影流之主 |
| 经典 | 推山舞（铁山靠）、Love Options、海草舞、骑马舞、鬼步舞、蝴蝶步、抖肩舞、甩葱舞、螃蟹舞、小鸡恰恰舞、斧头帮舞、新生代水泥舞、新宝岛 |
| 卡点摇 | 依赖摇、旭卡摇、呆呆摇、虾米摇、打车摇、爆胎摇、嘉桐摇、果妈摇 |

## 安装原画桌宠

想让桌宠轮跳全部 33 支舞，请看 [v3 动态合集安装指南](native/README.md)。

Codex v2 单只桌宠有固定动作格，工作时摇花手，复核时跳科目三。单独安装可把解压后的一个 `niulai-*-encore-v2` 目录复制到本机 Pets 下。先检查是否已有同名版本。需要安装七只时，可在仓库根目录显式指定已存在的本机目录。安装脚本依赖 Pillow。

```bash
python3 scripts/install_encore.py --install-root "${CODEX_HOME:-$HOME/.codex}/pets"
python3 scripts/install_encore.py --install-root "${CODEX_HOME:-$HOME/.codex}/pets" --verify-only
```

脚本先校验组合包、逐只清单与解码后的图集，再将准备好的目录一次一只移入。再次运行会跳过完全一致的目录。同名目录有差异时会停止并保留已有文件。安装脚本不选择宠物，不添加终端副本，不调用私人库。桌面客户端重新读取本地列表后，可按「科目三」找版本。

## 开发与核对

[节目表](src/program.js)列出角色、舞名、节拍和分段。[编舞](src/choreography.js)控制头、肩、腰、胯和脚尖。网页、Mac 舞台和桌宠共用[推山舞](src/phrases.js)、[篮球](src/basketball.js)和[《Love Options》](src/love-options.js)的动作数据。

[角色标定](src/registrations.js)记录七只小牛各自的脸、毛色分界、肩膀和蹄子位置。[骨架](src/rig.js)解算肘膝、脚底接触和手臂遮挡。[离线图集](atlas.mjs)只收录用到的原画区域。[对照测试](../tests/identity.spec.cjs)用完整图集重新渲染同一拍，逐像素比较两个版本，检查转身时手腕和身体是否相连。

[播放器](src/player.js)让角色、透视和光效共用时间轴。渲染区宽高各为舞台的 2.02 倍，扑近时打开裁剪边界。前景画布不接收鼠标事件。[原画播放器](src/originals.js)直接按帧取出同一张 WebP 的格子。完整离线图鉴从内嵌的 ZIP 读取原画，无需再内嵌第二份。

普通使用可直接打开已打包的页面。修改源码后在仓库根目录执行下列命令。浏览器测试使用已安装的 Playwright 和启用 WebGL 2 的 Chromium，`CHROME_PATH` 可指定可执行文件。

```bash
npm --prefix stage ci
export NODE_PATH="$PWD/stage/node_modules"
stage/node_modules/.bin/playwright install --only-shell chromium
npm --prefix stage run build
npm --prefix stage run check
npm --prefix stage test
python3 scripts/build_encore.py --check
python3 scripts/build_gallery.py --portable
python3 scripts/build_gallery.py --portable --check
python3 -m unittest discover -s tests
node tests/identity.spec.cjs
node tests/live.spec.cjs
node tests/gallery.spec.cjs
```

要重新导出首页的[双舞视频](../docs/previews/NewLai-Stage.mp4?raw=true)和[问号脸开场](../docs/previews/NewLai-Blank-Rhythm.mp4?raw=true)，安装支持 libx264 的 FFmpeg 和中文字体，构建舞厅后运行 `node stage/preview.mjs`。默认输出到 `dist/Pets/原画核对`。视频为 1280 × 720、每秒 30 帧，按舞步节拍逐帧渲染，不录制桌面或声音。

Mac 的 `--check` 会启动短暂的透明测试窗，在本应用内核对菜单、贴边位置、图集解码、七只齐舞、扑屏前后的 WebGL 像素和播放时钟，然后退出。整个流程无需录屏。

Three.js 和 fflate 的 MIT 许可位于生成的 [live.js](../gallery/live.js) 文件头。请保留[项目许可](../LICENSE)和各个角色的来源说明。

[返回牛来牧场](../README.md)
