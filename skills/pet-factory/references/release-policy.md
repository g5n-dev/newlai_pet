# Packaging, rights, and publication policy

Read this only when packaging, installing, or publishing a generated pet.

## Separate decisions

These are distinct actions and require their own scope:

1. Build a local package.
2. Install it into a user's Codex pet directory.
3. Replace an existing package or installation.
4. Commit or push files to a repository.
5. Create or modify a public Release.

A rights field in `project.json` is evidence for packaging policy, not authorization to mutate GitHub or another external system.

## Local package gate

Local packaging still requires every visual and deterministic hatch-pet QA gate. Artwork rights may remain `unknown`, but the package must be treated as private/local and must not claim redistributable rights.

## Release package gate

Release mode fails closed unless all are true:

- `distribution.artworkRights` is `owned` or `licensed`;
- `distribution.publicReleaseApproved` is `true`;
- the configured artwork license and attribution files exist;
- source/brand restrictions allow the intended distribution;
- all mandatory hatch-pet QA outputs pass;
- the package contains no reference images, prompts, generation directories, worker data, absolute paths, secrets, or unrelated files.

Brand-inspired work must use broad visual and personality cues only. Do not package copied logos, UI, slogans, or readable marks without explicit rights.

## Package layout

```text
<pet-id>/
├── pet.json
├── spritesheet.webp
├── README.md
├── LICENSE
├── SOURCE_ATTRIBUTION.md
├── SHA256SUMS
├── assets/
├── previews/
└── validation/
```

The ZIP has exactly one top-level `<pet-id>/` directory. Publish the ZIP with a sibling `.sha256` file. Reference images and project recipes stay outside the package unless the user separately requests their publication and their rights allow it.

## External release

The factory may create a release plan and notes, but must not push or publish by itself. Immediately before a GitHub mutation, confirm that the user asked to publish this specific package and tag. Resolve exact paths, exclude unrelated working-tree files, verify the remote and tag are free, then verify the final public download without relying on authenticated state.

Published Release assets are immutable in practice: fix mistakes with a higher version instead of silently replacing public bytes.
