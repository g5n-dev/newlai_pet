[简体中文](README.md)　·　**English**

# NewLai Dance Hall

[Download the offline stage](../downloads/niulai-stage.zip?raw=true), unzip it and open `niulai-stage.html` in a browser with WebGL 2. All 33 dances are silent.

For the original sprite animations and pet downloads, open `index.html` in the repository or use the [full offline gallery](../downloads/niulai-gallery.zip?raw=true). Choose **破框舞厅** beside the Daily and Dance buttons.

## Two 16-count routines

Choose **推荐** (Highlights) or **经典** (Classics). Select **推山舞** first, then press **→** to switch to **Love Options**. Set the speed to **0.75×** for a closer look at the crossovers and wrist rolls.

| Preview | Counts 1–8 | Counts 9–16 |
| --- | --- | --- |
| [推山舞 · Shoulder Bump](../docs/previews/highland-shoulder.gif) | Get low, dribble, cross over twice, gather the ball, jump, shoot and turn. | Hit twice with one shoulder, switch sides, step into two pushes and catch the return pass. |
| [BESTie · Love Options](../docs/previews/bw-cool-love-options.gif) | Sway, turn the wrists out and back, reach above the horns and bring one paw to the ear. | Point left and right, tap the toes, bring both paws together for a heart and open wide. |

To start with Highland Curls dribbling, append `#live/highland/shoulder` to the local page address. The original `shoulder` link still works. Try `#live/bw-cool/love-options/group` for all seven calves with Heart Nose in the lead.

## Controls

| On screen | Shortcut | What it does |
| --- | --- | --- |
| 上一支 / 下一支 | ← / → | Go to the previous or next dance. |
| 播放 / 暂停 | Space | Play or pause. When a button has focus, Space activates it. |
| 齐舞 | G | Bring all seven calves onstage. Click a portrait to change the lead in the front row. |
| 舞步特写 | Z | Bring the current move forward for a close-up. |
| 扑出画框 | P | Crouch, leap toward the viewer and land. Clicking the calf also triggers the leap. |
| 放大舞台 | F | Enlarge the stage. Press Esc to leave the large view or return to the gallery. |

**串烧** (Medley) plays each 16-count routine once and each four-count dance three times. **自动破框** (Automatic close-ups) brings the shoulder hit or ear gesture forward without interrupting the footwork. Short dances get a close-up and a leap over three repeats.

Turn off **舞台特效** to hide the stars and lightning. The basketball stays visible. With reduced motion enabled in the operating system, the stage opens paused with automatic close-ups off.

In the full gallery, **原画** uses the same sheets as the [Kemusan desktop pack](../downloads/encore/niulai-encore-all.zip?raw=true). It has its own medley of nine animations and a 16-direction gaze. The address remembers the lead, dance and group setting, as in `index.html#live/bw-cool/kemu3/group`. Original sprite routines use the `ink-` prefix, as in `index.html#live/highland/ink-running`.

## Mac overlay

On a Mac with Xcode Command Line Tools and the macOS SDK, run these commands from the repository root.

```bash
scripts/build_stage_mac.sh --check
open dist/牛来舞厅.app
```

The app supports macOS 13 or later on Apple silicon and Intel. The build uses an ad hoc signature and has no Apple notarization. WebKit loads the bundled files locally. Look for the calf icon in the menu bar. The app adds no Dock icon or login item.

- **立体点舞** opens the 33 dances. **桌宠原画** selects original sprite animations. **带着舞步冲出来** gives you the same close-up as **舞步特写** in the browser.
- Clicks pass through to the window underneath. Choose **移动小牛…** to drag the calf once. Releasing the pointer restores click-through. **桌面位置** sets the display and anchor point.
- **贴左出屏** and **贴右出屏** move part of the transparent canvas beyond the edge. Group dances and the two shadow dancers move inward to leave room.
- **暂时隐藏** pauses rendering. **退出牛来舞厅** quits. The overlay runs independently of the pet selected in Codex and leaves your account and local pet files alone.

## Dance list

The names below match the buttons in the player. Each routine adapts the movement to the calves’ short legs and paws.

| Category | Dances |
| --- | --- |
| 招牌 · Signatures | 科目三、摇花手 |
| 社会摇 · Groove | 青海摇、西安摇、电摇嘲讽、悲伤摇、分手摇、开心摇、车臣摇、醉酒摇、激光雨、影流之主 |
| 经典 · Classics | 推山舞（铁山靠）、Love Options、海草舞、骑马舞、鬼步舞、蝴蝶步、抖肩舞、甩葱舞、螃蟹舞、小鸡恰恰舞、斧头帮舞、新生代水泥舞、新宝岛 |
| 卡点摇 · Beat accents | 依赖摇、旭卡摇、呆呆摇、虾米摇、打车摇、爆胎摇、嘉桐摇、果妈摇 |

## Install the Kemusan sprites

For all 33 dances on the desktop, follow the [animated v3 pack guide](native/README.en.md). The v2 Kemusan pack uses fixed animation cells. The calf rolls its wrists during work and dances Kemusan during review.

To install a single calf, copy its extracted `niulai-*-encore-v2` folder into your local pets directory. Check for an existing copy first. To install all seven, install Pillow, confirm the destination already exists and run the following from the repository root.

```bash
python3 scripts/install_encore.py --install-root "${CODEX_HOME:-$HOME/.codex}/pets"
python3 scripts/install_encore.py --install-root "${CODEX_HOME:-$HOME/.codex}/pets" --verify-only
```

The script checks the archive, manifests and decoded sheets before moving the folders into place. It skips identical copies and stops on a conflicting folder. It leaves the selected pet, terminal and private library alone. Once the desktop client refreshes, look for **科目三** in the pet list.

## Build and verify

The [program](src/program.js) lists the cast, dances, tempos and categories. The [choreography](src/choreography.js) controls the head, shoulders, hips, wrists and toes. The web player, Mac stage and desktop exports share the [16-count routines](src/phrases.js) and [basketball](src/basketball.js). The [rig](src/calf.js) solves the elbows, knees and hoof contacts. The [materials](src/fleece.js) use instanced meshes for fleece, markings and eyelids.

The [player](src/player.js) keeps motion, camera and lighting on one clock. The drawing surface measures 2.02 times the visible stage in each dimension, leaving room for leaps. The foreground lets clicks through. The [sprite player](src/originals.js) reads cells from the WebP inside the embedded ZIP, so the full gallery only needs one copy.

The published files open directly. To rebuild and test after editing, run these commands at the repository root. Browser tests require Playwright and Chromium with WebGL 2. Set `CHROME_PATH` to choose a local executable.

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
node tests/live.spec.cjs
node tests/gallery.spec.cjs
```

On the Mac, `scripts/build_stage_mac.sh --check` opens a temporary transparent window, checks menus, edge placement, image decoding, group dances, WebGL pixels and playback timing, then exits. It needs no screen recording.

The generated [live.js](../gallery/live.js) includes the Three.js MIT license. Keep the [project license](../LICENSE) and the source notes packaged with each calf.

[Back to NewLai Ranch](../README.en.md)
