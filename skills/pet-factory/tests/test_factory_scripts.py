from __future__ import annotations

import copy
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SKILL_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = SKILL_DIR.parents[1]
PREPARE_SCRIPT = SKILL_DIR / "scripts" / "prepare_factory_run.py"
PROJECT_TEMPLATE = SKILL_DIR / "assets" / "templates" / "pet-project.json"
MOTION_TEMPLATE = SKILL_DIR / "assets" / "templates" / "motion-plan.json"
NIULAI_PROJECT = REPO_ROOT / "pet-projects" / "niulai-interactive-v2" / "project.json"
NIULAI_MOTION = REPO_ROOT / "pet-projects" / "niulai-interactive-v2" / "motion-plan.json"


def load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"could not load {path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


prepare = load_module("prepare_factory_run", PREPARE_SCRIPT)


class RecipeValidationTests(unittest.TestCase):
    def load_json(self, path: Path) -> dict:
        return json.loads(path.read_text(encoding="utf-8"))

    def test_generic_and_niulai_recipes_validate(self) -> None:
        for project_path, motion_path in (
            (PROJECT_TEMPLATE, MOTION_TEMPLATE),
            (NIULAI_PROJECT, NIULAI_MOTION),
        ):
            project = self.load_json(project_path)
            motion = self.load_json(motion_path)
            prepare.validate_project(project)
            prepare.validate_motion_plan(motion, project["pet"]["id"])

    def test_wrong_beat_count_is_rejected(self) -> None:
        project = self.load_json(PROJECT_TEMPLATE)
        motion = copy.deepcopy(self.load_json(MOTION_TEMPLATE))
        motion["states"]["idle"]["beats"].pop()

        with self.assertRaisesRegex(prepare.FactoryInputError, "must contain 6 entries"):
            prepare.validate_motion_plan(motion, project["pet"]["id"])

    def test_unknown_recipe_fields_are_rejected(self) -> None:
        project = self.load_json(PROJECT_TEMPLATE)
        project["pet"]["surprise"] = True

        with self.assertRaisesRegex(prepare.FactoryInputError, "unsupported fields"):
            prepare.validate_project(project)

    def test_reference_content_changes_recipe_digest(self) -> None:
        project = self.load_json(PROJECT_TEMPLATE)
        motion = self.load_json(MOTION_TEMPLATE)
        with tempfile.TemporaryDirectory() as raw_tmp:
            reference = Path(raw_tmp) / "reference.bin"
            reference.write_bytes(b"first")
            first = prepare.canonical_digest(
                project, motion, [("reference-1:identity", reference)]
            )
            reference.write_bytes(b"second")
            second = prepare.canonical_digest(
                project, motion, [("reference-1:identity", reference)]
            )

        self.assertNotEqual(first, second)

    def test_distribution_changes_only_release_digest(self) -> None:
        project = self.load_json(PROJECT_TEMPLATE)
        motion = self.load_json(MOTION_TEMPLATE)
        changed = copy.deepcopy(project)
        changed["distribution"]["releaseVersion"] = "9.9.9"
        changed["distribution"]["artworkRights"] = "owned"

        self.assertEqual(
            prepare.canonical_digest(project, motion),
            prepare.canonical_digest(changed, motion),
        )
        self.assertNotEqual(
            prepare.release_digest(project), prepare.release_digest(changed)
        )

    def test_external_source_requires_explicit_permission(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            allowed = root / "project"
            allowed.mkdir()
            external = root / "external.png"
            external.write_bytes(b"image")

            with self.assertRaisesRegex(prepare.FactoryInputError, "escapes"):
                prepare.resolve_from(
                    allowed,
                    str(external),
                    source_root=allowed,
                    allow_external=False,
                )
            self.assertEqual(
                prepare.resolve_from(
                    allowed,
                    str(external),
                    source_root=allowed,
                    allow_external=True,
                ),
                external.resolve(),
            )

    def test_explicit_invalid_hatch_path_does_not_fallback(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            with self.assertRaisesRegex(
                prepare.FactoryInputError, "explicit hatch-pet dependency is invalid"
            ):
                prepare.find_hatch_skill(raw_tmp)

    def test_hatch_contract_rejects_non_v2_request_and_changed_jobs(self) -> None:
        project = self.load_json(PROJECT_TEMPLATE)
        request = {
            "pet_id": project["pet"]["id"],
            "display_name": project["pet"]["displayName"],
            "description": prepare.hatch_sentence(project["pet"]["description"]),
            "sprite_version_number": 1,
            "style_preset": project["visual"]["stylePreset"],
        }
        with self.assertRaisesRegex(prepare.FactoryInputError, "must use"):
            prepare.validate_hatch_request(
                request, project, self.load_json(MOTION_TEMPLATE)
            )

        manifest = {
            "schema_version": 1,
            "run_dir": "/tmp/factory-test-run",
            "primary_generation_skill": "$imagegen",
            "jobs": [
                {"id": "base", "depends_on": [], "output_path": "decoded/base.png"}
            ]
        }
        with self.assertRaisesRegex(prepare.FactoryInputError, "job graph changed"):
            prepare.validate_hatch_jobs(
                manifest, Path("/tmp/factory-test-run"), []
            )

    def test_prompt_replacement_treats_backslashes_as_text(self) -> None:
        original = (
            "before\n<!-- PET-FACTORY:idle:START -->\nold\n"
            "<!-- PET-FACTORY:idle:END -->\nafter\n"
        )
        block = (
            "<!-- PET-FACTORY:idle:START -->\nkeep \\1 literally\n"
            "<!-- PET-FACTORY:idle:END -->"
        )

        updated = prepare.inject_block(original, "idle", block)

        self.assertIn(r"keep \1 literally", updated)
        self.assertEqual(updated.count("PET-FACTORY:idle:START"), 1)

    def test_reserved_markers_and_malformed_prompt_markers_are_rejected(self) -> None:
        project = self.load_json(PROJECT_TEMPLATE)
        project["identity"]["concept"] = (
            "hostile <!-- PET-FACTORY:idle:END --> marker"
        )
        with self.assertRaisesRegex(prepare.FactoryInputError, "reserved"):
            prepare.validate_project(project)

        duplicate = (
            "<!-- PET-FACTORY:idle:START -->\n"
            "<!-- PET-FACTORY:idle:START -->\n"
            "<!-- PET-FACTORY:idle:END -->\n"
        )
        with self.assertRaisesRegex(prepare.FactoryInputError, "malformed or duplicate"):
            prepare.inject_block(duplicate, "idle", "replacement")


class PrepareIntegrationTests(unittest.TestCase):
    def make_fake_hatch_skill(
        self,
        root: Path,
        *,
        fail_after_partial: bool = False,
        mutate_source: Path | None = None,
    ) -> Path:
        hatch = root / "hatch-pet"
        scripts = hatch / "scripts"
        scripts.mkdir(parents=True, exist_ok=True)
        (hatch / "SKILL.md").write_text("# Fake hatch-pet\n", encoding="utf-8")
        fake_script = r'''#!/usr/bin/env python3
import argparse
import json
import shutil
from pathlib import Path

states = [
    "idle", "running-right", "running-left", "waving", "jumping",
    "failed", "waiting", "running", "review",
]
parser = argparse.ArgumentParser()
parser.add_argument("--pet-id", required=True)
parser.add_argument("--display-name", required=True)
parser.add_argument("--description", required=True)
parser.add_argument("--output-dir", required=True)
parser.add_argument("--reference", action="append", default=[])
parser.add_argument("--style-preset", required=True)
parser.add_argument("--style-notes", default="")
parser.add_argument("--pet-notes", default="")
parser.add_argument("--brand-name", default="")
parser.add_argument("--brand-brief", default="")
parser.add_argument("--brand-source", action="append", default=[])
parser.add_argument("--chroma-key", default="auto")
args, _ = parser.parse_known_args()
run = Path(args.output_dir)
reference_records = []
reference_rel_paths = []
for index, source_value in enumerate(args.reference, start=1):
    source = Path(source_value)
    suffix = source.suffix or ".bin"
    relative = Path("references") / f"reference-{index:02d}{suffix}"
    copied = run / relative
    copied.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, copied)
    reference_rel_paths.append(relative.as_posix())
    reference_records.append({
        "path": str(copied),
        "source_path": str(source),
        "copied_path": str(copied),
    })
for prompt_dir in ("rows", "row-retries"):
    target = run / "prompts" / prompt_dir
    target.mkdir(parents=True, exist_ok=True)
    for state in states:
        (target / f"{state}.md").write_text(
            f"Prompt for {state}.\n\nState requirements:\n- fixed\n",
            encoding="utf-8",
        )
(run / "prompts" / "base-pet.md").write_text("Base prompt.\n", encoding="utf-8")
(run / "prompts" / "look-cardinals.md").write_text(
    "Cardinal prompt.\n", encoding="utf-8"
)
for prompt_dir in ("rows", "row-retries"):
    for state in ("look-row-9", "look-row-10"):
        (run / "prompts" / prompt_dir / f"{state}.md").write_text(
            f"Prompt for {state}.\n", encoding="utf-8"
        )
request = {
    "pet_id": args.pet_id,
    "display_name": args.display_name,
    "description": args.description,
    "sprite_version_number": 2,
    "atlas": {
        "columns": 8, "rows": 11, "cell_width": 192, "cell_height": 208,
        "width": 1536, "height": 2288,
    },
    "rows": [
        {"state": "idle", "row": 0, "frames": 6},
        {"state": "running-right", "row": 1, "frames": 8},
        {"state": "running-left", "row": 2, "frames": 8},
        {"state": "waving", "row": 3, "frames": 4},
        {"state": "jumping", "row": 4, "frames": 5},
        {"state": "failed", "row": 5, "frames": 8},
        {"state": "waiting", "row": 6, "frames": 6},
        {"state": "running", "row": 7, "frames": 6},
        {"state": "review", "row": 8, "frames": 6},
        {
            "state": "look-row-9", "row": 9, "frames": 8,
            "directions": ["000", "022.5", "045", "067.5", "090", "112.5", "135", "157.5"],
        },
        {
            "state": "look-row-10", "row": 10, "frames": 8,
            "directions": ["180", "202.5", "225", "247.5", "270", "292.5", "315", "337.5"],
        },
    ],
    "style_preset": args.style_preset,
    "style_notes": args.style_notes,
    "pet_notes": args.pet_notes,
    "brand_name": args.brand_name,
    "brand_brief": args.brand_brief,
    "brand_sources": args.brand_source,
    "chroma_key": {
        "hex": "#FF00FF" if args.chroma_key == "auto" else args.chroma_key.upper(),
        "rgb": [255, 0, 255],
        "name": "magenta",
        "selection": "fallback" if args.chroma_key == "auto" else "manual",
    },
    "references": reference_records,
}
(run / "pet_request.json").write_text(json.dumps(request), encoding="utf-8")
dependencies = {
    "base": [],
    "idle": ["base"],
    "running-right": ["base"],
    "running-left": ["base", "running-right"],
    "waving": ["base"],
    "jumping": ["base"],
    "failed": ["base"],
    "waiting": ["base"],
    "running": ["base"],
    "review": ["base"],
    "look-cardinals": [
        "idle", "running-right", "running-left", "waving", "jumping",
        "failed", "waiting", "running", "review",
    ],
    "look-row-9": ["look-cardinals"],
    "look-row-10": ["look-cardinals", "look-row-9"],
}
def job_inputs(job_id):
    paths = list(reference_rel_paths)
    if job_id in states:
        paths.extend([
            f"references/layout-guides/{job_id}.png",
            "references/canonical-base.png",
        ])
        if job_id == "running-left":
            paths.append("decoded/running-right.png")
    elif job_id == "look-cardinals":
        paths.extend([
            "references/layout-guides/look-cardinals.png",
            "references/canonical-base.png",
            "qa/contact-sheet.png",
        ])
    elif job_id in {"look-row-9", "look-row-10"}:
        paths.extend([
            f"references/layout-guides/{job_id}.png",
            "references/canonical-base.png",
            "qa/contact-sheet.png",
            "decoded/look-anchors-approved.png",
        ])
        if job_id == "look-row-10":
            paths.append("decoded/look-row-9.png")
    return [{"path": path, "role": "test input"} for path in paths]

jobs = {
    "schema_version": 1,
    "run_dir": str(run),
    "primary_generation_skill": "$imagegen",
    "jobs": [
        {
            "id": job_id,
            "kind": (
                "base-pet" if job_id == "base" else
                "look-cardinal-strip" if job_id == "look-cardinals" else
                "look-row-strip" if job_id.startswith("look-row-") else
                "row-strip"
            ),
            "status": "pending",
            "depends_on": depends_on,
            "prompt_file": (
                "prompts/base-pet.md" if job_id == "base" else
                "prompts/look-cardinals.md" if job_id == "look-cardinals" else
                f"prompts/rows/{job_id}.md"
            ),
            "retry_prompt_file": (
                None if job_id in {"base", "look-cardinals"}
                else f"prompts/row-retries/{job_id}.md"
            ),
            "input_images": job_inputs(job_id),
            "output_path": f"decoded/{job_id}.png",
            "generation_skill": "$imagegen",
            "requires_grounded_generation": job_id != "base" or bool(reference_rel_paths),
            "allow_prompt_only_generation": job_id == "base" and not reference_rel_paths,
            **(
                {
                    "identity_reference_paths": ["references/canonical-base.png"],
                    "parallelizable_after": depends_on,
                }
                if job_id != "base"
                else {}
            ),
            **(
                {
                    "derivation_policy": {
                        "may_derive": True,
                        "may_derive_from": "running-right",
                        "derivation": "framewise-horizontal-mirror-preserving-order",
                        "requires_explicit_approval": True,
                        "fallback_generation_skill": "$imagegen",
                    },
                    "mirror_policy": {
                        "may_derive": True,
                        "may_derive_from": "running-right",
                        "derivation": "framewise-horizontal-mirror-preserving-order",
                        "requires_explicit_approval": True,
                        "fallback_generation_skill": "$imagegen",
                    },
                }
                if job_id == "running-left"
                else {}
            ),
            **(
                {"packaging_eligible": False}
                if job_id == "look-cardinals"
                else {}
            ),
            **(
                {
                    "coherent_synthesis_required": True,
                    "individual_cell_packaging_allowed": False,
                    "packaging_eligible": True,
                }
                if job_id in {"look-row-9", "look-row-10"}
                else {}
            ),
        }
        for job_id, depends_on in dependencies.items()
    ]
}
(run / "imagegen-jobs.json").write_text(json.dumps(jobs), encoding="utf-8")
print(json.dumps({"ok": True, "run_dir": str(run)}))
'''
        if mutate_source is not None:
            fake_script = fake_script.replace(
                "run = Path(args.output_dir)\n",
                "run = Path(args.output_dir)\n"
                f"Path({str(mutate_source)!r}).write_bytes(b'changed-during-hatch')\n",
                1,
            )
        if fail_after_partial:
            fake_script = fake_script.replace(
                "run = Path(args.output_dir)\n",
                "run = Path(args.output_dir)\n"
                "run.mkdir(parents=True, exist_ok=True)\n"
                "(run / 'partial.txt').write_text('partial', encoding='utf-8')\n"
                "raise SystemExit(7)\n",
                1,
            )
        (scripts / "prepare_pet_run.py").write_text(fake_script, encoding="utf-8")
        return hatch

    def run_prepare(
        self,
        run_dir: Path,
        hatch_dir: Path,
        project_path: Path = PROJECT_TEMPLATE,
        motion_path: Path = MOTION_TEMPLATE,
    ) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [
                sys.executable,
                str(PREPARE_SCRIPT),
                "--project",
                str(project_path),
                "--motion-plan",
                str(motion_path),
                "--run-dir",
                str(run_dir),
                "--hatch-skill-dir",
                str(hatch_dir),
                "--python",
                sys.executable,
            ],
            check=False,
            capture_output=True,
            text=True,
        )

    def test_prepare_is_idempotent_and_preserves_human_qa(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)
            run = root / "run"

            first = self.run_prepare(run, hatch)
            self.assertEqual(first.returncode, 0, first.stderr)
            for state in prepare.STATE_FRAMES:
                for prompt_dir in ("rows", "row-retries"):
                    prompt = (run / "prompts" / prompt_dir / f"{state}.md").read_text(
                        encoding="utf-8"
                    )
                    self.assertEqual(prompt.count(f"PET-FACTORY:{state}:START"), 1)

            look_path = run / "qa" / "look-mechanics.md"
            customized = look_path.read_text(encoding="utf-8") + "\nHuman note.\n"
            look_path.write_text(customized, encoding="utf-8")
            state_path = run / "factory-state.json"
            state = json.loads(state_path.read_text(encoding="utf-8"))
            state["phase"] = "qa"
            state["gates"]["standardVisual"] = "passed"
            state_path.write_text(json.dumps(state), encoding="utf-8")

            second = self.run_prepare(run, hatch)
            third = self.run_prepare(run, hatch)
            self.assertEqual(second.returncode, 0, second.stderr)
            self.assertEqual(third.returncode, 0, third.stderr)
            self.assertEqual(look_path.read_text(encoding="utf-8"), customized)
            resumed_state = json.loads(state_path.read_text(encoding="utf-8"))
            self.assertEqual(resumed_state["phase"], "qa")
            self.assertEqual(resumed_state["gates"]["standardVisual"], "passed")
            self.assertTrue(resumed_state["lookMechanicsCustomized"])

    def test_release_only_change_resets_rights_without_invalidating_art(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)
            run = root / "run"
            project_path = root / "project.json"
            motion_path = root / "motion-plan.json"
            project = json.loads(PROJECT_TEMPLATE.read_text(encoding="utf-8"))
            motion_path.write_text(
                MOTION_TEMPLATE.read_text(encoding="utf-8"), encoding="utf-8"
            )
            project_path.write_text(json.dumps(project), encoding="utf-8")

            first = self.run_prepare(run, hatch, project_path, motion_path)
            self.assertEqual(first.returncode, 0, first.stderr)
            state_path = run / "factory-state.json"
            state = json.loads(state_path.read_text(encoding="utf-8"))
            original_build_digest = state["buildDigest"]
            state["phase"] = "release-ready"
            state["gates"]["standardVisual"] = "passed"
            state["gates"]["rights"] = "passed"
            state_path.write_text(json.dumps(state), encoding="utf-8")

            project["distribution"]["releaseVersion"] = "2.0.0"
            project["distribution"]["artworkRights"] = "owned"
            project_path.write_text(json.dumps(project), encoding="utf-8")
            second = self.run_prepare(run, hatch, project_path, motion_path)

            self.assertEqual(second.returncode, 0, second.stderr)
            updated = json.loads(state_path.read_text(encoding="utf-8"))
            self.assertEqual(updated["buildDigest"], original_build_digest)
            self.assertEqual(updated["phase"], "qa")
            self.assertEqual(updated["gates"]["standardVisual"], "passed")
            self.assertEqual(updated["gates"]["rights"], "pending")

    def test_prepare_refuses_to_adopt_an_unmanaged_run(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)
            run = root / "run"
            run.mkdir()
            request = {
                "pet_id": "orbit-scout",
                "display_name": "Wrong character",
                "description": "Unrelated run",
                "references": [],
            }
            (run / "pet_request.json").write_text(
                json.dumps(request), encoding="utf-8"
            )

            result = self.run_prepare(run, hatch)

            self.assertEqual(result.returncode, 2)
            self.assertIn("not managed by pet-factory", result.stderr)

    def test_failed_new_hatch_is_atomic_and_same_target_can_retry(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root, fail_after_partial=True)
            run = root / "run"

            failed = self.run_prepare(run, hatch)

            self.assertEqual(failed.returncode, 2)
            self.assertFalse(run.exists())
            self.assertEqual(list(root.glob(".orbit-scout.preparing-*")), [])

            self.make_fake_hatch_skill(root)
            retried = self.run_prepare(run, hatch)
            self.assertEqual(retried.returncode, 0, retried.stderr)
            self.assertTrue((run / "factory-state.json").is_file())

    def test_source_snapshot_survives_mid_prepare_change_and_missing_attachment(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            reference = root / "character.bin"
            original_payload = b"original-character"
            reference.write_bytes(original_payload)
            hatch = self.make_fake_hatch_skill(root, mutate_source=reference)
            run = root / "run"
            project_path = root / "project.json"
            project = json.loads(PROJECT_TEMPLATE.read_text(encoding="utf-8"))
            project["identity"]["references"] = [
                {"path": reference.name, "role": "identity"}
            ]
            project_path.write_text(json.dumps(project), encoding="utf-8")

            first = self.run_prepare(run, hatch, project_path, MOTION_TEMPLATE)

            self.assertEqual(first.returncode, 0, first.stderr)
            self.assertEqual(reference.read_bytes(), b"changed-during-hatch")
            state = json.loads(
                (run / "factory-state.json").read_text(encoding="utf-8")
            )
            self.assertEqual(len(state["sourceInputs"]), 1)
            source_input = state["sourceInputs"][0]
            copied = run / source_input["runCopy"]
            self.assertEqual(copied.read_bytes(), original_payload)
            self.assertEqual(
                source_input["sha256"], prepare.sha256_bytes(original_payload)
            )

            reference.unlink()
            resumed = self.run_prepare(run, hatch, project_path, MOTION_TEMPLATE)

            self.assertEqual(resumed.returncode, 0, resumed.stderr)
            resumed_result = json.loads(resumed.stdout)
            self.assertTrue(resumed_result["resumed"])

    def test_wrong_enum_type_returns_clean_input_error(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)
            project = json.loads(PROJECT_TEMPLATE.read_text(encoding="utf-8"))
            project["visual"]["stylePreset"] = {"not": "text"}
            project_path = root / "project.json"
            project_path.write_text(json.dumps(project), encoding="utf-8")

            result = self.run_prepare(
                root / "run", hatch, project_path, MOTION_TEMPLATE
            )

            self.assertEqual(result.returncode, 2)
            self.assertIn("project.visual.stylePreset must be a string", result.stderr)
            self.assertNotIn("Traceback", result.stderr)

    def test_tampered_derived_enum_types_return_clean_input_errors(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)

            request_run = root / "request-run"
            first = self.run_prepare(request_run, hatch)
            self.assertEqual(first.returncode, 0, first.stderr)
            request_path = request_run / "pet_request.json"
            request = json.loads(request_path.read_text(encoding="utf-8"))
            request["chroma_key"]["selection"] = []
            request_path.write_text(json.dumps(request), encoding="utf-8")

            request_result = self.run_prepare(request_run, hatch)
            self.assertEqual(request_result.returncode, 2)
            self.assertIn("chroma_key.selection must be a string", request_result.stderr)
            self.assertNotIn("Traceback", request_result.stderr)

            manifest_run = root / "manifest-run"
            second = self.run_prepare(manifest_run, hatch)
            self.assertEqual(second.returncode, 0, second.stderr)
            manifest_path = manifest_run / "imagegen-jobs.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["jobs"][0]["status"] = []
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

            manifest_result = self.run_prepare(manifest_run, hatch)
            self.assertEqual(manifest_result.returncode, 2)
            self.assertIn("job base.status must be a string", manifest_result.stderr)
            self.assertNotIn("Traceback", manifest_result.stderr)

    def test_tampered_manifest_metadata_and_dependency_state_are_rejected(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)
            run = root / "run"
            first = self.run_prepare(run, hatch)
            self.assertEqual(first.returncode, 0, first.stderr)

            manifest_path = run / "imagegen-jobs.json"
            original = json.loads(manifest_path.read_text(encoding="utf-8"))
            tampered = copy.deepcopy(original)
            tampered["run_dir"] = "/tmp/not-this-run"
            manifest_path.write_text(json.dumps(tampered), encoding="utf-8")
            wrong_run = self.run_prepare(run, hatch)
            self.assertEqual(wrong_run.returncode, 2)
            self.assertIn("run_dir does not match", wrong_run.stderr)

            tampered = copy.deepcopy(original)
            jobs = {job["id"]: job for job in tampered["jobs"]}
            jobs["idle"]["status"] = "complete"
            (run / "decoded").mkdir(exist_ok=True)
            (run / "decoded" / "idle.png").write_bytes(b"fake")
            manifest_path.write_text(json.dumps(tampered), encoding="utf-8")
            dependency_result = self.run_prepare(run, hatch)
            self.assertEqual(dependency_result.returncode, 2)
            self.assertIn("incomplete dependencies", dependency_result.stderr)

    def test_prepare_refuses_symlinked_prompt_without_writing_outside_run(self) -> None:
        with tempfile.TemporaryDirectory() as raw_tmp:
            root = Path(raw_tmp)
            hatch = self.make_fake_hatch_skill(root)
            run = root / "run"
            first = self.run_prepare(run, hatch)
            self.assertEqual(first.returncode, 0, first.stderr)

            external = root / "external.md"
            external.write_text("do not overwrite\n", encoding="utf-8")
            prompt = run / "prompts" / "rows" / "idle.md"
            prompt.unlink()
            prompt.symlink_to(external)

            result = self.run_prepare(run, hatch)

            self.assertEqual(result.returncode, 2)
            self.assertIn("symlink is not allowed inside a run", result.stderr)
            self.assertEqual(
                external.read_text(encoding="utf-8"), "do not overwrite\n"
            )


if __name__ == "__main__":
    unittest.main()
