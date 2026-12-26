# Where did the caption go?

In the drawing test, a learner needs an orange handle to shape the leaf. The network can locate the words around it and still miss the handle. Step 6 is an example of why checking only the flagged rows is risky.

## From frames to a reading position

1. Decode one local video. Read one plain, nonoverlapping track. Sample one frame for very short cues, two below 1.5 seconds and three to seven for longer cues, with no sampling at the boundaries. [Exact sampling function](../docs/core/scan.js).
2. A locally trained [network](model-card.md) looks for writing. Combine the positive cells over the sampled frames of each cue. A teacher can inspect this union in orange. It does not identify the meaning of any word or mark.
3. Lay out each cue using the reader's own font, width, line breaks, language and size. Measure its padded rectangle on the page. Add two CSS pixels of slack on each side. Test both top and bottom, inset by 4.5% of image height. An overlay outside the picture, taller than 40% of the picture, intersecting **any** protected area or covering at least three active cell areas is disallowed. Fractional cells count proportionally. Missing maps force the external strip.
4. Find a path through three choices per cue. For allowed overlays, the lower position costs 0 and the upper costs 0.32, plus 0.80 per cell area. The external strip costs 5. Changing positions costs up to 1.55, declining linearly to zero at a 1.8 second gap. A safe teacher preference locks the choice for that cue. Otherwise the planner falls back to allowed options. Ties favor fewer changes. These are design choices. There are no usability scores behind the constants.
5. [Dynamic programming](../docs/core/placement.js) retains the best predecessor for each position, then traces the whole path backwards. Each cue has a stable position during playback unless the reader changes the viewing conditions. The exported HTML carries compact binary masks, normalized protected rectangles and local fonts. The same measurement and planning code runs again on a different screen. The student needs neither the network weights nor a server.

**Original** previews bottom overlays with one exception. Captions that do not fit already go below the picture. **Adaptive** uses the plan. **Below video** keeps every frame open and avoids changes of position. It takes more space. A large, very long cue may require scrolling, especially in landscape. In the student file a reader can also switch captions off.

## Measurement protocol

We compared rectangular intersections at the midpoint of each cue in Microsoft Edge on Windows. Each reference is an instance within a cue, so a year label needed twice counts twice. A hit means at least 10% of that target is inside the visible caption background. We also counted any positive contact. It gave the same target and cue counts in these runs. In a third check at each position we switched to the fixed strip, verified the exact cue text outside the image and checked that the in-frame overlay was hidden. We include padding, approximate rounded corners as square and exclude shadows. The tested widths are CSS pixels of the **video frame**. The size is the player's text setting.

These are repeated layouts of two clips. Treating the layouts as independent lessons would overstate the evidence. We did not conduct a classroom trial, run a comprehension assessment or establish accessibility conformance. An unobstructed tick can still be too small to read. Real-world moving content between samples can escape detection.

### Draw a leaf

An independent coding agent created a [40-second synthetic drawing exercise](../tests/drill.mjs) and its [reference regions](../tests/drill-reference.json) before the player was evaluated. Ten cues refer to 15 targets. Ten are controls, four are labels, and one is an orange handle without text. The marked run copies the handle's predeclared 30 × 30 pixel box at (625, 633) during 20–24 seconds. This tests a teacher correction separately from detection. No extra marks are used.

| Width | Size | Forced bottom | Original | Adaptive | With mark | Outside¹ | Moves¹ | Clear cues moved² |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 320 | 100% | 7 | 5 | 0 | 0 | 8 / 8 | 2 / 2 | 2 of 5 |
| 320 | 150% | 10 | 0 | 0 | 0 | 10 / 10 | 0 / 0 | 0 of 10 |
| 320 | 200% | 12 | 0 | 0 | 0 | 10 / 10 | 0 / 0 | 0 of 10 |
| 640 | 100% | 6 | 6 | 1 | 0 | 4 / 5 | 7 / 7 | 0 of 4 |
| 640 | 150% | 7 | 7 | 0 | 0 | 5 / 5 | 7 / 7 | 0 of 4 |
| 640 | 200% | 7 | 5 | 0 | 0 | 9 / 9 | 2 / 2 | 2 of 5 |
| 880 | 100% | 6 | 6 | 1 | 0 | 4 / 5 | 7 / 7 | 0 of 4 |
| 880 | 150% | 7 | 7 | 0 | 0 | 5 / 5 | 7 / 7 | 0 of 4 |
| 880 | 200% | 7 | 5 | 0 | 0 | 9 / 9 | 2 / 2 | 2 of 5 |

