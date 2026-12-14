# 슬기로운 교직실무 올인원 포털

2027 초등 1급 정교사 자격연수(교직실무)용 웹앱입니다. 설치 없이 브라우저에서 열고, 휴대폰 홈 화면에 앱으로 설치할 수 있습니다(PWA).

- 주소: https://gmlduqzhd123-lab.github.io/ys2027/

## 해마다 고칠 곳: 금액·한도 기준

강사수당, 출장 여비, 수의계약 한도, 학급운영비, 업무추진비 기준은 모두 `js/data.js` 한 파일에 있습니다.

| 항목 | 위치 (`js/data.js`) |
|---|---|
| 기준 연도·출처 문구 | `rateBasis` |
| 수의계약·학급운영비·업무추진비 한도 | `limits` |
| 강사수당 단가 | `instructorRates` |
| 출장 여비 | `travelRules` |

값을 고치면 계산기와 '금액 기준표'에 함께 반영됩니다. `rateBasis.year`와 `rateBasis.label`도 같이 고쳐 주세요.

`rateBasis.year`가 지금 학년도(3월 시작)보다 이전이면 앱의 기준 배너가 빨간 경고로 바뀌고,
매달 2일 GitHub Actions(`기준 연도 점검`)가 '기준 점검' 이슈를 엽니다. 직접 점검: `node scripts/check-basis.mjs`

### 새 지침이 나오면: 체크리스트

| 할 일 | 위치 |
|---|---|
| ☐ 기준 연도·문구·출처 | `js/data.js` → `rateBasis` |
| ☐ 강사수당 단가 | `js/data.js` → `instructorRates` (설명 `note`의 금액도 함께) |
| ☐ 출장 여비 | `js/data.js` → `travelRules` |
| ☐ 수의계약·학급운영비·업무추진비 한도 | `js/data.js` → `limits` |
| ☐ 회계 FAQ 원문(특히 Q17 강사수당) | `js/data.js` → `accountingFaqs` |
| ☐ 퀴즈 금액 문제·해설(8번 등) | `js/data.js` → `quizQuestions` |
| ☐ 기안문 빌더 예시의 금액 | `js/data.js` → `builderPresets` |
| ☐ 비목 마법사 안내 문구 | `js/data.js` → `costWizardTree` |
| ☐ 실습 1 교부금액·간식비 비율 | `js/data.js` → `labs.lab1`, 실습 조건 문구는 `index.html`의 `#lab-sub-1` |
| ☐ 예시 기준 연도 | 예문·실습은 올해 학년도로 자동 표시되므로 따로 고칠 필요 없음 (아래 '콘텐츠 작성 규칙') |
| ☐ 바뀐 제도 요점·기준 시점 | `js/data.js` → `policyTopics` (`asOf`도 함께) |
| ☐ 콘텐츠별 근거 문구 | `js/data.js` → `rateBasis.sources` |

실습 1 정답의 강사수당은 `instructorRates` 단가로 자동 계산됩니다. 단가를 고친 뒤 `npm test`를 돌리면
`tests/data.test.mjs`가 FAQ·퀴즈·기안문 예시 중 **같이 고치지 않은 곳**을 알려 줍니다.

## 콘텐츠 작성 규칙

- **예문 연도는 자동**: 린터 예문(`linterSamples`)·기안 예시(`builderPresets`)는 2026학년도 기준으로 적어 두면
  `localizeExample()`이 올해 학년도(3월 시작)에 맞춰 연도와 날짜를 옮기고 요일을 다시 맞춥니다. 날짜는 `2026. 5. 20.(수)` 꼴로 적으세요.
  HTML에 직접 적은 예시(실습 문서, 입력칸 기본값·placeholder)는 그 요소에 `data-localize`를 붙이면 같은 방식으로 바뀝니다.
  이미 바꾼 글을 다시 거쳐도 그대로입니다(2026학년도 날짜만 옮김).
- **근거는 꼭**: 퀴즈 문항에는 `source`를 적습니다(테스트가 확인). 화면 카드 아래 근거 줄은
  `<div data-basis="키">`를 두고 `rateBasis.sources`에 같은 키로 문구를 넣으면 채워집니다.
- **강의안 밖 내용은 표시**: 보직 업무·비목 사례에서 강의안에 없던 것은 `extra: true`를 붙이면 '보강' 배지가 붙습니다.
- **사전 항목**: `purifiedTerms`에서 `ruleOnly: true`는 사전에만 보이고 린터가 직접 찾지 않습니다.
  `lintCategory`를 린터 규칙 이름과 같게 적으면 린터 결과의 '사전 ▸' 버튼이 그 항목을 엽니다.
- **오류 제보**: '틀린 내용 알리기' 버튼은 이 저장소의 이슈 양식(`.github/ISSUE_TEMPLATE/content-error.yml`)을 위치·화면 주소를 채워 엽니다.
  들어온 이슈는 '내용 오류' 라벨로 모이니, 보고 `js/data.js`를 고치세요.
- **동료 검수**: 앱 설정 창 → '검토용 인쇄본'(`review.html`)으로 퀴즈·주제·보강 항목·금액 기준을 한 장에 인쇄하거나 PDF로 저장할 수 있습니다.

