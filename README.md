# CueLedge

**A caption can be correct and still hide the answer.** CueLedge helps teachers find those moments, protect important details and share a lesson that adapts when a student enlarges the text.

[Open the editor](https://eazyhood.github.io/cueledge/?lang=en) · [Abrir en español](https://eazyhood.github.io/cueledge/?lang=es) · [Classroom ZIP](https://github.com/EazyHood/cueledge/releases/download/v1.0.0/cueledge-classroom.zip) · [Test evidence](guide/placement.md) · [Build log](guide/build-log.md)

![At the same instant the bottom caption hides the fraction. Adaptive moves the question to the top, revealing that half the disc is bright.](guide/comparison.jpg)

## Try it in a minute

1. Open the editor. A silent 36-second lunar lesson loads with its own timed text. At 100%, switch between **Original** and **Adaptive**. Can you read the fraction beside the Moon? On a narrow screen the caption may already sit outside the picture.
2. Select a cue. **Show detections** highlights possible writing in sampled frames. The detector can miss a cursor, number or symbol. Use **Protect area** to drag around something the lesson depends on. Or move the rectangle with arrows, resize with Shift + arrows and save with Enter. Each mark applies to that cue.
3. Choose **Compare sizes**. Inspect how often captions move. Try 150% or 200%. A safe teacher preference holds only while it fits. If the text moves too often, use **Below video** to keep it in one place.
4. Open **Export lesson → Student view**. This preview runs the actual single-file reader. Change the width and text size. Choose an initial position, then **Download HTML**. With the same title and initial position, the preview and download reuse the same file. Open it in a modern browser without a connection.
5. A student can play, seek, jump from the transcript, switch placement, hide captions or extract plain tracks. With focus in the player, **K** plays or pauses. Left and right seek by five seconds, or one second on the time slider.

For a complete class try [A quarter of what?](guide/lesson.md). For a test that the detector misses, try [Find the missing dot](guide/practice.md) or [Encuentra el punto naranja](guide/aula.md). The classroom ZIP contains three self-contained readers and the drawing files for this exercise. The editor requires a web origin. Each exported reader works independently.

## Use your own lesson

Choose **Open files**, a video and a separate track. The editor runs in English or Spanish and lets you specify a different caption language. It needs no API key, plugin or account. It does not transcribe speech.

| Input | Supported scope |
|---|---|
| Video | A browser-decodable MP4, M4V or WebM, up to 60 MiB and 10 min. At most 4,096 × 2,160 pixels in total area, aspect ratio between 1∶4 and 4∶1, consistent dimensions. Codec support varies. |
| Track | Plain UTF-8 SRT or WebVTT, up to 1 MiB and 160 ordered, non-overlapping cues. At most 1,500 UTF-16 units per cue. The last cue ends within the clip. |
| Interchange | Keeps the words and millisecond timing. SRT is renumbered. WebVTT identifiers, notes and metadata are omitted. Remove styling, positioning and unsupported markup first. |
| Output | One viewable HTML, optional plain track files, a separate review JSON and a placement report. Original video bytes are included in the HTML. Base64 packaging adds roughly one third to the video size. |

For inequalities like `2<x<3`, use plain characters in SRT and `2&lt;x&lt;3` in WebVTT. If both signs in a line resemble a formatting tag, add spaces around the signs to make the comparison explicit.

**To resume tomorrow**, open the folder icon in Caption check and save your review as JSON. Reopen the original video and the same caption text and times in the same scan mode, then restore the JSON. It stores review flags, protected regions, preferences and fingerprints of the video and normalized track. Keep the title and original files separately. The student HTML is for playback. It omits review flags. The editor does not autosave.

**Privacy.** The editor fetches its application assets, local model and example files from its host. Your selected video, captions and review are processed in the browser. The student file embeds the video, including its original audio and metadata, plus text, fonts and placement information. Review the content before sharing it. A recipient can extract that material. A hosting provider or learning platform might block downloads or interactive HTML, so check the delivery path with a browser first.

## What the tests established

At 880 CSS pixels and 100% text size, the original captions touched six of 15 reference targets in a synthetic drawing lesson. Adaptive placement left one covered. The orange handle in step six needed a teacher mark. With that mark the count fell to zero. Adaptive also changed position seven times in nine transitions.

In a second lesson using an external Arctic sea ice graph, the original covered nine of 26 target instances at that size. Adaptive moved every cue outside. A fixed strip can achieve the same outcome. At 320 px with 150% or 200% text, even Original had already moved all cues outside in both exercises.

These are geometric checks on two clips. We have not tested classroom outcomes. Text can still be hard to read, a moving detail can pass between samples, and very long cues may need scrolling. Always review the full clip, including unflagged cues. Use the fixed option to avoid scanning altogether.

[Measurements across nine layouts](guide/placement.md) · [External video protocol](guide/arctic.md) · [Model and training](guide/model-card.md)

## Run locally

Use Node.js 22.14 or newer. The shipped studio uses plain modules and needs no package install to run.

```sh
node tools/serve.mjs
```

Open [http://127.0.0.1:7143/](http://127.0.0.1:7143/). The editor needs an HTTP origin for module and worker loading. Hosting on HTTPS or localhost also enables review matching. The **exported reader** opens independently of the editor.

For development, install locked dependencies. The verification command runs the tests, checks the standalone reader against its source, exercises the two inference backends, checks caption and film integrity, and independently recomputes recorded overlap totals. It needs neither a GPU nor Python.

```sh
npm ci
npm run verify
```

After changing player code, styles, fonts or license files, regenerate `docs/reader.json` with `npm run bundle`. Use [the browser procedure](guide/placement.md#repeat-the-experiment) to measure a new run. [Rebuild the lesson](guide/lesson.md#optional-rebuild) or [train the model](guide/model-card.md#rebuild-and-check) separately.

## Architecture

![Edge showing the local detector output. Amber areas include both a label and some lunar terrain.](guide/editor.jpg)

```text
Editor   video + VTT/SRT  →  decoded samples  →  local text detector
                                                        ↓
         teacher marks    →  measured boxes   ←  per-cue masks
                                   ↓
                             path planner     →  preview and report
                                   ↓
Student  single HTML  →  original video + text + masks + layout choices
                                   ↓
                         remeasure and replan when size changes
```

[The detector](docs/core/inference.js) has 13,861 trained parameters. A worker runs a WebAssembly SIMD kernel or the same network in JavaScript. [The planner](docs/core/placement.js) weighs position changes across the whole lesson. It cannot trade away a protected area in Adaptive. Moving the plan to the student's screen keeps resizing possible after the file has been shared.

## Provenance and license

Solo entry for ForgeHacks December 2026. Codex agents helped build, test and document the project. The [build log](guide/build-log.md) identifies agent contributions, mistakes they exposed and changes that followed. The product runs its own local detector.

[MIT](LICENSE) covers original project code and model weights. Font licenses are bundled for [Atkinson Hyperlegible Next](docs/art/atkinson-license.txt), [Space Grotesk](docs/art/space-license.txt) and [IBM Plex Mono](docs/art/mono-license.txt). The lunar maps and external visualization remain subject to [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). See [lunar credits](guide/lesson.md#data-and-credits) and [graph credits](guide/arctic.md). NASA does not sponsor this project.
