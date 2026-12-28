#!/usr/bin/env python3
"""Package a fully validated Pet Factory run without publishing it."""

from __future__ import annotations

import argparse
import contextlib
from collections import Counter
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from typing import Any, Iterable


SCRIPT_DIR = Path(__file__).resolve().parent
SKILL_DIR = SCRIPT_DIR.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import prepare_factory_run as prepare  # noqa: E402


STATE_FRAMES = prepare.STATE_FRAMES
LOOK_DIRECTIONS = tuple(prepare.LOOK_DIRECTIONS)
EXPECTED_LOOK = (
    ("000", "up"),
    ("022.5", "up-right"),
    ("045", "up-right"),
    ("067.5", "up-right"),
    ("090", "right"),
    ("112.5", "down-right"),
    ("135", "down-right"),
    ("157.5", "down-right"),
    ("180", "down"),
    ("202.5", "down-left"),
    ("225", "down-left"),
    ("247.5", "down-left"),
    ("270", "left"),
    ("292.5", "up-left"),
    ("315", "up-left"),
    ("337.5", "up-left"),
)
EXPECTED_BLIND_PAIRS = tuple(
    [f"horizontal-{index}" for index in range(1, 8)]
    + [f"vertical-{index}" for index in range(1, 8)]
)
TEXT_SUFFIXES = {".json", ".md", ".txt"}
SECRET_PATTERNS = (
    re.compile(r"(?:sk|rk|pk)-[A-Za-z0-9_-]{16,}"),
    re.compile(r"ghp_[A-Za-z0-9]{20,}"),
    re.compile(r"github_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
)
POSIX_PATH_PATTERN = re.compile(
    r"(?<![A-Za-z0-9_:/~>])~?/(?!/)"
    r"(?:[^/\s\"'<>`\]\[{}(),;]+/)*[^/\s\"'<>`\]\[{}(),;]+"
)
WINDOWS_PATH_PATTERN = re.compile(
    r"(?i)(?<![A-Za-z0-9])[A-Z]:[\\/][^\s\"'<>]+"
)
UNC_PATH_PATTERN = re.compile(r"\\\\[A-Za-z0-9._$-]+\\[^\s\"'<>`]+")
FILE_URI_PATTERN = re.compile(r"(?i)file://[^\s\"'<>]+")


class PackageError(ValueError):
    """Raised when packaging policy or evidence is incomplete."""


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Validate, sanitize, and package one completed Pet Factory run. "
            "Release mode creates artifacts and a plan only; it never calls git or GitHub."
        )
    )
    parser.add_argument("--project", required=True, help="Path to project.json")
    parser.add_argument("--motion-plan", required=True, help="Path to motion-plan.json")
    parser.add_argument("--run-dir", required=True, help="Completed Pet Factory run")
    parser.add_argument("--package-root", required=True, help="Parent for <pet-id>/ package")
    parser.add_argument("--mode", choices=("local", "release"), required=True)
    parser.add_argument("--dist-dir", help="Release artifact directory (release mode only)")
    parser.add_argument("--install-root", help="Explicit Codex pets root to install into")
    parser.add_argument("--hatch-skill-dir", default="", help="Installed hatch-pet directory")
    parser.add_argument("--python", default=sys.executable, help="Bundled Python executable")
    parser.add_argument(
        "--source-root",
        default="",
        help="Allowed root for license and attribution files (default: project directory)",
    )
    parser.add_argument(
        "--allow-external-sources",
        action="store_true",
        help="Explicitly allow rights metadata outside --source-root",
    )
    parser.add_argument("--replace-package", action="store_true")
    parser.add_argument("--replace-install", action="store_true")
    parser.add_argument("--replace-release", action="store_true")
    return parser.parse_args()


def require(condition: bool, message: str) -> None:
    if not condition:
        raise PackageError(message)


def read_json(path: Path, label: str) -> dict[str, Any]:
    secure_regular_file(path, label)
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise PackageError(f"invalid {label}: {exc}") from exc
    require(isinstance(value, dict), f"{label} must contain a JSON object")
    return value


def read_json_snapshot(path: Path, label: str) -> tuple[dict[str, Any], str]:
    """Read JSON and its hash from the exact same byte snapshot."""
    secure_regular_file(path, label)
    try:
        payload = path.read_bytes()
        value = json.loads(payload)
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise PackageError(f"invalid {label}: {exc}") from exc
    require(isinstance(value, dict), f"{label} must contain a JSON object")
    return value, "sha256:" + hashlib.sha256(payload).hexdigest()


def lexists(path: Path) -> bool:
    return os.path.lexists(path)


def secure_regular_file(path: Path, label: str) -> None:
    require(lexists(path), f"missing {label}: {path}")
    require(not path.is_symlink(), f"{label} must not be a symlink: {path}")
    require(path.is_file(), f"{label} must be a regular file: {path}")


def secure_run_file(run_dir: Path, relative: str | Path, label: str) -> Path:
    rel = Path(relative)
    require(not rel.is_absolute(), f"{label} path must be relative to the run")
    require(".." not in rel.parts and rel.parts, f"{label} path escapes the run")
    current = run_dir
    for part in rel.parts:
        current = current / part
        require(not current.is_symlink(), f"{label} contains a symlink: {rel}")
    resolved = current.resolve()
    require(resolved.is_relative_to(run_dir), f"{label} escapes the run: {rel}")
    secure_regular_file(resolved, label)
    return resolved


def secure_source_file(path: Path, source_root: Path, allow_external: bool, label: str) -> None:
    secure_regular_file(path, label)
    require(
        allow_external or path.is_relative_to(source_root),
        f"{label} escapes --source-root {source_root}: {path}",
    )


def reject_symlink_chain(path: Path, label: str, stop: Path | None = None) -> None:
    """Reject symlinks in the lexical path, before resolve() can hide them."""
    absolute = Path(os.path.abspath(path))
    base = stop if stop is not None and absolute.is_relative_to(stop) else Path(absolute.anchor)
    require(not base.is_symlink(), f"{label} contains a symlink: {base}")
    current = base
    for part in absolute.relative_to(base).parts:
        current = current / part
        if lexists(current):
            require(not current.is_symlink(), f"{label} contains a symlink: {current}")


def safe_root(raw: str, label: str) -> Path:
    path = Path(raw).expanduser()
    if lexists(path):
        require(not path.is_symlink(), f"{label} must not be a symlink: {path}")
        require(path.is_dir(), f"{label} must be a directory: {path}")
    resolved = path.resolve()
    require(resolved != Path(resolved.anchor), f"{label} must not be a filesystem root")
    return resolved


def paths_overlap(first: Path, second: Path) -> bool:
    return (
        first == second
        or first.is_relative_to(second)
        or second.is_relative_to(first)
    )


def ensure_target_available(path: Path, replace: bool, flag: str) -> None:
    if lexists(path) and not replace:
        raise PackageError(f"target exists: {path}; pass {flag} only with explicit authorization")
    if lexists(path) and path.is_symlink():
        raise PackageError(f"refusing to replace a symlink target: {path}")


def remove_exact_target(path: Path) -> None:
    require(path.parent != path and path.name not in {"", ".", ".."}, "unsafe replacement target")
    if not lexists(path):
        return
    require(not path.is_symlink(), f"refusing to remove symlink target: {path}")
    if path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink()


