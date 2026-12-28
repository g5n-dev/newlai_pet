#!/usr/bin/env python3
"""Build the static gallery from reviewed local packages, without network access."""

from __future__ import annotations

import argparse
import base64
import hashlib
import io
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PACKAGE_FILES = ("pet.json", "spritesheet.webp", "LICENSE", "SOURCE_ATTRIBUTION.md")
ACTIONS = (
    "idle",
    "running-right",
    "running-left",
    "waving",
    "jumping",
    "failed",
    "waiting",
    "running",
    "review",
    "look",
)
SLUG = re.compile(r"[a-z0-9][a-z0-9-]{0,62}")


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def checksums(files: dict[str, bytes]) -> bytes:
    return "".join(
        f"{digest(files[name])}  {name}\n" for name in sorted(files)
    ).encode()


def archive(files: dict[str, bytes]) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as zf:
        for name, data in sorted(files.items()):
            # Use a fixed timestamp and permissions on every build.
            entry = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            zf.writestr(entry, data, compress_type=zipfile.ZIP_STORED)
    return out.getvalue()


def package_files(source: Path, pet_id: str) -> dict[str, bytes]:
    # Do not recursively archive the repo root, private references or production files.
    if source.is_symlink():
        raise ValueError(f"意外的符号链接 {source}")
    files = {}
    for name in PACKAGE_FILES:
        path = source / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"找不到常规文件 {path}")
        files[name] = path.read_bytes()
    pet = json.loads(files["pet.json"])
    if (
        pet["id"] != pet_id
        or pet.get("spriteVersionNumber") != 2
        or pet["spritesheetPath"] != "spritesheet.webp"
    ):
        raise ValueError(f"{pet_id} 的 pet.json 与目录不符")
    recorded = {
        name: sha
        for sha, name in (
            line.split(maxsplit=1)
            for line in (source / "SHA256SUMS").read_text().splitlines()
            if line
        )
    }
    for name, data in files.items():
        if not data or recorded.get(name) != digest(data):
            raise ValueError(f"{pet_id} 的 {name} 与验收文件不符")
    qa = json.loads((source / "validation/qa-summary.json").read_bytes())
    if qa.get("ok") is not True or qa.get("hard_failures"):
        raise ValueError(f"{pet_id} 尚未通过验收")
    if "atlasSha256" in qa and qa["atlasSha256"] != digest(files["spritesheet.webp"]):
        raise ValueError(f"{pet_id} 的图集在验收后发生了变化")
    files["README.md"] = f"""# {pet["displayName"]}

{pet["description"]}

解压后，把整个 `{pet_id}` 文件夹放进 Codex 的宠物目录，保留目录名和内部文件名。

- macOS 与 Linux 默认目录为 `~/.codex/pets/`
- Windows 默认目录为 `%USERPROFILE%\\.codex\\pets\\`
- 如设置了 CODEX_HOME，请使用该目录下的 `pets` 文件夹。

重启 Codex，在设置的宠物列表中选择「{pet["displayName"]}」。如果已存在同名目录，先备份再替换。
这个包包含九组动作和十六向注视。小牛待机时会抖耳朵。把鼠标悬停在桌宠上，试试歪头扑屏。实际触发方式由客户端决定。

仅供个人、非商业 Codex 宠物使用。请保留并遵循随包的 LICENSE 和 SOURCE_ATTRIBUTION.md。
""".encode()
    files["SHA256SUMS"] = checksums(files)
    return {f"{pet_id}/{name}": data for name, data in files.items()}


