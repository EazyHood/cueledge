# Reading the annual Arctic sea ice minimum

## Source and scope

Use the [NASA Scientific Visualization Studio animation](https://science.nasa.gov/svs/annual-arctic-sea-ice-minimum-area-1979-2022/), visualization by Trent L. Schindler (USRA), science by Josefino Comiso (NASA/GSFC). Download [the original WebM with the graph](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a005000/a005002/sea_min_w_graph_2021_1080p30.webm). Use the file covering 1979 through 2021, even though the page title ends in 2022. Its single VP8 video stream is 1920 × 1080 at 30 fps and lasts 47 seconds. It has no soundtrack. Keep the original file intact.

The English prompts and target annotations are original evaluation materials for this project. The prompts teach graph reading over a silent animation. NASA supplied the visualization. No endorsement is implied. The video remains subject to [NASA's media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

The reviewer who prepared these prompts had previously reviewed a separate synthetic lesson. For this external lesson, the reviewer chose the prompts, targets and scoring rules from the source video before inspecting any placement or detector output for this video. The animation is independent of the project. The questions and annotations were created specifically for this test.

## Frozen inputs

| File | SHA-256 |
| --- | --- |
| sea_min_w_graph_2021_1080p30.webm | 0A0D464A121C5792D4FE4B6CC79FCA2A112FB92E80B33E1D6787573F45121D22 |
| ice.vtt | C34E37B1350E817018268C5440695BE94A6E71C4A3CE7171D6B00DE9874C8239 |
| ice.json | 67DD7D4F8A6401928DFD34C001A416D204DAFF2FC164995F0D8691A8C74E8F55 |

## Reference

Inspect each prompt at its midpoint. The source uses a rotating globe behind stationary chart labels. For a native-size inspection, decode the frame without rescaling. For example, this extracts the ninth midpoint using its zero-based frame number.

~~~sh
ffmpeg -i sea_min_w_graph_2021_1080p30.webm -vf "select=eq(n\,1170)" -frames:v 1 mid-09.png
~~~

The 26 target instances comprise 12 text labels and 14 data symbols or tick marks. The same chart feature may be relevant to more than one question. Each instance belongs to a specific prompt. Select the named text and the marks needed to carry out the comparison. For a rise or dip, use its turning points. For an overall comparison, use the endpoints. The map, unrelated labels, connecting lines and empty space are outside the reference.

| Prompt | Time (s) | Frame | What the student needs to see |
| --- | ---: | ---: | --- |
| 1 | 6 | 180 | The entire title establishes the quantity and time basis. The first red dot exemplifies an annual observation. |
| 2 | 10 | 300 | The vertical unit label gives millions of square kilometres. |
| 3 | 14 | 420 | The two printed years give the five-year spacing. |
| 4 | 18 | 540 | The 1990 label identifies the nearest dot. Compare its height with the 6 label. |
| 5 | 22 | 660 | The 1995 label locates a pair of dots that show a sharp rise. |
| 6 | 26 | 780 | The 2005 and 2010 labels bracket the interval to watch. |
| 7 | 30 | 900 | Use the 4 label and the three turning points of the dip and rebound. |
| 8 | 35 | 1050 | Compare the lowest red dot with the 3 label. |
| 9 | 39 | 1170 | Use 2010 as the starting year. The next two minor ticks at the top locate the low dot near 2012. |
| 10 | 44.5 | 1335 | Confirm the low point and compare the first and last dots to distinguish the overall fall from annual reversals. |

Each target is a rectangle in the source pixels, with the origin at the top left. Its right and lower edges are exclusive. The text rectangles follow the visible glyph extents. The chart lettering stays in place, so clear frames help identify the extent of white text crossing white ice. The circular data marks use their approximately 16 × 16 pixel bounds, excluding their shadows and connecting segments. The two top ticks use only the bright 1–2 pixel strokes beneath the graph border. The field 'control' denotes a visible chart mark in this test. No part of the video is interactive.

## Playback and scoring

1. Verify the three hashes. Load the unmodified WebM and ice.vtt. Keep ice.json separate from scanning and placement. Verify every prompt and start/end time against the reference in milliseconds. Use no protected areas, overrides or manual hints.
2. In Edge, use an effective video image width of 880 CSS pixels at 100% caption scale for the primary comparison. Check the same video at 320, 640 and 880 CSS pixels with 100%, 150% and 200% text. Record each setting separately.
3. At each midpoint, measure the caption background rectangle including padding relative to the video image. Map it to 1920 × 1080 using the displayed image bounds. Exclude controls and letterboxing. Count a caption outside the image as zero overlap. Treat rounded corners as square. Compare the original position actually displayed and automatic placement. If the player moves tall text outside, report any hypothetical forced-bottom comparison separately.
4. For each target, divide the area of intersection by the area of that target. Report any positive contact and obstruction of at least 10% separately. Report both target counts out of 26 and prompt counts out of 10, counting a prompt once if any target qualifies. Separate labels from data marks. Record position changes across the nine consecutive prompt pairs, the number of outside captions and relocations among prompts that were unobstructed in the displayed original.
5. Preserve the inputs, all failures and both baselines. Do not combine the nine layouts as independent recordings or alter the targets after seeing placements.

The moving ice can reduce contrast even without a caption, particularly behind the 1990, 1995 and 2010 labels. A thin tick may be hard to resolve on a small screen. The tests measure geometric overlap at specified moments in one external animation. They do not measure legibility, learning gains, recognition accuracy, or the visibility of every feature between those moments.
