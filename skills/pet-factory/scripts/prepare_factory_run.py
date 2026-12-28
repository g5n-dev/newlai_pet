#!/usr/bin/env python3
"""Prepare a hatch-pet run from reusable character and motion recipes."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit


STATE_FRAMES = {
    "idle": 6,
    "running-right": 8,
    "running-left": 8,
    "waving": 4,
    "jumping": 5,
    "failed": 8,
    "waiting": 6,
    "running": 6,
    "review": 6,
}

LOOK_DIRECTIONS = (
    "000",
    "022.5",
    "045",
    "067.5",
    "090",
    "112.5",
    "135",
    "157.5",
    "180",
    "202.5",
    "225",
    "247.5",
    "270",
    "292.5",
    "315",
    "337.5",
)

EXPECTED_ATLAS = {
    "columns": 8,
    "rows": 11,
    "cell_width": 192,
    "cell_height": 208,
    "width": 1536,
    "height": 2288,
}

EXPECTED_JOB_DEPENDENCIES = {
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
    "look-cardinals": list(STATE_FRAMES),
    "look-row-9": ["look-cardinals"],
    "look-row-10": ["look-cardinals", "look-row-9"],
}

STYLE_PRESETS = {
    "auto",
    "pixel",
    "plush",
    "clay",
    "sticker",
    "flat-vector",
    "3d-toy",
    "painterly",
    "brand-inspired",
}

PET_ID_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$")
CHROMA_PATTERN = re.compile(r"^(?:auto|#[0-9A-Fa-f]{6})$")
SEMVER_PATTERN = re.compile(r"^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$")


class FactoryInputError(ValueError):
    """Raised when a factory recipe violates the stable input contract."""


def read_json(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise FactoryInputError(f"file not found: {path}") from exc
    except json.JSONDecodeError as exc:
        raise FactoryInputError(f"invalid JSON in {path}: {exc}") from exc
    if not isinstance(value, dict):
        raise FactoryInputError(f"expected a JSON object: {path}")
    return value


def require_object(value: Any, context: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise FactoryInputError(f"{context} must be an object")
    return value


def require_list(value: Any, context: str) -> list[Any]:
    if not isinstance(value, list):
        raise FactoryInputError(f"{context} must be an array")
    return value


def require_text(value: Any, context: str, *, allow_empty: bool = False) -> str:
    if not isinstance(value, str):
        raise FactoryInputError(f"{context} must be a string")
    text = value.strip()
    if not allow_empty and not text:
        raise FactoryInputError(f"{context} must not be empty")
    if re.search(r"<!--\s*PET-FACTORY", text, re.IGNORECASE):
        raise FactoryInputError(f"{context} contains a reserved Pet Factory marker")
    return text


def require_keys(value: dict[str, Any], keys: set[str], context: str) -> None:
    missing = sorted(keys - value.keys())
    if missing:
        raise FactoryInputError(f"{context} is missing: {', '.join(missing)}")


def require_exact_keys(value: dict[str, Any], keys: set[str], context: str) -> None:
    require_keys(value, keys, context)
    extra = sorted(value.keys() - keys)
    if extra:
        raise FactoryInputError(f"{context} has unsupported fields: {', '.join(extra)}")


def compact_text(value: str) -> str:
    return " ".join(value.strip().split())


def hatch_sentence(value: str) -> str:
    normalized = compact_text(value)
    if normalized and normalized[-1] not in ".!?":
        normalized += "."
    return normalized


def validate_project(project: dict[str, Any]) -> None:
    require_exact_keys(
        project,
        {"schemaVersion", "kind", "pet", "identity", "visual", "distribution"},
        "project",
    )
    if project.get("schemaVersion") != 1:
        raise FactoryInputError("project.schemaVersion must be 1")
    if project.get("kind") != "CodexPetFactoryProject":
        raise FactoryInputError("project.kind must be CodexPetFactoryProject")

    pet = require_object(project.get("pet"), "project.pet")
    require_exact_keys(pet, {"id", "displayName", "description"}, "project.pet")
    pet_id = require_text(pet["id"], "project.pet.id")
    if not PET_ID_PATTERN.fullmatch(pet_id):
        raise FactoryInputError(
            "project.pet.id must be a 1-63 character lowercase ASCII slug"
        )
    require_text(pet["displayName"], "project.pet.displayName")
    require_text(pet["description"], "project.pet.description")

    identity = require_object(project.get("identity"), "project.identity")
    require_exact_keys(
        identity,
        {"concept", "references", "brand", "mustKeep", "avoid"},
        "project.identity",
    )
    concept = require_text(identity["concept"], "project.identity.concept", allow_empty=True)
    references = require_list(identity["references"], "project.identity.references")
    for index, reference in enumerate(references):
        ref = require_object(reference, f"project.identity.references[{index}]")
        require_exact_keys(
            ref,
            {"path", "role"},
            f"project.identity.references[{index}]",
        )
        require_text(ref["path"], f"project.identity.references[{index}].path")
        reference_role = require_text(
            ref["role"], f"project.identity.references[{index}].role"
        )
        if reference_role not in {"identity", "style", "prop", "look"}:
            raise FactoryInputError(
                f"project.identity.references[{index}].role is unsupported"
            )

    brand = require_object(identity["brand"], "project.identity.brand")
    require_exact_keys(
        brand,
        {"name", "brief", "discoveryFile", "sources"},
        "project.identity.brand",
    )
    brand_name = require_text(brand["name"], "project.identity.brand.name", allow_empty=True)
    brand_brief = require_text(brand["brief"], "project.identity.brand.brief", allow_empty=True)
    discovery_file = require_text(
        brand["discoveryFile"], "project.identity.brand.discoveryFile", allow_empty=True
    )
    for index, source in enumerate(require_list(brand["sources"], "project.identity.brand.sources")):
        source_text = require_text(
            source, f"project.identity.brand.sources[{index}]"
        )
        parsed_source = urlsplit(source_text)
        if parsed_source.scheme not in {"http", "https"} or not parsed_source.netloc:
            raise FactoryInputError(
                f"project.identity.brand.sources[{index}] must be an HTTP(S) URL"
            )

    for field in ("mustKeep", "avoid"):
        values = require_list(identity[field], f"project.identity.{field}")
        for index, value in enumerate(values):
            require_text(value, f"project.identity.{field}[{index}]")

    if not concept and not references and not brand_name:
        raise FactoryInputError(
            "project.identity needs a concept, at least one reference, or a brand name"
        )
    if brand_name and not concept and not references and (not brand_brief or not discovery_file):
        raise FactoryInputError(
            "a bare brand project requires brand.brief and brand.discoveryFile from discovery"
        )

    visual = require_object(project.get("visual"), "project.visual")
    require_exact_keys(
        visual,
        {"stylePreset", "styleNotes", "chromaKey"},
        "project.visual",
    )
    style_preset = require_text(
        visual["stylePreset"], "project.visual.stylePreset"
    )
    if style_preset not in STYLE_PRESETS:
        raise FactoryInputError("project.visual.stylePreset is unsupported")
    require_text(visual["styleNotes"], "project.visual.styleNotes", allow_empty=True)
    chroma_key = require_text(visual["chromaKey"], "project.visual.chromaKey")
    if not CHROMA_PATTERN.fullmatch(chroma_key):
        raise FactoryInputError("project.visual.chromaKey must be auto or #RRGGBB")

    distribution = require_object(project.get("distribution"), "project.distribution")
    require_exact_keys(
        distribution,
        {
            "releaseVersion",
            "artworkRights",
            "licensePath",
            "attributionPath",
            "attributions",
            "publicReleaseApproved",
        },
        "project.distribution",
    )
    version = require_text(
        distribution["releaseVersion"], "project.distribution.releaseVersion"
    )
    if not SEMVER_PATTERN.fullmatch(version):
        raise FactoryInputError(
            "project.distribution.releaseVersion must be semantic version text"
        )
    artwork_rights = require_text(
        distribution["artworkRights"], "project.distribution.artworkRights"
    )
    if artwork_rights not in {
        "owned",
        "licensed",
        "unknown",
        "private-use-only",
    }:
        raise FactoryInputError("project.distribution.artworkRights is unsupported")
    require_text(distribution["licensePath"], "project.distribution.licensePath", allow_empty=True)
    require_text(
        distribution["attributionPath"],
        "project.distribution.attributionPath",
        allow_empty=True,
    )
    for index, value in enumerate(
        require_list(distribution["attributions"], "project.distribution.attributions")
    ):
        require_text(value, f"project.distribution.attributions[{index}]")
    if not isinstance(distribution["publicReleaseApproved"], bool):
        raise FactoryInputError("project.distribution.publicReleaseApproved must be boolean")


def validate_motion_plan(motion: dict[str, Any], project_id: str) -> None:
    require_exact_keys(
        motion,
        {"schemaVersion", "kind", "projectId", "persona", "physicalMechanics", "states", "look"},
        "motion",
    )
    if motion.get("schemaVersion") != 1:
        raise FactoryInputError("motion.schemaVersion must be 1")
    if motion.get("kind") != "CodexPetMotionPlan":
        raise FactoryInputError("motion.kind must be CodexPetMotionPlan")
    if motion.get("projectId") != project_id:
        raise FactoryInputError("motion.projectId must match project.pet.id")

    persona = require_object(motion.get("persona"), "motion.persona")
    require_exact_keys(
        persona,
        {"core", "energy", "comicTiming", "signatureReaction", "neverBreak"},
        "motion.persona",
    )
    for field in ("core", "comicTiming", "signatureReaction"):
        require_text(persona[field], f"motion.persona.{field}")
    energy = require_text(persona["energy"], "motion.persona.energy")
    if energy not in {"quiet", "balanced", "high"}:
        raise FactoryInputError("motion.persona.energy must be quiet, balanced, or high")
    for index, value in enumerate(require_list(persona["neverBreak"], "motion.persona.neverBreak")):
        require_text(value, f"motion.persona.neverBreak[{index}]")

    mechanics = require_object(motion.get("physicalMechanics"), "motion.physicalMechanics")
    require_exact_keys(
        mechanics,
        {
            "bodyType",
            "mass",
            "locomotion",
            "stableAnchor",
            "greetingFeature",
            "movableParts",
            "asymmetricFeatures",
            "attachedProps",
            "intentionalNegativeSpaces",
        },
        "motion.physicalMechanics",
    )
    body_type = require_text(
        mechanics["bodyType"], "motion.physicalMechanics.bodyType"
    )
    if body_type not in {
        "humanoid",
        "quadruped",
        "blob",
        "winged",
        "wire",
        "rigid-object",
        "floating",
        "other",
    }:
        raise FactoryInputError("motion.physicalMechanics.bodyType is unsupported")
    for field in ("mass", "locomotion", "stableAnchor", "greetingFeature"):
        require_text(mechanics[field], f"motion.physicalMechanics.{field}")
    for field in (
        "movableParts",
        "asymmetricFeatures",
        "attachedProps",
        "intentionalNegativeSpaces",
    ):
        for index, value in enumerate(
            require_list(mechanics[field], f"motion.physicalMechanics.{field}")
        ):
            require_text(value, f"motion.physicalMechanics.{field}[{index}]")

    states = require_object(motion.get("states"), "motion.states")
    if set(states) != set(STATE_FRAMES):
        missing = sorted(set(STATE_FRAMES) - set(states))
        extra = sorted(set(states) - set(STATE_FRAMES))
        raise FactoryInputError(
            f"motion.states must contain exactly the nine protocol states; missing={missing}, extra={extra}"
        )
    for state, expected_frames in STATE_FRAMES.items():
        plan = require_object(states[state], f"motion.states.{state}")
        require_exact_keys(
            plan,
            {
                "frames",
                "intent",
                "motionCarrier",
                "stableAnchor",
                "beats",
                "loopClosure",
            },
            f"motion.states.{state}",
        )
        if plan["frames"] != expected_frames:
            raise FactoryInputError(
                f"motion.states.{state}.frames must be {expected_frames}"
            )
        require_text(plan["intent"], f"motion.states.{state}.intent")
        require_text(
            plan["motionCarrier"], f"motion.states.{state}.motionCarrier"
        )
        require_text(
            plan["stableAnchor"], f"motion.states.{state}.stableAnchor"
        )
        beats = require_list(plan["beats"], f"motion.states.{state}.beats")
        if len(beats) != expected_frames:
            raise FactoryInputError(
                f"motion.states.{state}.beats must contain {expected_frames} entries"
            )
        for index, beat in enumerate(beats):
            require_text(beat, f"motion.states.{state}.beats[{index}]")
        require_text(plan["loopClosure"], f"motion.states.{state}.loopClosure")

    look = require_object(motion.get("look"), "motion.look")
    require_exact_keys(
        look,
        {
            "leader",
            "stableAnchor",
            "followers",
            "propRule",
            "motionBudget",
            "wholeSpriteRotation",
            "cardinals",
        },
        "motion.look",
    )
    for field in ("leader", "stableAnchor", "propRule", "motionBudget"):
        require_text(look[field], f"motion.look.{field}")
    for index, value in enumerate(require_list(look["followers"], "motion.look.followers")):
        require_text(value, f"motion.look.followers[{index}]")
    if look["wholeSpriteRotation"] is not False:
        raise FactoryInputError("motion.look.wholeSpriteRotation must be false")
    cardinals = require_object(look["cardinals"], "motion.look.cardinals")
    if set(cardinals) != {"000", "090", "180", "270"}:
        raise FactoryInputError("motion.look.cardinals must contain exactly 000, 090, 180, and 270")
    for degree, value in cardinals.items():
        require_text(value, f"motion.look.cardinals.{degree}")


def validate_hatch_request(
    request: dict[str, Any], project: dict[str, Any], motion: dict[str, Any]
) -> None:
    if request.get("pet_id") != project["pet"]["id"]:
        raise FactoryInputError("hatch request pet_id does not match project.pet.id")
    if request.get("display_name") != project["pet"]["displayName"].strip():
        raise FactoryInputError(
            "hatch request display_name does not match project.pet.displayName"
        )
    if request.get("description") != hatch_sentence(project["pet"]["description"]):
        raise FactoryInputError(
            "hatch request description does not match project.pet.description"
        )
    if request.get("sprite_version_number") != 2:
        raise FactoryInputError("hatch request must use sprite_version_number 2")
    if request.get("style_preset") != project["visual"]["stylePreset"]:
        raise FactoryInputError("hatch request style_preset does not match project.visual")
    if request.get("style_notes") != project["visual"]["styleNotes"]:
        raise FactoryInputError("hatch request style_notes does not match project.visual")

    brand = project["identity"]["brand"]
    expected_fields = {
        "pet_notes": build_pet_notes(project, motion),
        "brand_name": compact_text(brand["name"]),
        "brand_brief": compact_text(brand["brief"]),
        "brand_sources": [compact_text(source) for source in brand["sources"]],
    }
    for field, expected in expected_fields.items():
        if request.get(field) != expected:
            raise FactoryInputError(f"hatch request {field} does not match the recipe")

    chroma = require_object(request.get("chroma_key"), "hatch request chroma_key")
    chroma_hex = chroma.get("hex")
    chroma_rgb = chroma.get("rgb")
    if (
        not isinstance(chroma_hex, str)
        or not re.fullmatch(r"#[0-9A-Fa-f]{6}", chroma_hex)
        or not isinstance(chroma_rgb, list)
        or len(chroma_rgb) != 3
        or any(type(channel) is not int or not 0 <= channel <= 255 for channel in chroma_rgb)
    ):
        raise FactoryInputError("hatch request chroma_key color is malformed")
    decoded_rgb = [
        int(chroma_hex[index : index + 2], 16) for index in (1, 3, 5)
    ]
    if decoded_rgb != chroma_rgb:
        raise FactoryInputError("hatch request chroma_key hex/rgb values disagree")
    require_text(chroma.get("name"), "hatch request chroma_key.name")
    chroma_selection = require_text(
        chroma.get("selection"), "hatch request chroma_key.selection"
    )
    configured_chroma = project["visual"]["chromaKey"]
    if configured_chroma == "auto":
        if chroma_selection not in {"auto", "fallback"}:
            raise FactoryInputError("hatch request chroma_key must be auto-selected")
    elif (
        chroma_selection != "manual"
        or str(chroma.get("hex", "")).upper() != configured_chroma.upper()
    ):
        raise FactoryInputError("hatch request chroma_key does not match project.visual")

    atlas = require_object(request.get("atlas"), "hatch request atlas")
    for field, expected in EXPECTED_ATLAS.items():
        if atlas.get(field) != expected:
            raise FactoryInputError(
                f"hatch request atlas.{field} must be {expected}"
            )

    rows = require_list(request.get("rows"), "hatch request rows")
    if len(rows) != 11:
        raise FactoryInputError("hatch request must contain exactly 11 atlas rows")
    for row_index, (state, frames) in enumerate(STATE_FRAMES.items()):
        row = require_object(rows[row_index], f"hatch request rows[{row_index}]")
        if (
            row.get("state") != state
            or row.get("row") != row_index
            or row.get("frames") != frames
        ):
            raise FactoryInputError(
                f"hatch request row {row_index} must be {state} with {frames} frames"
            )
    for row_index, expected_directions in (
        (9, LOOK_DIRECTIONS[:8]),
        (10, LOOK_DIRECTIONS[8:]),
    ):
        row = require_object(rows[row_index], f"hatch request rows[{row_index}]")
        if (
            row.get("state") != f"look-row-{row_index}"
            or row.get("row") != row_index
            or row.get("frames") != 8
            or row.get("directions") != list(expected_directions)
        ):
            raise FactoryInputError(
                f"hatch request row {row_index} violates the v2 look contract"
            )


def expected_job_metadata(job_id: str) -> tuple[str, str, str | None, str]:
    if job_id == "base":
        return "base-pet", "prompts/base-pet.md", None, "decoded/base.png"
    if job_id in STATE_FRAMES:
        return (
            "row-strip",
            f"prompts/rows/{job_id}.md",
            f"prompts/row-retries/{job_id}.md",
            f"decoded/{job_id}.png",
        )
    if job_id == "look-cardinals":
        return (
            "look-cardinal-strip",
            "prompts/look-cardinals.md",
            None,
            "decoded/look-cardinals.png",
        )
    return (
        "look-row-strip",
        f"prompts/rows/{job_id}.md",
        f"prompts/row-retries/{job_id}.md",
        f"decoded/{job_id}.png",
    )


def validate_hatch_jobs(
    manifest: dict[str, Any],
    run_dir: Path,
    expected_reference_inputs: list[str],
) -> None:
    if type(manifest.get("schema_version")) is not int or manifest.get("schema_version") != 1:
        raise FactoryInputError("imagegen-jobs schema_version must be 1")
    if manifest.get("run_dir") != str(run_dir):
        raise FactoryInputError("imagegen-jobs run_dir does not match the prepared run")
    if manifest.get("primary_generation_skill") != "$imagegen":
        raise FactoryInputError("imagegen-jobs primary_generation_skill must be $imagegen")

    jobs = require_list(manifest.get("jobs"), "imagegen-jobs.jobs")
    by_id: dict[str, dict[str, Any]] = {}
    for index, raw_job in enumerate(jobs):
        job = require_object(raw_job, f"imagegen-jobs.jobs[{index}]")
        job_id = require_text(job.get("id"), f"imagegen-jobs.jobs[{index}].id")
        if job_id in by_id:
            raise FactoryInputError(f"duplicate hatch job id: {job_id}")
        by_id[job_id] = job
    if set(by_id) != set(EXPECTED_JOB_DEPENDENCIES):
        missing = sorted(set(EXPECTED_JOB_DEPENDENCIES) - set(by_id))
        extra = sorted(set(by_id) - set(EXPECTED_JOB_DEPENDENCIES))
        raise FactoryInputError(
            f"hatch job graph changed; missing={missing}, extra={extra}"
        )

    status_by_id: dict[str, str] = {}
    for job_id, job in by_id.items():
        status = require_text(
            job.get("status"), f"imagegen-jobs job {job_id}.status"
        )
        if status not in {"pending", "complete"}:
            raise FactoryInputError(f"hatch job {job_id} has unsupported status")
        status_by_id[job_id] = status

    base_inputs = require_list(
        by_id["base"].get("input_images"), "imagegen-jobs job base.input_images"
    )
    reference_inputs = [
        require_text(
            require_object(image, "imagegen-jobs job base.input_images[]").get("path"),
            "imagegen-jobs job base.input_images[].path",
        )
        for image in base_inputs
    ]
    if any(
        not re.fullmatch(r"references/reference-[0-9]{2}\.[A-Za-z0-9]+", path)
        for path in reference_inputs
    ):
        raise FactoryInputError("hatch base inputs must contain only copied references")
    if reference_inputs != expected_reference_inputs:
        raise FactoryInputError(
            "hatch base inputs do not match pet_request copied references"
        )

    for job_id, expected_dependencies in EXPECTED_JOB_DEPENDENCIES.items():
        job = by_id[job_id]
        dependencies = require_list(
            job.get("depends_on"),
            f"imagegen-jobs job {job_id}.depends_on",
        )
        if dependencies != expected_dependencies:
            raise FactoryInputError(
                f"hatch job {job_id} dependencies changed: {dependencies}"
            )
        if status_by_id[job_id] == "complete":
            incomplete_dependencies = [
                dependency
                for dependency in expected_dependencies
                if status_by_id[dependency] != "complete"
            ]
            if incomplete_dependencies:
                raise FactoryInputError(
                    f"completed hatch job {job_id} has incomplete dependencies: "
                    f"{incomplete_dependencies}"
                )
        expected_kind, expected_prompt, expected_retry, expected_output = (
            expected_job_metadata(job_id)
        )
        if job.get("kind") != expected_kind:
            raise FactoryInputError(f"hatch job {job_id} kind changed")
        if job.get("generation_skill") != "$imagegen":
            raise FactoryInputError(f"hatch job {job_id} must use $imagegen")
        expected_grounded = job_id != "base" or bool(reference_inputs)
        if job.get("requires_grounded_generation") is not expected_grounded:
            raise FactoryInputError(
                f"hatch job {job_id} grounded-generation policy changed"
            )
        if job.get("allow_prompt_only_generation") is not (not expected_grounded):
            raise FactoryInputError(
                f"hatch job {job_id} prompt-only policy changed"
            )
        if job.get("prompt_file") != expected_prompt:
            raise FactoryInputError(f"hatch job {job_id} prompt_file changed")
        if job.get("retry_prompt_file") != expected_retry:
            raise FactoryInputError(f"hatch job {job_id} retry_prompt_file changed")
        if job.get("output_path") != expected_output:
            raise FactoryInputError(f"hatch job {job_id} output_path changed")

        for context, path_text in (
            ("prompt_file", expected_prompt),
            ("retry_prompt_file", expected_retry),
            ("output_path", expected_output),
        ):
            if path_text is None:
                continue
            target = run_dir / path_text
            assert_safe_run_path(run_dir, target)
            if context != "output_path" and not target.is_file():
                raise FactoryInputError(
                    f"hatch job {job_id} {context} is missing: {target}"
                )

        input_images = require_list(
            job.get("input_images"), f"imagegen-jobs job {job_id}.input_images"
        )
        expected_inputs = list(reference_inputs)
        if job_id in STATE_FRAMES:
            expected_inputs.extend(
                [
                    f"references/layout-guides/{job_id}.png",
                    "references/canonical-base.png",
                ]
            )
            if job_id == "running-left":
                expected_inputs.append("decoded/running-right.png")
        elif job_id == "look-cardinals":
            expected_inputs.extend(
                [
                    "references/layout-guides/look-cardinals.png",
                    "references/canonical-base.png",
                    "qa/contact-sheet.png",
                ]
            )
        elif job_id in {"look-row-9", "look-row-10"}:
            expected_inputs.extend(
                [
                    f"references/layout-guides/{job_id}.png",
                    "references/canonical-base.png",
                    "qa/contact-sheet.png",
                    "decoded/look-anchors-approved.png",
                ]
            )
            if job_id == "look-row-10":
                expected_inputs.append("decoded/look-row-9.png")
        actual_inputs: list[str] = []
        for image_index, raw_image in enumerate(input_images):
            image_record = require_object(
                raw_image,
                f"imagegen-jobs job {job_id}.input_images[{image_index}]",
            )
            image_path_text = require_text(
                image_record.get("path"),
                f"imagegen-jobs job {job_id}.input_images[{image_index}].path",
            )
            actual_inputs.append(image_path_text)
            require_text(
                image_record.get("role"),
                f"imagegen-jobs job {job_id}.input_images[{image_index}].role",
            )
            image_path = Path(image_path_text)
            if image_path.is_absolute() or ".." in image_path.parts:
                raise FactoryInputError(
                    f"hatch job {job_id} input image must stay inside the run"
                )
            allowed_image = (
                re.fullmatch(r"references/reference-[0-9]{2}\.[A-Za-z0-9]+", image_path_text)
                or re.fullmatch(
                    r"references/layout-guides/[a-z0-9.-]+\.png",
                    image_path_text,
                )
                or image_path_text == "references/canonical-base.png"
                or image_path_text == "decoded/running-right.png"
                or image_path_text == "decoded/look-anchors-approved.png"
                or image_path_text == "decoded/look-row-9.png"
                or image_path_text == "qa/contact-sheet.png"
            )
            if not allowed_image:
                raise FactoryInputError(
                    f"hatch job {job_id} has unexpected input image: {image_path_text}"
                )
            assert_safe_run_path(run_dir, run_dir / image_path)
        if actual_inputs != expected_inputs:
            raise FactoryInputError(f"hatch job {job_id} input image contract changed")

        if job_id != "base":
            if job.get("identity_reference_paths") != [
                "references/canonical-base.png"
            ]:
                raise FactoryInputError(
                    f"hatch job {job_id} identity_reference_paths changed"
                )
            if job.get("parallelizable_after") != expected_dependencies:
                raise FactoryInputError(
                    f"hatch job {job_id} parallelizable_after changed"
                )

        if job_id == "running-left":
            derivation = require_object(
                job.get("derivation_policy"),
                "imagegen-jobs job running-left.derivation_policy",
            )
            expected_derivation = {
                "may_derive": True,
                "may_derive_from": "running-right",
                "derivation": "framewise-horizontal-mirror-preserving-order",
                "requires_explicit_approval": True,
                "fallback_generation_skill": "$imagegen",
            }
            mirror_policy = require_object(
                job.get("mirror_policy"),
                "imagegen-jobs job running-left.mirror_policy",
            )
            if derivation != expected_derivation or mirror_policy != expected_derivation:
                raise FactoryInputError(
                    "hatch running-left derivation approval policy changed"
                )

        if job_id == "look-cardinals" and job.get("packaging_eligible") is not False:
            raise FactoryInputError(
                "hatch look-cardinals packaging policy changed"
            )
        if job_id in {"look-row-9", "look-row-10"} and (
            job.get("coherent_synthesis_required") is not True
            or job.get("individual_cell_packaging_allowed") is not False
            or job.get("packaging_eligible") is not True
        ):
            raise FactoryInputError(f"hatch job {job_id} packaging policy changed")

        output_path = Path(expected_output)
        if output_path.is_absolute() or ".." in output_path.parts:
            raise FactoryInputError(
                f"hatch job {job_id} output_path must stay inside the run"
            )
        if status_by_id[job_id] == "complete":
            completed_output = run_dir / output_path
            assert_safe_run_path(run_dir, completed_output)
            if not completed_output.is_file():
                raise FactoryInputError(
                    f"completed hatch job {job_id} is missing its output"
                )


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return "sha256:" + digest.hexdigest()


def sha256_bytes(payload: bytes) -> str:
    return "sha256:" + hashlib.sha256(payload).hexdigest()


def canonical_digest_from_hashes(
    project: dict[str, Any],
    motion: dict[str, Any],
    input_hashes: list[tuple[str, str]] | None = None,
) -> str:
    build_project = {key: value for key, value in project.items() if key != "distribution"}
    file_inputs = [
        {"role": role, "sha256": file_sha}
        for role, file_sha in (input_hashes or [])
    ]
    payload = json.dumps(
        {"project": build_project, "motion": motion, "inputFiles": file_inputs},
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return "sha256:" + hashlib.sha256(payload).hexdigest()


def canonical_digest(
    project: dict[str, Any],
    motion: dict[str, Any],
    input_files: list[tuple[str, Path]] | None = None,
) -> str:
    return canonical_digest_from_hashes(
        project,
        motion,
        [
            (role, sha256_file(path))
            for role, path in (input_files or [])
        ],
    )


def read_source_snapshot(path: Path, context: str) -> bytes:
    """Read one stable regular-file snapshot without following a last-hop symlink."""
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
    try:
        descriptor = os.open(path, flags)
    except OSError as exc:
        raise FactoryInputError(f"could not snapshot {context}: {path}: {exc}") from exc
    try:
        before = os.fstat(descriptor)
        if not stat.S_ISREG(before.st_mode):
            raise FactoryInputError(f"{context} is not a regular file: {path}")
        chunks: list[bytes] = []
        while True:
            chunk = os.read(descriptor, 1024 * 1024)
            if not chunk:
                break
            chunks.append(chunk)
        after = os.fstat(descriptor)
        def identity(value: os.stat_result) -> tuple[int, int, int, int, int]:
            return (
                value.st_dev,
                value.st_ino,
                value.st_size,
                value.st_mtime_ns,
                value.st_ctime_ns,
            )
        if identity(before) != identity(after):
            raise FactoryInputError(f"{context} changed while it was being snapshotted")
        return b"".join(chunks)
    finally:
        os.close(descriptor)


def release_digest(project: dict[str, Any]) -> str:
    payload = json.dumps(
        project["distribution"],
        ensure_ascii=False,
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    return "sha256:" + hashlib.sha256(payload).hexdigest()


def resolve_from(
    base: Path,
    value: str,
    *,
    source_root: Path,
    allow_external: bool,
) -> Path:
    candidate = Path(value).expanduser()
    resolved = (candidate if candidate.is_absolute() else base / candidate).resolve()
    if not allow_external and not resolved.is_relative_to(source_root):
        raise FactoryInputError(
            f"source escapes the allowed root {source_root}: {resolved}; "
            "copy it under the project or pass --allow-external-sources explicitly"
        )
    return resolved


def assert_safe_run_path(run_dir: Path, target: Path) -> None:
    try:
        relative = target.relative_to(run_dir)
    except ValueError as exc:
        raise FactoryInputError(f"run path escapes {run_dir}: {target}") from exc
    current = run_dir
    if current.is_symlink():
        raise FactoryInputError(f"run directory must not be a symlink: {run_dir}")
    for part in relative.parts:
        current = current / part
        if current.is_symlink():
            raise FactoryInputError(f"symlink is not allowed inside a run: {current}")
    if not target.resolve(strict=False).is_relative_to(run_dir):
        raise FactoryInputError(f"resolved run path escapes {run_dir}: {target}")


def safe_run_file(run_dir: Path, value: str, context: str) -> Path:
    candidate = Path(value).expanduser()
    target = candidate if candidate.is_absolute() else run_dir / candidate
    assert_safe_run_path(run_dir, target)
    if not target.is_file():
        raise FactoryInputError(f"{context} is not a regular run file: {target}")
    return target


def safe_mkdir(run_dir: Path, target: Path) -> None:
    assert_safe_run_path(run_dir, target)
    target.mkdir(parents=True, exist_ok=True)
    assert_safe_run_path(run_dir, target)
    if not target.is_dir():
        raise FactoryInputError(f"expected a run directory: {target}")


def safe_write_text(run_dir: Path, target: Path, value: str) -> None:
    assert_safe_run_path(run_dir, target)
    if target.exists() and not target.is_file():
        raise FactoryInputError(f"refusing to replace a non-file run path: {target}")
    safe_mkdir(run_dir, target.parent)
    prior_mode = target.stat().st_mode & 0o777 if target.exists() else 0o644
    file_descriptor, temporary_name = tempfile.mkstemp(
        dir=target.parent, prefix=f".{target.name}.tmp-"
    )
    temporary_path = Path(temporary_name)
    try:
        with os.fdopen(file_descriptor, "w", encoding="utf-8") as destination:
            destination.write(value)
        os.chmod(temporary_path, prior_mode)
        os.replace(temporary_path, target)
    finally:
        if temporary_path.exists():
            temporary_path.unlink()


def safe_copy2(run_dir: Path, source: Path, target: Path) -> None:
    assert_safe_run_path(run_dir, target)
    if target.exists() and not target.is_file():
        raise FactoryInputError(f"refusing to replace a non-file run path: {target}")
    safe_mkdir(run_dir, target.parent)
    file_descriptor, temporary_name = tempfile.mkstemp(
        dir=target.parent, prefix=f".{target.name}.tmp-"
    )
    os.close(file_descriptor)
    temporary_path = Path(temporary_name)
    try:
        shutil.copy2(source, temporary_path)
        os.replace(temporary_path, target)
    finally:
        if temporary_path.exists():
            temporary_path.unlink()


def write_private_snapshot(snapshot_dir: Path, name: str, payload: bytes) -> Path:
    target = snapshot_dir / name
    if target.parent != snapshot_dir or target.name != name:
        raise FactoryInputError(f"invalid source snapshot name: {name}")
    descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        with os.fdopen(descriptor, "wb") as destination:
            destination.write(payload)
            destination.flush()
            os.fsync(destination.fileno())
    except Exception:
        if target.exists():
            target.unlink()
        raise
    return target


def remove_source_snapshot_dir(snapshot_dir: Path | None) -> None:
    if snapshot_dir is None or not os.path.lexists(snapshot_dir):
        return
    if snapshot_dir.is_symlink() or not snapshot_dir.is_dir():
        snapshot_dir.unlink()
        return
    shutil.rmtree(snapshot_dir)


def expected_source_roles(project: dict[str, Any]) -> list[str]:
    roles = [
        f"reference-{index}:{reference['role']}"
        for index, reference in enumerate(
            project["identity"]["references"], start=1
        )
    ]
    if project["identity"]["brand"]["discoveryFile"].strip():
        roles.append("brand-discovery")
    return roles


def validate_source_input_records(
    project: dict[str, Any],
    raw_records: Any,
    *,
    require_run_copies: bool,
) -> list[dict[str, str]]:
    records = require_list(raw_records, "factory state sourceInputs")
    expected_roles = expected_source_roles(project)
    if len(records) != len(expected_roles):
        raise FactoryInputError("factory sourceInputs count does not match the recipe")
    normalized: list[dict[str, str]] = []
    expected_keys = {"role", "sha256", "runCopy"} if require_run_copies else {
        "role",
        "sha256",
    }
    for index, (raw_record, expected_role) in enumerate(
        zip(records, expected_roles, strict=True)
    ):
        record = require_object(raw_record, f"factory sourceInputs[{index}]")
        require_exact_keys(record, expected_keys, f"factory sourceInputs[{index}]")
        role = require_text(record.get("role"), f"factory sourceInputs[{index}].role")
        if role != expected_role:
            raise FactoryInputError(
                f"factory sourceInputs[{index}].role must be {expected_role}"
            )
        file_sha = require_text(
            record.get("sha256"), f"factory sourceInputs[{index}].sha256"
        )
        if re.fullmatch(r"sha256:[0-9a-f]{64}", file_sha) is None:
            raise FactoryInputError(
                f"factory sourceInputs[{index}].sha256 is malformed"
            )
        normalized_record = {"role": role, "sha256": file_sha}
        if require_run_copies:
            run_copy = require_text(
                record.get("runCopy"), f"factory sourceInputs[{index}].runCopy"
            )
            run_copy_path = Path(run_copy)
            if run_copy_path.is_absolute() or ".." in run_copy_path.parts:
                raise FactoryInputError(
                    f"factory sourceInputs[{index}].runCopy must stay inside the run"
                )
            normalized_record["runCopy"] = run_copy_path.as_posix()
        normalized.append(normalized_record)
    return normalized


def validate_copied_sources(
    request: dict[str, Any],
    project: dict[str, Any],
    source_inputs: list[dict[str, str]],
    run_dir: Path,
    *,
    require_recorded_paths: bool,
) -> tuple[list[str], list[dict[str, str]]]:
    normalized_inputs = validate_source_input_records(
        project,
        source_inputs,
        require_run_copies=require_recorded_paths,
    )
    reference_count = len(project["identity"]["references"])
    reference_inputs = normalized_inputs[:reference_count]
    copied_references = request.get("references", [])
    if not isinstance(copied_references, list) or len(copied_references) != len(
        reference_inputs
    ):
        raise FactoryInputError("hatch request reference count does not match project")

    expected_manifest_paths: list[str] = []
    persisted_inputs: list[dict[str, str]] = []
    references_root = (run_dir / "references").resolve()
    for index, (copied, source_input) in enumerate(
        zip(copied_references, reference_inputs, strict=True), start=1
    ):
        copied_record = require_object(
            copied, f"hatch request references[{index - 1}]"
        )
        internal_paths: list[Path] = []
        for field in ("path", "copied_path"):
            value = copied_record.get(field)
            if value is None:
                continue
            candidate = Path(
                require_text(
                    value, f"hatch request references[{index - 1}].{field}"
                )
            ).expanduser()
            if not candidate.is_absolute():
                candidate = run_dir / candidate
            assert_safe_run_path(run_dir, candidate)
            resolved = candidate.resolve()
            if not resolved.is_relative_to(references_root):
                raise FactoryInputError(
                    f"hatch request reference {index} is outside run references"
                )
            internal_paths.append(resolved)
        if not internal_paths or len(set(internal_paths)) != 1:
            raise FactoryInputError(
                f"hatch request reference {index} has inconsistent copied paths"
            )
        copied_path = internal_paths[0]
        copied_relative = copied_path.relative_to(run_dir).as_posix()
        if (
            not copied_path.is_file()
            or sha256_file(copied_path) != source_input["sha256"]
        ):
            raise FactoryInputError(
                f"hatch request reference {index} does not match its source snapshot"
            )
        if require_recorded_paths and source_input["runCopy"] != copied_relative:
            raise FactoryInputError(
                f"factory sourceInputs reference {index} runCopy changed"
            )
        expected_manifest_paths.append(copied_relative)
        persisted_inputs.append(
            {
                "role": source_input["role"],
                "sha256": source_input["sha256"],
                "runCopy": copied_relative,
            }
        )

    discovery_value = request.get("brand_discovery_path")
    discovery_input = (
        normalized_inputs[-1]
        if len(normalized_inputs) > reference_count
        else None
    )
    if discovery_input is None:
        if discovery_value is not None:
            raise FactoryInputError(
                "hatch request has an unexpected brand_discovery_path"
            )
    else:
        discovery_path = Path(
            require_text(
                discovery_value, "hatch request brand_discovery_path"
            )
        ).expanduser()
        if not discovery_path.is_absolute():
            discovery_path = run_dir / discovery_path
        assert_safe_run_path(run_dir, discovery_path)
        discovery_path = discovery_path.resolve()
        discovery_relative = discovery_path.relative_to(run_dir).as_posix()
        if (
            not discovery_path.is_relative_to(references_root)
            or not discovery_path.is_file()
            or sha256_file(discovery_path) != discovery_input["sha256"]
        ):
            raise FactoryInputError(
                "hatch request brand discovery copy does not match its source snapshot"
            )
        if (
            require_recorded_paths
            and discovery_input["runCopy"] != discovery_relative
        ):
            raise FactoryInputError("factory sourceInputs brand runCopy changed")
        persisted_inputs.append(
            {
                "role": discovery_input["role"],
                "sha256": discovery_input["sha256"],
                "runCopy": discovery_relative,
            }
        )

    return expected_manifest_paths, persisted_inputs


def replace_exact_strings(value: Any, replacements: dict[str, str]) -> Any:
    if isinstance(value, dict):
        return {
            key: replace_exact_strings(item, replacements)
            for key, item in value.items()
        }
    if isinstance(value, list):
        return [replace_exact_strings(item, replacements) for item in value]
    if isinstance(value, str):
        return replacements.get(value, value)
    return value


def replace_path_root(value: Any, old_root: Path, new_root: Path) -> Any:
    if isinstance(value, dict):
        return {
            key: replace_path_root(item, old_root, new_root)
            for key, item in value.items()
        }
    if isinstance(value, list):
        return [replace_path_root(item, old_root, new_root) for item in value]
    if isinstance(value, str):
        old_text = str(old_root)
        if value == old_text:
            return str(new_root)
        if value.startswith(old_text + os.sep):
            return str(new_root) + value[len(old_text) :]
    return value


def find_hatch_skill(explicit: str) -> Path:
    if explicit:
        resolved = Path(explicit).expanduser().resolve()
        if (resolved / "SKILL.md").is_file() and (
            resolved / "scripts" / "prepare_pet_run.py"
        ).is_file():
            return resolved
        raise FactoryInputError(
            f"explicit hatch-pet dependency is invalid: {resolved}"
        )

    candidates: list[Path] = []
    codex_home = os.environ.get("CODEX_HOME", "").strip()
    if codex_home:
        candidates.append(Path(codex_home).expanduser() / "skills" / "hatch-pet")
    candidates.append(Path.home() / ".codex" / "skills" / "hatch-pet")
    for candidate in candidates:
        resolved = candidate.resolve()
        if (resolved / "SKILL.md").is_file() and (
            resolved / "scripts" / "prepare_pet_run.py"
        ).is_file():
            return resolved
    raise FactoryInputError(
        "hatch-pet dependency not found; pass --hatch-skill-dir or install the hatch-pet skill"
    )


def build_pet_notes(project: dict[str, Any], motion: dict[str, Any]) -> str:
    identity = project["identity"]
    persona = motion["persona"]
    mechanics = motion["physicalMechanics"]
    pieces = [identity["concept"].strip()]
    if identity["mustKeep"]:
        pieces.append("Must keep: " + "; ".join(identity["mustKeep"]))
    if identity["avoid"]:
        pieces.append("Avoid: " + "; ".join(identity["avoid"]))
    if identity["references"]:
        reference_roles = "; ".join(
            f"reference {index} is for {reference['role']}"
            for index, reference in enumerate(identity["references"], start=1)
        )
        pieces.append("Reference roles: " + reference_roles)
    pieces.append(
        "Persona: "
        + persona["core"]
        + "; signature reaction: "
        + persona["signatureReaction"]
    )
    pieces.append(
        "Physical construction: "
        + mechanics["bodyType"]
        + "; mass: "
        + mechanics["mass"]
        + "; stable anchor: "
        + mechanics["stableAnchor"]
    )
    return ". ".join(piece for piece in pieces if piece).strip() + "."


def performance_block(state: str, motion: dict[str, Any]) -> str:
    persona = motion["persona"]
    mechanics = motion["physicalMechanics"]
    plan = motion["states"][state]
    beats = "\n".join(
        f"{index}. F{index - 1}: {beat}" for index, beat in enumerate(plan["beats"], start=1)
    )
    never_break = "; ".join(persona["neverBreak"]) or "preserve the character persona"
    return f"""<!-- PET-FACTORY:{state}:START -->
