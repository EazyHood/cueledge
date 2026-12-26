# A quarter of what?

[Open the English lesson](https://eazyhood.github.io/cueledge/?lang=en) · [Abrir en español](https://eazyhood.github.io/cueledge/?lang=es)

## A classroom exercise

A half-lit disc and the words “first quarter” appear together. Ask learners to make sense of the two fractions. In the editor, switch between **Original** and **Adaptive**. At some sizes the first caption hides the fraction beside the Moon. If the caption already sits outside the picture, try 100% on a wider screen.

1. Pause at the first image. Ask what fraction of the visible disc looks bright.
2. At 13.5 seconds, find the new Moon. Trace a whole cycle back to the next new Moon.
3. Pause at 29 seconds. Ask what fraction of a cycle has passed at full Moon. Resume for the answer.
4. Change the text to 150%. Is the information you used still visible? Pick **Below video** to leave the whole frame open.

The Sun lights roughly half the lunar surface at any instant outside an eclipse. At first quarter we see approximately half the near side lit. “Quarter” describes progress through the phase cycle, about a week into a cycle averaging 29.5 days. Full Moon is about halfway through. See [NASA Science on lunar phases](https://science.nasa.gov/moon/moon-phases/).

## What the image means

This is a silent, idealized teaching sequence with a north-up view. The 36 seconds of screen time do not represent a uniform astronomical clock. A projected sphere, directional light and local surface normals produce the terminator and relief. The drawing exaggerates terrain, adds a faint blue fill in shadow and simplifies orbital motion. The graphic is unsuitable for predicting the Moon's position or orientation from a particular observing location.

The source files are [the renderer](../tools/lunar.mjs) and [the sequence and captions](../tools/lesson.mjs). Both language versions are 1280 × 720, 60 frames per second, 2,160 frames each. Each includes eight timed reading prompts supplied separately as WebVTT and SRT. The sample deliberately has no soundtrack.

## Data and credits

Lunar maps from [NASA Scientific Visualization Studio, CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), Ernie Wright, NASA/GSFC and the LRO mission, including the Lunar Reconnaissance Orbiter Camera (LROC) and Lunar Orbiter Laser Altimeter (LOLA) teams. The [NASA media use guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) apply to this source material. Credit the source when using it. NASA has no role in this project.

The renderer reads a 2K color image centered on 0° longitude. Elevations are floating-point offsets in kilometers relative to a radius of 1,737.4 km. It checks both input digests before reading the raster. The two source maps are available separately.

| Input | SHA-256 |
|---|---|
| [lroc_color_2k.jpg](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_2k.jpg) | `f7130a1822681fa7512d7dcfd40db8c10b9ba4f06777910348698260ed7a2170` |
| [ldem_16.tif](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/ldem_16.tif) | `1ea42bf44f7e9d694f79c3afa7145f97fbf06cc67372067d9fe73dce43bad796` |

## Optional rebuild

Run `npm ci` in the repository. Put both input files in `scratch/moon`, create an empty `scratch/render` directory and make FFmpeg with libx264 available on PATH or set the `FFMPEG` environment variable. Use an empty output directory because rendering replaces files with the same names.

```sh
node tools/lesson.mjs scratch/moon scratch/render en film
node tools/lesson.mjs scratch/moon scratch/render es film
```

Leave off `film` for eight stills and a contact sheet in each language. The MP4 bytes may differ across encoders and font systems. For viewing or testing the lesson, use the checked-in files directly.
