# First pass · 26 December 2026

Before opening any images in the first independent suite, training stopped at 26 epochs. The fit used the first 7,168 generated patches. The remaining 1,024 synthetic patches from that generator selected the final probability threshold by maximum cell F1.5 among 0.20 through 0.90 in steps of 0.05. For validation, at least 25% coverage of a cell by the generator's label mask counts as text. The resulting threshold was 0.30. No parameter used validation labels during backpropagation.

The separate still-image test uses a different unit. We score a label as located when at least 30% of its bounding rectangle falls in active cells. The same test on a sampled graphic counts a false alarm. The grid is uniform. Each cell counts in proportion to its intersection with the box. The input is resized to 448 pixels on the longest side, with the other side rounded to a multiple of four. The predictor takes Rec. 709 luma. It activates a cell only above threshold.

| First network | Result |
|---|---:|
| Label rectangles located | 430 / 690 |
| Regular / small / muted (230 each) | 166 / 128 / 136 |
| Text at an angle (included above) | 6 / 42 |
| Sampled graphics misidentified | 64 / 104 |
| Cells activated on text-free backgrounds | 3,413 / 84,672 |

These are challenging synthetic pictures. Twelve backgrounds appear in four variants each. The 104 sampled graphics include repeats of 26 instances. Missing a small word matters in a lesson. A pattern of repeating marks also triggered many false alarms. This first network is preserved here so later improvements can be compared transparently.

- [Fit and exact software versions](training.json) · [Per-frame results](holdout.json)
- Network SHA-256 `660512b7a40ceecb0ed1a6f238940d6a0538d5bc010b3bedae9f05a7bbcb2f53`. An independent repeat of the fit with the same CUDA environment produced that same hash.
- Across 4,480 held-back cells (four training-generator validation images), both the WebAssembly and JavaScript runtimes agreed with all binary decisions of the unfused CPU FP32 network. Largest absolute logit deviation was below 0.000009. Against the original CUDA validation output it was below 0.016, also with zero changed decisions on those cells.
- Weight count including bias after folding batch normalization was 9,221. Neither runtime uses a cloud prediction service.
