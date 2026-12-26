# Find the missing dot

[Download the classroom pack](https://github.com/EazyHood/cueledge/releases/download/v1.0.0/cueledge-classroom.zip) · [Español](aula.md)

Extract the ZIP. Open an HTML file in a current browser with JavaScript and H.264 playback. A document preview may block playback. Each file contains the video, transcript and fonts. The videos are silent by design.

## For learners

- **cueledge-en.html** and **cueledge-es.html** ask the same question. Why is a half-lit Moon called a quarter? Pause at 29 seconds and predict the fraction of the cycle at full Moon. Play to the end to check.
- **cueledge-drill.html** is an English caption exercise. Jump to 00:20 and find the orange dot. Enlarge the text to 200%. Can you still see the dot and its dashed guide? The drawing interface is a synthetic video. Use the player controls below it and the transcript to navigate.

Choose **Below video** to keep the text in one place or **Adaptive** to let it move where it fits. Long captions may need scrolling. WebVTT and SRT preserve plain text and timing. Keep the HTML for the layout.

## For teachers

![The bottom caption hides the orange dot. A teacher marks its position, moving the caption outside the image.](drawing.jpg)

1. Open [the editor](https://eazyhood.github.io/cueledge/?lang=en) in a wide window. Choose **Open files**, then **drill.mp4** and **drill.vtt**. Name the lesson *Drawing a leaf*. Leave the fixed option unchecked and choose **Open lesson**.
2. At 100% text size, select the sixth cue at 00:20. The editor pauses halfway through it. On a wide display the caption can hide the dot. At some sizes the caption is already clear.
3. Select **Protect area**. Drag a rectangle around the dot, then select **Keep clear**. To do it with keys from the default rectangle, press Shift + Left ten times and Shift + Up three times. Release Shift. Press Right five times and Down four times. Press Enter. Compare **Original** and **Adaptive**.
4. To try the saved correction, open the folder in **Caption check**. Choose **drawing-protection.json** and **Restore review**. This replaces current marks. **Undo** recovers the previous state. Only the sixth cue is marked reviewed. Keep the exact video, caption text and times together for matching.
5. Review all ten cues, including those without warnings. Use **Compare sizes**, then **Export lesson** and **Student view**. Try 360 px at 200%. Download the HTML for a learner. Save the review JSON separately to keep editing.

The saved example uses a keyboard-sized rectangle around the dot. The [measurement](https://github.com/EazyHood/cueledge/blob/main/guide/placement.md) used the tighter 30 × 30 reference box. It counted covered targets at cue midpoints. Learning outcomes remain untested.

## Sources

EazyHood built this project with coding agents. Lunar maps from the [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), NASA Scientific Visualization Studio, Ernie Wright, NASA/GSFC and the LRO mission, including LROC and LOLA. See [lunar phases](https://science.nasa.gov/moon/moon-phases/) and [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). NASA does not sponsor the project. Each file includes player and font notices.
