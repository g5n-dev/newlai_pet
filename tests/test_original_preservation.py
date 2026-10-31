"""Regression tests for the original artwork, independent variant, and safe restore."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from PIL import Image
from tools import build_gentle_pet as builder
from tools import install_pet as installer


class ArtworkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.tmp.name)
        cls.report = builder.build(cls.root / "build")
        cls.original = Image.open(builder.SOURCE / "spritesheet.webp").convert("RGBA")
        cls.modified = Image.open(cls.root / "build/niulai-gentle/pet/spritesheet.webp").convert("RGBA")

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_original_hashes_unchanged(self):
        builder.verify_source()

    def test_restore_payload_is_byte_exact(self):
        for name in builder.PINNED:
            self.assertEqual((builder.SOURCE / name).read_bytes(),
                             (self.root / "build/niulai-original/pet" / name).read_bytes())

    def test_all_other_83_cells_are_pixel_identical(self):
        for row in range(11):
            for col in range(8):
                if row == 4 and col < 5:
                    continue
                self.assertEqual(builder.frame(self.original, row, col).tobytes(),
                                 builder.frame(self.modified, row, col).tobytes(), (row, col))

    def test_hover_is_original_wave_frames_in_order(self):
        for col, origin in enumerate((0, 1, 2, 3, 0)):
            self.assertEqual(builder.frame(self.modified, 4, col).tobytes(),
                             builder.frame(self.original, 3, origin).tobytes())

    def test_variant_has_separate_id(self):
        manifest, pet = installer.verify_package(self.root / "build/niulai-gentle")
        self.assertEqual(pet["id"], "niulai-original-plus-v2")
        self.assertEqual(pet["spriteVersionNumber"], 2)

    def test_zip_checksums_and_executable_launcher(self):
        for variant in ("original", "gentle"):
            with ZipFile(self.root / f"build/niulai-{variant}.zip") as archive:
                commands = [i for i in archive.infolist() if i.filename.endswith(".command")]
                self.assertEqual(len(commands), 1)
                self.assertEqual((commands[0].external_attr >> 16) & 0o777, 0o755)
                with tempfile.TemporaryDirectory() as destination:
                    archive.extractall(destination)
                    installer.verify_package(Path(destination) / f"niulai-{variant}")

    def test_no_claim_of_new_events_or_runtime_test(self):
        self.assertFalse(self.report["host_events_added"])
        self.assertFalse(self.report["global_mouse_tracking_added"])
        self.assertFalse(self.report["desktop_runtime_tested"])


class InstallerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.package = self.root / "package"
        (self.package / "pet").mkdir(parents=True)
        for name in installer.FILES:
            (self.package / "pet" / name).write_text("fixture", encoding="utf-8")
        pet = {"id": "niulai-interactive-v2", "spriteVersionNumber": 2,
               "spritesheetPath": "spritesheet.webp"}
        (self.package / "pet/pet.json").write_text(json.dumps(pet), encoding="utf-8")
        manifest = {"id": pet["id"], "files": {n: installer.digest(self.package / "pet" / n)
                                               for n in installer.FILES}}
        (self.package / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
        self.pets = self.root / "codex/pets"
        self.dest = self.pets / pet["id"]

    def tearDown(self):
        self.tmp.cleanup()

    def seed_existing(self):
        self.dest.mkdir(parents=True)
        (self.dest / "spritesheet.webp").write_text("old-version")
        (self.dest / "personal-note.txt").write_text("keep in backup")

    def test_install_backs_up_entire_old_pet_and_preserves_other_settings(self):
        self.seed_existing()
        (self.pets / "other-pet").mkdir()
        config = self.pets.parent / "config.toml"
        config.write_text("unchanged")
        result = installer.install(self.package, self.pets)
        backup = Path(result["backup"])
        self.assertEqual((backup / "spritesheet.webp").read_text(), "old-version")
        self.assertEqual((backup / "personal-note.txt").read_text(), "keep in backup")
        self.assertEqual(config.read_text(), "unchanged")
        self.assertTrue((self.pets / "other-pet").is_dir())
        self.assertFalse(result["selection_changed"])
        self.assertEqual((self.dest / "spritesheet.webp").read_text(), "fixture")

    def test_corruption_aborts_before_touching_destination(self):
        self.seed_existing()
        (self.package / "pet/spritesheet.webp").write_text("corrupt")
        with self.assertRaises(ValueError):
            installer.install(self.package, self.pets)
        self.assertEqual((self.dest / "spritesheet.webp").read_text(), "old-version")
        self.assertFalse((self.pets.parent / "pet-backups").exists())

    def test_dry_run_writes_nothing(self):
        installer.install(self.package, self.pets, dry_run=True)
        self.assertFalse(self.pets.exists())

    def test_path_traversal_manifest_is_rejected(self):
        manifest = json.loads((self.package / "manifest.json").read_text())
        manifest["files"]["../config.toml"] = "invalid"
        (self.package / "manifest.json").write_text(json.dumps(manifest))
        with self.assertRaises(ValueError):
            installer.install(self.package, self.pets)
        self.assertFalse(self.pets.exists())

    def test_symlink_destination_is_rejected(self):
        self.pets.mkdir(parents=True)
        victim = self.root / "victim"
        victim.mkdir()
        self.dest.symlink_to(victim, target_is_directory=True)
        with self.assertRaises(ValueError):
            installer.install(self.package, self.pets)
        self.assertTrue(self.dest.is_symlink())

    def test_existing_lock_is_not_removed(self):
        self.pets.mkdir(parents=True)
        lock = self.pets / ".niulai-install.lock"
        lock.write_text("other-process")
        with self.assertRaises(FileExistsError):
            installer.install(self.package, self.pets)
        self.assertEqual(lock.read_text(), "other-process")

    def test_failed_activation_restores_previous_directory(self):
        self.seed_existing()
        replace = os.replace

        def failing_replace(src, dst):
            if Path(src).name.startswith(".niulai-stage-"):
                raise OSError("simulated activation failure")
            return replace(src, dst)

        with patch.object(installer.os, "replace", side_effect=failing_replace):
            with self.assertRaises(OSError):
                installer.install(self.package, self.pets)
        self.assertEqual((self.dest / "spritesheet.webp").read_text(), "old-version")
        self.assertEqual((self.dest / "personal-note.txt").read_text(), "keep in backup")
        self.assertFalse((self.pets / ".niulai-install.lock").exists())
        self.assertFalse(list(self.pets.glob(".niulai-stage-*")))

    def test_repeated_install_keeps_separate_backups(self):
        self.seed_existing()
        first = installer.install(self.package, self.pets)
        second = installer.install(self.package, self.pets)
        self.assertNotEqual(first["backup"], second["backup"])
        self.assertTrue(Path(first["backup"]).exists())
        self.assertTrue(Path(second["backup"]).exists())


if __name__ == "__main__":
    unittest.main()
