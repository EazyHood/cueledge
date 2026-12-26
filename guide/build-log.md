# How the project was built

CueLedge is a solo student entry for [ForgeHacks December 2026](https://forgehacks-december-2026.devpost.com/). The application, training set generator, model, original lunar sequence, learning prompts, evaluation software and submission materials were built during the event. Public maps, fonts, tools and the external graph predate the event. No earlier hackathon entry is being resubmitted.

## Two different uses of AI

**In the application**, a small convolutional network trained for this project proposes text regions. It runs locally on grayscale video frames. Teacher exclusions are explicit geometric constraints and the timeline optimizer is deterministic. Neither requires an account, a generative model or a prompt.

**During development**, OpenAI Codex agents wrote substantial portions of the implementation, training, media code, documentation and tests. The coordinating agent integrated the components, trained both versions, operated the app in Edge, compared failures and revised the shipped code. Other agents wrote separate executable checks and reviewed results. These were software agents, not additional entrants, classroom participants or an independent research institution. There is no multi-agent service inside the player.

## What changed because of the split

| Independent contribution | Evidence in the repository | Effect on the product |
|---|---|---|
| A graphics test agent built teaching scenes without consulting the training generator. | [First suite](../tests/holdout.mjs), [first result](first-pass.md) | The first model found only 11 of 198 short labels. A new training distribution and larger network improved this diagnostic to 179. That suite was retired as an unseen test. |
| The graphics agent created another set after the second model was fixed. | [New suite](../tests/unseen.mjs), [results](model-card.md) | The new test exposed false alarms on graphics. The interface calls detections possible writing and keeps all cues available for review. |
| A placement agent checked alternative paths independently. | [Planner tests](../tests/placement-holdout.test.mjs) | Fractional-cell rounding and ties between paths could change a decision. Equivalent costs now favor fewer changes of position. |
| A subtitle agent tested interchange and ambiguous lines. | [Timing tests](../tests/timing-holdout.test.mjs) | Math comparators and ordinary identifiers receive their own cases. Unsupported formatting is rejected instead of silently losing it. |
| A portability agent checked the exported reader separately from the editor. | [Reader checks](../tests/portable.test.mjs) and [review checks](../tests/revision.test.mjs) | Fixed lessons describe the absence of a scan accurately. Downloading student HTML keeps the unsaved-review warning for custom footage. |
| A teaching agent designed a separate drawing task with pixel references. It then annotated a pre-existing NASA visualization before measuring that clip. | [Drawing exercise](../tests/drill.mjs), [graph protocol](arctic.md), [geometry](placement.md) | The detector missed a handle. The review workflow now explicitly warns about unflagged cues. A placement-change count and optional fixed start address distracting movement. |
| A player reviewer checked navigation, measurement and keyboard focus. | [Shared viewer](../docs/core/view.js), [layout](../docs/core/layout.js) | Short landscape windows reserve space for text. A transcript jump brings the player into view. Next and previous respect gaps and the end of the lesson. |

## Inspect the changes

- [First training run](https://github.com/EazyHood/cueledge/commit/11cbb94) includes the first holdout and a record of the misses.
- [Second training run](https://github.com/EazyHood/cueledge/commit/394496d) keeps the first weights, ships the new weights and adds the prospective measurements.
- [Timing and placement](https://github.com/EazyHood/cueledge/commit/47387af) separates subtitle interchange from the timeline planner.
- Run `npm ci` and `npm run verify` for integrity, reader and timing checks, runtime comparisons and both geometry recounts. A [browser rerun](placement.md#repeat-the-experiment) does a fresh scan.

The original lesson is rendered from public NASA lunar data, with prompts and timed text created for this project. The evaluation uses synthetic scenes and a separate NASA chart. There are no student recordings, invented interviews, pilot results or paid inference calls.