def commit_targets(items: list[tuple[Path, Path, bool, str]]) -> None:
    """Commit staged paths as one rollback-capable local transaction."""
    for _staged, target, replace, flag in items:
        ensure_target_available(target, replace, flag)
    backups: list[tuple[Path, Path]] = []
    committed: list[Path] = []
    try:
        for index, (staged, target, _replace, _flag) in enumerate(items):
            secure_regular = staged.is_file() and not staged.is_symlink()
            secure_directory = staged.is_dir() and not staged.is_symlink()
            require(secure_regular or secure_directory, f"staged output is invalid: {staged}")
            if lexists(target):
                backup = target.with_name(
                    f".{target.name}.pet-factory-backup-{os.getpid()}-{index}"
                )
                require(not lexists(backup), f"temporary backup collision: {backup}")
                target.rename(backup)
                backups.append((backup, target))
            staged.rename(target)
            committed.append(target)
    except Exception:
        for target in reversed(committed):
            if lexists(target):
                remove_exact_target(target)
        for backup, target in reversed(backups):
            if lexists(backup) and not lexists(target):
                backup.rename(target)
        raise
    for backup, _target in backups:
        remove_exact_target(backup)


def atomic_write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    except Exception:
        try:
            os.unlink(temporary)
        except FileNotFoundError:
            pass
        raise


