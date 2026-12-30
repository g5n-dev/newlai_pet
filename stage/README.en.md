[简体中文](README.md)　·　**English**

# NewLai Dance Hall

[Download the offline stage](../downloads/niulai-stage.zip?raw=true), unzip it and open `niulai-stage.html` in a browser with WebGL 2. All 33 dances are silent.

For the original sprite animations and pet downloads, open `index.html` in the repository or use the [full offline gallery](../downloads/niulai-gallery.zip?raw=true). Choose **破框舞厅** beside the Daily and Dance buttons.

## Shoulder Bump and Love Options

Open **推荐** (Highlights) or **经典** (Classics). Jump to a section while the dance plays, or pause and drag the slider in quarter-beat steps. Choose **0.75×** to follow the wrists and toes.

**[推山舞 · Shoulder Bump](../docs/previews/highland-shoulder.gif)** · 16 counts at 122 BPM. Highland Curls dribbles four times with two crossovers, gathers the ball and takes a jump shot. The calf lands, turns, bumps one shoulder, switches sides and pushes twice with both paws. The return pass starts the next loop. Append `#live/highland/shoulder` to the local page address to start here.


**[BESTie · Love Options](../docs/previews/bw-blank-love-options.gif)** · 80 counts at 123 BPM. This silent adaptation of the chorus lasts about 39 seconds. Two opening eight-counts lead into eight more for the chorus. Left and right refer to the calf. Its right paw is on the left of your screen.

| Counts | Section in the player | What to watch |
| --- | --- | --- |
| 1–8 | 轻轻连点 · Three taps | The right arm stays level. The left paw reaches across, then travels back to the left in three taps. |
| 9–16 | 换边轻点 · Switch sides | The left arm stays out. The right paw taps back. A small head turn and hip lift go with each toe tap. |
| 17–24 | 翻腕摆胯 · Wrist rolls | Both paws open beside the face, turn and come back in as the weight shifts. |
| 25–32 | 交替点步 · Step and tap | The paws and feet trade sides before a diagonal point. |
| 33–40 | 比高贴耳 · Reach and listen | One paw reaches up twice, comes down to the ear, then the calf points to each side. |
| 41–48 | 屈膝绕胯 · Dip and sway | The knees soften. Both paws sweep down and the wrists turn out. |
| 49–56 | 举手展臂 · Reach and open | One paw rises at a time, then both open wide. |
| 57–64 | 转身回眸 · Look back | The shoulders and waist turn first. The head follows, then the calf changes sides. |
| 65–72 | 左右斜指 · Diagonal points | One paw points up and out, returns to the cheek and gives the other paw a turn. |
| 73–80 | 合心收势 · Finish | The paws draw in to the chest, open wide and return to the first pose. |

Append `#live/bw-blank/love-options` for Question Mark’s solo or `#live/bw-cool/love-options/group` for the full cast with [Heart Nose](../docs/previews/bw-cool-love-options.gif) in the lead. In Medley, *Love Options* follows Shoulder Bump. Seaweed starts after all 80 counts.

## Controls

| On screen | Shortcut | What it does |
| --- | --- | --- |
| 上一支 / 下一支 | ← / → | Go to the previous or next dance. |
| 播放 / 暂停 | Space | Play or pause. When a button has focus, Space activates it. |
| 齐舞 | G | Bring all seven calves onstage. Click a portrait to change the lead in the front row. |
| 舞步特写 | Z | Bring the current move forward for a close-up. |
| 扑出画框 | P | Crouch, leap toward the viewer and land. Clicking the calf also triggers the leap. |
| 放大舞台 | F | Enlarge the stage. Press Esc to leave the large view or return to the gallery. |

**串烧** (Medley) plays Shoulder Bump and Love Options once each and repeats each four-count dance three times. **自动破框** (Automatic close-ups) brings the shoulder hit or ear gesture forward without interrupting the footwork. Short dances get a close-up and a leap over three repeats.

In *Love Options*, petals follow each reach and turn while tiny hearts drift down on either side. The calf blinks after each set of three taps. As the eye opens, a gold star flashes at the outer corner. A smaller star follows it up and away.

Turn off **舞台特效** (Stage effects) to hide the petals, hearts, stars and lightning. The basketball stays visible. With reduced motion enabled in the operating system, the stage opens paused with automatic close-ups off.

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

The [program](src/program.js) lists the cast, dances, tempos and sections. The [choreography](src/choreography.js) controls the head, shoulders, hips, wrists and toes. The browser, Mac stage and desktop exports share the [basketball](src/basketball.js), [Shoulder Bump](src/phrases.js) and [Love Options](src/love-options.js) routines.

Each calf has its own [landmarks](src/registrations.js) for the face, markings, shoulders and hooves. The [rig](src/rig.js) solves the elbows, knees, hoof contacts and arm overlap. The [offline atlas](atlas.mjs) stores only the areas of the original art used in the dance. The [browser test](../tests/identity.spec.cjs) renders the same poses from the full sheets, compares the two sets of pixels and checks that the paws stay attached during turns.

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
node tests/identity.spec.cjs
node tests/live.spec.cjs
node tests/gallery.spec.cjs
```

To regenerate the [two-dance video](../docs/previews/NewLai-Stage.mp4?raw=true) and [Question Mark’s opening](../docs/previews/NewLai-Blank-Rhythm.mp4?raw=true), install FFmpeg with libx264 and a font that supports Chinese. After building the stage, run `node stage/preview.mjs`. It renders silent 1280 × 720 frames at 30 fps from the dance timeline and writes both videos to `dist/Pets/原画核对` by default.

On the Mac, `scripts/build_stage_mac.sh --check` opens a temporary transparent window, checks menus, edge placement, image decoding, group dances, WebGL pixels and playback timing, then exits. It needs no screen recording.

The generated [live.js](../gallery/live.js) includes the MIT licenses for Three.js and fflate. Keep the [project license](../LICENSE) and the source notes packaged with each calf.

[Back to NewLai Ranch](../README.en.md)