¹ Counts before and after the one teacher mark, respectively. Outside is out of 10 cues. Moves is out of nine transitions. Forced bottom is a hypothetical baseline for oversized captions.
² Among cues clear in the visible Original preview, how many changed position in unmarked Adaptive.

At the primary 880 px, 100% condition, Original covered five controls and the handle in six of ten cues. Adaptive uncovered all five controls. The sixth cue still hid the entire orange handle. One protection moved that cue outside. Four originally clear cues stayed at the bottom. Seven position changes can be distracting. Fixed placement below the video is worth trying for that reason.

[Recorded geometry and target-level counts](drawing-edge.json) · [Reference generator](../tests/drill.mjs)

### Reading the Arctic sea ice graph

The second video is an external scientific visualization. [Original, credits, reading task and reference protocol](arctic.md). The source is NASA SVS 5002 by Trent L. Schindler (USRA) with scientist Josefino Comiso (NASA/GSFC), covering 1979–2021. The English reading prompts and reference rectangles were created for this evaluation and frozen before processing the clip. No manual protections or model changes.

| Width | Size | Forced bottom | Original | Labels + data marks | Prompts blocked | Adaptive | Original moves | Clear prompts moved |
|---:|---:|---:|---:|:---:|---:|---:|---:|---:|
| 320 | 100% | 13 | 11 | 8 + 3 | 7 | 0 | 1 | 2 of 3 |
| 320 | 150% | 20 | 0 | 0 + 0 | 0 | 0 | 0 | 0 of 10 |
| 320 | 200% | 26 | 0 | 0 + 0 | 0 | 0 | 0 | 0 of 10 |
| 640 | 100% | 9 | 9 | 7 + 2 | 6 | 0 | 0 | 4 of 4 |
| 640 | 150% | 12 | 12 | 8 + 4 | 8 | 0 | 0 | 2 of 2 |
| 640 | 200% | 17 | 7 | 6 + 1 | 4 | 0 | 7 | 1 of 6 |
| 880 | 100% | 9 | 9 | 7 + 2 | 6 | 0 | 0 | 4 of 4 |
| 880 | 150% | 12 | 12 | 8 + 4 | 8 | 0 | 0 | 2 of 2 |
| 880 | 200% | 17 | 7 | 6 + 1 | 4 | 0 | 7 | 1 of 6 |

At 880 px and 100%, the visible Original preview covered nine of 26 target instances across six of ten prompts. Adaptive placed **all ten** below the chart in every measured layout, including prompts that were already clear. That yields zero target overlaps and zero changes, the same as the fixed strip. At 320 px with 150% and 200% text, Original already put all ten below. No advantage in these two cases.

[Recorded graph geometry](ice-edge.json) · [Prompt track](../tests/ice.vtt) · [Targets](../tests/ice.json)

## Repeat the experiment

**Recount the recorded measurements** with `node tools/audit-layout.mjs`. This script uses raw source-pixel edges and independently checks the recorded fractional areas, target counts, clean controls and position changes. The 810 and 702 intersections are rectangular comparisons across the three geometric baselines, including the forced-bottom counterfactual. They are not distinct video frames.

**Take new measurements** with a clean checkout, Node 22.14+ and a browser. The drawing test also needs FFmpeg with libx264 on PATH or the `FFMPEG` environment variable.

```sh
npm ci
node -e "require('node:fs').mkdirSync('scratch/drill',{recursive:true})"
node tests/drill.mjs scratch/drill
node tools/serve.mjs --checks
```

1. Open [the local test page](http://127.0.0.1:7143/browser.html) in a normal desktop browser window, at least 1,000 CSS pixels wide and 700 high. Leave browser zoom at 100%. The test sets the **player** widths and text sizes itself.
2. Choose **Check synthetic drill**, then **Save measurements**. The last run's standalone player appears below the table. For a local recount, pass two arguments to `node tools/audit-layout.mjs`, the saved JSON and `scratch/drill/drill.json`.
3. Expand **Test an external scientific visualization**. Download the original WebM with graph linked in the [Arctic protocol](arctic.md) and select it locally. Choose **Check Arctic graph**, save the measurements and use `tests/ice.json` as the second argument. The graph is neither uploaded nor distributed with this project.
4. The two bundled lunar checks use the same player with 72 positions per language and validate text round trips, rejected inputs and reader generation. They have no human-labeled reference rectangles. Their predicted risk counts are separate from the measured overlap tables.

In the JSON, `auto.original` is a per-cue **prediction**, `original.blocked` is a per-target **measurement**. Decode, text shaping, encoded footage and fonts can affect a new run. For the data shown here we used Edge on Windows with the bundled fonts and the WASM SIMD runner.
