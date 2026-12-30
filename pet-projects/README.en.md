[简体中文](README.md)　·　**English**

# Calves and animation

The [gallery catalog](../gallery/collection.json) lists each calf once. In each entry, `sourceId` identifies the base artwork and keeps old preview links working. The `id` and `danceId` fields point to the Daily and Dance packages respectively.

The [Kemusan editions](encore.json) replace only the six review cells of each Dance sheet. All other actions, empty cells, neutral pose and gaze directions stay intact. See the [motion notes and previews](encore.md) or open the [dance hall](../stage/README.en.md). To rebuild the Kemusan pack, install Pillow with WebP support and run `python3 scripts/build_encore.py`. The gallery can use the checked-in sheets directly.

## Character designs

| Calf | Design | Base animation | Contact sheets |
| --- | --- | --- | --- |
| Daydreamer | [Tiny pink fists, tilted head and a distant gaze](niulai-fangkong-v2/SOURCE_ATTRIBUTION.md) | Raises both fists, tilts the head and turns to wiggle | [Daily](../pets/niulai-fangkong-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-fangkong-dance-v2/assets/contact-sheet.png) |
| Question Mark | [Sideways question mark and pink feet](niulai-bw-blank-v2/project.json) | [Tilts the head and raises both fists](niulai-bw-blank-v2/motion-plan.json) | [Daily](../pets/niulai-bw-blank-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-bw-blank-dance-v2/assets/contact-sheet.png) |
| Heart Nose | [Black and white markings and a heart-shaped nose](niulai-bw-cool-v2/project.json) | [Squints sideways and types](niulai-bw-cool-v2/motion-plan.json) | [Daily](../pets/niulai-bw-cool-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-bw-cool-dance-v2/assets/contact-sheet.png) |
| Highland Curls | [Long curls and wide horns](niulai-highland-v2/project.json) | [Peeks through the fringe](niulai-highland-v2/motion-plan.json) | [Daily](../pets/niulai-highland-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-highland-dance-v2/assets/contact-sheet.png) |
| Sleepyhead | [Honey-colored coat and drooping ears](niulai-dozy-v2/project.json) | [Naps, rubs the eyes and waves](niulai-dozy-v2/motion-plan.json) | [Daily](../pets/niulai-dozy-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-dozy-dance-v2/assets/contact-sheet.png) |
| Wiggle | [A tuft of hair and half-closed eyes](niulai-groove-v2/project.json) | [Turns, sways and crosses both paws](niulai-groove-v2/motion-plan.json) | [Daily](../pets/niulai-groove-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-groove-dance-v2/assets/contact-sheet.png) |
| Side-Eye | [Orange coat from the Interactive edition](niulai-interactive-v2/project.json) | [Types in the air, folds both arms and stamps](niulai-interactive-v2/motion-plan.json) | [Daily](../pets/niulai-interactive-daily-v2/assets/contact-sheet.png) · [Dance](../pets/niulai-interactive-dance-v2/assets/contact-sheet.png) |

Each character’s `project.json` and `motion-plan.json` describe the base artwork and movement. The [dance plan](dance.json) lists the poses and features that stay fixed from beat to beat. Daydreamer uses an existing sheet. The original Interactive edition remains available as a Pet Factory example.

`scripts/package_editions.py` reads the license and source notes from the `distribution` settings in each project. Daydreamer has no build configuration, so the script reads `LICENSE` and `SOURCE_ATTRIBUTION.md` from its character directory.

| State | Frames | Daily | Dance |
| --- | ---: | --- | --- |
| `idle` | 6 | Flick the ears and blink | Same |
| `running-right` / `running-left` | 8 each | Each calf’s own gait | Repeat a four-count slide twice |
| `waving` | 4 | Wave | Dive and sway |
| `jumping` | 5 | Crouch, jump, tilt the head for two close-up frames and land | Same |
| `failed` | 8 | Show frustration | Stamp and fold the arms |
| `waiting` | 6 | Each calf’s waiting pose | Sway the hips |
| `running` | 6 | Each calf’s working pose | Cross and roll the wrists |
| `review` | 6 | Each calf’s review pose | Shimmy and lean forward |

Question Mark and Heart Nose have custom `waiting` animations in both editions. Heart Nose also has a special leap. Each Daily sheet changes 11 frames from the base, or 17 for the two black and white calves. Each Dance sheet changes 57 frames. The neutral cell and all 16 gaze directions are unchanged. See `validation/source-comparison.json` for each calf.

## Build and test

