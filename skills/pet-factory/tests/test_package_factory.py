from __future__ import annotations

import copy
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import tempfile
import unittest
import zipfile
from pathlib import Path


SKILL_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = SKILL_DIR.parents[1]
PACKAGE_SCRIPT = SKILL_DIR / "scripts" / "package_factory_run.py"
PREPARE_SCRIPT = SKILL_DIR / "scripts" / "prepare_factory_run.py"
NIULAI_PROJECT = REPO_ROOT / "pet-projects" / "niulai-interactive-v2" / "project.json"
NIULAI_MOTION = REPO_ROOT / "pet-projects" / "niulai-interactive-v2" / "motion-plan.json"
LEGACY_NIULAI_RUN = REPO_ROOT / ".pet-runs" / "niulai-interactive-v2"
HATCH_SKILL_DIR = Path.home() / ".codex" / "skills" / "hatch-pet"
BUNDLED_PYTHON = (
    Path.home()
    / ".cache"
    / "codex-runtimes"
    / "codex-primary-runtime"
    / "dependencies"
    / "python"
    / "bin"
    / "python3"
)


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"could not load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


package = load_module("package_factory_run_tests", PACKAGE_SCRIPT)


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def tree_digest(root: Path) -> str:
    digest = hashlib.sha256()
    for path in sorted(root.rglob("*")):
        relative = path.relative_to(root).as_posix()
        digest.update(relative.encode("utf-8"))
        if path.is_file() and not path.is_symlink():
            digest.update(path.read_bytes())
        elif path.is_symlink():
            digest.update(os.readlink(path).encode("utf-8"))
    return digest.hexdigest()


