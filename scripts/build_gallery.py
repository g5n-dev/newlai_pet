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

if __package__:
    from .client_guides import client_guides
else:
    from client_guides import client_guides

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
ANIMATION_FRAMES = (6, 8, 8, 4, 5, 8, 6, 6, 6)


def client_manifest(pet: dict) -> dict:
    """Keep the Codex fields and describe the grid to third-party readers."""
    rows = 11 if pet.get("spriteVersionNumber") == 2 else 9
    return {
        **pet,
        "name": pet["displayName"],
        # DoubaoPet defaults to 9 rows when only the Codex version is present.
        "columns": 8,
        "rows": rows,
        "frame": {"width": 192, "height": 208, "columns": 8, "rows": rows},
        "frameCounts": list(ANIMATION_FRAMES),
    }


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def checksums(files: dict[str, bytes]) -> bytes:
    return "".join(
        f"{digest(files[name])}  {name}\n" for name in sorted(files)
    ).encode()


def archive(files: dict[str, bytes], *, compress=False) -> bytes:
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as zf:
        for name, data in sorted(files.items()):
            # Use a fixed timestamp and permissions on every build.
            entry = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            method = zipfile.ZIP_DEFLATED if compress else zipfile.ZIP_STORED
            zf.writestr(entry, data, compress_type=method)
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

## 其他 Pet 系统

- ChatGPT 桌面端开启 Work Pets 后，附上本目录里的原始 `spritesheet.webp` 文件，请 Pets 校验 v2 图集，再预览动作。请勿将图片转为截图。
- 已启用 dsh-pet 的 DeepSeek Harness 可按插件说明导入此目录。Claude Code 的 claude-pet 和豆包电脑版的 DoubaoPet 使用各自的宠物目录。这些均为社区项目。
- 完整说明和逐只安装提示词见 https://github.com/g5n-dev/newlai_pet#客户端与提示词 。请先确认目标客户端支持该格式且你有相应使用授权。

仅供个人、非商业 Codex 宠物使用。请保留并遵循随包的 LICENSE 和 SOURCE_ATTRIBUTION.md。
""".encode()
    files["SHA256SUMS"] = checksums(files)
    return {f"{pet_id}/{name}": data for name, data in files.items()}


def encoded(data: bytes) -> str:
    return base64.b64encode(data).decode("ascii")


def stage_assets(root: Path) -> tuple[str, str]:
    gallery = root / "gallery"
    backdrop = "data:image/webp;base64," + encoded((gallery / "festival.webp").read_bytes())
    style = (gallery / "live.css").read_text(encoding="utf-8").replace("festival.webp", backdrop)
    entries = json.loads((gallery / "collection.json").read_bytes())
    photos = [
        "data:image/png;base64," + encoded(
            (root / "pets" / e["danceId"] / "assets/preview.png").read_bytes()
        )
        for e in entries
    ]
    script = (gallery / "live.js").read_text(encoding="utf-8")
    return style, "const stagePhotos = " + json.dumps(photos) + ";\n" + script


def stage_page(root: Path) -> bytes:
    """Lightweight self-contained player. No ZIPs or network dependencies."""
    style, script = stage_assets(root)
    license_text = (root / "LICENSE").read_text(encoding="utf-8")
    return f"""<!doctype html>
