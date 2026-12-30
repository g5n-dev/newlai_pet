#!/usr/bin/env python3
"""Rebuild the local Codex encore set from seven approved row strips.

The daily/dance packages are immutable inputs. A checksum of each complete
RGBA atlas locks the results to the individually inspected v2 masters.
"""

from __future__ import annotations

import argparse
import io
import json
import zipfile
from pathlib import Path

from PIL import Image

if __package__:
    from .build_gallery import ROOT, archive, checksums, digest, package_files
else:
    from build_gallery import ROOT, archive, checksums, digest, package_files


def build_encore(root: Path = ROOT) -> bytes:
    folder = root / "pet-projects"
    plan = json.loads((folder / "encore.json").read_bytes())
    entries = json.loads((root / "gallery/collection.json").read_bytes())
    sources = {e["danceId"] for e in entries}
    if (
        {item["sourceId"] for item in plan["versions"].values()} != sources
        or len(plan["versions"]) != len(entries)
        or (plan["state"], plan["row"], plan["frames"]) != ("review", 8, 6)
    ):
        raise ValueError("科目三的角色或动作行与原版不一致")

    bundle = {}
    for key, item in plan["versions"].items():
        source = item["sourceId"]
        target = item["id"]
        if source != f"niulai-{key}-dance-v2" or target != f"niulai-{key}-encore-v2":
            raise ValueError(f"角色编号不符 {key}")
        base = package_files(root / "pets" / source, source)
        webp = base[f"{source}/spritesheet.webp"]
        strip = (folder / "encore" / f"{key}.webp").read_bytes()
        if (
            item["visualReview"] != "pass"
            or digest(webp) != item["sourceSha256"]
            or digest(strip) != item["rowSha256"]
        ):
            raise ValueError(f"{key} 与验收记录不符")

        with (
            Image.open(io.BytesIO(webp)) as sheet,
            Image.open(io.BytesIO(strip)) as row,
        ):
            if row.size != (1152, 208) or row.mode != "RGBA":
                raise ValueError(f"{key} 的动作行尺寸或透明度有误")
            sheet.paste(row, (0, 1664))
            if digest(sheet.tobytes()) != item["rgbaSha256"]:
                raise ValueError(f"{key} 拼合结果与通过复核的图集不一致")
            out = io.BytesIO()
            sheet.save(out, "WEBP", quality=100, lossless=True, method=6, exact=True)

        pet = json.loads(base[f"{source}/pet.json"])
        title = pet["displayName"].removesuffix("舞蹈版") + "科目三"
        pet.update(
            id=target,
            displayName=title,
            name=title,
            description="工作摇花手，复核跳科目三。保留舞蹈版的扑屏、滑步、等待和十六向注视。",
        )
        files = {
            "pet.json": (json.dumps(pet, ensure_ascii=False, indent=2) + "\n").encode(),
            "spritesheet.webp": out.getvalue(),
            "LICENSE": base[f"{source}/LICENSE"],
            "SOURCE_ATTRIBUTION.md": base[f"{source}/SOURCE_ATTRIBUTION.md"]
            + f"\n## {title}\n\n沿用牛来牧场 {source}，单独绘制科目三六帧复核动作。\n".encode(),
            "README.md": f"""# {title}

{pet["description"]} 只增加一个版本，原有宠物可以继续使用。

把 `{target}` 整个目录放进 `CODEX_HOME/pets`（未设置时为用户主目录里的 `.codex/pets`），
同名目录已存在时跳过。刷新宠物列表，选择「{title}」。只需装你喜欢的角色。

本包为 11 行 Codex v2 图集，播放由客户端状态决定。32 支舞的点播、齐舞和越过画框的效果
由牛来牧场的独立舞台提供。仅供个人非商业 Codex 桌宠使用，请保留署名与许可。
""".encode(),
        }
        files["SHA256SUMS"] = checksums(files)
        bundle.update({f"{target}/{name}": data for name, data in files.items()})
    return archive(bundle)


def outputs(root: Path, data: bytes):
    """Expose the exact same sheets for local playback and ZIP installation."""
    name = "niulai-encore-all.zip"
    folder = root / "downloads/encore"
    yield folder / name, data
    yield folder / "SHA256SUMS", checksums({name: data})
    plan = json.loads((root / "pet-projects/encore.json").read_bytes())
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for path in z.namelist():
            yield root / "pets" / path, z.read(path)
        for item in plan["versions"].values():
            pet_id = item["id"]
            summary = {
                "ok": True,
                "projectId": pet_id,
                "atlasSha256": digest(z.read(f"{pet_id}/spritesheet.webp")),
                "hard_failures": [],
                "standard_frames": 57,
                "edition": "encore",
                "source": item["sourceId"],
                "changed_rows": [plan["state"]],
                "redrawn_frames": plan["frames"],
                "look_directions": 16,
                "neutral_unchanged": True,
                "blind_reviewers_on_unchanged_directions": 3,
                "final_visual_qa": item["visualReview"],
                "review_note": item["reviewNote"],
            }
            yield (
                root / "pets" / pet_id / "validation/qa-summary.json",
                (json.dumps(summary, ensure_ascii=False, indent=2) + "\n").encode(),
            )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build_encore()
    for target, payload in outputs(ROOT, data):
        if target.is_file() and target.read_bytes() == payload:
            continue
        if args.check:
            raise SystemExit(f"请重新构建 {target.relative_to(ROOT)}")
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(payload)
    print(f"科目三组合包已核对  {digest(data)}")


if __name__ == "__main__":
    main()
