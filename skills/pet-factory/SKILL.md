---
name: pet-factory
description: Build and operate a reusable character factory for rapidly creating multiple distinct Codex v2 pets from text, reference images, or brand cues. Use when the user asks to generalize a pet workflow, create other characters quickly, maintain reusable character recipes, or package individual pets for a catalog. For an ordinary one-off pet, use hatch-pet directly.
---

# Pet Factory

Turn a small character brief into two reusable sources of truth, then delegate visual production and QA to `$hatch-pet`:

```text
project.json (who the character is)
        +
motion-plan.json (how this body and personality perform)
        ↓
prepared hatch-pet run → generated rows → mandatory QA → package → optional install/release
```

Do not copy a previous character's actions as defaults. Preserve the fixed Codex state contract while directing a new performance around the new character's anatomy, mass, expression system, props, asymmetry, and temperament.

## Dependencies

This is a control layer, not a replacement renderer. Before acting:

1. Load and follow the installed `$hatch-pet` skill completely.
2. Load and follow `$imagegen` before any visual generation.
3. Call `load_workspace_dependencies` and use its exact Python executable for every bundled script.
4. Verify the installed hatch skill contains `scripts/prepare_pet_run.py`. If missing, stop and report that dependency instead of reimplementing it.

## Inputs

Infer missing creative details when safe. Ask only when a choice would materially change identity, rights, or publication scope.

- Always require a stable ASCII `pet.id`; propose one if the display name is non-ASCII.
- Accept text concepts, one or more reference images, or brand cues. An existing atlas may be supplied only as an identity reference; this workflow does not import, upgrade, or reuse its cells directly.
- Keep trusted references under the project directory when practical. Otherwise pass the narrowest safe `--source-root`; use `--allow-external-sources` only after explicitly reviewing every external path.
- For a bare brand request, complete `$hatch-pet` brand discovery before preparation.
- New IDs and run directories are the default. Never silently overwrite an installed or packaged pet.

Create `project.json` and `motion-plan.json` from the templates under `assets/templates/`. Validate their shape against [pet-project.schema.json](references/pet-project.schema.json) and [motion-plan.schema.json](references/motion-plan.schema.json).

Read [motion-directing.md](references/motion-directing.md) whenever creating or revising a motion plan. Every standard state must have exactly the protocol frame count, one `motionCarrier`, one `stableAnchor`, and a distinct story arc. Do not apply the character's global locomotion mechanism to non-travel states. `look` must name its leader, followers, cardinals, and continuity budget.

## Prepare And Hatch

Prepare an immutable or resumable run:

```bash
"$PYTHON" scripts/prepare_factory_run.py \
  --project /absolute/path/to/project.json \
  --motion-plan /absolute/path/to/motion-plan.json \
  --run-dir /absolute/path/to/.pet-runs/<pet-id> \
  --source-root /narrow/absolute/source/root \
  --hatch-skill-dir /absolute/path/to/hatch-pet
```

The script validates both recipes and the returned v2 hatch contract, calls the existing hatch preparer, injects the character-specific frame beats into normal and retry prompts, and writes `qa/look-mechanics.md`. It snapshots reference content into the managed run so resumability does not depend on temporary attachments. Its build digest includes visual-input hashes and compiler/preparer fingerprints but excludes release-only metadata. Re-running with the same build recipe is idempotent. If the build digest changes, use a new run directory; do not reuse `--force` and mix stale artifacts.

Then execute the complete `$hatch-pet` visual job graph and all of its deterministic and independent QA gates. Fast mode means parallel generation and early row checks; it never means skipping cardinals, three-person blind direction QA, continuity review, despill, atlas validation, or final visual QA.

## Package

After every gate passes, read [release-policy.md](references/release-policy.md), then run:

```bash
"$PYTHON" scripts/package_factory_run.py \
  --project /absolute/path/to/project.json \
  --motion-plan /absolute/path/to/motion-plan.json \
  --run-dir /absolute/path/to/.pet-runs/<pet-id> \
  --source-root /narrow/absolute/source/root \
  --hatch-skill-dir /absolute/path/to/hatch-pet \
  --package-root /absolute/path/to/pets \
  --mode local
```

Use `--mode release --dist-dir /absolute/path/to/dist` only when the project's artwork rights and publication metadata pass. Local mode creates a sanitized installable directory; release mode additionally creates a deterministic ZIP, checksum, release notes, and release plan. It never performs `git push`, creates a GitHub Release, or treats a configuration boolean as authorization for an external mutation.

Install only when the user asks, using the script's explicit `--install-root`. Replace an existing package or installation only with the corresponding explicit replace flag and user authorization.

## Product Truth

This factory changes how fixed states are performed; it does not add interactions to Codex. In the current desktop app, hover maps to `jumping`, horizontal drag maps to directional running, task lifecycle maps to `running`/`waiting`/`failed`/`review`, and supported in-app targets can drive `look`. A click focuses the composer rather than invoking a pet animation. Pet packages cannot define double-click, random-event, custom-state, timing, or action-combination APIs.

Keep future standalone-desktop behaviors separate from this Codex pet contract.

## Completion

Report the reusable recipe paths, run path, installed/package path if requested, QA outcome, and remaining rights or publication blockers. Keep the original references and generation intermediates out of public packages.
