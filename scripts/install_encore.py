#!/usr/bin/env python3
"""Install the reviewed local v2 editions without overwriting other pets."""

from __future__ import annotations

import argparse
import io
import json
import os
import tempfile
import zipfile
from pathlib import Path

from PIL import Image

if __package__:
    from .build_gallery import ROOT, checksums, digest
else:
    from build_gallery import ROOT, checksums, digest

PARTS = (
    "pet.json",
    "spritesheet.webp",
    "README.md",
    "LICENSE",
    "SOURCE_ATTRIBUTION.md",
)


def packages(root: Path = ROOT) -> dict[str, dict[str, bytes]]:
    folder = root / "downloads/encore"
    archive = folder / "niulai-encore-all.zip"
    payload = archive.read_bytes()
    if checksums({archive.name: payload}) != (folder / "SHA256SUMS").read_bytes():
        raise ValueError("组合包校验失败")
    entries = json.loads((root / "gallery/collection.json").read_bytes())
    plan = json.loads((root / "pet-projects/encore.json").read_bytes())["versions"]
    result = {}
    with zipfile.ZipFile(io.BytesIO(payload)) as z:
        for entry in entries:
            key = entry["sourceId"].removeprefix("niulai-").removesuffix("-v2")
            item = plan[key]
            pet_id = f"niulai-{key}-encore-v2"
            if (
                pet_id != item["id"]
                or not key.replace("-", "").isalnum()
                or item["visualReview"] != "pass"
                or pet_id in result
            ):
                raise ValueError(f"角色和复核记录不符 {key}")
            files = {part: z.read(f"{pet_id}/{part}") for part in PARTS}
            check = z.read(f"{pet_id}/SHA256SUMS")
            if checksums(files) != check:
                raise ValueError(f"文件校验失败 {pet_id}")
            meta = json.loads(files["pet.json"])
            if (
                meta["id"] != pet_id
                or meta["spriteVersionNumber"] != 2
                or meta["displayName"] != f"牛来·{entry['name']} · 科目三"
                or meta["spritesheetPath"] != "spritesheet.webp"
            ):
                raise ValueError(f"清单与角色不符 {pet_id}")
            with Image.open(io.BytesIO(files["spritesheet.webp"])) as sheet:
                if (
                    sheet.format != "WEBP"
                    or sheet.size != (1536, 2288)
                    or sheet.mode != "RGBA"
                    or sheet.is_animated
                    or digest(sheet.tobytes()) != item["rgbaSha256"]
                ):
                    raise ValueError(f"图集与已验收版本不符 {pet_id}")
            files["SHA256SUMS"] = check
            result[pet_id] = files
    return result


def verify(target: Path, files: dict[str, bytes]) -> None:
    if target.is_symlink() or not target.is_dir():
        raise ValueError(f"目标目录异常 {target}")
    for name, data in files.items():
        part = target / name
        if part.is_symlink() or not part.is_file() or part.read_bytes() != data:
            raise ValueError(f"文件缺失或内容不同，已保留原样 {part}")


def install(
    dest: Path, contents: dict[str, dict[str, bytes]], *, verify_only=False
) -> list[str]:
    if not dest.is_absolute() or dest.is_symlink() or not dest.is_dir():
        raise ValueError("请指定已存在的本地 Pets 目录的绝对路径")
    missing = {}
    for key, files in contents.items():
        if (
            Path(key).name != key
            or not key.startswith("niulai-")
            or not key.endswith("-encore-v2")
        ):
            raise ValueError(f"角色目录异常 {key}")
        if os.path.lexists(dest / key) or verify_only:
            verify(dest / key, files)
        else:
            missing[key] = files
    if not missing:
        return []
    # Prepare outside the scan folder. Only finished directories become visible.
    added = []
    with tempfile.TemporaryDirectory(dir=dest.parent, prefix=".niulai-") as tmp:
        stage = Path(tmp)
        for key, files in missing.items():
            (stage / key).mkdir()
            for name, data in files.items():
                (stage / key / name).write_bytes(data)
            verify(stage / key, files)
        try:
            for key in missing:
                if os.path.lexists(dest / key):
                    raise FileExistsError(dest / key)
                (stage / key).rename(dest / key)
                added.append(key)
            for key, files in contents.items():
                verify(dest / key, files)
        except BaseException:
            for key in reversed(added):
                verify(dest / key, missing[key])
                if {p.name for p in (dest / key).iterdir()} == set(missing[key]):
                    (dest / key).rename(stage / key)
            raise
    return added


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--install-root", type=Path, required=True)
    p.add_argument("--verify-only", action="store_true")
    args = p.parse_args()
    dest = args.install_root.expanduser()
    contents = packages()
    added = install(dest, contents, verify_only=args.verify_only)
    for key, files in contents.items():
        print(
            "新增" if key in added else "已核对",
            json.loads(files["pet.json"])["displayName"],
            key,
        )
    print(f"在 {dest} 核对 {len(contents)} 只，新增 {len(added)} 只。")


if __name__ == "__main__":
    main()