def sha256_hex(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def resolve_recipe_source(
    project_dir: Path,
    value: str,
    source_root: Path,
    allow_external: bool,
    label: str,
) -> Path:
    candidate = Path(value).expanduser()
    lexical = candidate if candidate.is_absolute() else project_dir / candidate
    reject_symlink_chain(lexical, label, source_root)
    try:
        resolved = prepare.resolve_from(
            project_dir,
            value,
            source_root=source_root,
            allow_external=allow_external,
        )
    except prepare.FactoryInputError as exc:
        raise PackageError(str(exc)) from exc
    secure_source_file(resolved, source_root, allow_external, label)
    return resolved


def recipe_digest(
    project: dict[str, Any],
    motion: dict[str, Any],
    state: dict[str, Any],
    run_dir: Path,
    hatch_dir: Path,
) -> tuple[str, list[dict[str, str]]]:
    """Rebuild the digest from immutable run copies, not original attachments."""
    try:
        source_inputs = prepare.validate_source_input_records(
            project,
            state.get("sourceInputs"),
            require_run_copies=True,
        )
    except prepare.FactoryInputError as exc:
        raise PackageError(str(exc)) from exc
    input_hashes: list[tuple[str, str]] = []
    for index, record in enumerate(source_inputs):
        run_copy = secure_run_file(
            run_dir,
            record["runCopy"],
            f"factory source input {index + 1}",
        )
        require(
            prepare.sha256_file(run_copy) == record["sha256"],
            f"factory source input {index + 1} hash mismatch",
        )
        input_hashes.append((record["role"], record["sha256"]))
    input_hashes.extend(
        [
            (
                "hatch-preparer",
                prepare.sha256_file(hatch_dir / "scripts" / "prepare_pet_run.py"),
            ),
            (
                "factory-compiler",
                prepare.sha256_file(SCRIPT_DIR / "prepare_factory_run.py"),
            ),
        ]
    )
    return (
        prepare.canonical_digest_from_hashes(project, motion, input_hashes),
        source_inputs,
    )


def validate_factory_provenance(
    run_dir: Path,
    project: dict[str, Any],
    motion: dict[str, Any],
    digest: str,
    state: dict[str, Any],
) -> None:
    require(state.get("schemaVersion") == 1, "factory-state.json schemaVersion must be 1")
    require(state.get("projectId") == project["pet"]["id"], "factory state projectId mismatch")
    require(state.get("specDigest") == digest, "factory state recipe digest mismatch")
    require(state.get("buildDigest") == digest, "factory state buildDigest mismatch")
    require(
        state.get("releaseDigest") == prepare.release_digest(project),
        "factory state releaseDigest mismatch",
    )
    run_project = read_json(
        secure_run_file(run_dir, "factory/project.json", "run project recipe"),
        "run project recipe",
    )
    run_motion = read_json(
        secure_run_file(run_dir, "factory/motion-plan.json", "run motion recipe"),
        "run motion recipe",
    )
    require(run_project == project, "run project recipe differs from --project")
    require(run_motion == motion, "run motion recipe differs from --motion-plan")
    look_mechanics = secure_run_file(
        run_dir,
        "qa/look-mechanics.md",
        "look mechanics",
    )
    require(
        prepare.sha256_file(look_mechanics) == state.get("lookMechanicsSha256"),
        "look mechanics changed after factory preparation",
    )


def validate_request(
    run_dir: Path,
    project: dict[str, Any],
    motion: dict[str, Any],
    expected_sha256: str,
) -> tuple[dict[str, Any], str]:
    request, request_sha = read_json_snapshot(
        secure_run_file(run_dir, "pet_request.json", "hatch request"),
        "hatch request",
    )
    require(request_sha == expected_sha256, "hatch request changed after factory preparation")
    try:
        prepare.validate_hatch_request(request, project, motion)
    except prepare.FactoryInputError as exc:
        raise PackageError(str(exc)) from exc
    chroma = request.get("chroma_key")
    require(isinstance(chroma, dict), "pet_request.json chroma_key must be an object")
    chroma_hex = chroma.get("hex")
    require(
        isinstance(chroma_hex, str) and re.fullmatch(r"#[0-9A-Fa-f]{6}", chroma_hex) is not None,
        "pet_request.json chroma_key.hex must be #RRGGBB",
    )
    return request, chroma_hex


def validate_jobs(run_dir: Path, expected_reference_inputs: list[str]) -> dict[str, Any]:
    manifest = read_json(
        secure_run_file(run_dir, "imagegen-jobs.json", "image generation manifest"),
        "image generation manifest",
    )
    try:
        prepare.validate_hatch_jobs(manifest, run_dir, expected_reference_inputs)
    except prepare.FactoryInputError as exc:
        raise PackageError(str(exc)) from exc
    jobs = manifest["jobs"]
    for job in jobs:
        job_id = job["id"]
        require(job.get("status") == "complete", f"image job {job_id} is not complete")
        secure_run_file(run_dir, job["output_path"], f"image job {job_id} output")
        for input_index, image in enumerate(job.get("input_images", [])):
            require(isinstance(image, dict), f"image job {job_id} input {input_index} is invalid")
            secure_run_file(
                run_dir,
                str(image.get("path", "")),
                f"image job {job_id} input {input_index}",
            )
        require(bool(str(job.get("completed_at", "")).strip()), f"image job {job_id} lacks completed_at")
        require(bool(str(job.get("source_path", "")).strip()), f"image job {job_id} lacks source_path")
        grounded = job_id != "base" or bool(expected_reference_inputs)
        require(
            job.get("requires_grounded_generation") is grounded,
            f"image job {job_id} grounded-generation policy changed",
        )
        require(
            job.get("allow_prompt_only_generation") is (not grounded),
            f"image job {job_id} prompt-only-generation policy changed",
        )
        if job_id != "base":
            identities = job.get("identity_reference_paths")
            require(isinstance(identities, list) and identities, f"image job {job_id} lacks identity reference")
            require(
                "references/canonical-base.png" in identities,
                f"image job {job_id} is not grounded to the canonical base",
            )
        if job_id in {"look-row-9", "look-row-10"}:
            require(job.get("packaging_eligible") is True, f"{job_id} is not packaging eligible")
            require(job.get("coherent_synthesis_required") is True, f"{job_id} lacks coherent synthesis")
            require(job.get("individual_cell_packaging_allowed") is False, f"{job_id} permits cell mixing")
        if job_id == "running-left" and job.get("derived_from"):
            decision = job.get("mirror_decision")
            require(isinstance(decision, dict), "derived running-left lacks mirror_decision")
            require(decision.get("approved") is True, "derived running-left was not explicitly approved")
            require(bool(str(decision.get("note", "")).strip()), "derived running-left lacks approval note")
    return manifest


def json_gate(run_dir: Path, relative: str, label: str) -> dict[str, Any]:
    data = read_json(secure_run_file(run_dir, relative, label), label)
    require(data.get("ok") is True, f"{label} did not pass")
    errors = data.get("errors", [])
    require(isinstance(errors, list), f"{label}.errors must be an array")
    require(not errors, f"{label} contains errors")
    return data


def text_pass_gate(run_dir: Path, relative: str, first_line: str, label: str) -> str:
    path = secure_run_file(run_dir, relative, label)
    text = path.read_text(encoding="utf-8")
    lines = [line.strip().lower() for line in text.splitlines() if line.strip()]
    require(bool(lines) and lines[0] == first_line, f"{label} first non-empty line must be {first_line}")
    return text


def validate_standard_review(review: dict[str, Any]) -> None:
    rows = review.get("rows", review.get("states"))
    require(
        isinstance(rows, list) and len(rows) == len(STATE_FRAMES),
        "standard structural review must contain exactly nine rows",
    )
    require(
        all(isinstance(row, dict) for row in rows),
        "standard structural review rows must be objects",
    )
    by_state = {row.get("state"): row for row in rows if isinstance(row, dict)}
    require(set(by_state) == set(STATE_FRAMES), "standard review must contain exactly nine protocol states")
    for state, frames in STATE_FRAMES.items():
        row = by_state[state]
        require(row.get("ok") is True, f"standard review state {state} did not pass")
        require(
            type(row.get("expected_frames")) is int
            and row["expected_frames"] == frames,
            f"{state} expected frame count changed",
        )
        require(
            type(row.get("actual_frames")) is int
            and row["actual_frames"] == frames,
            f"{state} has incomplete frames",
        )
        errors = row.get("errors")
        require(isinstance(errors, list) and not errors, f"{state} structural review contains errors")


def validate_cardinals(run_dir: Path, anchors: dict[str, Any]) -> None:
    require(anchors.get("directions") == ["000", "090", "180", "270"], "cardinal directions changed")
    anchor_rows = anchors.get("anchors")
    require(isinstance(anchor_rows, list) and len(anchor_rows) == 4, "cardinal extraction needs four anchors")
    require(
        [entry.get("direction") for entry in anchor_rows if isinstance(entry, dict)]
        == ["000", "090", "180", "270"],
        "cardinal anchor order changed",
    )
    text = secure_run_file(run_dir, "qa/cardinal-semantic-review.md", "cardinal semantic review").read_text(
        encoding="utf-8"
    )
    for degree in ("000", "090", "180", "270"):
        matching = [line.lower() for line in text.splitlines() if degree in line]
        require(
            matching
            and any(
                re.search(r"(?:—|--|:|\|)\s*pass\b", line) is not None
                and re.search(r"\bfail\b|\bnot\s+pass\b", line) is None
                for line in matching
            ),
            f"cardinal {degree} lacks an explicit pass",
        )


def validate_semantics(
    data: dict[str, Any], expected: tuple[tuple[str, str], ...], label: str, warnings: list[str]
) -> None:
    directions = data.get("directions")
    require(isinstance(directions, list) and len(directions) == len(expected), f"{label} direction count mismatch")
    seen: list[tuple[str, str]] = []
    for index, item in enumerate(directions):
        require(isinstance(item, dict), f"{label} direction {index} must be an object")
        degree = str(item.get("degree", item.get("degrees", "")))
        direction = str(item.get("expected", ""))
        seen.append((degree, direction))
        verdict = str(item.get("verdict", "")).strip().lower()
        require(verdict in {"pass", "warning", "fail"}, f"{label} {degree} has an invalid verdict")
        require(verdict != "fail", f"{label} {degree} has a fail verdict")
        evidence = any(bool(str(item.get(key, "")).strip()) for key in (
            "observed", "reason", "horizontal_evidence", "vertical_evidence"
        ))
        require(evidence, f"{label} {degree} lacks visual evidence")
        if verdict != "pass":
            warnings.append(f"{label} {degree}: {verdict}")
    require(tuple(seen) == expected, f"{label} must contain the exact clockwise direction semantics")


def validate_blind(run_dir: Path, atlas_sha: str, warnings: list[str]) -> dict[str, Any]:
    key = read_json(
        secure_run_file(run_dir, "qa/direction-blind-answer-key.json", "blind answer key"),
        "blind answer key",
    )
    key_sha = str(key.get("atlas_sha256", "")).removeprefix("sha256:")
    require(key_sha == atlas_sha, "blind answer key is for a different final atlas")
    pairs = key.get("pairs")
    require(isinstance(pairs, list), "blind answer key lacks pairs")
    pair_ids = [item.get("pair") for item in pairs if isinstance(item, dict)]
    require(tuple(pair_ids) == EXPECTED_BLIND_PAIRS, "blind answer key must contain seven horizontal and seven vertical pairs")
    key_by_pair: dict[str, dict[str, Any]] = {}
    for item in pairs:
        require(isinstance(item, dict), "blind answer key pair must be an object")
        pair_id = str(item["pair"])
        expected_axis = "horizontal" if pair_id.startswith("horizontal-") else "vertical"
        require(item.get("axis") == expected_axis, f"blind answer key {pair_id} axis changed")
        require(item.get("gate") in {"hard", "review"}, f"blind answer key {pair_id} gate is invalid")
        allowed_expected = (
            {"screen-left", "screen-right"}
            if expected_axis == "horizontal"
            else {"up", "down"}
        )
        for slot in ("A", "B"):
            expected = item.get(slot)
            require(isinstance(expected, dict), f"blind answer key {pair_id} {slot} is invalid")
            require(
                expected.get("expected_direction") in allowed_expected,
                f"blind answer key {pair_id} {slot} direction is invalid",
            )
            require(
                bool(str(expected.get("source_direction", "")).strip()),
                f"blind answer key {pair_id} {slot} lacks source_direction",
            )
        key_by_pair[pair_id] = item
    hard_pairs = {
        item["pair"] for item in pairs if isinstance(item, dict) and item.get("gate") == "hard"
    }
    require(hard_pairs == {"horizontal-4", "vertical-1"}, "blind cardinal hard gates changed")

    reviewer_votes: dict[str, dict[str, list[str]]] = {
        pair_id: {"A": [], "B": []} for pair_id in EXPECTED_BLIND_PAIRS
    }
    for reviewer in range(1, 4):
        verdict = read_json(
            secure_run_file(
                run_dir,
                f"qa/direction-blind-verdicts-{reviewer}.json",
                f"blind reviewer {reviewer} verdicts",
            ),
            f"blind reviewer {reviewer} verdicts",
        )
        verdict_pairs = verdict.get("pairs")
        require(isinstance(verdict_pairs, list) and len(verdict_pairs) == 14, f"blind reviewer {reviewer} is incomplete")
        require(
            tuple(item.get("pair") for item in verdict_pairs if isinstance(item, dict)) == EXPECTED_BLIND_PAIRS,
            f"blind reviewer {reviewer} pair set changed",
        )
        for item in verdict_pairs:
            require(isinstance(item, dict), f"blind reviewer {reviewer} pair must be an object")
            pair_id = str(item["pair"])
            axis = key_by_pair[pair_id]["axis"]
            allowed = (
                {"screen-left", "screen-right", "ambiguous"}
                if axis == "horizontal"
                else {"up", "down", "ambiguous"}
            )
            for slot in ("A", "B"):
                classification = item.get(slot)
                require(
                    classification in allowed,
                    f"blind reviewer {reviewer} {pair_id} {slot} classification is invalid",
                )
                reviewer_votes[pair_id][slot].append(classification)
            require(
                bool(str(item.get("reason", "")).strip()),
                f"blind reviewer {reviewer} {pair_id} lacks a reason",
            )

    combined = read_json(
        secure_run_file(run_dir, "qa/direction-blind-verdicts.json", "blind consensus"),
        "blind consensus",
    )
    combined_pairs = combined.get("pairs")
    require(isinstance(combined_pairs, list) and len(combined_pairs) == 14, "blind consensus is incomplete")
    require(
        tuple(item.get("pair") for item in combined_pairs if isinstance(item, dict))
        == EXPECTED_BLIND_PAIRS,
        "blind consensus pair set changed",
    )
    combined_by_pair: dict[str, dict[str, Any]] = {}
    for item in combined_pairs:
        require(isinstance(item, dict), "blind consensus pair must be an object")
        pair_id = str(item["pair"])
        require(bool(str(item.get("reason", "")).strip()), f"blind consensus {pair_id} lacks a reason")
        votes_record = item.get("votes")
        require(isinstance(votes_record, dict), f"blind consensus {pair_id} lacks votes")
        for slot in ("A", "B"):
            counts = Counter(reviewer_votes[pair_id][slot])
            winners = [value for value, count in counts.items() if count == max(counts.values())]
            require(
                len(winners) == 1 and counts[winners[0]] >= 2,
                f"blind consensus {pair_id} {slot} lacks a strict majority",
            )
            require(
                item.get(slot) == winners[0],
                f"blind consensus {pair_id} {slot} differs from reviewer majority",
            )
            recorded_counts = votes_record.get(slot)
            require(
                isinstance(recorded_counts, dict)
                and recorded_counts == dict(counts),
                f"blind consensus {pair_id} {slot} vote counts changed",
            )
        combined_by_pair[pair_id] = item
    blind = read_json(
        secure_run_file(run_dir, "qa/direction-blind-validation.json", "blind validation"),
        "blind validation",
    )
    validation_pairs = blind.get("pairs")
    require(isinstance(validation_pairs, list) and len(validation_pairs) == 14, "blind validation is incomplete")
    require(
        tuple(item.get("pair") for item in validation_pairs if isinstance(item, dict))
        == EXPECTED_BLIND_PAIRS,
        "blind validation pair set changed",
    )
    review_failure = False
    for item in validation_pairs:
        require(isinstance(item, dict), "blind validation pair must be an object")
        pair_id = str(item["pair"])
        expected_pair = key_by_pair[pair_id]
        require(
            item.get("axis") == expected_pair["axis"],
            f"blind validation {pair_id} axis differs from answer key",
        )
        require(
            item.get("gate") == expected_pair["gate"],
            f"blind validation {pair_id} gate differs from answer key",
        )
        for slot in ("A", "B"):
            result = item.get(slot)
            require(isinstance(result, dict), f"blind validation {pair_id} {slot} is invalid")
            observed = combined_by_pair[pair_id][slot]
            expected = expected_pair[slot]
            require(
                result.get("observed") == observed,
                f"blind validation {pair_id} {slot} differs from consensus",
            )
            require(
                result.get("expected") == expected["expected_direction"]
                and result.get("source_direction") == expected["source_direction"],
                f"blind validation {pair_id} {slot} differs from answer key",
            )
            calculated_pass = observed == expected["expected_direction"]
            require(
                result.get("pass") is calculated_pass,
                f"blind validation {pair_id} {slot} pass flag is inconsistent",
            )
            if pair_id in hard_pairs:
                require(calculated_pass, "blind cardinal hard gate failed")
            elif not calculated_pass:
                review_failure = True

    errors = blind.get("errors", [])
    blind_warnings = blind.get("warnings")
    unconfirmed = blind.get("unconfirmed", [])
    require(
        isinstance(errors, list)
        and isinstance(blind_warnings, list)
        and isinstance(unconfirmed, list),
        "blind validation result is malformed",
    )
    require(
        all(isinstance(item, str) and item.strip() for item in blind_warnings),
        "blind validation warnings must be non-empty strings",
    )
    require(
        blind.get("reviewRequired") is bool(blind_warnings),
        "blind validation reviewRequired is inconsistent with warnings",
    )
    if review_failure:
        require(
            blind.get("reviewRequired") is True and bool(blind_warnings),
            "blind review-gate failure must remain visible as a warning",
        )
    if blind.get("ok") is not True or errors or unconfirmed:
        resolution_path = run_dir / "qa" / "blind-review-resolution.json"
        require(lexists(resolution_path), "blind validation failed without an accepted minor resolution")
        resolution = read_json(
            secure_run_file(run_dir, "qa/blind-review-resolution.json", "blind review resolution"),
            "blind review resolution",
        )
        require(resolution.get("decision") == "accept", "blind review resolution is not accept")
        require(resolution.get("severity") == "minor", "only minor blind issues may be accepted")
        require(resolution.get("reviewed_by") in {"parent", "user"}, "blind resolution reviewer is invalid")
        failed = resolution.get("failed_checks", resolution.get("failedChecks"))
        evidence = resolution.get("evidence")
        require(isinstance(failed, list) and failed, "blind resolution lacks failed checks")
        require(bool(evidence), "blind resolution lacks labeled/continuity evidence")
        warnings.append("blind validation accepted through recorded minor resolution")
    for warning in blind_warnings:
        if isinstance(warning, str) and warning.strip():
            warnings.append(f"blind: {warning.strip()}")
    return blind


def validate_atlas_manifest(manifest: dict[str, Any]) -> None:
    layout = manifest.get("spritesheetLayout")
    require(isinstance(layout, dict), "extended atlas manifest lacks spritesheetLayout")
    expected = {
        "columns": 8,
        "rows": 11,
        "cellWidth": 192,
        "cellHeight": 208,
        "lookDirectionCount": 16,
    }
    require(all(layout.get(key) == value for key, value in expected.items()), "extended atlas layout is not Codex v2")
    require(layout.get("neutralLookFrame") == {"rowIndex": 0, "columnIndex": 6}, "neutral look frame changed")
    directions = manifest.get("lookDirections")
    require(isinstance(directions, list) and len(directions) == 16, "atlas manifest needs 16 look directions")
    for index, item in enumerate(directions):
        require(isinstance(item, dict), "atlas look direction must be an object")
        degrees = item.get("degrees")
        require(
            isinstance(degrees, (int, float)) and not isinstance(degrees, bool),
            "atlas look direction degrees must be numeric",
        )
        require(float(degrees) == float(LOOK_DIRECTIONS[index]), "atlas look direction degrees/order changed")
        require(item.get("rowIndex") == 9 + index // 8, "atlas look direction row changed")
        require(item.get("columnIndex") == index % 8, "atlas look direction column changed")


def rerun_atlas_validator(
    python: Path, hatch_dir: Path, atlas: Path, chroma_hex: str
) -> dict[str, Any]:
    secure_regular_file(python, "Python executable")
    validator = hatch_dir / "scripts" / "validate_atlas.py"
    secure_regular_file(validator, "hatch atlas validator")
    with tempfile.TemporaryDirectory(prefix="pet-factory-validate-") as raw_tmp:
        output = Path(raw_tmp) / "validation.json"
        completed = subprocess.run(
            [
                str(python),
                str(validator),
                str(atlas),
                "--json-out",
                str(output),
                "--chroma-key",
                chroma_hex,
                "--require-v2",
            ],
            check=False,
            capture_output=True,
            text=True,
        )
        if completed.returncode != 0:
            detail = (completed.stderr or completed.stdout).strip().splitlines()
            suffix = f": {detail[-1]}" if detail else ""
            raise PackageError(f"fresh hatch atlas validation failed{suffix}")
        data = json.loads(output.read_text(encoding="utf-8"))
        require(data.get("ok") is True, "fresh hatch atlas validation did not pass")
        return data


def collect_qa(
    run_dir: Path,
    project: dict[str, Any],
    chroma_hex: str,
    hatch_dir: Path,
    python: Path,
) -> tuple[dict[str, Any], list[str]]:
    warnings: list[str] = []
    atlas = secure_run_file(run_dir, "final/spritesheet-extended.webp", "final v2 spritesheet")
    atlas_sha = sha256_hex(atlas)
    structural = json_gate(run_dir, "qa/review.json", "standard structural review")
    validate_standard_review(structural)
    text_pass_gate(run_dir, "qa/standard-visual-qa.txt", "standard_qa=pass", "standard visual QA")

    anchors = json_gate(run_dir, "qa/cardinal-anchors.json", "cardinal anchors")
    validate_cardinals(run_dir, anchors)
    registration = read_json(
        secure_run_file(run_dir, "qa/look-row-9-registration.json", "look row 9 registration"),
        "look row 9 registration",
    )
    require(isinstance(registration.get("scale"), (int, float)) and registration["scale"] > 0, "look row 9 registration is invalid")
    secure_run_file(run_dir, "qa/look-row-9-registered.png", "registered look row 9")

    row9 = json_gate(run_dir, "qa/look-row-9-semantics.json", "look row 9 semantics")
    row10 = json_gate(run_dir, "qa/look-row-10-semantics.json", "look row 10 semantics")
    validate_semantics(row9, EXPECTED_LOOK[:8], "look row 9 semantics", warnings)
    validate_semantics(row10, EXPECTED_LOOK[8:], "look row 10 semantics", warnings)

    despill = json_gate(run_dir, "qa/chroma-despill-extended.json", "chroma despill")
    require(despill.get("alpha_preserved") is True, "chroma despill did not preserve alpha")
    persisted_validation = json_gate(run_dir, "final/validation-extended.json", "persisted v2 atlas validation")
    for key, expected in {
        "width": 1536,
        "height": 2288,
        "columns": 8,
        "rows": 11,
        "sprite_version_number": 2,
    }.items():
        require(persisted_validation.get(key) == expected, f"persisted atlas validation {key} mismatch")
    atlas_manifest = read_json(
        secure_run_file(run_dir, "final/spritesheet-extended.json", "extended atlas manifest"),
        "extended atlas manifest",
    )
    validate_atlas_manifest(atlas_manifest)
    fresh_validation = rerun_atlas_validator(python, hatch_dir, atlas, chroma_hex)

    blind = validate_blind(run_dir, atlas_sha, warnings)
    semantics = json_gate(run_dir, "qa/direction-semantics.json", "direction semantics")
    validate_semantics(semantics, EXPECTED_LOOK, "direction semantics", warnings)
    continuity = json_gate(run_dir, "qa/look-continuity.json", "look continuity")
    for warning in continuity.get("warnings", []):
        if isinstance(warning, str) and warning.strip():
            warnings.append(f"continuity: {warning.strip()}")
    text_pass_gate(run_dir, "qa/final-visual-qa.txt", "visual_qa=pass", "final visual QA")

    secure_run_file(run_dir, "qa/contact-sheet-extended.png", "extended contact sheet")
    secure_run_file(run_dir, "qa/look-directions.png", "look direction sheet")
    secure_run_file(run_dir, "frames/idle/00.png", "idle preview frame")
    for state in STATE_FRAMES:
        secure_run_file(run_dir, f"qa/previews/{state}.gif", f"{state} preview")

    for warning in structural.get("warnings", []):
        if isinstance(warning, str) and warning.strip():
            warnings.append(f"standard structural: {warning.strip()}")
    return (
        {
            "schemaVersion": 1,
            "kind": "CodexPetFactoryQASummary",
            "ok": True,
            "projectId": project["pet"]["id"],
            "spriteVersionNumber": 2,
            "atlasSha256": atlas_sha,
            "chromaKey": chroma_hex.upper(),
            "gates": {
                "imageGeneration": "passed",
                "standardStructural": "passed",
                "standardVisual": "passed",
                "cardinalSemantic": "passed",
                "lookRow9": "passed",
                "lookRow10": "passed",
                "despill": "passed",
                "atlasV2": "passed",
                "blindDirections": "passed",
                "directionSemantics": "passed",
                "lookContinuity": "passed",
                "finalVisual": "passed",
            },
            "warnings": sorted(set(warnings)),
            "freshAtlasValidation": {
                key: fresh_validation.get(key)
                for key in ("ok", "width", "height", "columns", "rows", "sprite_version_number")
            },
            "blindReviewRequired": bool(blind.get("reviewRequired")),
        },
        sorted(set(warnings)),
    )


def check_release_rights(
    project: dict[str, Any],
    project_path: Path,
    source_root: Path,
    allow_external: bool,
) -> tuple[Path | None, Path | None, str]:
    distribution = project["distribution"]
    rights = distribution["artworkRights"]
    license_path: Path | None = None
    attribution_path: Path | None = None
    if distribution["licensePath"].strip():
        license_path = resolve_recipe_source(
            project_path.parent,
            distribution["licensePath"],
            source_root,
            allow_external,
            "artwork license",
        )
    if distribution["attributionPath"].strip():
        attribution_path = resolve_recipe_source(
            project_path.parent,
            distribution["attributionPath"],
            source_root,
            allow_external,
            "source attribution",
        )
    if rights in {"owned", "licensed"} and license_path is not None:
        rights_note = f"美术权利标记为 `{rights}`。使用范围和署名见 `LICENSE` 与 `SOURCE_ATTRIBUTION.md`。"
    else:
        rights_note = (
            "This package is for private/local evaluation only. No redistribution or public-release "
            "rights are claimed by this package."
        )
    return license_path, attribution_path, rights_note


def snapshot_text_file(path: Path | None, label: str) -> str | None:
    if path is None:
        return None
    secure_regular_file(path, label)
    try:
        return path.read_bytes().decode("utf-8")
    except (OSError, UnicodeError) as exc:
        raise PackageError(f"{label} must be readable UTF-8 text") from exc


def enforce_release_rights(
    project: dict[str, Any], license_text: str | None, attribution_text: str | None
) -> None:
    distribution = project["distribution"]
    require(distribution["artworkRights"] in {"owned", "licensed"}, "release requires owned or licensed artwork rights")
    require(distribution["publicReleaseApproved"] is True, "release requires publicReleaseApproved=true")
    require(license_text is not None, "release requires a configured artwork license file")
    require(attribution_text is not None, "release requires a configured attribution file")
    for content, label in (
        (license_text, "artwork license"),
        (attribution_text, "source attribution"),
    ):
        assert content is not None
        require(bool(content.strip()), f"release {label} must not be empty")


def render_template(name: str, replacements: dict[str, str]) -> str:
    path = SKILL_DIR / "assets" / "templates" / name
    secure_regular_file(path, f"template {name}")
    text = path.read_text(encoding="utf-8")
    for key, value in replacements.items():
        text = text.replace("{{" + key + "}}", value)
    leftovers = re.findall(r"\{\{[A-Z0-9_]+\}\}", text)
    require(not leftovers, f"unresolved placeholders in {name}: {', '.join(leftovers)}")
    return text.rstrip() + "\n"


def action_table(motion: dict[str, Any]) -> str:
    lines = ["| 状态 | 帧数 | 动作 |", "|---|---:|---|"]
    for state, frames in STATE_FRAMES.items():
        plan = motion["states"][state]
        intent = " ".join(plan["intent"].split()).replace("|", "\\|")
        lines.append(f"| `{state}` | {frames} | {intent} |")
    look = " ".join(motion["look"]["motionBudget"].split()).replace("|", "\\|")
    lines.append(f"| `look` | 16 | {look} |")
    return "\n".join(lines)


def contains_secret(text: str) -> bool:
    return any(pattern.search(text) for pattern in SECRET_PATTERNS)


def sanitize_text(text: str, roots: Iterable[tuple[Path, str]]) -> str:
    if contains_secret(text):
        raise PackageError("text artifact contains a secret-like token")
    sanitized = text
    for root, marker in sorted(roots, key=lambda item: len(str(item[0])), reverse=True):
        raw = str(root)
        sanitized = sanitized.replace(raw, marker)
    sanitized = FILE_URI_PATTERN.sub("<redacted-file-uri>", sanitized)
    sanitized = UNC_PATH_PATTERN.sub("<redacted-unc-path>", sanitized)
    sanitized = WINDOWS_PATH_PATTERN.sub("<redacted-path>", sanitized)
    sanitized = POSIX_PATH_PATTERN.sub(lambda match: f"<redacted-path>/{Path(match.group(0)).name}", sanitized)
    return sanitized


def sanitize_value(value: Any, roots: Iterable[tuple[Path, str]]) -> Any:
    if isinstance(value, dict):
        return {key: sanitize_value(item, roots) for key, item in value.items()}
    if isinstance(value, list):
        return [sanitize_value(item, roots) for item in value]
    if isinstance(value, str):
        return sanitize_text(value, roots)
    return value


def copy_sanitized_text(source: Path, target: Path, roots: Iterable[tuple[Path, str]]) -> None:
    text = source.read_text(encoding="utf-8")
    atomic_write_text(target, sanitize_text(text, roots).rstrip() + "\n")


def write_sanitized_json(
    target: Path, value: dict[str, Any], roots: Iterable[tuple[Path, str]]
) -> None:
    clean = sanitize_value(value, roots)
    atomic_write_text(target, json.dumps(clean, ensure_ascii=False, indent=2, sort_keys=True) + "\n")


def package_checksums(package_dir: Path) -> None:
    lines = []
    for path in sorted(item for item in package_dir.rglob("*") if item.is_file()):
        if path.name == "SHA256SUMS":
            continue
        require(not path.is_symlink(), f"package contains symlink: {path.relative_to(package_dir)}")
        lines.append(f"{sha256_hex(path)}  {path.relative_to(package_dir).as_posix()}")
    atomic_write_text(package_dir / "SHA256SUMS", "\n".join(lines) + "\n")


def scan_package(package_dir: Path) -> None:
    allowed_top = {
        "pet.json",
        "spritesheet.webp",
        "README.md",
        "LICENSE",
        "SOURCE_ATTRIBUTION.md",
        "SHA256SUMS",
        "assets",
        "previews",
        "validation",
    }
    require({path.name for path in package_dir.iterdir()} == allowed_top, "package top-level allowlist changed")
    for path in package_dir.rglob("*"):
        require(not path.is_symlink(), f"package contains a symlink: {path.relative_to(package_dir)}")
        if path.is_file() and (path.suffix.lower() in TEXT_SUFFIXES or path.name in {"LICENSE", "SHA256SUMS"}):
            text = path.read_text(encoding="utf-8")
            require(not contains_secret(text), f"package contains a secret-like token: {path.relative_to(package_dir)}")
            require(not FILE_URI_PATTERN.search(text), f"package contains file URI: {path.relative_to(package_dir)}")
            require(not UNC_PATH_PATTERN.search(text), f"package contains UNC absolute path: {path.relative_to(package_dir)}")
            require(not WINDOWS_PATH_PATTERN.search(text), f"package contains Windows absolute path: {path.relative_to(package_dir)}")
            require(not POSIX_PATH_PATTERN.search(text), f"package contains local absolute path: {path.relative_to(package_dir)}")


def build_package(
    package_dir: Path,
    run_dir: Path,
    project_path: Path,
    source_root: Path,
    project: dict[str, Any],
    motion: dict[str, Any],
    qa_summary: dict[str, Any],
    license_text: str | None,
    supplied_attribution_text: str | None,
    rights_note: str,
) -> None:
    for directory in ("assets", "previews", "validation"):
        (package_dir / directory).mkdir(parents=True, exist_ok=True)
    roots = (
        (run_dir, "<run>"),
        (project_path.parent, "<project-root>"),
        (source_root, "<source-root>"),
    )
    pet = project["pet"]
    pet_json = {
        "id": pet["id"],
        "displayName": pet["displayName"],
        "description": pet["description"],
        "spriteVersionNumber": 2,
        "spritesheetPath": "spritesheet.webp",
    }
    write_sanitized_json(package_dir / "pet.json", pet_json, roots)
    shutil.copyfile(
        secure_run_file(run_dir, "final/spritesheet-extended.webp", "final v2 spritesheet"),
        package_dir / "spritesheet.webp",
    )
    require(
        sha256_hex(package_dir / "spritesheet.webp") == qa_summary["atlasSha256"],
        "final atlas changed after QA",
    )

    table = action_table(motion)
    readme = render_template(
        "package-readme.md",
        {
            "DISPLAY_NAME": pet["displayName"],
            "DESCRIPTION": pet["description"],
            "ACTION_TABLE": table,
            "PET_ID": pet["id"],
            "RIGHTS_NOTE": rights_note,
        },
    )
    atomic_write_text(package_dir / "README.md", sanitize_text(readme, roots))

    if (
        project["distribution"]["artworkRights"] in {"owned", "licensed"}
        and license_text is not None
    ):
        atomic_write_text(
            package_dir / "LICENSE",
            sanitize_text(license_text, roots).rstrip() + "\n",
        )
    else:
        local_license = (
            f"{pet['displayName']} artwork package\n\n"
            "Private/local evaluation only. No copyright license or redistribution right is granted "
            "for the character artwork or sprite atlas. Obtain permission from the relevant rights "
            "holder before sharing, publishing, or commercial use.\n"
        )
        atomic_write_text(package_dir / "LICENSE", local_license)

    if supplied_attribution_text is not None:
        atomic_write_text(
            package_dir / "SOURCE_ATTRIBUTION.md",
            sanitize_text(supplied_attribution_text, roots).rstrip() + "\n",
        )
    else:
        attributions = project["distribution"]["attributions"]
        attribution_text = "\n".join(f"- {item}" for item in attributions) or "No public attribution metadata was supplied."
        rendered = render_template(
            "source-attribution.md",
            {
                "DISPLAY_NAME": pet["displayName"],
                "ARTWORK_RIGHTS": project["distribution"]["artworkRights"],
                "ATTRIBUTIONS": attribution_text,
            },
        )
        atomic_write_text(package_dir / "SOURCE_ATTRIBUTION.md", sanitize_text(rendered, roots))

    shutil.copyfile(
        secure_run_file(run_dir, "frames/idle/00.png", "idle preview frame"),
        package_dir / "assets" / "preview.png",
    )
    shutil.copyfile(
        secure_run_file(run_dir, "qa/contact-sheet-extended.png", "extended contact sheet"),
        package_dir / "assets" / "contact-sheet.png",
    )
    shutil.copyfile(
        secure_run_file(run_dir, "qa/look-directions.png", "look direction sheet"),
        package_dir / "assets" / "look-directions.png",
    )
    for state in STATE_FRAMES:
        shutil.copyfile(
            secure_run_file(run_dir, f"qa/previews/{state}.gif", f"{state} preview"),
            package_dir / "previews" / f"{state}.gif",
        )

    validation_files = {
        "final/spritesheet-extended.json": "atlas.json",
        "qa/chroma-despill-extended.json": "chroma-despill.json",
        "qa/review.json": "standard-frame-review.json",
        "qa/standard-visual-qa.txt": "standard-visual-qa.txt",
        "qa/cardinal-anchors.json": "cardinal-anchors.json",
        "qa/cardinal-semantic-review.md": "cardinal-semantic-review.md",
        "qa/look-row-9-semantics.json": "look-row-9-semantics.json",
        "qa/look-row-10-semantics.json": "look-row-10-semantics.json",
        "qa/direction-blind-validation.json": "direction-blind-validation.json",
        "qa/direction-semantics.json": "direction-semantics.json",
        "qa/look-continuity.json": "look-continuity.json",
        "qa/final-visual-qa.txt": "final-visual-qa.txt",
        "final/validation-extended.json": "atlas-validation.json",
    }
    for source_rel, target_name in validation_files.items():
        source = secure_run_file(run_dir, source_rel, source_rel)
        target = package_dir / "validation" / target_name
        if source.suffix == ".json":
            write_sanitized_json(target, read_json(source, source_rel), roots)
        else:
            copy_sanitized_text(source, target, roots)
    resolution = run_dir / "qa" / "blind-review-resolution.json"
    if lexists(resolution):
        source = secure_run_file(run_dir, "qa/blind-review-resolution.json", "blind review resolution")
        write_sanitized_json(
            package_dir / "validation" / "blind-review-resolution.json",
            read_json(source, "blind review resolution"),
            roots,
        )
    write_sanitized_json(package_dir / "validation" / "qa-summary.json", qa_summary, roots)
    package_checksums(package_dir)
    scan_package(package_dir)


def deterministic_zip(package_dir: Path, output: Path) -> None:
    entries = [package_dir] + sorted(package_dir.rglob("*"), key=lambda path: path.relative_to(package_dir.parent).as_posix())
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in entries:
            relative = path.relative_to(package_dir.parent).as_posix()
            is_dir = path.is_dir()
            name = relative.rstrip("/") + ("/" if is_dir else "")
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = ((0o40755 if is_dir else 0o100644) << 16)
            info.compress_type = zipfile.ZIP_STORED if is_dir else zipfile.ZIP_DEFLATED
            info.flag_bits |= 0x800
            archive.writestr(info, b"" if is_dir else path.read_bytes(), compress_type=info.compress_type, compresslevel=9)


def release_targets(dist_dir: Path, pet_id: str) -> dict[str, Path]:
    return {
        "zip": dist_dir / f"{pet_id}.zip",
        "checksum": dist_dir / f"{pet_id}.zip.sha256",
        "notes": dist_dir / f"{pet_id}-RELEASE_NOTES.md",
        "plan": dist_dir / f"{pet_id}-release-plan.json",
    }


def stage_release_artifacts(
    package_dir: Path,
    stage: Path,
    targets: dict[str, Path],
    project: dict[str, Any],
    motion: dict[str, Any],
    qa_summary: dict[str, Any],
    digest: str,
    roots: Iterable[tuple[Path, str]],
) -> dict[str, Path]:
    pet = project["pet"]
    version = project["distribution"]["releaseVersion"]
    staged = {key: stage / target.name for key, target in targets.items()}
    deterministic_zip(package_dir, staged["zip"])
    zip_sha = sha256_hex(staged["zip"])
    atomic_write_text(staged["checksum"], f"{zip_sha}  {staged['zip'].name}\n")
    notes = render_template(
        "release-notes.md",
        {
            "DISPLAY_NAME": pet["displayName"],
            "VERSION": version,
            "DESCRIPTION": pet["description"],
            "ACTION_TABLE": action_table(motion),
            "PET_ID": pet["id"],
        },
    )
    atomic_write_text(staged["notes"], sanitize_text(notes, roots))
    plan = {
        "schemaVersion": 1,
        "kind": "CodexPetReleasePlan",
        "petId": pet["id"],
        "version": version,
        "tag": f"pet-{pet['id']}-v{version}",
        "title": f"{pet['displayName']} v{version}",
        "releaseNotes": targets["notes"].name,
        "assets": [
            {
                "file": staged["zip"].name,
                "sha256": zip_sha,
                "size": staged["zip"].stat().st_size,
            },
            {
                "file": staged["checksum"].name,
                "sha256": sha256_hex(staged["checksum"]),
                "size": staged["checksum"].stat().st_size,
            },
        ],
        "artworkRights": project["distribution"]["artworkRights"],
        "specDigest": digest,
        "buildDigest": digest,
        "releaseDigest": prepare.release_digest(project),
        "atlasSha256": qa_summary["atlasSha256"],
        "externalMutation": False,
        "publication": {
            "performed": False,
            "requiresSeparateExplicitAuthorization": True,
        },
    }
    write_sanitized_json(staged["plan"], plan, roots)
    for path in (staged["notes"], staged["plan"], staged["checksum"]):
        text = path.read_text(encoding="utf-8")
        require(not contains_secret(text), f"release artifact contains a secret-like token: {path.name}")
        require(not FILE_URI_PATTERN.search(text), f"release artifact contains a file URI: {path.name}")
        require(not UNC_PATH_PATTERN.search(text), f"release artifact contains a UNC path: {path.name}")
        require(not WINDOWS_PATH_PATTERN.search(text), f"release artifact contains a Windows path: {path.name}")
        require(not POSIX_PATH_PATTERN.search(text), f"release artifact contains a local path: {path.name}")
    return staged


def main() -> int:
    args = parse_args()
    try:
        raw_project_path = Path(args.project).expanduser()
        raw_motion_path = Path(args.motion_plan).expanduser()
        reject_symlink_chain(raw_project_path, "project recipe")
        reject_symlink_chain(raw_motion_path, "motion recipe")
        project_path = raw_project_path.resolve(strict=True)
        motion_path = raw_motion_path.resolve(strict=True)
        secure_regular_file(project_path, "project recipe")
        secure_regular_file(motion_path, "motion recipe")
        raw_source_root = (
            Path(args.source_root).expanduser()
            if args.source_root
            else project_path.parent
        )
        reject_symlink_chain(raw_source_root, "--source-root")
        source_root = (
            raw_source_root.resolve(strict=True)
            if args.source_root
            else project_path.parent
        )
        require(source_root.is_dir() and not source_root.is_symlink(), "--source-root must be a real directory")
        run_dir = Path(args.run_dir).expanduser()
        require(lexists(run_dir) and not run_dir.is_symlink() and run_dir.is_dir(), "--run-dir must be a real directory, not a symlink")
        run_dir = run_dir.resolve()
        package_root = safe_root(args.package_root, "--package-root")
        if args.mode == "release":
            require(bool(args.dist_dir), "--dist-dir is required in release mode")
        elif args.dist_dir:
            raise PackageError("--dist-dir is valid only in release mode")
        require(not args.replace_install or bool(args.install_root), "--replace-install requires --install-root")
        require(args.mode == "release" or not args.replace_release, "--replace-release is valid only in release mode")

        project = read_json(project_path, "project recipe")
        motion = read_json(motion_path, "motion recipe")
        try:
            prepare.validate_project(project)
            prepare.validate_motion_plan(motion, project["pet"]["id"])
        except prepare.FactoryInputError as exc:
            raise PackageError(str(exc)) from exc
        pet_id = project["pet"]["id"]
        hatch_dir = prepare.find_hatch_skill(args.hatch_skill_dir)
        state, _state_sha = read_json_snapshot(
            secure_run_file(run_dir, "factory-state.json", "factory state"),
            "factory state",
        )
        digest, source_inputs = recipe_digest(
            project,
            motion,
            state,
            run_dir,
            hatch_dir,
        )
        validate_factory_provenance(run_dir, project, motion, digest, state)
        hatch_request_sha = state.get("hatchRequestSha256")
        require(
            isinstance(hatch_request_sha, str)
            and re.fullmatch(r"sha256:[0-9a-f]{64}", hatch_request_sha) is not None,
            "factory state lacks a valid hatchRequestSha256",
        )
        request, chroma_hex = validate_request(
            run_dir,
            project,
            motion,
            hatch_request_sha,
        )
        try:
            expected_reference_inputs, persisted_inputs = prepare.validate_copied_sources(
                request,
                project,
                source_inputs,
                run_dir,
                require_recorded_paths=True,
            )
            require(
                persisted_inputs == source_inputs,
                "factory source input provenance changed",
            )
        except prepare.FactoryInputError as exc:
            raise PackageError(str(exc)) from exc
        validate_jobs(run_dir, expected_reference_inputs)

        python = Path(args.python).expanduser().resolve(strict=True)
        qa_summary, warnings = collect_qa(run_dir, project, chroma_hex, hatch_dir, python)
        license_path, attribution_path, rights_note = check_release_rights(
            project, project_path, source_root, args.allow_external_sources
        )
        license_text = snapshot_text_file(license_path, "artwork license")
        attribution_text = snapshot_text_file(attribution_path, "source attribution")
        if args.mode == "release":
            enforce_release_rights(project, license_text, attribution_text)

        package_target = package_root / pet_id
        require(
            not paths_overlap(package_target, run_dir),
            "package target and run directory must be disjoint",
        )
        ensure_target_available(package_target, args.replace_package, "--replace-package")
        install_root: Path | None = None
        install_target: Path | None = None
        if args.install_root:
            install_root = safe_root(args.install_root, "--install-root")
            install_target = install_root / pet_id
            require(
                not paths_overlap(install_target, run_dir),
                "install target and run directory must be disjoint",
            )
            require(
                not paths_overlap(install_target, package_target),
                "install and package targets must be disjoint",
            )
            ensure_target_available(install_target, args.replace_install, "--replace-install")

        dist_dir: Path | None = None
        release_target_paths: dict[str, Path] | None = None
        release: dict[str, str] | None = None
        if args.mode == "release":
            dist_dir = safe_root(args.dist_dir, "--dist-dir")
            require(
                not paths_overlap(dist_dir, run_dir),
                "dist and run directories must be disjoint",
            )
            require(
                not paths_overlap(dist_dir, package_target),
                "dist directory and package target must be disjoint",
            )
            if install_target is not None:
                require(
                    not paths_overlap(dist_dir, install_target),
                    "dist directory and install target must be disjoint",
                )
            release_target_paths = release_targets(dist_dir, pet_id)
            for target in release_target_paths.values():
                ensure_target_available(target, args.replace_release, "--replace-release")

        # Only create output roots after every recipe, provenance, rights, QA, target,
        # and overlap preflight has succeeded.
        package_root.mkdir(parents=True, exist_ok=True)
        if install_root is not None:
            install_root.mkdir(parents=True, exist_ok=True)
        if dist_dir is not None:
            dist_dir.mkdir(parents=True, exist_ok=True)

        roots = (
            (run_dir, "<run>"),
            (project_path.parent, "<project-root>"),
            (source_root, "<source-root>"),
        )
        with contextlib.ExitStack() as stack:
            package_stage_root = Path(
                stack.enter_context(
                    tempfile.TemporaryDirectory(
                        prefix=f".{pet_id}-package-", dir=package_root
                    )
                )
            )
            staged_package = package_stage_root / pet_id
            staged_package.mkdir()
            build_package(
                staged_package,
                run_dir,
                project_path,
                source_root,
                project,
                motion,
                qa_summary,
                license_text,
                attribution_text,
                rights_note,
            )
            commits: list[tuple[Path, Path, bool, str]] = [
                (staged_package, package_target, args.replace_package, "--replace-package")
            ]

            if install_root is not None and install_target is not None:
                install_stage_root = Path(
                    stack.enter_context(
                        tempfile.TemporaryDirectory(
                            prefix=f".{pet_id}-install-", dir=install_root
                        )
                    )
                )
                staged_install = install_stage_root / pet_id
                shutil.copytree(staged_package, staged_install, symlinks=False)
                scan_package(staged_install)
                commits.append(
                    (
                        staged_install,
                        install_target,
                        args.replace_install,
                        "--replace-install",
                    )
                )

            if dist_dir is not None and release_target_paths is not None:
                release_stage = Path(
                    stack.enter_context(
                        tempfile.TemporaryDirectory(
                            prefix=f".{pet_id}-release-", dir=dist_dir
                        )
                    )
                )
                staged_release = stage_release_artifacts(
                    staged_package,
                    release_stage,
                    release_target_paths,
                    project,
                    motion,
                    qa_summary,
                    digest,
                    roots,
                )
                for key in ("zip", "checksum", "notes", "plan"):
                    commits.append(
                        (
                            staged_release[key],
                            release_target_paths[key],
                            args.replace_release,
                            "--replace-release",
                        )
                    )
                release = {
                    key: str(path) for key, path in release_target_paths.items()
                }

            commit_targets(commits)

        result: dict[str, Any] = {
            "ok": True,
            "mode": args.mode,
            "projectId": pet_id,
            "specDigest": digest,
            "package": str(package_target),
            "installed": str(install_target) if install_target is not None else None,
            "release": release,
            "qa": {"ok": True, "warnings": warnings},
            "externalMutation": False,
        }
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except (PackageError, prepare.FactoryInputError, OSError, ValueError, subprocess.SubprocessError) as exc:
        print(f"pet-factory package failed: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
