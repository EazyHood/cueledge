# CueLedge Text 2

We train one small convolutional network to find likely writing in a video frame. It never needs to read a name, guess what the teacher is saying or send a frame to a service. A timeline planner then treats those locations as evidence when choosing a place for each caption.

## What changed

[The first run](first-pass.md) was bad at short labels. On the first independent suite, it located 11 of 198 one- and two-character labels. This matters for a student following an axis, a number or a formula. That suite is now diagnostic. We kept its score and [original weights](first-model.json).

The second fit starts from scratch. It uses more procedural sheets, teaches the network about symbols, rotated lettering and short runs, and adds distracting patterns without text. It also uses two more convolution stages and a larger inference canvas. On the original suite, it now finds 179 of the 198 short labels and 664 of all 690 labels. These are changes to a whole system. We did not isolate the contribution of each change.

## Prospective test

An independent coding agent designed a [new suite](../tests/unseen.mjs) without seeing the training generator. The training corpus was closed before the new images existed. We fixed the network, threshold, canvas size and scoring program before opening this suite. There are seven synthetic teaching scenes in light and dark themes. Each of the 14 backgrounds has a regular, small, muted and blank version. They share artwork. The 56 frames are related.

| Frozen test | Located or activated |
| --- | ---: |
| Regular labels | 377 of 379 |
| Smaller labels | 370 of 379 |
| Muted labels | 377 of 379 |
| All labels | 1,124 of 1,137 |
| One or two characters, included above | 345 of 354 |
| Matched blank locations reaching the same threshold | 0 of 1,137 |
| Sampled graphics triggering a false alarm | 19 of 54 graphic and theme combinations, repeated four times |
| Activated cells in text-free frames | 1,798 of 201,600 (0.89%) |

A label is located if active cells cover at least 30% of its rectangular bounds. We integrate fractional intersections. A clipped letter or a word fragment could count. This measures spatial response only. All the decoys are deliberately chosen non-text graphics. The same 19 triggered in every variant. False alarms can move a caption unnecessarily.

Nine misses were short labels. The other four were instances of angled text. Text size buckets use the nominal font size in the original 1280 × 720 frame, before resizing. The 9–13 bucket contains only 10–13 px examples in this suite. Four font families also appear in the training font list, and the generators share the same graphics library. Camera footage, untested writing systems, unusual fonts and high compression may behave differently. Nothing here measures transcription, a classroom outcome or every frame of a moving video.

[Fresh results and all box coverages](prospective.json) · [Previous suite, second run](second-diagnostic.json) · [Fitting log](second-fit.json)

## Rebuild and check

The app ships the network and both runtimes. The commands below are optional. Use empty local directories for new artifacts. The training scripts and the test generators do not call each other.

```sh
npm ci
mkdir -p scratch/fit scratch/a scratch/b
node training/sheets.mjs scratch/fit/training.raw 24576 591817
python -m pip install numpy torch
python training/fit.py scratch/fit/training.raw scratch/fit --epochs 32 --seed 991
node tests/holdout.mjs scratch/a
node tests/unseen.mjs scratch/b
node tools/holdout-score.mjs scratch/a scratch/first-check.json --baseline
node tools/holdout-score.mjs scratch/a scratch/second-check.json
node tools/holdout-score.mjs scratch/b scratch/new-check.json
```

`node tools/holdout-score.mjs` always checks the distributed model unless `--baseline` selects the first one. In a separate checkout you can substitute your own newly fitted `scratch/fit/model.json` for `docs/model/text.json` and run `node tools/parity.mjs scratch/fit`. Use `--training-device` as an additional check of device-side decisions. Do not expect identical weights, images or scores on a different graphics, font or training stack. Compare generator and model hashes, not just seeds.

For the recorded run we used Node 24.16.0 on Windows x64, @napi-rs/canvas 1.1.1, Python 3.14 and CUDA. The [fit record](second-fit.json) gives the exact Torch and NumPy builds, baseline fonts, threshold sweep, 21,504 training and 3,072 validation patches. The synthetic masks enclose lettering. No user video or external pretrained detector is in the training set. Model and training code are under the project MIT license.

## Inference

The model contains 13,861 FP32 scalars after folding batch normalization into the filters. Inputs are Rec. 709 luma, divided by 127.5 and offset by −1. The long side is 640 px. The other dimension is rounded to a multiple of four. The output has a quarter as many samples on each axis. The same validation criterion as the first pass chose 0.30 as the threshold. Scores only become active above that threshold. The frame masks remain in memory as bits, with no recognized words.

The kernel is [54 lines of C](../training/conv.c) compiled with Clang 21 for WebAssembly SIMD. To rebuild, put clang and wasm-ld on PATH or set CLANG to the binary path and run `node tools/kernel.mjs`. Browsers without that support use [the scalar path](../docs/core/inference.js). Both implementations agreed on every decision over 4,480 cells from four validation patches compared with both the unfused CPU FP32 model and its CUDA output. Maximum absolute logit difference was below 0.000019 against CPU and 0.042 against CUDA for these patches. The shipped model has SHA-256 `2bd6f505a50f9c298a6043c8db773c4e97ccf2c4630214848437b9a193b35741`.
