# Character-specific motion directing

Use this reference to turn a character recipe into a complete `motion-plan.json`. The Codex rows and frame counts are fixed; the creative task is choosing what the character does inside them.

## Directing model

Design every state from seven ingredients:

```text
semantic intent + fixed frame count + story beats + motion carrier
+ stable anchor + signature reaction + loop closure
```

Start with the character, not with a previous pet. Record:

- body type and perceived mass;
- ground/base anchor and locomotion method;
- gaze leader and parts that follow it;
- greeting or attention feature;
- flexible, hinged, soft, rigid, worn, held, and attached parts;
- left/right asymmetry, text, markings, and props that make mirroring unsafe;
- intended negative spaces and likely chroma-key conflicts;
- default expression, energy, timing, and the one reaction that feels unmistakably theirs.

Map abstract acting ideas to the actual rig:

| Construction | Useful carriers | Avoid |
|---|---|---|
| Humanoid/biped | eyes, eyelids, brows, hands, shoulders, head, weight shift | generic limb flailing or warped face |
| Quadruped | ears, tail, spine, head, fore/hind-foot cadence | forcing human arm gestures |
| Blob/soft body | squash, stretch, face shift, surface ripple, planted base | detached effects or arbitrary rescaling |
| Winged/floating | wing cadence, hover height, body pitch, antenna/tail lag | fake floor shadows or cropped wings |
| Wire/flexible | anchored base, bends, tip aim, elastic follow-through | changing thickness or disconnected segments |
| Rigid object | hinge, lid, dial, antenna, screen feature, attached-part yaw | rotating the whole sprite as a shortcut |

## Required state arcs

The following arcs are semantic scaffolds, not literal poses. Adapt each beat to the rig and persona.

| State | Frames | Abstract arc |
|---|---:|---|
| `idle` | 6 | settle → quiet pulse → small identity feature motion → micro-reaction → recover → near-start |
| `running-right` | 8 | contact A → compression → transfer → lift/roll/slide → contact B → compression → transfer → lift/roll/slide |
| `running-left` | 8 | opposite-facing equivalent of the approved rightward locomotion; generate separately unless mirroring is proven safe |
| `waving` | 4 | neutral → attention feature rises/opens → greeting accent → return |
| `jumping` | 5 | anticipation/compression → launch → peak → descent → settle |
| `failed` | 8 | notice → freeze → lose support → low point → personal emotional accent → attempt recovery → recover → closing look |
| `waiting` | 6 | notice need → ask → hold → character-specific impatience/patience accent → ask again → settle |
| `running` | 6 | engage task → work phase A → work phase B → effort peak → quick check → continue; never literal travel-running |
| `review` | 6 | approach/focus → scan A → scan B → evaluate → decide → return |

For every state:

- provide exactly one beat per frame;
- write a state-specific `motionCarrier` and `stableAnchor`; do not reuse the global locomotion sentence for non-travel states;
- use at most one signature/comic accent so the state stays readable;
- keep the action distinct from neighboring semantic states;
- make the final beat reconnect naturally to the first when the row loops;
- express motion through the body or attached parts, not detached symbols, shadows, text, or scenery.

## Persona timing

Use personality to change timing and amplitude, not the protocol:

- deadpan: longer holds, one sudden accent, quick return to composure;
- playful: elastic anticipation, lively follow-through, warm recovery;
- shy: small amplitude, delayed commitment, partial retreat;
- elegant: continuous arcs, restrained overshoot, clean settling;
- energetic: clear anticipation and broad but cell-safe poses;
- mechanical: stepped hinges, precise pauses, limited deformation.

`waiting`, `running`, and `review` must remain visibly distinct. If their silhouettes, tempo, and attention targets could be swapped without noticing, redirect them.

## Look mechanics

Write `look` as one physical system:

1. Keep the feet, base, lower torso, or natural anchor stable.
2. Name one gaze leader: eyes, face surface, snout, antenna, tip, screen feature, or another natural aiming part.
3. Name followers and their lag: head, ears, hair, wings, tail, cable, or attached prop.
4. Define unmistakable `000` up, `090` screen-right, `180` down, and `270` screen-left pose families.
5. Set a motion budget so each 22.5° step changes roughly the same amount.
6. Keep props physically attached and handle occlusion continuously.

Do not add replacement eyes or rotate/skew the whole sprite to fake gaze. For an eyeless or rigid character, preserve its readable face and use hinges, bends, attached features, or restrained body language.

## Mirror decision

Treat `running-left` mirroring as undecided until `running-right` exists. Mirroring is eligible only when it preserves meaning and identity: no readable text, handed gesture, one-sided marking, asymmetrical prop, directional lighting, or side-specific construction. Record the visual reason before using the deterministic mirror script.

## Contrast check

Before preparation, read the nine state summaries without their labels. Redirect any pair that tells the same story. Before look generation, refine the look seed against the approved standard rows so it uses the final rig rather than an imagined one.
