#!/usr/bin/env python3
"""Export the seven verified Pets builds without reading any user profiles."""

import argparse
from pathlib import Path

if __package__:
    from .build_gallery import archive, checksums
    from .install_native_dances import BUILD, DANCES, IDS, ROOT, make, pid
else:
    from build_gallery import archive, checksums
    from install_native_dances import BUILD, DANCES, IDS, ROOT, make, pid

OUTPUT = ROOT / "downloads" / "native"
FILENAME = f"niulai-pets-{DANCES}-v3.zip"


def build(verified: Path) -> dict[str, bytes]:
    files = {
        f"{pid(key)}/{name}": data
        for key in IDS
        for name, data in make(key, verified).items()
    }
    package = {FILENAME: archive(files)}
    return {**package, "SHA256SUMS": checksums(package)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verified", type=Path, default=BUILD / "verified")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    results = build(args.verified)
    if not args.check:
        OUTPUT.mkdir(exist_ok=True, parents=True)
    for name, data in results.items():
        target = OUTPUT / name
        if target.is_file() and target.read_bytes() == data:
            continue
        if args.check:
            raise SystemExit(f"需要重新打包 {target.name}")
        target.write_bytes(data)
    print(f"已核对 {FILENAME}，共 {len(IDS)} 只，每只 {DANCES} 支舞。")
