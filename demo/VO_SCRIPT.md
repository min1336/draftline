# Demo video — narration and beats

Final cut: `draftline-demo.mp4` (2:34, 1440×900, 30 fps, H.264 + AAC). English only.
Timecodes are the points where each line starts in the rendered video.

| # | In | Out | On screen | Narration |
| --- | --- | --- | --- | --- |
| b1 | 0:02.03 | 0:16.31 | Draft Room, Cloud9 Kia vs Team Liquid, empty 20-step board. Cursor moves from the 1,705-drafts badge to the win-probability gauge and the suggestion rail. | This is Draftline. It turns 1,705 official GRID drafts — 735 series across the LCK, LEC, LCS and LTA — into the three questions a coach actually asks before a match. |
| b2 | 0:17.64 | 0:27.48 | Full-screen title card: the three questions a coach asks. Under Fearless every picked champion is already gone. | Under Fearless, the draft is a resource game: every champion you have already picked is gone. What do they ban, what do they take first, and what is left in game five? |
| b3 | 0:28.64 | 0:40.86 | Scout view: the opponent dossier. Cursor on the ban-priority card, then first-pick dependency, then the narrow mid pool. | Start with the dossier. Team Liquid ban Yone in 41 percent of their games — 46 of 112. With the first pick they take Varus eleven times. And their mid's pool is three champions wide. |
| b4 | 0:41.84 | 0:50.34 | Scroll to the insight evidence footers and the ban-priority table with its per-game columns. | Every line carries its denominator and a confidence marker. This is not a chat answer — it is a query over the sample, and you can see the sample. |
| b5 | 0:51.45 | 1:01.70 | Back to the Draft Room. Replay → a real recorded game (2026-09-27 · Team Liquid · G1) loads all twenty decisions. | The draft room is the same data, live. This is a real Cloud9 draft against Team Liquid, loaded from the feed — all twenty decisions, exactly as they happened. |
| b6 | 1:02.55 | 1:11.65 | The gauge: win probability, the neutral line, the draft-edge chip; then the final read ranked by swing. | The gauge separates what the roster is worth from what the draft did. The chip is the draft's cost or gain in points, and the final read shows which picks caused it. |
| b7 | 1:12.65 | 1:23.55 | Reset draft, side Blue. Type "Rell", Enter; Simulate their turn; type "Orianna", Enter. | Now our turn. Type a champion, press Enter — that is the whole input. Their turn can be simulated from their own recorded behaviour, so a coach rehearses the opponent instead of guessing. |
| b8 | 1:24.65 | 1:34.18 | The suggestion rail: each ranked row with the reason under the name; simulate one more turn. | The suggestion rail ranks by what they contest, what our player actually plays, meta presence, and the model's swing — with the reason in plain text under each name. |
| b9 | 1:35.15 | 1:42.30 | Finish the draft by clicking the suggestions, then Game 2 →. The Fearless pool shows ten champions already spent. | Twenty steps later the line-ups are locked, and game two starts with ten champions already spent. That is Fearless, tracked for you. |
| b10 | 1:47.66 | 2:03.73 | Series Plan, Bo5: the champion budget per role, game by game, with the bans it expects; the depth note. | The series plan turns that into a budget: for each role, which champion goes in which game, what they will ban, and which pool runs dry first. For Cloud9 against Team Liquid, every role has enough depth for a best of five — and mid is the thinnest at thirteen champions. |
| b11 | 2:04.76 | 2:19.47 | Method view: the model equation, the out-of-fold validation table (62.7% vs 52.5%) and the calibration bars. | Under the hood: a three-parameter logistic model — chronological Elo plus team-adjusted champion strength — validated out of fold at 62.7 percent against a 52.5 percent baseline. The model card ships in the product. |
| b12 | 2:20.46 | 2:30.32 | Closing title card: Draftline — Scout smarter. Draft sharper. Live URL and the JetBrains tooling line. | One static build, no backend, no login — a WebStorm project with Junie guidelines in the repository. Draftline: scout smarter, draft sharper. |

**Voice:** synthesized English narration (Microsoft neural TTS, `en-US-AndrewNeural`),
laid under the screen capture at the timecodes above and normalized to −16 LUFS.
To replace it with a human read, record the narration column and cut it against the same
timecodes; the burned-in captions come from `draftline-demo.srt`.

**Facts quoted on screen** (all from the live build, Team Liquid sample of 112 games):
- Yone banned in 46/112 games (41%); Varus 11 first picks; APA's mid pool is three champions in 56% of picks.
- Replay game: 2026-09-27 · Team Liquid · G1; the model reads 41.4% with a +3.9-point draft edge.
- Series plan Bo5: TOP 18 / JNG 18 / BOT 16 / SUP 17 / MID 13 champions of depth; "every role has enough depth for a Bo5".
- Model card: three-parameter logistic, out-of-fold accuracy 62.7% vs 52.5% baseline, log loss 0.644 vs 0.692.
