"""Check exact artifacts and the local-only install flow in a temporary folder."""

import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from scripts.build_gallery import ROOT, checksums, digest

try:
    from PIL import Image
    from scripts import install_encore
except ImportError:
    Image = None


class EncoreTest(unittest.TestCase):
    def test_native_dance_archive(self):
        folder = ROOT / "downloads/native"
        filename = "niulai-pets-33-v3.zip"
        data = (folder / filename).read_bytes()
        self.assertEqual(
            (folder / "SHA256SUMS").read_bytes(), checksums({filename: data})
        )
        versions = json.loads((ROOT / "pet-projects/encore.json").read_bytes())[
            "versions"
        ]
        expected = set()
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            self.assertIsNone(z.testzip())
            for item in versions.values():
                name = item["id"]
                parts = (
                    "pet.json",
                    "spritesheet.webp",
                    "LICENSE",
                    "SOURCE_ATTRIBUTION.md",
                    "README.md",
                )
                files = {part: z.read(f"{name}/{part}") for part in parts}
                expected.update(f"{name}/{part}" for part in (*parts, "SHA256SUMS"))
                self.assertEqual(z.read(f"{name}/SHA256SUMS"), checksums(files))
                manifest = json.loads(files["pet.json"])
                self.assertEqual(manifest["id"], name)
                self.assertEqual(manifest["spriteVersionNumber"], 3)
                self.assertEqual(manifest["frameCounts"], [4] * 9 + [8, 8] + [4] * 6)
                self.assertIn("33支舞", manifest["displayName"])
                self.assertLess(len(files["spritesheet.webp"]), 10_000_000)
                notes = files["README.md"].decode()
                self.assertIn("推山舞、Love Options", notes)
                order = notes.split("### 待机舞序\n\n", 1)[1].split("\n", 1)[0].split("、")
                self.assertEqual(len(order), 33)
                self.assertEqual(order[12:15], ["推山舞", "Love Options", "海草舞"])
                self.assertEqual(order[-1], "果妈摇")
                self.assertEqual(sum(dance.startswith("Love Options") for dance in order), 1)
                self.assertIn("BESTie", notes)
                self.assertIn("80 拍", notes)
                self.assertIn("左手探到右侧，分三拍往左收", notes)
                self.assertIn("[English](#english)", notes)
                self.assertIn("[简体中文](#简体中文)", notes)
                self.assertIn("## English\n", notes)
                self.assertIn("80-count", notes)
                self.assertIn("花瓣", notes)
                self.assertIn("petals", notes)
                self.assertIn("睁眼", notes)
                self.assertIn("stars", notes)
                if Image is not None:
                    with Image.open(io.BytesIO(files["spritesheet.webp"])) as sheet:
                        self.assertEqual(sheet.size, (1536, 3536))
                        self.assertEqual(sheet.n_frames, 1252)
                        self.assertTrue(sheet.is_animated)
            self.assertCountEqual(z.namelist(), expected)

    def test_complete_and_verified_archives(self):
        folder = ROOT / "downloads/encore"
        filename = "niulai-encore-all.zip"
        data = (folder / filename).read_bytes()
        self.assertEqual(
            (folder / "SHA256SUMS").read_bytes(), checksums({filename: data})
        )
        recipe = json.loads((ROOT / "pet-projects/encore.json").read_bytes())
        expected = set()
        self.assertEqual(len(recipe["versions"]), 7)
        with zipfile.ZipFile(folder / filename) as z:
            self.assertIsNone(z.testzip())
            for key, meta in recipe["versions"].items():
                name = meta["id"]
                self.assertEqual(name, f"niulai-{key}-encore-v2")
                self.assertEqual(meta["visualReview"], "pass")
                directory = ROOT / "pets" / name
                for part in (
                    "pet.json",
                    "spritesheet.webp",
                    "LICENSE",
                    "SOURCE_ATTRIBUTION.md",
                    "README.md",
                    "SHA256SUMS",
                ):
                    path = f"{name}/{part}"
                    expected.add(path)
                    self.assertEqual(z.read(path), (directory / part).read_bytes())
                manifest = json.loads((directory / "pet.json").read_bytes())
                self.assertEqual(manifest["id"], name)
                self.assertEqual(manifest["spriteVersionNumber"], 2)
                self.assertEqual(manifest["frameCounts"], [6, 8, 8, 4, 5, 8, 6, 6, 6])
                self.assertIn("科目三", manifest["displayName"])
                summary = json.loads(
                    (directory / "validation/qa-summary.json").read_bytes()
                )
                self.assertEqual(
                    summary["atlasSha256"], digest(z.read(f"{name}/spritesheet.webp"))
                )
                self.assertEqual(summary["changed_rows"], ["review"])
            self.assertEqual(sorted(z.namelist()), sorted(expected))

    @unittest.skipIf(Image is None, "需要 Pillow 读取无损图集")
    def test_only_the_six_review_frames_changed(self):
        recipe = json.loads((ROOT / "pet-projects/encore.json").read_bytes())
        for key, meta in recipe["versions"].items():
            with (
                self.subTest(pet=key),
                Image.open(
                    ROOT / "pets" / meta["sourceId"] / "spritesheet.webp"
                ) as source,
                Image.open(ROOT / "pets" / meta["id"] / "spritesheet.webp") as target,
                Image.open(ROOT / "pet-projects/encore" / (key + ".webp")) as strip,
            ):
                self.assertEqual(target.mode, "RGBA")
                self.assertEqual(target.size, (1536, 2288))
                self.assertEqual(digest(target.tobytes()), meta["rgbaSha256"])
                self.assertEqual(
                    target.crop((0, 1664, 1152, 1872)).tobytes(), strip.tobytes()
                )
                changes = []
                for row in range(11):
                    for col in range(8):
                        box = (192 * col, 208 * row, 192 * (col + 1), 208 * (row + 1))
                        cell = target.crop(box)
                        if source.crop(box).tobytes() != cell.tobytes():
                            changes.append((row, col))
                            self.assertTrue(cell.getbbox())
                self.assertEqual(changes, [(8, i) for i in range(6)])

    @unittest.skipIf(Image is None, "需要 Pillow 校验安装前的图集像素")
    def test_install_repeated_and_conflicts(self):
        data = install_encore.packages()
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / "pets"
            dest.mkdir()
            old = dest / "other"
            old.mkdir()
            (old / "pet.json").write_bytes(b"preserve")
            self.assertRaises(
                ValueError, install_encore.install, dest, data, verify_only=True
            )
            self.assertEqual(len(install_encore.install(dest, data)), 7)
            self.assertEqual(install_encore.install(dest, data), [])
            self.assertEqual(install_encore.install(dest, data, verify_only=True), [])
            part = dest / next(iter(data)) / "pet.json"
            part.write_bytes(b"user changes")
            self.assertRaises(ValueError, install_encore.install, dest, data)
            self.assertEqual(part.read_bytes(), b"user changes")
            self.assertEqual((old / "pet.json").read_bytes(), b"preserve")

    @unittest.skipIf(Image is None, "需要 Pillow 导入安装工具")
    def test_no_partial_install_after_failed_rename(self):
        sample = {f"niulai-{i}-encore-v2": {"part": b"test"} for i in range(3)}
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / "pets"
            dest.mkdir()
            rename = Path.rename

            def fail_second(src, target):
                if target.name == "niulai-1-encore-v2":
                    raise OSError("test interrupted")
                return rename(src, target)

            with patch.object(Path, "rename", fail_second):
                self.assertRaises(OSError, install_encore.install, dest, sample)
            self.assertEqual(list(dest.iterdir()), [])
            (dest / "niulai-1-encore-v2").symlink_to(Path(tmp))
            self.assertRaises(ValueError, install_encore.install, dest, sample)
            self.assertEqual(len(list(dest.iterdir())), 1)


if __name__ == "__main__":
    unittest.main()
