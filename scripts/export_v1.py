#!/usr/bin/env python3
"""Export the approved animation cells for readers with a fixed nine-row grid."""

from __future__ import annotations

import argparse
import io
import json
from pathlib import Path

from PIL import Image

if __package__:
    from .build_gallery import ANIMATION_FRAMES, ROOT, digest, package_files
else:
    from build_gallery import ANIMATION_FRAMES, ROOT, digest, package_files


def animation_grid(data: bytes) -> Image.Image:
    with Image.open(io.BytesIO(data)) as source:
        if source.size != (1536, 2288) or source.mode != "RGBA" or source.is_animated:
            raise ValueError("需要一张带透明通道的静态 v2 图集")
        # V2 also stores a neutral pose at (6, 0). Copy occupied v1 cells
        # verbatim, without resampling, masking or adding that extra pose.
        target = Image.new("RGBA", (1536, 1872))
        for row, count in enumerate(ANIMATION_FRAMES):
            box = (0, row * 208, count * 192, (row + 1) * 208)
            target.paste(source.crop(box), box)
        return target


def export(root: Path = ROOT, *, check: bool = False) -> None:
    folder = root / "gallery/v1"
    if not check:
        folder.mkdir(parents=True, exist_ok=True)
    provenance = {}
    entries = json.loads((root / "gallery/collection.json").read_bytes())
    for item in entries:
        for key in ("id", "danceId"):
            pet = item[key]
            src = package_files(root / "pets" / pet, pet)[f"{pet}/spritesheet.webp"]
            path = folder / (pet.removesuffix("-v2") + "-v1.webp")
            expected = animation_grid(src)
            if check:
                data = path.read_bytes()
            else:
                buffer = io.BytesIO()
                expected.save(buffer, "WEBP", lossless=True, exact=True, method=4)
                data = buffer.getvalue()
            with Image.open(io.BytesIO(data)) as saved:
                if (
                    saved.format != "WEBP"
                    or saved.mode != "RGBA"
                    or saved.size != expected.size
                    or saved.is_animated
                    or saved.tobytes() != expected.tobytes()
                    or len(data) > 20 * 1024**2
                ):
                    raise ValueError(f"{pet} 的兼容版与 57 帧原图不一致")
            if not check:
                path.write_bytes(data)
            provenance[pet] = {"v2": digest(src), "v1": digest(data)}
            print(path.name, len(data), flush=True)
    record = folder / "sources.json"
    if check:
        if json.loads(record.read_bytes()) != provenance:
            raise ValueError("兼容图集来源记录已过期")
    else:
        record.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="compare decoded cells")
    export(check=parser.parse_args().check)
