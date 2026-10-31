#!/usr/bin/env python3
"""Offline, checksum-verified pet install; preserve the existing pet in a backup."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

IDS = {"niulai-interactive-v2", "niulai-original-plus-v2"}
FILES = {"pet.json", "spritesheet.webp", "LICENSE", "SOURCE_ATTRIBUTION.md"}


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_package(package: Path) -> tuple[dict, dict]:
    manifest = json.loads((package / "manifest.json").read_text(encoding="utf-8"))
    if manifest.get("id") not in IDS or set(manifest.get("files", {})) != FILES:
        raise ValueError("Unexpected pet ID or file list; nothing was installed.")
    for name, expected in manifest["files"].items():
        source = package / "pet" / name
        if source.is_symlink() or not source.is_file() or digest(source) != expected:
            raise ValueError(f"Checksum verification failed: {name}; nothing was installed.")
    pet = json.loads((package / "pet" / "pet.json").read_text(encoding="utf-8"))
    if (pet.get("id") != manifest["id"] or pet.get("spriteVersionNumber") != 2
            or pet.get("spritesheetPath") != "spritesheet.webp"):
        raise ValueError("Unexpected pet metadata; nothing was installed.")
    return manifest, pet


def install(package: Path, pets_dir: Path, dry_run: bool = False) -> dict:
    package, pets_dir = Path(package), Path(pets_dir).expanduser()
    manifest, pet = verify_package(package)  # Verify before touching the destination.
    destination = pets_dir / pet["id"]
    if destination.is_symlink() or (destination.exists() and not destination.is_dir()):
        raise ValueError("Destination is not a regular directory; refusing to replace it.")
    result = {"id": pet["id"], "destination": str(destination), "backup": None,
              "dry_run": dry_run, "selection_changed": False}
    if dry_run:
        return result
    pets_dir.mkdir(parents=True, exist_ok=True)
    lock = pets_dir / ".niulai-install.lock"
    fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    stage = None
    backup = None
    moved = False
    try:
        with os.fdopen(fd, "w") as stream:
            stream.write(str(os.getpid()))
        stage = Path(tempfile.mkdtemp(prefix=".niulai-stage-", dir=pets_dir))
        for name, expected in manifest["files"].items():
            shutil.copyfile(package / "pet" / name, stage / name)
            if digest(stage / name) != expected:
                raise ValueError(f"Staged file verification failed: {name}")
        # Recheck under the install lock before any rename.
        if destination.is_symlink() or (destination.exists() and not destination.is_dir()):
            raise ValueError("Destination changed during installation.")
        if destination.exists():
            backup_root = pets_dir.parent / "pet-backups"
            backup_root.mkdir(parents=True, exist_ok=True)
            stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S.%fZ")
            backup = backup_root / f"{pet['id']}-{stamp}-{uuid4().hex[:8]}"
            os.replace(destination, backup)
            moved = True
            result["backup"] = str(backup)
        try:
            os.replace(stage, destination)
            stage = None
        except BaseException:
            if moved and backup is not None and not destination.exists():
                os.replace(backup, destination)
            raise
        return result
    finally:
        if stage is not None and stage.exists():
            shutil.rmtree(stage)
        lock.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--package", type=Path, default=Path(__file__).resolve().parent)
    home = Path(os.environ.get("CODEX_HOME", str(Path.home() / ".codex")))
    parser.add_argument("--pets-dir", type=Path, default=home / "pets")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    try:
        result = install(args.package, args.pets_dir, args.dry_run)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        parser.exit(1, f"安装未完成：{exc}\n")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if not args.dry_run:
        print("文件已写入。请重启 Codex；本工具不会修改设置、自动选择宠物或终止应用。")
        if result["id"] == "niulai-original-plus-v2":
            print("增强版是独立宠物：在 Pets 中选择「牛来·原貌轻交互」。原版不会被覆盖。")


if __name__ == "__main__":
    main()