## 새 버전 올리기

CSS나 JS를 고친 뒤에는 버전을 올려야 이미 앱을 쓰던 사람들도 새 파일을 받습니다.

```bash
node scripts/bump-version.mjs 3.5.1
```

`sw.js`의 버전, `index.html`·`review.html`의 `?v=` 주소, 헤더 배지가 한 번에 바뀝니다.

## 글꼴

Pretendard(SIL OFL) 가변 글꼴을 두 조각으로 나눠 씁니다. 굵기는 앱이 쓰는 400~800만 남겼습니다.

| 파일 | 담긴 글자 | 크기 | 받는 때 |
|---|---|---|---|
| `fonts/pretendard-core.woff2` | 앱 화면에 쓰인 글자 + 영문·숫자 | 약 0.1MB | 첫 화면 (미리 받기·오프라인 저장) |
| `fonts/pretendard-ext.woff2` | 나머지 자주 쓰는 한글 2,350자·기호 | 약 0.26MB | 그 글자가 화면에 나올 때만 |

`css/fonts.css`의 `unicode-range`로 나눕니다. 이 CSS와 두 글꼴은 `scripts/subset-font.py`가 함께 만듭니다(맨 위 안내 참고).
화면 문구에 새 글자를 넣었다면 다시 만드세요. 안 해도 ext 글꼴로 보이지만 첫 화면에서 ext까지 받게 되고, 테스트 출력에 그 글자들이 표시됩니다.
CSS에 400~800 밖의 굵기를 쓰면 테스트가 실패합니다(스크립트의 `WEIGHT`를 넓혀 다시 만드세요).

## 보안 정책(CSP)과 버튼 연결

`index.html`의 CSP가 페이지 안 인라인 스크립트를 막습니다. 그래서 버튼에 `onclick="…"`을 쓰면 동작하지 않습니다.
대신 이렇게 적습니다.

```html
<button data-on-click="exportPumuiCsv">CSV 받기</button>
<button data-on-click="switchMainTab" data-args='["tab-budget", "budget-sub-calc"]'>계산기로</button>
```

JS 템플릿 안에서는 `${bindAction("click", "removeSettlementRow", r.id)}`처럼 씁니다. 입력칸 값은 `"$value"`로 넘깁니다(`js/app/core.js` 참고).

`<style>` 요소는 `style-src-elem`의 해시로 허락한 것(설치 안내 `ys-install.js`의 CSS)만 쓰입니다. `ys-install.js`의 CSS를 고치면 `index.html`의 `sha256-…` 값도 새로 계산해 바꿔야 합니다(테스트가 알려 줍니다).

## 화면 공통 도구 (`js/app/core.js`)

- 날짜: `localDateStr()`·`parseLocalDate()`·`settlementDeadline()`은 기기 시간(한국 시간) 기준입니다. `toISOString()`은 UTC라 오전 9시 전에 하루가 밀리므로 날짜에 쓰지 마세요.
- 지우기: 목록에서 지울 때는 `removeWithUndo({...})`로 '되돌리기' 알림을 띄웁니다.
- 금액 칸: `<input data-money>`를 붙이면 아래에 `1,234,500원 (123만 4,500원)`이 보입니다.
- 긴 목록: 컨테이너에 `data-mobile-collapse="보일 개수"`를 붙이고 그린 뒤 `applyMobileCollapse(el, 필터중인가)`를 부르면 휴대폰에서 '더 보기'로 접힙니다.
- 통합 검색은 데이터 말고도 화면의 하위 탭 이름과 카드 제목(`h2.card-title`)을 자동으로 찾습니다. 새 도구 카드는 제목만 잘 지으면 검색됩니다.

## 파일 구조

```
index.html          화면
css/styles.css      디자인
js/data.js          연수 자료·금액 기준 데이터
js/app/core.js      저장·백업 정리·공통 도구·버튼 연결(bindAction)
js/app/shell.js     앱 시작·헤더·탭 이동·설정
js/app/home.js      홈 대시보드
js/app/doc.js       공문서 린터·기안문 빌더
js/app/budget.js    학교회계 계산기·정산
js/app/role.js      보직 한해살이·AI 프롬프트
js/app/lab.js       연수 실습
js/app/quiz.js      퀴즈·FAQ
js/app/search.js    통합 검색
js/review.js        검토용 인쇄본(review.html)
js/app.js           시작 파일
sw.js               오프라인 저장(서비스 워커)
fonts/              Pretendard 부분 글꼴(core·ext)과 라이선스 (css/fonts.css가 연결)
tests/              자동 테스트(화면·제출 파일·금액 기준 일치·오프라인·코드 검사)
scripts/            버전 올리기·글꼴 다시 만들기·기준 연도 점검
eslint.config.mjs   코드 검사 설정
```

## 테스트

```bash
npm ci
npx playwright install chromium
npm test
```

`npm test`에는 코드 검사(ESLint)도 들어 있습니다. 코드 검사만 따로: `npm run lint`

GitHub에 올리면 Actions에서 같은 테스트가 자동으로 돌아갑니다.
