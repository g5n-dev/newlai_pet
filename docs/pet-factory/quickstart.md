# Pet Factory 快速开始

这份指南走最短的发布级路径：从角色概念或参考图建立两份可复用配方，准备 `hatch-pet` run，让 Codex 完成图像生成与完整 QA，最后生成本地包或候选发布包。

Pet Factory 只导演 Codex 已有九种状态和 16 向注视，不会新增点击、双击、随机动作、自定义时序或全局鼠标追踪。快速模式只压缩人工操作和并行等待，不跳过任何质量门禁。

## 0. 前置条件

需要：

- 支持 Skills 和图像生成的 Codex
- 已安装的 `hatch-pet` skill，且其中存在 `scripts/prepare_pet_run.py`
- Codex 工作区依赖提供的 Python；不要使用裸系统 Python
- `jq` 与 `rg`，用于查看状态和验收结果

先让 Codex 执行“加载工作区依赖，并告诉我本次要使用的 Python 绝对路径”，然后为下面的命令填写实际路径：

```bash
PET_FACTORY_REPO="/absolute/path/to/newlai_pet"
PET_FACTORY_CODEX_ROOT="${CODEX_HOME:-$HOME/.codex}"
PET_FACTORY_PYTHON="/absolute/path/from-workspace-dependencies/python3"
```

把工厂 skill 安装或更新到本机 Codex：

```bash
mkdir -p "$PET_FACTORY_CODEX_ROOT/skills/pet-factory"
cp -R "$PET_FACTORY_REPO/skills/pet-factory/." "$PET_FACTORY_CODEX_ROOT/skills/pet-factory/"
```

如果 `hatch-pet` 不在 `$PET_FACTORY_CODEX_ROOT/skills/hatch-pet`，准备命令会明确失败；不要自行重写或绕过这个依赖。

## 1. 从概念或角色图创建配方

推荐让 `$pet-factory` 直接完成角色分析和动作导演。只给概念也可以：

```text
使用 $pet-factory，创建一只圆滚滚的机械水獭 Codex v2 宠物。
它认真、克制，失败时会先装作没事。先创建 project.json 和 motion-plan.json，完成本地包，不要公开发布。
```

给角色图时使用绝对路径，并说清最重要的保留项和禁区：

```text
使用 $pet-factory，把 /absolute/path/to/character.png 做成 Codex v2 宠物。
名字叫“小灯”，pet id 用 xiao-deng。必须保留灯罩、电线和胆小表情；不增加手脚、文字或新道具。完成本地包，不要公开发布。
```

工厂会创建：

```text
pet-projects/<pet-id>/
├── project.json
└── motion-plan.json
```

`project.json` 记录角色身份、参考图、风格和权利边界；`motion-plan.json` 必须为每个固定状态提供恰好一条每帧节拍，并定义身体锚点、移动方式、左右不对称和注视机制。

如果需要手工起步，可以复制模板后编辑。务必同时修改 `project.json` 中的 `pet.id` 和 `motion-plan.json` 中的 `projectId`：

```bash
PET_FACTORY_ID="my-pet"
PET_FACTORY_PROJECT_DIR="$PET_FACTORY_REPO/pet-projects/$PET_FACTORY_ID"

mkdir -p "$PET_FACTORY_PROJECT_DIR"
cp "$PET_FACTORY_REPO/skills/pet-factory/assets/templates/pet-project.json" "$PET_FACTORY_PROJECT_DIR/project.json"
cp "$PET_FACTORY_REPO/skills/pet-factory/assets/templates/motion-plan.json" "$PET_FACTORY_PROJECT_DIR/motion-plan.json"
```

默认建议为 `stylePreset: auto`、`chromaKey: auto`、`energy: balanced`、不新增道具、不公开发布。非 ASCII 显示名需要另配稳定的小写 ASCII `pet.id`；已有 ID 默认不覆盖。

## 2. 准备可恢复的 run

设定本次项目路径：

```bash
PET_FACTORY_ID="my-pet"
PET_FACTORY_PROJECT="$PET_FACTORY_REPO/pet-projects/$PET_FACTORY_ID/project.json"
PET_FACTORY_MOTION="$PET_FACTORY_REPO/pet-projects/$PET_FACTORY_ID/motion-plan.json"
PET_FACTORY_RUN="$PET_FACTORY_REPO/.pet-runs/$PET_FACTORY_ID"
PET_FACTORY_HATCH_SKILL="$PET_FACTORY_CODEX_ROOT/skills/hatch-pet"
PET_FACTORY_SOURCE_ROOT="$PET_FACTORY_REPO"
```

