"""Check the public files independently of the private pet generation runs."""

import base64
import json
import re
import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path

from scripts import build_gallery as builder

try:
    from PIL import Image
except ImportError:
    Image = None


ROOT = builder.ROOT
ENTRIES = json.loads((ROOT / "gallery/collection.json").read_text(encoding="utf-8"))
FILES = {
    "pet.json",
    "spritesheet.webp",
    "README.md",
    "LICENSE",
    "SOURCE_ATTRIBUTION.md",
    "SHA256SUMS",
}


VARIANTS = (
    ("id", "日常版", "niulai-all.zip"),
    ("danceId", "舞蹈版", "niulai-dance-all.zip"),
)
ALL_IDS = [e[k] for e in ENTRIES for k, _, _ in VARIANTS]


def source(pet_id):
    return ROOT if pet_id == "niulai-plush-v2" else ROOT / "pets" / pet_id


def pixels(image):
    if hasattr(image, "get_flattened_data"):
        return image.get_flattened_data()
    return image.getdata()


def js_data(filename):
    data = (ROOT / "gallery" / filename).read_text(encoding="utf-8")
    return json.loads(data.split(" = ", 1)[1].strip().removesuffix(";"))


class GalleryTest(unittest.TestCase):
    def test_public_documentation_and_motion_plan(self):
        homepage = (ROOT / "README.md").read_text(encoding="utf-8")
        for pet_id in ALL_IDS:
            self.assertIn(f"downloads/{pet_id}.zip?raw=true", homepage)
        for folder in [
            ROOT,
            ROOT / "pet-projects",
            *(source(name) for name in ALL_IDS),
        ]:
            page = (folder / "README.md").read_text(encoding="utf-8")
            for ref in re.findall(r'(?:\]\(|(?:src|href)=")([^"\s)]+)', page):
                if ref.startswith(("https://", "#")):
                    continue
                relative = ref.split("?", 1)[0].split("#", 1)[0]
                path = (folder / relative).resolve()
                self.assertTrue(path.is_relative_to(ROOT) and path.exists(), ref)
        plan = json.loads((ROOT / "pet-projects/dance.json").read_bytes())
        self.assertEqual(
            set(plan["identity"]),
            {
                e["sourceId"].removeprefix("niulai-").removesuffix("-v2")
                for e in ENTRIES
            },
        )
        counts = dict(zip(builder.ACTIONS, (6, 8, 8, 4, 5, 8, 6, 6, 6)))
        self.assertCountEqual(counts, plan["actions"])
        for name, item in plan["actions"].items():
            self.assertEqual(item["frames"], counts[name])
            self.assertEqual(len(item["beats"]), counts[name])
        for entry in ENTRIES:
            if not entry.get("waitingName"):
                continue
            item = plan["special"][entry["sourceId"][7:-3]]
            for label, event in [
                ("waitingName", item),
                ("jumpName", item.get("hover")),
            ]:
                if label in entry:
                    self.assertEqual(event["title"], entry[label])
                    self.assertEqual(len(event["beats"]), counts[event["state"]])

    def test_repeatable_build(self):
        outputs = builder.build()
        for path, data in outputs.items():
            self.assertTrue(path.is_file(), path.name)
            self.assertEqual(
                builder.digest(data), builder.digest(path.read_bytes()), path.name
            )

    def test_individual_and_combined_archives(self):
        self.assertEqual(len(ENTRIES), 7)
        self.assertEqual(len(set(ALL_IDS)), 14)
        self.assertEqual(len({e["sourceId"] for e in ENTRIES}), len(ENTRIES))
        for key, title, zipname in VARIANTS:
            self.assert_archive(key, title, zipname)

    def assert_archive(self, key, title, zipname):
        expected = set()
        with zipfile.ZipFile(ROOT / "downloads" / zipname) as complete:
            self.assertIsNone(complete.testzip())
            for entry in ENTRIES:
                pet_id = entry[key]
                paths = {f"{pet_id}/{f}" for f in FILES}
                expected.update(paths)
                with (
                    self.subTest(pet=pet_id),
                    zipfile.ZipFile(ROOT / "downloads" / (pet_id + ".zip")) as single,
                ):
                    self.assertIsNone(single.testzip())
                    self.assertCountEqual(paths, single.namelist())
                    data = {}
                    for name in FILES:
                        path = f"{pet_id}/{name}"
                        content = single.read(path)
                        self.assertEqual(
                            builder.digest(content), builder.digest(complete.read(path))
                        )
                        if name != "SHA256SUMS":
                            data[name] = content
                        if name != "spritesheet.webp":
                            text = content.decode()
                            for private in (
                                "/Users/",
                                ".pet-runs/",
                                "generated_images/",
                                "file://",
                            ):
                                self.assertNotIn(private, text)
                    self.assertEqual(
                        single.read(f"{pet_id}/SHA256SUMS"), builder.checksums(data)
                    )
                    manifest = json.loads(data["pet.json"])
                    self.assertEqual(manifest["id"], pet_id)
                    self.assertEqual(
                        manifest["displayName"], "牛来·" + entry["name"] + " · " + title
                    )
                    self.assertEqual(manifest["spriteVersionNumber"], 2)
                    self.assertEqual(manifest["spritesheetPath"], "spritesheet.webp")
                    self.assertIn("sadlywo", data["SOURCE_ATTRIBUTION.md"].decode())
            self.assertCountEqual(expected, complete.namelist())

    def test_offline_data_matches_real_packages(self):
        packs = js_data("pack-data.js")
        catalog = js_data("catalog.js")
        versions = [v for p in catalog for v in (p, p["dance"])]
        self.assertEqual(list(packs), [v["id"] for v in versions])
        for pet in versions:
            data = base64.b64decode(packs[pet["id"]], validate=True)
            self.assertEqual(len(data), pet["bytes"])
            self.assertEqual(
                builder.digest(data), builder.digest((ROOT / pet["zip"]).read_bytes())
            )
            sprite = data[pet["start"] : pet["start"] + pet["length"]]
            self.assertEqual(
                builder.digest(sprite),
                builder.digest((ROOT / pet["atlas"]).read_bytes()),
            )

    def test_portable_download_and_checksums(self):
        output = ROOT / "downloads"
        manifest = {}
        for line in (output / "SHA256SUMS").read_text().splitlines():
            digest, name = line.split(maxsplit=1)
            self.assertEqual(digest, builder.digest((output / name).read_bytes()))
            manifest[name] = digest
        expected = (
            {p + ".zip" for p in ALL_IDS}
            | {v[-1] for v in VARIANTS}
            | {"niulai-gallery.zip"}
        )
        self.assertSetEqual(set(manifest), expected)
        self.assertSetEqual({p.name for p in output.glob("*.zip")}, expected)
        with zipfile.ZipFile(output / "niulai-gallery.zip") as z:
            self.assertEqual(z.namelist(), ["niulai-gallery.html"])
            page = z.read("niulai-gallery.html")
            self.assertNotIn(b"<script src=", page)
            self.assertNotIn(b"file:///", page)
            self.assertNotIn(b"/Users/", page)
            self.assertIn(b"mountPortableGallery();", page)
            self.assertNotIn(b"stageArchive", page)
            for pet_id in ALL_IDS:
                self.assertIn(pet_id.encode(), page)

    def test_rejected_manifests_and_changes(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            origin = source(ENTRIES[0]["id"])
            for name in (
                *builder.PACKAGE_FILES,
                "SHA256SUMS",
                "validation/qa-summary.json",
            ):
                dest = directory / name
                dest.parent.mkdir(exist_ok=True)
                shutil.copyfile(origin / name, dest)
            with self.assertRaises(ValueError):
                builder.package_files(directory, "different-id")
            (directory / "validation/qa-summary.json").write_text('{"ok": false}')
            with self.assertRaisesRegex(ValueError, "尚未通过验收"):
                builder.package_files(directory, ENTRIES[0]["id"])
            (directory / "spritesheet.webp").write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "与验收文件不符"):
                builder.package_files(directory, ENTRIES[0]["id"])

    def test_no_ambiguous_or_unsafe_names(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            (directory / "gallery").mkdir()
            for pet_id in ("../other", "/outside", "UPPER", "niulai-all", "two pets"):
                (directory / "gallery/collection.json").write_text(
                    json.dumps([{**ENTRIES[0], "id": pet_id}])
                )
                with self.assertRaisesRegex(ValueError, "无效或重复"):
                    builder.build(directory)

    def test_new_variants(self):
        for pet_id in ALL_IDS:
            with self.subTest(pet=pet_id):
                validation = source(pet_id) / "validation"
                qa = json.loads((validation / "qa-summary.json").read_bytes())
                self.assertEqual(qa["projectId"], pet_id)
                self.assertTrue(qa["ok"])
                self.assertEqual(qa["final_visual_qa"], "pass")
                self.assertTrue(qa["publicReleaseApproved"])
                self.assertEqual(qa["standard_frames"], 57)
                self.assertEqual(qa["blind_reviewers"], 3)
                self.assertEqual(qa["actions"]["idle"], "ears")
                self.assertEqual(
                    qa["actions"]["jumping"], "burst" if "bw-cool" in pet_id else "tilt"
                )
                if "bw-blank" in pet_id:
                    self.assertEqual(qa["actions"]["waiting"], "spin")
                if "bw-cool" in pet_id:
                    self.assertEqual(qa["actions"]["waiting"], "gesture")
                if "dance" in pet_id:
                    self.assertEqual(qa["redrawn_frames"], 57)
                    self.assertEqual(qa["actions"]["running"], "roll")
                    self.assertEqual(qa["actions"]["waving"], "scuba")
                    self.assertEqual(qa["actions"]["failed"], "stomp")
                else:
                    self.assertEqual(
                        qa["redrawn_frames"], 17 if "bw-" in pet_id else 11
                    )
                for line in (source(pet_id) / "SHA256SUMS").read_text().splitlines():
                    digest, name = line.split(maxsplit=1)
                    self.assertEqual(
                        digest,
                        builder.digest((source(pet_id) / name).read_bytes()),
                        name,
                    )
                blind = json.loads(
                    (validation / "direction-blind-validation.json").read_bytes()
                )
                self.assertTrue(blind["ok"])
                self.assertEqual(len(blind["pairs"]), 14)
                self.assertFalse(blind["unconfirmed"])
                directions = json.loads(
                    (validation / "direction-semantics.json").read_bytes()
                )["directions"]
                self.assertEqual(len(directions), 16)
                self.assertTrue(
                    all(d["verdict"] in ("pass", "warning") for d in directions)
                )
                report = json.loads((validation / "atlas.json").read_bytes())
                self.assertEqual(sum(c["used"] for c in report["cells"]), 57 + 16 + 1)
                self.assertEqual(report["transparent_rgb_residue_pixels"], 0)
                self.assertTrue(
                    all(not c["chroma_fringe_pixels"] for c in report["cells"])
                )

    @unittest.skipIf(Image is None, "Pillow is optional for the decoded frame checks")
    def test_every_motion_and_neutral_cell(self):
        counts = [6, 8, 8, 4, 5, 8, 6, 6, 6]
        for pet_id in ALL_IDS:
            folder = source(pet_id)
            with (
                self.subTest(pet=pet_id),
                Image.open(folder / "spritesheet.webp") as sprite,
            ):
                self.assertEqual(sprite.mode, "RGBA")
                self.assertEqual(sprite.size, (1536, 2288))
                alpha = sprite.getchannel("A")
                for y in range(11):
                    for x in range(8):
                        frame = alpha.crop(
                            (192 * x, 208 * y, 192 * (x + 1), 208 * (y + 1))
                        )
                        used = y >= 9 or (y == 0 and x == 6) or x < counts[y]
                        self.assertEqual(frame.getbbox() is not None, used, (x, y))
                for name, frames in zip(builder.ACTIONS, counts):
                    with Image.open(folder / "previews" / (name + ".gif")) as gif:
                        self.assertEqual(gif.n_frames, frames, name)

    @unittest.skipIf(Image is None, "Pillow is optional for the decoded frame checks")
    def test_edition_pairs(self):
        def cell(sheet, x, y):
            return sheet.crop((x * 192, y * 208, x * 192 + 192, y * 208 + 208))

        for entry in ENTRIES:
            with (
                self.subTest(pet=entry["name"]),
                Image.open(source(entry["id"]) / "spritesheet.webp") as a,
                Image.open(source(entry["danceId"]) / "spritesheet.webp") as b,
            ):
                # Confirm the WebPs themselves contain the perspective and gaze.
                for row in [0, 4, 9, 10] + ([6] if entry.get("waitingName") else []):
                    for col in range(8):
                        self.assertEqual(
                            cell(a, col, row).tobytes(), cell(b, col, row).tobytes()
                        )
                for row in [1, 2, 3, 5, 7, 8]:
                    self.assertNotEqual(
                        cell(a, 0, row).tobytes(), cell(b, 0, row).tobytes()
                    )
                boxes = [cell(a, col, 4).getbbox() for col in range(5)]
                for x0, y0, x1, y1 in boxes[2:4]:
                    self.assertGreaterEqual(x1 - x0, 163)
                    self.assertGreater(x1 - x0, 1.35 * (boxes[0][2] - boxes[0][0]))
                    self.assertLess(y1 + 8, min(boxes[0][3], boxes[4][3]))
                self.assertGreaterEqual(
                    len({cell(a, c, 0).tobytes() for c in range(6)}), 5
                )

    @unittest.skipIf(Image is None, "Pillow is optional for the decoded frame checks")
    def test_heart_nose_and_hand_gestures(self):
        def pink(frame, box):
            return sum(
                r > 150 and r > g + 25 and g > 80 and b > 65 and r > b + 15 and a >= 180
                for r, g, b, a in pixels(frame.crop(box))
            )

        entry = next(p for p in ENTRIES if p["sourceId"] == "niulai-bw-cool-v2")
        for key, _, _ in VARIANTS:
            with (
                self.subTest(version=key),
                Image.open(source(entry[key]) / "spritesheet.webp") as sheet,
            ):
                for row, count in [(4, 5), (6, 6)]:
                    frames = [
                        sheet.crop((192 * i, row * 208, 192 * (i + 1), (row + 1) * 208))
                        for i in range(count)
                    ]
                    red = [
                        sum(
                            r > 130 and r > g * 2 and r > b * 1.5 and a >= 180
                            for r, g, b, a in pixels(frame)
                        )
                        for frame in frames
                    ]
                    self.assertLess(red[0], red[1])
                    self.assertLess(red[1], red[2])
                    self.assertLess(red[2], red[3])
                    self.assertGreater(red[3], red[4] + 1000)
                    self.assertLess(red[-1], 200)
                    if row != 6:
                        continue
                    # Keep both arms active even if a future strip has the right nose.
                    rest, point, cheeks, reach, hug, reset = frames
                    self.assertGreater(pink(rest, (48, 138, 144, 168)), 200)
                    self.assertGreater(pink(point, (115, 87, 145, 120)), 120)
                    for box in [(48, 87, 78, 120), (115, 87, 145, 120)]:
                        self.assertGreater(pink(cheeks, box), 55)
                    for box in [(0, 78, 45, 155), (145, 78, 192, 155)]:
                        self.assertGreater(pink(reach, box), 650)
                        self.assertLess(pink(reset, box), 40)
                    self.assertGreater(pink(hug, (60, 106, 135, 133)), 150)
                    self.assertGreater(pink(reset, (48, 138, 144, 168)), 120)


if __name__ == "__main__":
    unittest.main()
