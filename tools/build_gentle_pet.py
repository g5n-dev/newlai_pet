#!/usr/bin/env python3
"""Package an exact original restore and a separate, pixel-preserving hover variant."""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "pets" / "niulai-interactive-v2"
BASE_COMMIT = "6c258d7701a9370813f4a62d89646c2c2a3c0a1d"
PINNED = {
    "pet.json": "4d12e28788700a9a9fd9b25332954fe8cebe6ffa03b3b40d53d6a1d65ea90a8b",
    "spritesheet.webp": "04857724f683ce6bf1d2fcb88e40bcd679f5fd759896d6f9af39e0a2d1099eab",
    "LICENSE": "b958e009832c3885be34a5b60632a66f97ee58b4e3a2c5a9342a2de153f1e35e",
    "SOURCE_ATTRIBUTION.md": "8b75a7c79ba3dd5414af1ec8a1dd6e3ec418254c5431202d3989eed00ca2e890",
}
W, H = 192, 208
HOVER_SEQUENCE = (0, 1, 2, 3, 0)


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_source(source: Path = SOURCE) -> None:
    for name, expected in PINNED.items():
        if digest(source / name) != expected:
            raise ValueError(f"Original source changed: {name}; refusing to silently rebase.")


def frame(atlas: Image.Image, row: int, column: int) -> Image.Image:
    return atlas.crop((column * W, row * H, (column + 1) * W, (row + 1) * H))


def gentle_atlas(original: Image.Image) -> Image.Image:
    if original.mode != "RGBA" or original.size != (8 * W, 11 * H):
        raise ValueError("Expected the original 8 x 11 RGBA v2 atlas.")
    result = original.copy()
    # Only the five existing hover slots change. Copy full original frames, no
    # drawing, face edits, mirroring, resizing, interpolation, or extra events.
    for column, source_column in enumerate(HOVER_SEQUENCE):
        result.paste(frame(original, 3, source_column), (column * W, 4 * H))
    return result


def zip_package(package: Path) -> Path:
    target = package.with_suffix(".zip")
    with ZipFile(target, "w", compression=ZIP_DEFLATED) as archive:
        for path in sorted(package.rglob("*")):
            if not path.is_file():
                continue
            info = ZipInfo(f"{package.name}/{path.relative_to(package).as_posix()}")
            info.create_system = 3
            mode = 0o755 if path.suffix == ".command" else 0o644
            info.external_attr = (0o100000 | mode) << 16
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, path.read_bytes())
    return target


def build(output: Path, source: Path = SOURCE) -> dict:
    verify_source(source)
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    original = Image.open(source / "spritesheet.webp").convert("RGBA")
    changed = gentle_atlas(original)
    report = {"base_commit": BASE_COMMIT, "original_source_sha256": PINNED,
              "changed_cells": [[4, c] for c in range(5)],
              "hover_source_cells": [[3, c] for c in HOVER_SEQUENCE],
              "original_assets_modified": False, "host_events_added": False,
              "global_mouse_tracking_added": False, "desktop_runtime_tested": False}
    for variant in ("original", "gentle"):
        package = output / f"niulai-{variant}"
        if package.exists():
            raise FileExistsError(f"Output package already exists: {package}")
        payload = package / "pet"
        payload.mkdir(parents=True)
        for name in PINNED:
            shutil.copyfile(source / name, payload / name)
        if variant == "gentle":
            pet = json.loads((payload / "pet.json").read_text(encoding="utf-8"))
            pet.update(id="niulai-original-plus-v2", displayName="牛来·原貌轻交互",
                       description="保留原版外观及其它动作；只把悬停受惊跳跃替换为原版挥手帧组合。")
            (payload / "pet.json").write_text(json.dumps(pet, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            changed.save(payload / "spritesheet.webp", lossless=True, exact=True, method=6)
            decoded = Image.open(payload / "spritesheet.webp").convert("RGBA")
            if decoded.tobytes() != changed.tobytes():
                raise ValueError("Lossless output round-trip failed.")
            with (payload / "SOURCE_ATTRIBUTION.md").open("a", encoding="utf-8") as stream:
                stream.write("\n## Original-look interaction-only variant\n\n"
                             "Base: g5n-dev/newlai_pet at " + BASE_COMMIT + ".\n"
                             "Only row 4 columns 0–4 are copied from original row 3 columns 0,1,2,3,0. "
                             "No artwork is redrawn; all other cells are unchanged. "
                             "Original personal/non-commercial artwork terms and attribution remain in force.\n")
        pet = json.loads((payload / "pet.json").read_text(encoding="utf-8"))
        manifest = {"id": pet["id"], "base_commit": BASE_COMMIT,
                    "files": {name: digest(payload / name) for name in PINNED}}
        (package / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        shutil.copyfile(ROOT / "tools" / "install_pet.py", package / "install_pet.py")
        launcher = package / ("Restore-original.command" if variant == "original" else "Install-gentle.command")
        launcher.write_text('#!/bin/sh\nset -eu\ncd "$(dirname "$0")"\nexec python3 ./install_pet.py "$@"\n', encoding="utf-8")
        launcher.chmod(0o755)
        message = ("精确恢复原版「牛来·互动版」，保持原 ID。" if variant == "original" else
                   "独立安装「牛来·原貌轻交互」，不覆盖原版；唯一动作改动是悬停时使用原版挥手帧。")
        (package / "README.txt").write_text(
            message + "\n\n解压后双击 .command 文件（需要 Python 3），或运行 python3 install_pet.py。\n"
            "无需联网、无需管理员权限。安装前校验 SHA256；原有同名宠物完整备份到宠物目录旁的 pet-backups。\n"
            "不修改 Codex 设置或其他宠物，不自动关闭应用。安装后重启 Codex。\n"
            "增强版需在 Pets 中手动选择。此包不添加随机散步、双击、全局鼠标跟踪或事件冷却。\n"
            "要回到本次安装前的文件：关闭应用，保留当前宠物目录副本，将打印出的备份目录恢复为原目录。\n"
            "技术验证不等于桌面实机验证；视觉偏好需要你在实际大小下确认。\n", encoding="utf-8")
        zip_package(package)
    (output / "validation.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts")
    args = parser.parse_args()
    print(json.dumps(build(args.output), indent=2))


if __name__ == "__main__":
    main()