运行准备器：

```bash
"$PET_FACTORY_PYTHON" "$PET_FACTORY_REPO/skills/pet-factory/scripts/prepare_factory_run.py" \
  --project "$PET_FACTORY_PROJECT" \
  --motion-plan "$PET_FACTORY_MOTION" \
  --run-dir "$PET_FACTORY_RUN" \
  --hatch-skill-dir "$PET_FACTORY_HATCH_SKILL" \
  --source-root "$PET_FACTORY_SOURCE_ROOT" \
  --python "$PET_FACTORY_PYTHON"
```

`--source-root` 是参考图、品牌发现材料、许可和署名来源的读取边界。上例适用于来源都在仓库中的项目；外部角色图应改成能覆盖这些明确来源的最窄目录。只有逐项确认配方中的外部路径都可信且确实需要时，才使用 `--allow-external-sources`，不要把系统根目录当作来源根。

成功后会生成或恢复：

- `factory-state.json`：配方摘要、已固化视觉输入的哈希/内部副本、阶段和门禁状态
- `pet_request.json`：固定 v2 图集请求
- `imagegen-jobs.json`：有依赖关系的视觉任务图
- `prompts/`：已注入角色专属逐帧节拍的提示词
- `qa/look-mechanics.md`：角色专属注视机制
- `factory/project.json` 与 `factory/motion-plan.json`：本次 run 的配方快照

查看当前可执行任务：

```bash
jq '{phase, projectId, specDigest, gates}' "$PET_FACTORY_RUN/factory-state.json"
jq '[.jobs[] | select(.status != "complete")] as $pending |
    [.jobs[] | select(.status == "complete") | .id] as $done |
    $pending | map(select([.depends_on[] as $dependency | $done | index($dependency)] | all)) | {readyJobs: map(.id)}' \
  "$PET_FACTORY_RUN/imagegen-jobs.json"
jq '.jobs[] | {id, kind, status, depends_on, input_images, output_path}' "$PET_FACTORY_RUN/imagegen-jobs.json"
```

相同构建配方可以安全重复执行准备命令并恢复 run；首次准备时，参考图与品牌材料会按内容哈希固化到 run，临时附件随后消失也不影响恢复。角色、动作、视觉输入或编译器摘要一旦改变，必须换新 run 目录，不能把新提示词与旧生成结果混在一起。仅许可、署名、版本号等发布字段改变时可以复用画面，但权利门禁会自动重置。

## 3. 生成并自动 QA

视觉生成由 `$imagegen` 完成，无法等价为一个离线 shell 命令。准备成功后，在 Codex 中继续：

```text
使用 $pet-factory 继续 /absolute/path/to/newlai_pet/.pet-runs/my-pet。
按 imagegen-jobs.json 完成全部视觉任务，执行 $hatch-pet 的增量检查、修复、16 向注视、三人隔离方向盲测和最终视觉 QA。不要安装，不要发布。
```

正常依赖顺序是：

1. 先生成主形象，锁定身份。
2. 生成 `idle` 和 `running-right`，先验证角色一致性与移动节奏。
3. 在依赖允许时并行生成其余标准状态；同时最多三个视觉 worker。
4. `running-left` 只有在无单侧标记、文字、手持道具或方向性结构且右跑已审核安全时才能逐帧镜像，否则独立生成。
5. 九行通过后生成并审核 `000/090/180/270` 四个基准方向。
6. 先完成 look row 9 的注册、语义和连续性检查，再生成 look row 10。
7. 最终组装 8×11 图集，只执行一次色键去边，然后完成三人盲测和独立最终视觉 QA。

一只合格宠物至少需要这些通过状态：

- `qa/review.json`：标准行无错误
- `qa/chroma-despill-extended.json`：`ok: true`
- `final/validation-extended.json`：`ok: true`
- `qa/direction-blind-validation.json`：`ok: true`，或存在符合规则的 minor override 记录
- `qa/direction-semantics.json`：16 个方向齐全且无 `fail`
- `qa/look-continuity.json`：已审阅，无可见跳变或反转
- `qa/final-visual-qa.txt`：`visual_qa=pass`

机器报告中的 review warning 不一定是失败；错误基准方向、错象限、裁切、身份漂移、尺寸突跳、非交替步态和确定性验证错误必须修复。不要为了消除纯指标 warning 盲目重绘已经视觉连贯的行。

