[简体中文](README.md)　·　**English**

# 33 dances for Codex desktop

## Install from the ZIP

1. [Download the seven calves](../../downloads/native/niulai-pets-33-v3.zip?raw=true) and unzip the archive. Choose a `niulai-*-encore-v2` folder. Each calf has all 33 dances.
2. Open `~/.codex/pets/` on macOS or Linux, or `%USERPROFILE%\.codex\pets\` on Windows. If you set `CODEX_HOME`, use its `pets` subfolder. If a Kemusan, 32-dance or earlier 33-dance folder already has the same name, move the entire old folder **outside the pets directory** as a backup before copying the new one.
3. Select a calf whose name ends in **33支舞** in Codex. Move the pointer away and let the pet idle. Each loop has 1,252 frames and lasts about 2 minutes 6 seconds. Hover to make the calf leap. During a task it rolls its wrists, then dances Kemusan during review.

**Watch for the basketball at 0:34**. The calf crosses over, jumps, shoots, turns and bumps a shoulder before pushing with both paws. From **0:43 to 1:22**, the calf performs an 80-count adaptation of the chorus of BESTie’s *Love Options*. Watch for three taps on each side, a wrist roll, a paw to the ear and a look back. The desktop pack includes the basketball, petals, falling hearts and the stars that flash as the calf opens its eyes. Gaze, dragging and task events can interrupt the loop. To pick a routine immediately or slow it down, open the [dance hall](../README.en.md).

The 33 dances keep their original order. *Love Options* plays once, followed by Seaweed. To roll back, download the previous ZIP and its checksums from the [archive](https://github.com/g5n-dev/newlai_pet/tree/0a479be7917f12bd1385cbd7aa9e16ab106d35d5/downloads/native).

| Drag | Move | Drag | Move |
| --- | --- | --- | --- |
| Left | Slide left | Right | Slide right |
| Up | Seaweed | Down | Electric shuffle |
| Up left | Hail a taxi | Up right | Horse dance |
| Down left | Laser rain | Down right | Shoulder bump |

The ZIP is ready to use. For optional effects outside the pet frame, run `scripts/build_pet_effects.sh` from the repository root on a Mac with Node.js 22 or later and Xcode Command Line Tools, then follow [Mac effects](#mac-effects).

## Files and compatibility

- Each calf keeps its wrist rolls, Kemusan steps and leap poses from the original sprite sheet. The other routines use head, torso and limb positions fitted to each calf.
- The directory and ID stay the same as the Kemusan edition. The new `pet.json` declares v3. The 1536 × 3536 sheet needs a desktop client that supports 17 rows and animated WebP backgrounds. Some clients display only the first frame.
- The first frame contains the entire sheet. Later frames update only the first four idle cells in sync, so switching columns preserves the timing. Other task states and all 16 gaze directions have separate cells.
- The Mac helper draws extra lights, petals and hearts outside the frame. It follows the pet’s size and position. Its clock can drift after a task change or restart. Reduce Motion hides these effects.
- Clicks pass through the helper. It reads the selected pet, visibility, size, position and window geometry locally. It takes no screenshots, uploads no files and creates no login item. The pet keeps dancing when you quit the helper.

## Build from source

Run these commands from the repository root. The full Mac build requires macOS 13 or later, Xcode Command Line Tools, Python 3.11+, Node.js 22+, Chrome, pkg-config, libpng, libwebp and FFmpeg. npm installs Playwright in `stage`. Set `CHROME_PATH` if Chrome lives elsewhere.

```sh
npm ci --prefix stage
node --test stage/tests/*.test.mjs
scripts/build_native_dances.sh
python3 scripts/package_native_dances.py
python3 scripts/package_native_dances.py --check
```

The build leaves installed pets untouched. Rendered frames go to `.pet-runs/direct/normal`, verified sheets and decode reports to `.pet-runs/direct/verified`, and comparison images and Mac launchers to `dist/Pets/原画核对`.

The build also writes the README previews and full routines to `dist/Pets/原画核对`. The short clips cover the first eight counts of Shoulder Bump and both opening eight-counts of Love Options. Review the GIFs and copy the matching files to [docs/previews](../../docs/previews/). The previews and desktop pack use the same source frames and timing.

## Check, upgrade and restore

After a local build, the installer can upgrade a complete set of seven Kemusan, 32-dance or earlier 916-frame 33-dance pets. It checks each folder and file digest, then stops if a pet is missing, a file has changed or the original art differs. Run the first command to preview the changes. Use `--use-current` to select the matching local calf when the installer recognizes your current one.

```sh
python3 scripts/install_native_dances.py
python3 scripts/install_native_dances.py --install --use-current
python3 scripts/install_native_dances.py --check --use-current
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node stage/native/browser-check.cjs
```

The installer prints the backup location under `~/.codex/pet-backups/` or your custom `CODEX_HOME`. To roll back an upgrade, substitute the exact backup folder shown at installation. The script verifies the installed files, backup and recorded digests, then backs up the current version before restoring the previous one.

```sh
python3 scripts/install_native_dances.py --restore "$HOME/.codex/pet-backups/niulai-direct-DATE-AND-ID"
```

## Mac effects

For the first setup, copy the built helper into your user directory. If the same app is already there, quit it and save the old copy before updating. The copy command below skips an existing app.

```sh
support="$HOME/Library/Application Support/Niulai/PetEffects"
mkdir -p "$support"
test -e "$support/牛来特效.app" || ditto ".pet-runs/direct/牛来特效.app" "$support/牛来特效.app"
"$support/牛来特效.app/Contents/MacOS/NiulaiEffects" --check
"$support/牛来特效.app/Contents/MacOS/NiulaiEffects" --probe
```

In `dist/Pets/原画核对`, double-click **启动特效.command** to start effects or **只关特效.command** to stop them. Start the effects again after logging out or restarting your Mac. The dances themselves stay in your local pet files.

[Dance hall](../README.en.md) · [Back to NewLai Ranch](../../README.en.md)
