# Demo video script — 3:00 max

> **The rendered cut is `demo/draftline-demo.mp4` (2:34).** Its exact beats, timecodes and
> narration are in `demo/VO_SCRIPT.md`. The table below is the original shot list written before
> recording; timings and a few lines changed when the capture was made, the structure did not.

Record at 1440×900 (a 16:9 crop of the browser window), 30 fps, no audio other than the
narration. Keep the mouse deliberate: one action per sentence.

**Prep before recording**

1. `npm run build && npm run preview` (or use the deployed URL).
2. Load the app once so the data is cached; reset the draft (**Reset draft**).
3. Keep the opponent on **Team Liquid**, our team on **Cloud9 Kia**, filters on **All**.
4. Have a second tab ready on the **Method** view for the closing beat.

---

## Timeline

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:12 | Draft room, empty board. Slow push-in on the header and the data badge "1,705 GRID drafts". | "This is Draftline. It turns 1,705 official GRID drafts — 735 series across the LCK, LEC, LCS and LTA — into the three questions a coach actually asks before a match." |
| 0:12–0:22 | Cut to a full-screen title card: **"1. What do they ban? 2. What do they take first? 3. What is left in game five?"** | "Under Fearless, the draft is a resource game. Every champion you have already picked is gone." |
| 0:22–0:45 | **Scout** view, opponent Team Liquid. Hover the first insight card: "Ban priority: Yone — 46/112 games". Then the first-pick card, then a player pool card. | "Start with the dossier. Team Liquid ban Yone in forty-one percent of their games — forty-six of a hundred and twelve. When they have the first pick they take Varus eleven times. And their mid's pool is three champions wide." |
| 0:45–1:00 | Scroll to the attack plan; highlight the evidence footer of one card and the confidence dots. | "Every line carries its denominator and a confidence marker. Nothing here is a chat answer — it is a query over the sample, and you can see the sample." |
| 1:00–1:15 | Back to **Draft Room**. Open **Replay → Real game…**, pick the first entry. The board fills with a real Cloud9 draft; the gauge moves. | "The draft room is the same data, live. This is a real Cloud9 draft from the feed, replayed step by step — twenty decisions, exactly as they happened." |
| 1:15–1:25 | Point at the gauge: the probability, the neutral line, the draft-edge chip. | "The gauge separates what the roster is worth from what the draft did. The chip is the draft's cost or gain in points, and the final read shows which picks caused it." |
| 1:25–1:40 | **Reset draft**. Type "Rell", Enter. Then **Simulate their turn**. Type "Orianna", Enter. | "Now our turn. Type a champion, press Enter — that is the whole input. Their turn can be simulated from their own recorded behaviour, so a coach can rehearse the opponent instead of guessing." |
| 1:40–1:55 | Suggestion rail: point at the top card and read one reason ("They pick it in 13% of games"), then the model impact chip. | "The suggestion rail ranks by what they contest, what our player actually plays, meta presence, and the model's swing — with the reason in plain text under each name." |
| 1:55–2:10 | Finish the draft quickly (click through the rest), then **Game 2 →**. The Fearless pool fills with ten chips. | "Twenty steps later the line-ups are locked, and game two starts with ten champions already spent. That is Fearless, tracked for you." |
| 2:10–2:30 | **Series Plan**, Bo5. Point at a row's game-by-game cells and one warning or the "enough depth" note. | "The series plan turns that into a budget: for each role, which champion goes in which game, what they will ban, and which pool runs dry first. That is the conversation a staff actually has at two in the morning." |
| 2:30–2:45 | **Method**. Point at the model line, the out-of-fold table "62.7% vs 52.5%", and the calibration bars. | "Under the hood: a three-parameter logistic model, chronological Elo plus team-adjusted champion strength, validated out of fold at sixty-two point seven percent against a fifty-two percent baseline. The model card is in the product." |
| 2:45–3:00 | Cut back to the draft board, then a closing title: **Draftline — Scout smarter. Draft sharper.** | "One static build, no backend, no login. Draftline — scout smarter, draft sharper." |

**Total narration:** ~370 words, about 2:40 at a calm pace, leaving room for transitions.

---

## Korean version (for review only — the submitted video must be in English)

