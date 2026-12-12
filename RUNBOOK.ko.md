# RUNBOOK — 제출까지 남은 일 (한국어)

Draftline 제출 패키지는 `contests/cloud9-jetbrains-2026/`에 완성되어 있습니다. 코드·데이터·테스트·문서·스크린샷·로컬 커밋까지 끝났고, **남은 것은 사람만 할 수 있는 5가지**입니다.

- 라이브 데모: https://draftline-six-jet.vercel.app/ (Vercel 배포·실브라우저 검증 완료)
- 로컬 저장소: `git init` + 커밋 1개 완료(원격 push는 안 함)
- 검증: 유닛 테스트 36개, 브라우저 테스트 9개, 피드 대조 24개 시리즈 0불일치, 라이브 콘솔 에러 0

---

## 1. 라이브 데모 확인 (2분)

1. https://draftline-six-jet.vercel.app/ 접속
2. 상대를 Team Liquid → T1으로 바꿔 Scout 화면 확인
3. Draft Room에서 Replay → Real game… 아무 경기나 선택 → 20단계가 채워지는지 확인

문제가 있으면 알려주세요. 수정 후 `npm run build && python3 tools/deploy_vercel.py --name draftline`로 다시 배포하면 됩니다.

## 2. JetBrains에서 한 번 열기 (10분, 제출 문구를 사실로 만들기)

지금 저장소에는 WebStorm 프로젝트 설정(`.idea/`), 실행 구성 5개, Junie 가이드(`.junie/guidelines.md`)가 들어 있습니다. 제출문의 "JetBrains tools used" 문단은 **이 저장소를 WebStorm에서 열어 실행하면 그대로 사실이 됩니다.**

1. WebStorm → Open → `contests/cloud9-jetbrains-2026` 폴더
2. Run 구성에서 **Draftline · dev server** 실행 → 브라우저에서 열리는지 확인
3. **Draftline · typecheck + build** 실행 → 36개 테스트 통과 확인
4. (보너스 상을 노린다면) Junie에게 작은 작업 하나를 맡기기:
   - 예: "`.junie/guidelines.md`를 읽고 `src/engine/recommend.ts`를 리뷰해서 개선점 하나를 제안해줘"
   - Junie가 제안한 내용을 반영했다면 `docs/AI_SHOWCASE.md` 마지막에 한 줄 추가

> 이 단계를 건너뛰면 제출문의 JetBrains 문단을 "프로젝트 설정이 포함되어 있다" 수준으로 낮춰야 합니다. `SUBMISSION.md`의 문단은 저장소에 실제로 있는 기능만 말하지만, "사용했다"는 표현은 실제 세션이 있어야 정확합니다.

## 3. GitHub 공개 저장소 (10분)

1. 새 저장소 생성: 이름 `draftline`, 공개(Public), README·라이선스 자동 생성은 **끄기**
2. 로컬에서:
   ```bash
   cd contests/cloud9-jetbrains-2026
   git remote add origin https://github.com/<본인계정>/draftline.git
   git branch -M main
   git push -u origin main
   ```
3. 저장소 About에서 라이선스가 **MIT**로 표시되는지 확인 (루트에 `LICENSE` 있음)
4. push 전 확인:
   ```bash
   git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter'
   ```
   아무것도 안 나와야 합니다 (GRID 원본 데이터는 저장소에 없음).
5. `SUBMISSION.md`의 `<REPO_URL>` 자리에 저장소 주소를 채웁니다.

## 4. 데모 영상 (40분)

`DEMO_SCRIPT.md`에 3분 대본(영문 낭독문 + 국문 검토본)과 촬영 체크리스트가 있습니다.

- 1440×900, 브라우저 100% 줌, 북마크바 숨김
- 대본 타임라인 그대로: Scout → Replay → 직접 드래프트 → Game 2 → Series Plan → Method
- 3분을 넘기면 심사위원은 3분까지만 봅니다. **2:55 이내**로 자르세요.
- YouTube 업로드(공개 또는 일부 공개), 링크를 시크릿 창에서 확인
- 저작권 음악·Riot 이미지 금지 (챔피언 **이름**만 화면에 나오는 것은 문제 없음)

## 5. Devpost 제출 (15분)

`SUBMISSION.md`의 문단을 그대로 붙여 넣고 아래만 채우면 됩니다.

| 항목 | 값 |
| --- | --- |
| Working project | https://draftline-six-jet.vercel.app/ |
| Code repository | 3단계에서 만든 주소 |
| Demo video | 4단계 YouTube 링크 |
| Category | Category 2 (LoL): Macro Scouting & Draft Management System |
| Text description | `SUBMISSION.md` "What it does" + "How we built it" + "JetBrains tools used" |
| Methodology | `docs/METHODOLOGY.md` (앱 안 Method 탭과 동일) |
| Bonus (선택) | `docs/AI_SHOWCASE.md`를 Dev.to/LinkedIn/X에 올린 링크 또는 저장소 파일 링크 |

제출 전 마지막 확인:

- [ ] 라이브 사이트가 로그인 없이 열린다
- [ ] 저장소가 공개이고 LICENSE가 MIT로 보인다
- [ ] 영상이 3분 이내이고 공개 상태다
- [ ] JetBrains 문단이 실제로 한 일과 맞는다
- [ ] 제출 후 폼에 저장된 링크를 다시 눌러 확인

---

## 참고: 수치를 다시 만들고 싶을 때

```bash
# GRID 데이터는 저장소 밖에 둡니다 (라이선스: 재배포 금지)
git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter ../stl-data
python3 tools/extract_grid.py --data-dir ../stl-data --out work/games.jsonl
python3 tools/build_dataset.py --games work/games.jsonl \
    --meta ../stl-data/meta --out public/data/dataset.json
npm run verify && npm run e2e
```

데이터를 다시 만들면 `docs/`의 숫자(1,705경기, 735시리즈 등)가 바뀔 수 있으니 README·MODEL_CARD·SUBMISSION의 수치도 함께 갱신하세요.

## 알려진 한계 (심사에서 물어볼 수 있는 것)

- 표본은 LCK·LEC·LCS·LTA만 포함합니다. 지역 간 Elo 비교는 모델 카드에 한계로 적혀 있습니다.
- 밴의 **단계**(1차/2차)는 피드에 따라 복원이 안 됩니다. 그래서 제품은 밴을 팀·경기 단위로만 씁니다.
- 챔피언 역할은 피드에 없어서 라인업 구조로 추론합니다(정확도 86.7%, 플렉스 픽은 FLEX 표시).
- 모델 정확도 62.7%는 "드래프트만으로" 얻는 값입니다. 선수 기량·실행력은 모델 밖입니다.