[Pets CI](https://github.com/g5n-dev/newlai_pet/actions/workflows/pet-validation.yml) runs the package, browser playback and macOS overlay checks on every push. The badge on the home page links to the runs.

Run these commands at the repository root. Packaging the checked-in assets only needs the Python standard library. Use Python 3.10 or later and install Pillow with WebP support for image tests.

```bash
python3 scripts/build_gallery.py --portable
python3 scripts/build_gallery.py --portable --check
python3 -m unittest discover -s tests
```

- `downloads/` contains 14 standard 11-row packs, 14 compatible 9-row packs, two standard collections, the gallery and the [lightweight stage](../downloads/niulai-stage.zip?raw=true). Each pet folder contains the manifest, transparent sheet, instructions, license, source notes and checksums. Run `shasum -a 256 -c SHA256SUMS` inside `downloads/`.
- The builder writes `gallery/catalog.js`, `gallery/clients.js`, `gallery/pack-data.js`, `gallery/compat-data.js` and the [installation guides](../docs/install/). When you open `index.html` from disk, the gallery reads package data on demand for batch downloads and original WebP files. Over HTTP it can fetch the files directly.
- `dist/niulai-gallery.html` is the standalone file in `downloads/niulai-gallery.zip`. Previews use the WebP data from each pet package.
- `dist/niulai-stage.html` contains all 33 3D dances. The full gallery adds the original sprite animations and the [Kemusan pack](../downloads/encore/niulai-encore-all.zip?raw=true).
- Image tests check dimensions, frame counts, shared rows, the red heart and paw positions on Heart Nose.

Follow the [stage setup](../stage/README.en.md#build-and-verify) to install Playwright and Chromium. Run `node tests/gallery.spec.cjs` for 254 nonempty download selections across both editions, client downloads, prompts, clipboard fallback, gaze, leaps, group dances, medleys, touch and nine viewport widths. Set `CHROME_PATH` for an existing Chromium executable or `GALLERY_TEST_URL` to include a static site.

## Update client downloads

1. [clients.json](../gallery/clients.json) lists requirements, documentation and import steps. [clients.en.json](../gallery/clients.en.json) maps English copy to client IDs and character `sourceId` values. Check the host’s file format and label community integrations. Use `zip` and `atlas` for 11 rows and `v1-zip` and `v1-atlas` for nine. Both languages share downloads and checksums. The gallery generates prompts in Chinese.
2. When a source sheet changes, run `python3 scripts/export_v1.py` with Pillow and WebP encoding support. It copies the 57 animation frames, preserves unused transparent cells and omits the neutral and gaze rows. Run `python3 scripts/export_v1.py --check` to compare the pixels and [source records](../gallery/v1/sources.json).
3. Run ChatGPT Pets’ `validate_pet_spritesheet` against each output file. Store the format fields and file SHA-256 under the correct ID in the [validation records](../docs/work-pets.json). Tests compare those records with the published sheets. Check the behavior in each target client separately.
4. Update the calf table, GIFs and example prompts on the [Chinese](../README.md) and [English](../README.en.md) home pages. Check URLs, hashes and third-party instructions. The gallery prepares prompts locally and leaves uploads, pet creation and client settings to the user.

### Community compatibility

The recorded component tests ran in offline Chromium with the 14 standard manifests and original sheets. They cover parsing and playback. They exclude desktop windows, live session events and third-party installation.

| Component | Behavior checked |
| --- | --- |
| [DeepSeek Harness · dsh-pet](https://github.com/Luv061211/dsh-pet/blob/c33823e85d2d416e12749550f405c4cbd0460b60/packages/pet/compat/src/manifest.ts#L24-L55) | `parsePetPackage` accepted the decoded sheet dimensions. Cell and grid sizes matched. |
| [Claude Code · claude-pet](https://github.com/daghlny/claude-pet/blob/2f0103fcfe94ece61d7fcba477b2cc3b926cddd2/src/renderer/pet.ts#L275-L289) | All 8 × 11 sheets used the Codex layout. The checks covered row numbers, frame ranges and last indices for nine states. |
| [Doubao · DoubaoPet](https://github.com/pengchujin/doubao-desktop-pet/blob/c5e2a709e0b5d53d42c6e2195ba27f0c2d7e3b5f/src/renderer/sprite-pet.js#L4-L35) | Cell size was 192 × 208. Checks covered row offsets and frame counts for idle, waving, jumping, failed, waiting, running and review. |

[Agent Pets](https://github.com/ifBars/agent-pets/blob/main/PET_CREATION.md) uses an 8 × 9 layout. In a read-only test directory, [validatePetPackage](https://github.com/ifBars/agent-pets/blob/9db7601aba9c5118f8b14b40fbb13ce6f8a5890b/src/main/validate-pet.ts) and [readPetFolder](https://github.com/ifBars/agent-pets/blob/9db7601aba9c5118f8b14b40fbb13ce6f8a5890b/src/main/pet-store.ts) accepted the 14 compatible packages and identified each pet. Pixel comparisons cover all 798 animation cells and verify that unused cells are transparent.

## Maintain the gallery

1. Follow the [Pet Factory guide](../docs/pet-factory/quickstart.md) to plan each calf and its moves. Give each edition a unique ID. Check the animation rows, edge color, four reference directions, blind reviews, all 16 gaze directions and final artwork.
2. Store sheets, previews and review records under `pets/<id>/`. To repack an approved production run, use `python3 scripts/package_editions.py --runs <run-directory> <edition-id>`. The script compares every output cell with the base in `sources/`. Keep results and review records under `daily/<calf>/` and `dance/<calf>/`. Leave reference originals, drafts and temporary runs out of the distribution.
3. Update `gallery/collection.json`. List order controls display order. Set `action` for the signature move, `signatureName` for its label and `lines` for the captions. Use `waitingName` and `jumpName` to customize those buttons. Update the dance plan and expected cast size in tests.
4. Rebuild and verify the downloads. Open `index.html#niulai-bw-cool-dance-v2/waiting/4` to see Heart Nose spread both paws. The older `#niulai-fangkong-v2/running/6` link still shows Daydreamer raising both fists.

The build writes to the repository. Keep each package’s `LICENSE` and `SOURCE_ATTRIBUTION.md` with its artwork.

[Back to NewLai Ranch](../README.en.md)