Character-specific performance direction. Keep the hard state requirements below authoritative.
Persona: {persona['core']}.
Energy and timing: {persona['energy']}; {persona['comicTiming']}.
State intent: {plan['intent']}.
State-specific motion carrier: {plan['motionCarrier']}.
State-specific stable anchor: {plan['stableAnchor']}.
Overall body physics: {mechanics['mass']}.
Signature reaction: {persona['signatureReaction']}.
Exact frame beats:
{beats}
Loop closure: {plan['loopClosure']}.
Never break: {never_break}.
<!-- PET-FACTORY:{state}:END -->"""


def inject_block(text: str, state: str, block: str) -> str:
    start = f"<!-- PET-FACTORY:{state}:START -->"
    end = f"<!-- PET-FACTORY:{state}:END -->"
    start_count = text.count(start)
    end_count = text.count(end)
    if start_count != end_count or start_count > 1:
        raise FactoryInputError(
            f"prompt has malformed or duplicate Pet Factory markers for {state}"
        )
    pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.DOTALL)
    if start_count == 1:
        updated, replacements = pattern.subn(lambda _match: block, text, count=1)
        if replacements != 1:
            raise FactoryInputError(
                f"prompt has misordered Pet Factory markers for {state}"
            )
        return updated
    anchor = "\nState requirements:\n"
    if anchor in text:
        return text.replace(anchor, f"\n\n{block}\n{anchor}", 1)
    return text.rstrip() + "\n\n" + block + "\n"


def render_look_mechanics(project: dict[str, Any], motion: dict[str, Any], digest: str) -> str:
    persona = motion["persona"]
    mechanics = motion["physicalMechanics"]
    look = motion["look"]
    follower_text = ", ".join(look["followers"]) or "none"
    asymmetry = ", ".join(mechanics["asymmetricFeatures"]) or "none"
    props = ", ".join(mechanics["attachedProps"]) or "none"
    negative_spaces = ", ".join(mechanics["intentionalNegativeSpaces"]) or "none"
    cardinals = "\n".join(
        f"- `{degree}`: {look['cardinals'][degree]}"
        for degree in ("000", "090", "180", "270")
    )
    return f"""<!-- PET-FACTORY-GENERATED digest={digest} -->