## 4. 打包；安装是独立选择

打包器会再次 fail-closed 检查完整 hatch QA。只创建本地包、不安装：

```bash
"$PET_FACTORY_PYTHON" "$PET_FACTORY_REPO/skills/pet-factory/scripts/package_factory_run.py" \
  --project "$PET_FACTORY_PROJECT" \
  --motion-plan "$PET_FACTORY_MOTION" \
  --run-dir "$PET_FACTORY_RUN" \
  --package-root "$PET_FACTORY_REPO/pets" \
  --mode local \
  --hatch-skill-dir "$PET_FACTORY_HATCH_SKILL" \
  --source-root "$PET_FACTORY_SOURCE_ROOT" \
  --python "$PET_FACTORY_PYTHON"
```

只有当用户明确要求安装时，追加显式安装根目录：

```bash
"$PET_FACTORY_PYTHON" "$PET_FACTORY_REPO/skills/pet-factory/scripts/package_factory_run.py" \
  --project "$PET_FACTORY_PROJECT" \
  --motion-plan "$PET_FACTORY_MOTION" \
  --run-dir "$PET_FACTORY_RUN" \
  --package-root "$PET_FACTORY_REPO/pets" \
  --mode local \
  --install-root "$PET_FACTORY_CODEX_ROOT/pets" \
  --hatch-skill-dir "$PET_FACTORY_HATCH_SKILL" \
  --source-root "$PET_FACTORY_SOURCE_ROOT" \
  --python "$PET_FACTORY_PYTHON"
```

同 ID 的包或安装默认拒绝覆盖。只有确认目标正确且用户明确要求替换时，才分别使用 `--replace-package` 或 `--replace-install`。

本地模式输出：

```text
pets/<pet-id>/
├── pet.json
├── spritesheet.webp
├── README.md
├── LICENSE
├── SOURCE_ATTRIBUTION.md
├── SHA256SUMS
├── assets/
├── previews/
└── validation/
```

## 5. 生成候选发布包，但不执行发布

只有 `project.json` 满足以下条件才能使用 release 模式：

- `distribution.artworkRights` 为 `owned` 或 `licensed`
- `distribution.publicReleaseApproved` 为 `true`
- 配置的许可与署名文件存在
- 角色来源允许公开分发
- 所有 QA 门禁通过

生成候选发布文件：

```bash
"$PET_FACTORY_PYTHON" "$PET_FACTORY_REPO/skills/pet-factory/scripts/package_factory_run.py" \
  --project "$PET_FACTORY_PROJECT" \
  --motion-plan "$PET_FACTORY_MOTION" \
  --run-dir "$PET_FACTORY_RUN" \
  --package-root "$PET_FACTORY_REPO/pets" \
  --mode release \
  --dist-dir "$PET_FACTORY_REPO/dist" \
  --hatch-skill-dir "$PET_FACTORY_HATCH_SKILL" \
  --source-root "$PET_FACTORY_SOURCE_ROOT" \
  --python "$PET_FACTORY_PYTHON"
```

它只会生成：

- `dist/<pet-id>.zip`
- `dist/<pet-id>.zip.sha256`
- `dist/<pet-id>-RELEASE_NOTES.md`
- `dist/<pet-id>-release-plan.json`

这条命令不会执行 `git add`、commit、push，也不会创建或修改 GitHub Release。公开发布仍需用户针对这个角色、版本、远端和 tag 再次明确授权。

同名候选发布文件已存在时默认拒绝覆盖；确认目标和版本正确后，显式重建使用独立的 `--replace-release`，它不会代替 `--replace-package` 或 `--replace-install`。

## 常见阻塞

- `hatch-pet dependency not found`：安装或传入包含 `SKILL.md` 与 `scripts/prepare_pet_run.py` 的真实 `hatch-pet` 目录。
- `the recipe changed for this run`：为新配方使用新的 `.pet-runs/<pet-id>-<revision>`，不要强制复用旧目录。
- 标准行动画结构失败：先看对应 `qa/rows/<state>/review.json`，能确定性修正时不要重新生成。
- 连续两次出现同一视觉根因：改变动作结构、提取方式或基准姿态，不要只换措辞继续抽卡。
- release 模式被权利门禁阻止：可以保留私有本地包，但不能把 `unknown` 或 `private-use-only` 伪装为可公开分发。
- 品牌名称是唯一输入：先完成窄范围品牌发现并记录来源；只采用宽泛色彩、气质和领域隐喻，不复制 logo、文字、UI 或口号。