| 시간 | 화면 | 내레이션 |
| --- | --- | --- |
| 0:00–0:12 | 드래프트 룸, 빈 보드. 상단의 "1,705 GRID drafts" 배지로 천천히 줌인. | "Draftline입니다. LCK·LEC·LCS·LTA의 730개 시리즈, 1,705개 공식 GRID 드래프트를 코치가 경기 전에 실제로 던지는 세 가지 질문으로 바꿉니다." |
| 0:12–0:22 | 타이틀 카드: "1. 상대는 무엇을 밴하나? 2. 무엇을 먼저 가져가나? 3. 5세트에 무엇이 남나?" | "피어리스에서는 드래프트가 자원 관리입니다. 앞선 세트에서 뽑은 챔피언은 이미 사라집니다." |
| 0:22–0:45 | Scout 뷰, Team Liquid. 첫 인사이트 "밴 우선순위: 요네 — 46/112"에 마우스. 이어서 선픽 카드, 선수 풀 카드. | "먼저 상대 리포트입니다. Team Liquid는 112경기 중 46경기에서 요네를 밴합니다. 선픽을 잡으면 바루스를 11번 가져갑니다. 미드 선수의 챔피언 풀은 세 개뿐입니다." |
| 0:45–1:00 | 공격 플랜으로 스크롤. 근거 문구와 신뢰도 점 표시를 짚는다. | "모든 문장에 분모와 신뢰도 표시가 붙습니다. 챗봇의 답이 아니라 데이터에 대한 질의이고, 그 표본을 그대로 보여줍니다." |
| 1:00–1:15 | Draft Room. Replay → Real game… 첫 항목 선택. 보드가 실제 드래프트로 채워지고 게이지가 움직인다. | "드래프트 룸은 같은 데이터를 실시간으로 씁니다. 방금 것은 피드에 있는 실제 Cloud9 드래프트를 20단계 그대로 재생한 것입니다." |
| 1:15–1:25 | 게이지의 승률, 중립선, 드래프트 엣지 칩을 짚는다. | "게이지는 로스터의 힘과 드래프트의 기여를 분리합니다. 칩은 그 드래프트의 손익을 포인트로 보여주고, 아래에 어느 픽 때문인지 나옵니다." |
| 1:25–1:40 | Reset draft. "Rell" 입력 후 Enter. Simulate their turn. "Orianna" 입력 후 Enter. | "이제 우리 차례입니다. 챔피언을 입력하고 Enter, 입력은 이것으로 끝입니다. 상대 차례는 상대의 실제 기록으로 시뮬레이션되니, 추측 대신 연습이 됩니다." |
| 1:40–1:55 | 추천 목록 첫 카드의 근거 문구와 모델 영향 칩을 짚는다. | "추천은 상대가 얼마나 가져가는지, 우리 선수가 실제로 쓰는지, 메타 점유율, 모델 변화량으로 정렬되고 근거가 이름 아래에 그대로 적힙니다." |
| 1:55–2:10 | 남은 드래프트를 빠르게 완료하고 Game 2 →. 피어리스 풀에 10개 칩이 채워진다. | "20단계가 끝나면 라인업이 잠기고, 2세트는 이미 10개의 챔피언이 빠진 채 시작합니다. 피어리스를 자동으로 추적합니다." |
| 2:10–2:30 | Series Plan, Bo5. 역할별 게임 셀과 경고/충분 안내를 짚는다. | "시리즈 플랜은 이것을 예산으로 바꿉니다. 역할마다 어느 챔피언을 몇 세트에 쓰고, 상대가 무엇을 밴하며, 어느 풀이 먼저 바닥나는지 — 새벽 두 시에 실제로 하는 대화입니다." |
| 2:30–2:45 | Method. 모델 식, 아웃오브폴드 표 "62.7% vs 52.5%", 캘리브레이션 막대. | "내부는 3개 파라미터 로지스틱 모델입니다. 시간순 Elo와 팀 보정 챔피언 강도를 쓰고, 아웃오브폴드 정확도 62.7%로 기준선 52.5%를 넘습니다. 모델 카드는 제품 안에 있습니다." |
| 2:45–3:00 | 드래프트 보드로 컷, 클로징 타이틀 "Draftline — Scout smarter. Draft sharper." | "정적 빌드 하나, 백엔드도 로그인도 없습니다. Draftline — 더 똑똑하게 스카우트하고, 더 날카롭게 드래프트하세요." |

---

## Recording checklist

- [ ] Browser at 100% zoom, bookmarks bar hidden, notifications off.
- [ ] Window title bar cropped; no OS dock visible.
- [ ] Cursor size normal; no rapid jitter.
- [ ] Narration recorded separately and laid over the capture, so timings can be trimmed.
- [ ] Video length ≤ 2:59; upload unlisted/public to YouTube; check the link in an incognito window.
- [ ] No copyrighted music, no Riot artwork in frame beyond champion **names**.
- [ ] The final frame shows the project name and the tagline.