# Look mechanics — {project['pet']['displayName']}

## Character and persona

- Core persona: {persona['core']}
- Timing: {persona['comicTiming']}
- Signature reaction: {persona['signatureReaction']}
- Body type and mass: {mechanics['bodyType']}; {mechanics['mass']}

## Physical gaze system

- Stable anchor: {look['stableAnchor']}
- Gaze leader: {look['leader']}
- Followers and lag: {follower_text}
- Prop rule: {look['propRule']}
- Motion budget: {look['motionBudget']}
- Whole-sprite rotation: forbidden
- Asymmetric identity features: {asymmetry}
- Attached props: {props}
- Intentional negative spaces: {negative_spaces}

## Cardinal pose families

{cardinals}

Screen-left and screen-right are viewer coordinates. Interpolate the sixteen directions as one continuous physical loop, preserve identity and the anchor, and never add replacement eyes or detached effects.
"""


def sha256_text(text: str) -> str:
    return "sha256:" + hashlib.sha256(text.encode("utf-8")).hexdigest()


def ready_jobs(manifest: dict[str, Any]) -> list[str]:
    jobs = require_list(manifest.get("jobs"), "imagegen-jobs.jobs")
    completed = {
        job.get("id")
        for job in jobs
        if isinstance(job, dict) and job.get("status") == "complete"
    }
    ready: list[str] = []
    for raw_job in jobs:
        job = require_object(raw_job, "imagegen-jobs.jobs[]")
        if job.get("status") == "complete":
            continue
        dependencies = job.get("depends_on", [])
        if isinstance(dependencies, list) and all(dep in completed for dep in dependencies):
            ready.append(str(job.get("id")))
    return ready


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Validate Pet Factory recipes and prepare an idempotent hatch-pet run."
    )
    parser.add_argument("--project", required=True, help="Path to project.json")
    parser.add_argument("--motion-plan", required=True, help="Path to motion-plan.json")
    parser.add_argument("--run-dir", required=True, help="New or resumable hatch-pet run directory")
    parser.add_argument("--hatch-skill-dir", default="", help="Installed hatch-pet skill directory")
    parser.add_argument("--python", default=sys.executable, help="Bundled Python executable")
    parser.add_argument(
        "--source-root",
        default="",
        help="Allowed root for reference and brand-discovery files; defaults to the project directory",
    )
    parser.add_argument(
        "--allow-external-sources",
        action="store_true",
        help="Explicitly permit recipe sources outside --source-root",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    project_path = Path(args.project).expanduser().resolve()
    motion_path = Path(args.motion_plan).expanduser().resolve()
    raw_run_dir = Path(args.run_dir).expanduser()
    target_run_dir = raw_run_dir.resolve()
    run_dir = target_run_dir
    staging_dir: Path | None = None
    source_snapshot_dir: Path | None = None
    source_root = (
        Path(args.source_root).expanduser().resolve()
        if args.source_root
        else project_path.parent
    )

    try:
        if raw_run_dir.is_symlink():
            raise FactoryInputError(
                f"run directory must not be a symlink: {raw_run_dir}"
            )
        if target_run_dir.exists() and not target_run_dir.is_dir():
            raise FactoryInputError(
                f"run directory path is not a directory: {target_run_dir}"
            )
        project = read_json(project_path)
        motion = read_json(motion_path)
        validate_project(project)
        validate_motion_plan(motion, project["pet"]["id"])
        hatch_dir = find_hatch_skill(args.hatch_skill_dir)

        brand = project["identity"]["brand"]
        state_path = run_dir / "factory-state.json"
        assert_safe_run_path(run_dir, state_path)
        prior_state = read_json(state_path) if state_path.is_file() else None
        request_path = run_dir / "pet_request.json"
        assert_safe_run_path(run_dir, request_path)
        if request_path.is_file() and prior_state is None:
            raise FactoryInputError(
                "existing run is not managed by pet-factory; use a new run directory"
            )
        if (
            not request_path.is_file()
            and run_dir.exists()
            and any(run_dir.iterdir())
        ):
            raise FactoryInputError(
                f"run directory is non-empty but not resumable: {run_dir}"
            )

        source_materials: list[tuple[Path, bytes]] = []
        if prior_state is not None:
            source_inputs = validate_source_input_records(
                project,
                prior_state.get("sourceInputs"),
                require_run_copies=True,
            )
        else:
            if not source_root.is_dir():
                raise FactoryInputError(
                    f"source root is not a directory: {source_root}"
                )
            source_inputs: list[dict[str, str]] = []
            for index, reference in enumerate(
                project["identity"]["references"], start=1
            ):
                resolved = resolve_from(
                    project_path.parent,
                    reference["path"],
                    source_root=source_root,
                    allow_external=args.allow_external_sources,
                )
                payload = read_source_snapshot(
                    resolved, f"identity reference {index}"
                )
                source_materials.append((resolved, payload))
                source_inputs.append(
                    {
                        "role": f"reference-{index}:{reference['role']}",
                        "sha256": sha256_bytes(payload),
                    }
                )
            if brand["discoveryFile"].strip():
                resolved = resolve_from(
                    project_path.parent,
                    brand["discoveryFile"],
                    source_root=source_root,
                    allow_external=args.allow_external_sources,
                )
                payload = read_source_snapshot(resolved, "brand discovery file")
                source_materials.append((resolved, payload))
                source_inputs.append(
                    {
                        "role": "brand-discovery",
                        "sha256": sha256_bytes(payload),
                    }
                )
            source_inputs = validate_source_input_records(
                project,
                source_inputs,
                require_run_copies=False,
            )

        digest_inputs = [
            (record["role"], record["sha256"]) for record in source_inputs
        ]
        digest_inputs.extend(
            [
                (
                    "hatch-preparer",
                    sha256_file(hatch_dir / "scripts" / "prepare_pet_run.py"),
                ),
                ("factory-compiler", sha256_file(Path(__file__).resolve())),
            ]
        )
        digest = canonical_digest_from_hashes(project, motion, digest_inputs)
        distribution_digest = release_digest(project)

        if prior_state is not None and prior_state.get("specDigest") != digest:
            raise FactoryInputError(
                "the recipe changed for this run; use a new run directory to avoid stale artifacts"
            )

        prepared_new = False
        prepare_stdout = ""
        if request_path.is_file():
            pass
        else:
            if run_dir.exists():
                run_dir.rmdir()
            run_dir.parent.mkdir(parents=True, exist_ok=True)
            staging_dir = Path(
                tempfile.mkdtemp(
                    dir=run_dir.parent,
                    prefix=f".{project['pet']['id']}.preparing-",
                )
            ).resolve()
            run_dir = staging_dir
            state_path = run_dir / "factory-state.json"
            request_path = run_dir / "pet_request.json"
            snapshot_paths: list[Path] = []
            source_path_replacements: dict[str, str] = {}
            if source_materials:
                source_snapshot_dir = Path(
                    tempfile.mkdtemp(
                        dir=target_run_dir.parent,
                        prefix=f".{project['pet']['id']}.sources-",
                    )
                ).resolve()
                for index, (source_path, payload) in enumerate(
                    source_materials, start=1
                ):
                    suffix = source_path.suffix.lower()
                    if re.fullmatch(r"\.[a-z0-9]{1,10}", suffix) is None:
                        suffix = ".bin"
                    snapshot_path = write_private_snapshot(
                        source_snapshot_dir,
                        f"source-{index:02d}{suffix}",
                        payload,
                    )
                    snapshot_paths.append(snapshot_path)
                    source_path_replacements[str(snapshot_path)] = str(source_path)
            command = [
                str(Path(args.python).expanduser()),
                str(hatch_dir / "scripts" / "prepare_pet_run.py"),
                "--pet-name",
                project["pet"]["displayName"],
                "--pet-id",
                project["pet"]["id"],
                "--display-name",
                project["pet"]["displayName"],
                "--description",
                project["pet"]["description"],
                "--output-dir",
                str(run_dir),
                "--pet-notes",
                build_pet_notes(project, motion),
                "--style-preset",
                project["visual"]["stylePreset"],
                "--style-notes",
                project["visual"]["styleNotes"],
                "--chroma-key",
                project["visual"]["chromaKey"],
            ]
            reference_count = len(project["identity"]["references"])
            for reference_path in snapshot_paths[:reference_count]:
                command.extend(["--reference", str(reference_path)])
            if brand["name"].strip():
                command.extend(["--brand-name", brand["name"].strip()])
            if brand["brief"].strip():
                command.extend(["--brand-brief", brand["brief"].strip()])
            for source in brand["sources"]:
                command.extend(["--brand-source", source])
            if len(snapshot_paths) > reference_count:
                command.extend(
                    ["--brand-discovery-file", str(snapshot_paths[-1])]
                )
            completed = subprocess.run(
                command,
                check=True,
                capture_output=True,
                text=True,
            )
            prepare_stdout = completed.stdout.strip()
            for metadata_path in (
                request_path,
                run_dir / "imagegen-jobs.json",
            ):
                metadata = read_json(metadata_path)
                rewritten = replace_exact_strings(
                    metadata, source_path_replacements
                )
                safe_write_text(
                    run_dir,
                    metadata_path,
                    json.dumps(rewritten, ensure_ascii=False, indent=2) + "\n",
                )
            remove_source_snapshot_dir(source_snapshot_dir)
            source_snapshot_dir = None
            prepared_new = True

        request = read_json(request_path)
        validate_hatch_request(request, project, motion)
        request_sha = sha256_file(request_path)
        if (
            prior_state is not None
            and prior_state.get("hatchRequestSha256") not in {None, request_sha}
        ):
            raise FactoryInputError("hatch request changed after factory preparation")
        expected_reference_inputs, persisted_source_inputs = validate_copied_sources(
            request,
            project,
            source_inputs,
            run_dir,
            require_recorded_paths=prior_state is not None,
        )

        manifest_path = run_dir / "imagegen-jobs.json"
        assert_safe_run_path(run_dir, manifest_path)
        manifest = read_json(manifest_path)
        validate_hatch_jobs(manifest, run_dir, expected_reference_inputs)

        write_targets = [
            state_path,
            run_dir / "factory" / "project.json",
            run_dir / "factory" / "motion-plan.json",
            run_dir / "qa" / "look-mechanics.md",
        ]
        write_targets.extend(
            run_dir / "prompts" / prompt_dir / f"{state}.md"
            for state in STATE_FRAMES
            for prompt_dir in ("rows", "row-retries")
        )
        for target in write_targets:
            assert_safe_run_path(run_dir, target)

        for state in STATE_FRAMES:
            block = performance_block(state, motion)
            for prompt_dir in ("rows", "row-retries"):
                prompt_path = run_dir / "prompts" / prompt_dir / f"{state}.md"
                assert_safe_run_path(run_dir, prompt_path)
                if not prompt_path.is_file():
                    raise FactoryInputError(f"missing hatch prompt: {prompt_path}")
                original = prompt_path.read_text(encoding="utf-8")
                updated = inject_block(original, state, block)
                safe_write_text(run_dir, prompt_path, updated)

        factory_dir = run_dir / "factory"
        safe_mkdir(run_dir, factory_dir)
        safe_write_text(
            run_dir,
            factory_dir / "project.json",
            json.dumps(project, ensure_ascii=False, indent=2) + "\n",
        )
        safe_write_text(
            run_dir,
            factory_dir / "motion-plan.json",
            json.dumps(motion, ensure_ascii=False, indent=2) + "\n",
        )

        look_path = run_dir / "qa" / "look-mechanics.md"
        assert_safe_run_path(run_dir, look_path)
        generated_look = render_look_mechanics(project, motion, digest)
        preserve_look = look_path.is_file() and (
            look_path.read_text(encoding="utf-8") != generated_look
        )
        if not preserve_look:
            safe_write_text(run_dir, look_path, generated_look)
        look_sha = sha256_text(look_path.read_text(encoding="utf-8"))

        default_gates = {
            "standardStructural": "pending",
            "standardVisual": "pending",
            "cardinalSemantic": "pending",
            "lookRow9": "pending",
            "lookRow10": "pending",
            "despill": "pending",
            "atlasV2": "pending",
            "blindDirections": "pending",
            "directionSemantics": "pending",
            "finalVisual": "pending",
            "rights": "pending",
        }
        if prior_state is not None and isinstance(prior_state.get("gates"), dict):
            default_gates.update(
                {
                    key: value
                    for key, value in prior_state["gates"].items()
                    if key in default_gates and isinstance(value, str)
                }
            )
        release_changed = bool(
            prior_state is not None
            and prior_state.get("releaseDigest") != distribution_digest
        )
        if release_changed:
            default_gates["rights"] = "pending"
        phase = (
            prior_state.get("phase", "prepared")
            if prior_state is not None
            else "prepared"
        )
        if release_changed and phase in {
            "packaged",
            "release-ready",
            "released",
        }:
            phase = "qa"
        state = {
            "schemaVersion": 1,
            "specDigest": digest,
            "buildDigest": digest,
            "releaseDigest": distribution_digest,
            "projectId": project["pet"]["id"],
            "phase": phase,
            "project": "factory/project.json",
            "motionPlan": "factory/motion-plan.json",
            "hatchRequest": "pet_request.json",
            "hatchRequestSha256": request_sha,
            "hatchJobs": "imagegen-jobs.json",
            "sourceInputs": persisted_source_inputs,
            "lookMechanics": "qa/look-mechanics.md",
            "lookMechanicsSha256": look_sha,
            "lookMechanicsCustomized": preserve_look,
            "gates": default_gates,
        }
        safe_write_text(
            run_dir,
            state_path,
            json.dumps(state, ensure_ascii=False, indent=2) + "\n",
        )

        if staging_dir is not None:
            for metadata_path in (request_path, manifest_path):
                metadata = read_json(metadata_path)
                relocated = replace_path_root(
                    metadata, staging_dir, target_run_dir
                )
                safe_write_text(
                    run_dir,
                    metadata_path,
                    json.dumps(relocated, ensure_ascii=False, indent=2) + "\n",
                )
            state["hatchRequestSha256"] = sha256_file(request_path)
            safe_write_text(
                run_dir,
                state_path,
                json.dumps(state, ensure_ascii=False, indent=2) + "\n",
            )
            if target_run_dir.exists():
                raise FactoryInputError(
                    f"run target appeared during preparation: {target_run_dir}"
                )
            os.replace(staging_dir, target_run_dir)
            prepare_stdout = prepare_stdout.replace(
                str(staging_dir), str(target_run_dir)
            )
            staging_dir = None
            run_dir = target_run_dir
            state_path = run_dir / "factory-state.json"

        result = {
            "ok": True,
            "preparedNewRun": prepared_new,
            "resumed": not prepared_new,
            "lookMechanicsPreserved": preserve_look,
            "projectId": project["pet"]["id"],
            "specDigest": digest,
            "runDir": str(run_dir),
            "factoryState": str(state_path),
            "readyJobs": ready_jobs(manifest),
        }
        if prepare_stdout:
            result["hatchPrepareOutput"] = prepare_stdout
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except (FactoryInputError, OSError, subprocess.CalledProcessError) as exc:
        try:
            remove_source_snapshot_dir(source_snapshot_dir)
        except OSError as cleanup_exc:
            print(
                f"pet-factory cleanup warning: {cleanup_exc}", file=sys.stderr
            )
        try:
            if staging_dir is not None and staging_dir.is_dir():
                shutil.rmtree(staging_dir)
        except OSError as cleanup_exc:
            print(
                f"pet-factory cleanup warning: {cleanup_exc}", file=sys.stderr
            )
        print(f"pet-factory prepare failed: {exc}", file=sys.stderr)
        if isinstance(exc, subprocess.CalledProcessError) and exc.stderr:
            print(exc.stderr.strip(), file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