def link_or_copy(source: Path, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    try:
        os.link(source, target)
    except OSError:
        shutil.copy2(source, target)


def link_tree(source: Path, target: Path) -> None:
    for path in source.rglob("*"):
        relative = path.relative_to(source)
        destination = target / relative
        if path.is_dir():
            destination.mkdir(parents=True, exist_ok=True)
        elif path.is_file() and not path.is_symlink():
            link_or_copy(path, destination)


def write_json_replacing_file(path: Path, value: dict) -> None:
    # A migrated run uses hard links for large read-only artifacts. Unlink first so
    # metadata edits can never mutate the historical source fixture.
    path.unlink(missing_ok=True)
    path.write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


class PackageUnitTests(unittest.TestCase):
    def load_project(self) -> dict:
        return json.loads(NIULAI_PROJECT.read_text(encoding="utf-8"))

    def test_real_niulai_blind_gate_uses_vertical_one(self) -> None:
        if not LEGACY_NIULAI_RUN.is_dir():
            self.skipTest("real NiuLai QA fixture is not available")

        atlas_sha = sha256_file(
            LEGACY_NIULAI_RUN / "final" / "spritesheet-extended.webp"
        )
        warnings: list[str] = []
        result = package.validate_blind(LEGACY_NIULAI_RUN, atlas_sha, warnings)

        key = json.loads(
            (LEGACY_NIULAI_RUN / "qa" / "direction-blind-answer-key.json").read_text(
                encoding="utf-8"
            )
        )
        hard_pairs = {
            item["pair"] for item in key["pairs"] if item.get("gate") == "hard"
        }
        self.assertEqual(hard_pairs, {"horizontal-4", "vertical-1"})
        self.assertIs(result.get("ok"), True)

    def test_blind_gate_rejects_downgraded_hard_pair_and_empty_reviewers(self) -> None:
        if not LEGACY_NIULAI_RUN.is_dir():
            self.skipTest("real NiuLai QA fixture is not available")

        names = (
            "direction-blind-answer-key.json",
            "direction-blind-verdicts-1.json",
            "direction-blind-verdicts-2.json",
            "direction-blind-verdicts-3.json",
            "direction-blind-verdicts.json",
            "direction-blind-validation.json",
        )
        atlas_sha = sha256_file(
            LEGACY_NIULAI_RUN / "final" / "spritesheet-extended.webp"
        )
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp).resolve()
            qa = root / "qa"
            qa.mkdir()
            for name in names:
                shutil.copy2(LEGACY_NIULAI_RUN / "qa" / name, qa / name)

            validation_path = qa / "direction-blind-validation.json"
            validation = json.loads(validation_path.read_text(encoding="utf-8"))
            hard = next(
                item for item in validation["pairs"] if item["pair"] == "horizontal-4"
            )
            hard["gate"] = "review"
            hard["A"]["pass"] = False
            hard["B"]["pass"] = False
            write_json_replacing_file(validation_path, validation)
            with self.assertRaisesRegex(package.PackageError, "differs from answer key"):
                package.validate_blind(root, atlas_sha, [])

            shutil.copy2(
                LEGACY_NIULAI_RUN / "qa" / "direction-blind-validation.json",
                validation_path,
            )
            reviewer_path = qa / "direction-blind-verdicts-1.json"
            reviewer = json.loads(reviewer_path.read_text(encoding="utf-8"))
            reviewer["pairs"] = [{"pair": item["pair"]} for item in reviewer["pairs"]]
            write_json_replacing_file(reviewer_path, reviewer)
            with self.assertRaisesRegex(package.PackageError, "classification is invalid"):
                package.validate_blind(root, atlas_sha, [])

    def test_standard_review_rejects_duplicate_state_rows(self) -> None:
        review = json.loads(
            (LEGACY_NIULAI_RUN / "qa" / "review.json").read_text(encoding="utf-8")
        )
        review["rows"][-1] = copy.deepcopy(review["rows"][0])

        with self.assertRaisesRegex(package.PackageError, "exactly nine protocol states"):
            package.validate_standard_review(review)

        sparse = copy.deepcopy(review)
        sparse["rows"] = [
            {"state": state, "ok": True} for state in package.STATE_FRAMES
        ]
        with self.assertRaisesRegex(package.PackageError, "expected frame count"):
            package.validate_standard_review(sparse)

    def test_sanitizer_covers_generic_absolute_and_unc_paths(self) -> None:
        source = (
            "/etc/passwd /workspace/job /srv/service /Library/Secrets ~/private "
            "C:/Users/example/token "
            + r"\\server\share\token"
            + " https://example.com/docs/path [docs](/guide/start)"
        )
        sanitized = package.sanitize_text(source, ())
        for forbidden in (
            "/etc/passwd",
            "/workspace/job",
            "/srv/service",
            "/Library/Secrets",
            "~/private",
            "C:/Users/example/token",
            r"\\server\share\token",
        ):
            self.assertNotIn(forbidden, sanitized)
        self.assertIn("https://example.com/docs/path", sanitized)
        self.assertNotIn("[docs](/guide/start)", sanitized)

        with tempfile.TemporaryDirectory() as raw_tmp:
            package_dir = Path(raw_tmp) / "sample-pet"
            package_dir.mkdir()
            for directory in ("assets", "previews", "validation"):
                (package_dir / directory).mkdir()
            for name in (
                "pet.json",
                "spritesheet.webp",
                "LICENSE",
                "SOURCE_ATTRIBUTION.md",
                "SHA256SUMS",
            ):
                (package_dir / name).write_text("safe\n", encoding="utf-8")
            (package_dir / "README.md").write_text(
                "leak: /workspace/private/job\n",
                encoding="utf-8",
            )
            with self.assertRaisesRegex(package.PackageError, "absolute path"):
                package.scan_package(package_dir)

    def test_release_rights_fail_closed(self) -> None:
        project = self.load_project()

        cases = (
            ("unknown", True, "license", "attribution", "owned or licensed"),
            ("owned", False, "license", "attribution", "publicReleaseApproved"),
            ("licensed", True, None, "attribution", "license"),
            ("licensed", True, "license", None, "attribution"),
            ("licensed", True, "   ", "attribution", "must not be empty"),
            ("licensed", True, "license", "\n", "must not be empty"),
        )
        for rights, approved, license_text, attribution_text, message in cases:
            with self.subTest(rights=rights, approved=approved, message=message):
                candidate = copy.deepcopy(project)
                candidate["distribution"]["artworkRights"] = rights
                candidate["distribution"]["publicReleaseApproved"] = approved
                with self.assertRaisesRegex(package.PackageError, message):
                    package.enforce_release_rights(
                        candidate,
                        license_text,
                        attribution_text,
                    )

    def test_commit_targets_rolls_back_all_prior_replacements(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            first_target = root / "first.txt"
            second_target = root / "second.txt"
            first_staged = root / "new-first.txt"
            invalid_second_stage = root / "missing-second.txt"
            first_target.write_text("old-first", encoding="utf-8")
            second_target.write_text("old-second", encoding="utf-8")
            first_staged.write_text("new-first", encoding="utf-8")

            with self.assertRaisesRegex(package.PackageError, "staged output is invalid"):
                package.commit_targets(
                    [
                        (first_staged, first_target, True, "--replace-package"),
                        (
                            invalid_second_stage,
                            second_target,
                            True,
                            "--replace-release",
                        ),
                    ]
                )

            self.assertEqual(first_target.read_text(encoding="utf-8"), "old-first")
            self.assertEqual(second_target.read_text(encoding="utf-8"), "old-second")
            self.assertFalse(
                any("pet-factory-backup" in path.name for path in root.iterdir())
            )

    def test_output_symlinks_and_overlapping_paths_are_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            real_root = root / "real-root"
            real_root.mkdir()
            linked_root = root / "linked-root"
            linked_root.symlink_to(real_root, target_is_directory=True)
            with self.assertRaisesRegex(package.PackageError, "must not be a symlink"):
                package.safe_root(str(linked_root), "--package-root")

            target = root / "target"
            target.symlink_to(real_root, target_is_directory=True)
            with self.assertRaisesRegex(package.PackageError, "symlink target"):
                package.ensure_target_available(
                    target,
                    replace=True,
                    flag="--replace-package",
                )

            run = root / "run"
            child = run / "package"
            sibling = root / "sibling"
            self.assertTrue(package.paths_overlap(run, child))
            self.assertTrue(package.paths_overlap(child, run))
            self.assertFalse(package.paths_overlap(run, sibling))

    def test_deterministic_zip_ignores_source_order_mtime_and_mode(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            first = root / "first" / "sample-pet"
            second = root / "second" / "sample-pet"
            first.mkdir(parents=True)
            second.mkdir(parents=True)

            (first / "b.txt").write_text("bravo\n", encoding="utf-8")
            (first / "nested").mkdir()
            (first / "nested" / "a.txt").write_text("alpha\n", encoding="utf-8")
            (second / "nested").mkdir()
            (second / "nested" / "a.txt").write_text("alpha\n", encoding="utf-8")
            (second / "b.txt").write_text("bravo\n", encoding="utf-8")
            os.chmod(first / "b.txt", 0o600)
            os.chmod(second / "b.txt", 0o755)
            os.utime(first / "b.txt", (1_000_000_000, 1_000_000_000))
            os.utime(second / "b.txt", (1_700_000_000, 1_700_000_000))

            first_zip = root / "first.zip"
            second_zip = root / "second.zip"
            package.deterministic_zip(first, first_zip)
            package.deterministic_zip(second, second_zip)

            self.assertEqual(first_zip.read_bytes(), second_zip.read_bytes())
            with zipfile.ZipFile(first_zip) as archive:
                self.assertEqual(
                    archive.namelist(),
                    [
                        "sample-pet/",
                        "sample-pet/b.txt",
                        "sample-pet/nested/",
                        "sample-pet/nested/a.txt",
                    ],
                )
                for info in archive.infolist():
                    self.assertEqual(info.date_time, (1980, 1, 1, 0, 0, 0))
                    expected_mode = 0o40755 if info.is_dir() else 0o100644
                    self.assertEqual(info.external_attr >> 16, expected_mode)


class NiuLaiPackageIntegrationTests(unittest.TestCase):
    """End-to-end migration tests over the completed historical NiuLai QA run."""

    @classmethod
    def setUpClass(cls) -> None:
        missing = [
            path
            for path in (
                LEGACY_NIULAI_RUN,
                NIULAI_PROJECT,
                NIULAI_MOTION,
                HATCH_SKILL_DIR / "SKILL.md",
                HATCH_SKILL_DIR / "scripts" / "prepare_pet_run.py",
                HATCH_SKILL_DIR / "scripts" / "validate_atlas.py",
                BUNDLED_PYTHON,
            )
            if not path.exists()
        ]
        if missing:
            raise unittest.SkipTest(
                "real NiuLai packaging integration dependencies are absent: "
                + ", ".join(str(path) for path in missing)
            )

        cls._temporary = tempfile.TemporaryDirectory(
            prefix="pet-factory-package-tests-"
        )
        cls.root = Path(cls._temporary.name)
        cls.run_dir = cls.root / "managed" / "niulai-interactive-v2"
        cls._prepare_managed_run(cls.run_dir)

    @classmethod
    def tearDownClass(cls) -> None:
        temporary = getattr(cls, "_temporary", None)
        if temporary is not None:
            temporary.cleanup()

    @classmethod
    def _prepare_managed_run(cls, run_dir: Path) -> None:
        completed = subprocess.run(
            [
                str(BUNDLED_PYTHON),
                str(PREPARE_SCRIPT),
                "--project",
                str(NIULAI_PROJECT),
                "--motion-plan",
                str(NIULAI_MOTION),
                "--run-dir",
                str(run_dir),
                "--hatch-skill-dir",
                str(HATCH_SKILL_DIR),
                "--python",
                str(BUNDLED_PYTHON),
                "--source-root",
                str(REPO_ROOT),
            ],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        if completed.returncode != 0:
            raise RuntimeError(
                "could not prepare the managed NiuLai fixture: "
                + (completed.stderr or completed.stdout)
            )

        link_tree(LEGACY_NIULAI_RUN / "decoded", run_dir / "decoded")
        link_tree(LEGACY_NIULAI_RUN / "final", run_dir / "final")
        link_or_copy(
            LEGACY_NIULAI_RUN / "frames" / "idle" / "00.png",
            run_dir / "frames" / "idle" / "00.png",
        )
        link_or_copy(
            LEGACY_NIULAI_RUN / "decoded" / "base.png",
            run_dir / "references" / "canonical-base.png",
        )

        qa_files = (
            "review.json",
            "standard-visual-qa.txt",
            "cardinal-anchors.json",
            "cardinal-semantic-review.md",
            "look-row-9-registration.json",
            "look-row-9-registered.png",
            "look-row-9-semantics.json",
            "look-row-10-semantics.json",
            "chroma-despill-extended.json",
            "direction-blind-answer-key.json",
            "direction-blind-verdicts-1.json",
            "direction-blind-verdicts-2.json",
            "direction-blind-verdicts-3.json",
            "direction-blind-verdicts.json",
            "direction-blind-validation.json",
            "direction-semantics.json",
            "look-continuity.json",
            "final-visual-qa.txt",
            "contact-sheet.png",
            "contact-sheet-extended.png",
            "look-directions.png",
        )
        for relative in qa_files:
            link_or_copy(
                LEGACY_NIULAI_RUN / "qa" / relative,
                run_dir / "qa" / relative,
            )
        resolution = LEGACY_NIULAI_RUN / "qa" / "blind-review-resolution.json"
        if resolution.is_file():
            link_or_copy(resolution, run_dir / "qa" / resolution.name)
        link_tree(
            LEGACY_NIULAI_RUN / "qa" / "previews",
            run_dir / "qa" / "previews",
        )

        prepared_manifest_path = run_dir / "imagegen-jobs.json"
        prepared_manifest = json.loads(
            prepared_manifest_path.read_text(encoding="utf-8")
        )
        legacy_manifest = json.loads(
            (LEGACY_NIULAI_RUN / "imagegen-jobs.json").read_text(encoding="utf-8")
        )
        legacy_jobs = {job["id"]: job for job in legacy_manifest["jobs"]}
        for job in prepared_manifest["jobs"]:
            historical = legacy_jobs[job["id"]]
            job["status"] = "complete"
            job["completed_at"] = historical["completed_at"]
            job["source_path"] = job["output_path"]
            if job["id"] == "running-left" and historical.get("derived_from"):
                job["derived_from"] = historical["derived_from"]
                job["mirror_decision"] = historical["mirror_decision"]
        write_json_replacing_file(prepared_manifest_path, prepared_manifest)

    @classmethod
    def _clone_managed_run(cls, destination: Path) -> None:
        shutil.copytree(cls.run_dir, destination, copy_function=os.link)
        old_root = str(cls.run_dir.resolve())
        new_root = str(destination.resolve())

        request_path = destination / "pet_request.json"
        request = json.loads(request_path.read_text(encoding="utf-8"))
        request = json.loads(json.dumps(request).replace(old_root, new_root))
        write_json_replacing_file(request_path, request)

        manifest_path = destination / "imagegen-jobs.json"
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        manifest = json.loads(json.dumps(manifest).replace(old_root, new_root))
        write_json_replacing_file(manifest_path, manifest)

        state_path = destination / "factory-state.json"
        state = json.loads(state_path.read_text(encoding="utf-8"))
        state["hatchRequestSha256"] = "sha256:" + sha256_file(request_path)
        write_json_replacing_file(state_path, state)

    def _package_command(
        self,
        *,
        run_dir: Path | None = None,
        package_root: Path,
        mode: str,
        dist_dir: Path | None = None,
        install_root: Path | None = None,
        replace_package: bool = False,
        replace_install: bool = False,
        replace_release: bool = False,
    ) -> list[str]:
        command = [
            str(BUNDLED_PYTHON),
            str(PACKAGE_SCRIPT),
            "--project",
            str(NIULAI_PROJECT),
            "--motion-plan",
            str(NIULAI_MOTION),
            "--run-dir",
            str(run_dir or self.run_dir),
            "--package-root",
            str(package_root),
            "--mode",
            mode,
            "--hatch-skill-dir",
            str(HATCH_SKILL_DIR),
            "--python",
            str(BUNDLED_PYTHON),
            "--source-root",
            str(REPO_ROOT),
        ]
        if dist_dir is not None:
            command.extend(["--dist-dir", str(dist_dir)])
        if install_root is not None:
            command.extend(["--install-root", str(install_root)])
        if replace_package:
            command.append("--replace-package")
        if replace_install:
            command.append("--replace-install")
        if replace_release:
            command.append("--replace-release")
        return command

    def _run_package(self, **kwargs) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            self._package_command(**kwargs),
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )

    def assert_package_succeeded(
        self, completed: subprocess.CompletedProcess[str]
    ) -> dict:
        self.assertEqual(
            completed.returncode,
            0,
            msg=f"stderr={completed.stderr}\nstdout={completed.stdout}",
        )
        result = json.loads(completed.stdout)
        self.assertIs(result.get("ok"), True)
        self.assertIs(result.get("externalMutation"), False)
        return result

    def assert_package_failed(
        self,
        completed: subprocess.CompletedProcess[str],
        message: str,
    ) -> None:
        self.assertEqual(completed.returncode, 2, msg=completed.stdout)
        self.assertIn(message, completed.stderr)

    def test_local_package_install_and_independent_replace_flags(self) -> None:
        root = self.root / "local-flags"
        package_root = root / "packages"
        install_root = root / "installed"
        first = self._run_package(
            package_root=package_root,
            install_root=install_root,
            mode="local",
        )
        self.assert_package_succeeded(first)

        package_dir = package_root / "niulai-interactive-v2"
        install_dir = install_root / "niulai-interactive-v2"
        package.scan_package(package_dir)
        package.scan_package(install_dir)
        self.assertEqual(tree_digest(package_dir), tree_digest(install_dir))
        original_package = tree_digest(package_dir)
        original_install = tree_digest(install_dir)

        only_package = self._run_package(
            package_root=package_root,
            install_root=install_root,
            mode="local",
            replace_package=True,
        )
        self.assert_package_failed(only_package, "--replace-install")
        self.assertEqual(tree_digest(package_dir), original_package)
        self.assertEqual(tree_digest(install_dir), original_install)

        only_install = self._run_package(
            package_root=package_root,
            install_root=install_root,
            mode="local",
            replace_install=True,
        )
        self.assert_package_failed(only_install, "--replace-package")
        self.assertEqual(tree_digest(package_dir), original_package)
        self.assertEqual(tree_digest(install_dir), original_install)

        both = self._run_package(
            package_root=package_root,
            install_root=install_root,
            mode="local",
            replace_package=True,
            replace_install=True,
        )
        self.assert_package_succeeded(both)
        self.assertEqual(tree_digest(package_dir), original_package)
        self.assertEqual(tree_digest(install_dir), original_install)

    def test_release_is_deterministic_sanitized_and_requires_separate_flags(self) -> None:
        first_root = self.root / "release-first"
        second_root = self.root / "release-second"
        first = self._run_package(
            package_root=first_root / "packages",
            dist_dir=first_root / "dist",
            mode="release",
        )
        second = self._run_package(
            package_root=second_root / "packages",
            dist_dir=second_root / "dist",
            mode="release",
        )
        first_result = self.assert_package_succeeded(first)
        second_result = self.assert_package_succeeded(second)

        first_release = {key: Path(value) for key, value in first_result["release"].items()}
        second_release = {key: Path(value) for key, value in second_result["release"].items()}
        self.assertEqual(first_release["zip"].read_bytes(), second_release["zip"].read_bytes())
        self.assertEqual(
            first_release["checksum"].read_text(encoding="utf-8"),
            f"{sha256_file(first_release['zip'])}  {first_release['zip'].name}\n",
        )

        with zipfile.ZipFile(first_release["zip"]) as archive:
            members = archive.namelist()
            self.assertTrue(members)
            self.assertTrue(
                all(name == "niulai-interactive-v2/" or name.startswith("niulai-interactive-v2/") for name in members)
            )
            self.assertFalse(
                any(
                    f"/{forbidden}/" in name
                    for name in members
                    for forbidden in ("prompts", "decoded", "frames", "references")
                )
            )
            for info in archive.infolist():
                self.assertEqual(info.date_time, (1980, 1, 1, 0, 0, 0))

        plan = json.loads(first_release["plan"].read_text(encoding="utf-8"))
        self.assertIs(plan["externalMutation"], False)
        self.assertIs(plan["publication"]["performed"], False)
        self.assertIs(
            plan["publication"]["requiresSeparateExplicitAuthorization"], True
        )
        for path in (
            first_root / "packages" / "niulai-interactive-v2" / "README.md",
            first_release["notes"],
            first_release["plan"],
        ):
            text = path.read_text(encoding="utf-8")
            self.assertNotIn(str(REPO_ROOT), text)
            self.assertNotIn(str(self.run_dir), text)

        before = {
            name: sha256_file(path)
            for name, path in first_release.items()
        }
        before["package"] = tree_digest(
            first_root / "packages" / "niulai-interactive-v2"
        )
        package_only = self._run_package(
            package_root=first_root / "packages",
            dist_dir=first_root / "dist",
            mode="release",
            replace_package=True,
        )
        self.assert_package_failed(package_only, "--replace-release")
        release_only = self._run_package(
            package_root=first_root / "packages",
            dist_dir=first_root / "dist",
            mode="release",
            replace_release=True,
        )
        self.assert_package_failed(release_only, "--replace-package")
        self.assertEqual(
            {
                **{name: sha256_file(path) for name, path in first_release.items()},
                "package": tree_digest(
                    first_root / "packages" / "niulai-interactive-v2"
                ),
            },
            before,
        )

        replaced = self._run_package(
            package_root=first_root / "packages",
            dist_dir=first_root / "dist",
            mode="release",
            replace_package=True,
            replace_release=True,
        )
        self.assert_package_succeeded(replaced)
        self.assertEqual(first_release["zip"].read_bytes(), second_release["zip"].read_bytes())

    def test_qa_failure_does_not_create_any_output_root(self) -> None:
        root = self.root / "qa-failure"
        run = root / "run"
        self._clone_managed_run(run)
        failed_qa = run / "qa" / "final-visual-qa.txt"
        failed_qa.unlink()
        failed_qa.write_text("visual_qa=fail\n", encoding="utf-8")
        package_root = root / "packages"
        install_root = root / "installed"
        completed = self._run_package(
            run_dir=run,
            package_root=package_root,
            install_root=install_root,
            mode="local",
        )

        self.assert_package_failed(completed, "final visual QA")
        self.assertFalse(package_root.exists())
        self.assertFalse(install_root.exists())

    def test_run_package_overlap_is_rejected_without_mutating_the_run(self) -> None:
        state_path = self.run_dir / "factory-state.json"
        state_before = sha256_file(state_path)
        completed = self._run_package(
            package_root=self.run_dir.parent,
            mode="local",
            replace_package=True,
        )

        self.assert_package_failed(completed, "must be disjoint")
        self.assertEqual(sha256_file(state_path), state_before)


if __name__ == "__main__":
    unittest.main()
