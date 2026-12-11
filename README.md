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

## 새 버전 올리기

CSS나 JS를 고친 뒤에는 버전을 올려야 이미 앱을 쓰던 사람들도 새 파일을 받습니다.

```bash
node scripts/bump-version.mjs 3.2.0
```

`sw.js`의 버전, `index.html`의 `?v=` 주소, 헤더 배지가 한 번에 바뀝니다.

## 파일 구조

```
index.html          화면
css/styles.css      디자인
js/data.js          연수 자료·금액 기준 데이터
js/app/core.js      저장·백업 정리·공통 도구
js/app/shell.js     앱 시작·헤더·탭 이동·설정
js/app/home.js      홈 대시보드
js/app/doc.js       공문서 린터·기안문 빌더
js/app/budget.js    학교회계 계산기·정산
js/app/role.js      보직 한해살이·AI 프롬프트
js/app/lab.js       연수 실습
js/app/quiz.js      퀴즈·FAQ
js/app/search.js    통합 검색
js/app.js           시작 파일
sw.js               오프라인 저장(서비스 워커)
```

## 테스트

```bash
npm ci
npx playwright install chromium
npm test
```

GitHub에 올리면 Actions에서 같은 테스트가 자동으로 돌아갑니다.
