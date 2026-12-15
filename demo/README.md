# Demo video

`draftline-demo.mp4` — the submission video for Cloud9 × JetBrains: Sky's The Limit Hackathon 2026,
Category 2 (LoL: Macro Scouting & Draft Management System).

| | |
| --- | --- |
| Length | 2:34 (limit: under 3:00) |
| Frame | 1440 × 900, 30 fps (16:10 crop of the browser window) |
| Codec | H.264 High / AAC 48 kHz stereo, −16 LUFS |
| Language | English narration + burned-in English captions |
| Source | screen capture of the deployed build, <https://draftline-six-jet.vercel.app/> |

Files:

- `draftline-demo.mp4` — the cut to upload. The rules require the demo to be **publicly visible
  on YouTube** ("must be uploaded to and made publicly visible on YouTube"), so upload it as
  **Public**; unlisted does not satisfy that line. Link it on the submission form.
- `draftline-thumbnail.png` — 1200 × 800 (3:2) still of the draft room, for the Devpost thumbnail / YouTube poster.
- `draftline-demo.srt` — the same captions as a subtitle file, for YouTube.
- `VO_SCRIPT.md` — every beat with its timecode, the on-screen action, the narration and the numbers quoted.

## What is on screen

The video is a real capture of the deployed product, not a mockup: the same build that is linked in
the submission (asset hashes match `npm run build`). It walks the three questions the tool answers —
what the opponent bans, what they take first, and what is left in game five — then the draft room
with a recorded game replayed, a live pick sequence with the simulated opponent, the Bo5 series
budget, and the model card.

No Riot artwork is shown: champions appear as text names only, the same rule the product follows.

## How it was made

1. `playwright` (Chromium, 1440 × 900) drives the deployed app through the beats: draft room →
   Scout → replay a recorded game → reset and pick → Game 2 → Series Plan → Method → closing card.
   A synthetic cursor is drawn in-page so the pointer is visible in the capture.
2. The narration is synthesized English speech (`edge-tts`, voice `en-US-AndrewNeural`), one clip
   per beat, then placed at the beat timecodes.
3. `ffmpeg` converts the capture to H.264 at 30 fps, burns the captions in with libass, mixes the
   narration at −16 LUFS and writes the MP4.

Re-recording (the only machine-specific part is the browser): open the deployed URL in a
1440 × 900 window, follow the beats in `VO_SCRIPT.md`, record with any screen recorder at 30 fps,
then burn `draftline-demo.srt` in and mix the narration at those timecodes.

To replace the synthesized voice with a human read, record the narration column of `VO_SCRIPT.md`
and cut it against the same timecodes; nothing else in the video depends on the voice.