<!--
{license_text}-->
<html lang="zh-CN" class="nl-view">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#171329">
<title>牛来舞厅 · 33 支舞</title>
<style>{style}</style>
</head>
<body>
<div id="live"></div>
<script>
{script}
</script>
<script>
const room=Niulai.mount(document.querySelector("#live"), {{portraits:stagePhotos}});
room.show(location.hash || "#live/bw-cool/kemu3");
window.addEventListener("hashchange",()=>room.route(location.hash));
</script>
</body>
</html>
""".encode()


def portable_page(
    root: Path, catalog: str, packs: str, clients: str, compat: str
) -> bytes:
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
    live_style, live_script = stage_assets(root)
    page = page.replace(
        '<link rel="stylesheet" href="gallery/live.css">', f"<style>{live_style}</style>"
    )
    encore = root / "downloads/encore"
    extra = {"niulai-encore-all.zip": (encore / "niulai-encore-all.zip").read_bytes()}
    if checksums(extra) != (encore / "SHA256SUMS").read_bytes():
        raise ValueError("科目三组合包未通过校验")
    encore_zip = extra["niulai-encore-all.zip"]
    offsets = []
    for entry in json.loads((gallery / "collection.json").read_bytes()):
        pet_id = entry["danceId"].removesuffix("-dance-v2") + "-encore-v2"
        body = package_files(root / "pets" / pet_id, pet_id)[f"{pet_id}/spritesheet.webp"]
        offsets.append((encore_zip.index(body), len(body)))
    page = re.sub(r'  <script src="gallery/[a-z-]+\.js" defer></script>\n', "", page)
    page = re.sub(
        r"<noscript>.*?</noscript>",
        "<noscript>启用 JavaScript 即可离线预览和下载桌宠。</noscript>",
        page,
    )
    page = page.replace('href="downloads/niulai-all.zip"', 'href="#"')
    scripts = [
        catalog,
        clients,
        packs,
        compat,
        (gallery / "pack.js").read_text(encoding="utf-8"),
        "mountPortableGallery();",
        live_script,
        'const encoreData = "' + encoded(encore_zip) + '";',
        "const encoreOffsets = " + json.dumps(offsets) + ";",
        (gallery / "app.js").read_text(encoding="utf-8"),
    ]
    return page.replace(
        "</body>",
        "\n".join(f"<script>\n{js}\n</script>" for js in scripts) + "\n</body>",
    ).encode()


def build(root: Path = ROOT, *, portable: bool = False) -> dict[Path, bytes]:
    entries = json.loads((root / "gallery/collection.json").read_text(encoding="utf-8"))
    downloads, combined, dances, catalog, packs = {}, {}, {}, [], {}
    v1_packs = {}

    def add_compat(manifest: dict, original: dict, atlas_sha: str):
        pet_id = manifest["id"]
        legacy_id = pet_id.removesuffix("-v2") + "-v1"
        location = f"gallery/v1/{legacy_id}.webp"
        sprite = (root / location).read_bytes()
        sources = json.loads((root / "gallery/v1/sources.json").read_bytes())
        if sources.get(pet_id) != {"v2": atlas_sha, "v1": digest(sprite)}:
            raise ValueError(f"{pet_id} 需要重新导出 9 行图集")
        legacy = client_manifest(
            {
                **manifest,
                "id": legacy_id,
                "displayName": manifest["displayName"] + " · 9 行",
                "spriteVersionNumber": 1,
            }
        )
        files = {
            name: original[f"{pet_id}/{name}"]
            for name in ("LICENSE", "SOURCE_ATTRIBUTION.md")
        }
        files["pet.json"] = (
            json.dumps(legacy, ensure_ascii=False, indent=2) + "\n"
        ).encode()
        files["spritesheet.webp"] = sprite
        files["README.md"] = f"""# {legacy["displayName"]}

这是 1536 × 1872 的 8 列 9 行透明图集，含 57 帧动作。此版没有十六向注视。

- 在 ChatGPT 网页版的「设置 → 个性化 → 宠物」中上传本目录的 spritesheet.webp 原文件。
- 已配置 Agent Pets 的用户可把本目录放到 ~/.codex/pets/，再在 Agent Pets 中选择 {legacy_id}。已有同款时请先检查，避免同时安装 9 行和 11 行版本。

请保留并遵循随包的 LICENSE 和 SOURCE_ATTRIBUTION.md。格式兼容不改变授权范围。
""".encode()
        files["SHA256SUMS"] = checksums(files)
        payload = archive({f"{legacy_id}/{name}": data for name, data in files.items()})
        name = f"{legacy_id}.zip"
        downloads[name] = payload
        v1_packs[legacy_id] = encoded(payload)
        return {
            "id": legacy_id,
            "atlas": location,
            "atlasSha256": digest(sprite),
            "zip": f"downloads/{name}",
            "zipSha256": digest(payload),
            "bytes": len(payload),
            "start": payload.index(sprite),
            "length": len(sprite),
        }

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
        manifest = json.loads(files[f"{pet_id}/pet.json"])
        if manifest != client_manifest(manifest):
            raise ValueError(f"{pet_id} 缺少客户端需要的名称、帧数或网格尺寸")
        target.update(files)
        payload = archive(files)
        downloads[name] = payload
        packs[pet_id] = encoded(payload)
        sprite = files[f"{pet_id}/spritesheet.webp"]
        return {
            "id": pet_id,
            "title": manifest["displayName"],
            "atlas": (source / "spritesheet.webp").relative_to(root).as_posix(),
            "atlasSha256": digest(sprite),
            "zip": f"downloads/{name}",
            "zipSha256": digest(payload),
            "bytes": len(payload),
            "start": payload.index(sprite),
            "length": len(sprite),
            "compat": add_compat(manifest, files, digest(sprite)),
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
    compat = "const legacyPacks = " + json.dumps(v1_packs, indent=2) + ";\n"
    result[root / "gallery/compat-data.js"] = compat.encode()
    clients, guides = client_guides(root, catalog)
    result[root / "gallery/clients.js"] = clients.encode()
    result.update(guides)
    # GitHub serves raw HTML as text. Bundle the single-file page so that the
    # extracted page works offline, with byte-identical install packs.
    page = portable_page(root, js, data, clients, compat)
    downloads["niulai-gallery.zip"] = archive(
        {"niulai-gallery.html": page}, compress=True
    )
    stage = stage_page(root)
    downloads["niulai-stage.zip"] = archive({"niulai-stage.html": stage}, compress=True)
    downloads["SHA256SUMS"] = checksums(downloads)
    result.update(
        {root / "downloads" / name: payload for name, payload in downloads.items()}
    )
    if portable:
        result[root / "dist/niulai-gallery.html"] = page
        result[root / "dist/niulai-stage.html"] = stage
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
        f"已校验 {count} 个 v2 安装包及其 9 行兼容包、合集、提示词、下载目录"
        + ("和离线版。" if args.portable else "。")
    )


if __name__ == "__main__":
    main()