def encoded(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def portable_page(root: Path, catalog: str, packs: str) -> bytes:
    """Inline the download data once, sharing its WebP bodies with the preview."""
    gallery = root / "gallery"
    page = (root / "index.html").read_text(encoding="utf-8")
    license_text = (root / "LICENSE").read_text(encoding="utf-8")
    page = page.replace("<html", f"<!--\n{license_text}-->\n<html", 1)
    css = (gallery / "styles.css").read_text(encoding="utf-8")
    css = css.replace(
        "pasture.webp",
        "data:image/webp;base64," + encoded((gallery / "pasture.webp").read_bytes()),
    )
    if "festival.webp" in css:
        css = css.replace(
            "festival.webp",
            "data:image/webp;base64,"
            + encoded((gallery / "festival.webp").read_bytes()),
        )
    brand = "data:image/svg+xml;base64," + encoded((gallery / "brand.svg").read_bytes())
    page = page.replace("gallery/brand.svg", brand)
    page = page.replace(
        '<link rel="stylesheet" href="gallery/styles.css">', f"<style>{css}</style>"
    )
    page = re.sub(r'  <script src="gallery/[a-z-]+\.js" defer></script>\n', "", page)
    page = re.sub(
        r"<noscript>.*?</noscript>",
        "<noscript>启用 JavaScript 即可离线预览和下载桌宠。</noscript>",
        page,
    )
    page = page.replace('href="downloads/niulai-all.zip"', 'href="#"')
    scripts = [
        catalog,
        packs,
        (gallery / "pack.js").read_text(encoding="utf-8"),
        "mountPortableGallery();",
        (gallery / "app.js").read_text(encoding="utf-8"),
    ]
    return page.replace(
        "</body>",
        "\n".join(f"<script>\n{js}\n</script>" for js in scripts) + "\n</body>",
    ).encode()


def build(root: Path = ROOT, *, portable: bool = False) -> dict[Path, bytes]:
    entries = json.loads((root / "gallery/collection.json").read_text(encoding="utf-8"))
    downloads, combined, dances, catalog, packs = {}, {}, {}, [], {}

    def add_edition(pet_id: str, target: dict[str, bytes]) -> dict:
        name = f"{pet_id}.zip"
        if (
            not SLUG.fullmatch(pet_id)
            or name in downloads
            or name in {"niulai-all.zip", "niulai-dance-all.zip", "niulai-gallery.zip"}
        ):
            raise ValueError(f"无效或重复的目录项 {pet_id}")
        source = root if pet_id == "niulai-plush-v2" else root / "pets" / pet_id
        files = package_files(source, pet_id)
        target.update(files)
        payload = archive(files)
        downloads[name] = payload
        packs[pet_id] = encoded(payload)
        sprite = files[f"{pet_id}/spritesheet.webp"]
        return {
            "id": pet_id,
            "atlas": (source / "spritesheet.webp").relative_to(root).as_posix(),
            "zip": f"downloads/{name}",
            "bytes": len(payload),
            "start": payload.index(sprite),
            "length": len(sprite),
        }

    for entry in entries:
        pet_id = entry["id"]
        if entry["action"] not in ACTIONS:
            raise ValueError(f"无效或重复的目录项 {pet_id}")
        if not all(
            isinstance(entry.get(k), str) and entry[k].strip()
            for k in ("name", "line", "accent")
        ):
            raise ValueError(f"{pet_id} 缺少图鉴信息")
        if "lines" in entry and (
            not isinstance(entry["lines"], dict)
            or any(
                key not in ACTIONS or not isinstance(line, str) or not line.strip()
                for key, line in entry["lines"].items()
            )
        ):
            raise ValueError(f"{pet_id} 的动作台词无效")
        if "coverFrame" in entry:
            frames = (6, 8, 8, 4, 5, 8, 6, 6, 6, 16)[ACTIONS.index(entry["action"])]
            if (
                type(entry["coverFrame"]) is not int
                or not 1 <= entry["coverFrame"] <= frames
            ):
                raise ValueError(f"{pet_id} 的封面帧超出招牌动作范围")
        pet = {**entry, **add_edition(pet_id, combined)}
        if "danceId" in entry:
            pet["dance"] = add_edition(entry["danceId"], dances)
        catalog.append(pet)
    if not catalog:
        raise ValueError("请至少添加一款已验收的宠物")
    downloads["niulai-all.zip"] = archive(combined)
    if dances:
        if not all("dance" in pet for pet in catalog):
            raise ValueError("请给图鉴中的每一只宠物配置舞蹈版")
        downloads["niulai-dance-all.zip"] = archive(dances)
    result = {}
    # A classic script also works when index.html is opened directly via file://.
    js = "// 由 scripts/build_gallery.py 生成，编辑 gallery/collection.json 后重新构建。\n"
    js += (
        "const pets = "
        + json.dumps(catalog, ensure_ascii=False, indent=2).replace("<", "\\u003c")
        + ";\n"
    )
    result[root / "gallery/catalog.js"] = js.encode()
    data = "// Auto-generated by scripts/build_gallery.py for file:// downloads.\n"
    data += "const localPacks = " + json.dumps(packs, indent=2) + ";\n"
    result[root / "gallery/pack-data.js"] = data.encode()
    # GitHub serves raw HTML as text. Bundle the single-file page so that the
    # extracted page works offline, with byte-identical install packs.
    page = portable_page(root, js, data)
    downloads["niulai-gallery.zip"] = archive({"niulai-gallery.html": page})
    downloads["SHA256SUMS"] = checksums(downloads)
    result.update(
        {root / "downloads" / name: payload for name, payload in downloads.items()}
    )
    if portable:
        result[root / "dist/niulai-gallery.html"] = page
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check", action="store_true", help="check outputs without writing"
    )
    parser.add_argument(
        "--portable",
        action="store_true",
        help="include the self-contained offline HTML page",
    )
    args = parser.parse_args()
    outputs = build(portable=args.portable)
    stale = []
    for path, data in outputs.items():
        if path.is_file() and path.read_bytes() == data:
            continue
        if args.check:
            stale.append(str(path.relative_to(ROOT)))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
    if stale:
        raise SystemExit("请重新构建 " + ", ".join(stale))
    count = sum(path.name.endswith("-v2.zip") for path in outputs)
    print(
        f"已校验 {count} 个独立安装包、合集及下载目录"
        + ("和离线版。" if args.portable else "。")
    )


if __name__ == "__main__":
    main()
