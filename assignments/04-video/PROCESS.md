## Simulated student

Make a film about two copies of a timed event. Give a late knock a visible physical consequence. In the last scene, let the corrected copy and the copy that preserved the pause coexist.

## AI collaborator

Codex authored the timed captions, camera, folded ribbon surface, and stereo soundtrack. Each frame projects animated 3D vertices into an image and depth-sorts the ribbon faces. The late knock breaks the audio interval. The corrected ribbon smooths the local bend while the original keeps it. Python and Pillow render the pictures, and FFmpeg encodes the 44-second film. No external footage, generated video model, or paid tool was used.

## Timeline

- 00:00 — Introduce the measuring instrument.
- 00:09 — A repeating fold establishes the clock.
- 00:18 — A late knock distorts the shape.
- 00:28 — The corrected copy separates from the original.
- 00:37 — The archive retains both.

## Reproduce

Install Pillow and FFmpeg. Run `python3 render.py` from this folder. On systems without macOS system fonts, set `FILM_FONT_REGULAR`, `FILM_FONT_BOLD`, and `FILM_FONT_MONO` to matching local font files.
