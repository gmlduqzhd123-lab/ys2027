// 교직실무 포털 스모크 테스트 (node:test + Playwright)
// 실행: npm test   (Playwright와 Chromium이 설치되어 있어야 합니다)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { useApp, ROOT, devices } from "./helpers.mjs";

const app = useApp();
const openPage = (...a) => app.openPage(...a);

const MAIN_TABS = ["tab-home", "tab-doc", "tab-budget", "tab-role", "tab-lab", "tab-quiz"];

test("모든 탭과 도구 목록(Hub) · 개별 도구가 오류 없이 열린다 (데스크톱)", async () => {
  const { ctx, page, errors } = await openPage();
  for (const tab of MAIN_TABS) {
    await page.evaluate((t) => window.switchMainTab(t), tab);
    assert.ok(await page.isVisible(`#${tab}`), `${tab} 표시`);
    const cards = await page.$$eval(`#${tab} .tab-hub-card[data-sub]`, (els) =>
      els.map((e, idx) => ({ idx, sub: e.dataset.sub, pane: e.dataset.toolPane || null }))
    );
    for (const { idx, sub, pane } of cards) {
      await page.locator(`#${tab} .tab-hub-card[data-sub]`).nth(idx).click();
      assert.ok(await page.isVisible(`#${sub}`), `${sub} 표시`);
      if (pane) assert.ok(await page.isVisible(`#${pane}`), `${pane} 표시`);
      assert.ok(await page.isVisible(`#${tab} .tool-back-bar`), `${tab} 뒤로 바 표시`);
      await page.click(`#${tab} .tool-back-btn`);
      assert.ok(await page.isVisible(`#${tab} .tab-hub`), `${tab} 목록 복귀`);
    }
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("해시 주소로 하위 탭에 바로 들어간다", async () => {
  const { ctx, page } = await openPage();
  await page.goto(app.BASE + "#tab-budget/budget-sub-calc");
  await page.waitForTimeout(150);
  assert.ok(await page.isVisible("#budget-sub-calc"));
  await ctx.close();
});

test("공문서 린터가 예시 문서의 오류를 찾고 일괄 교정하면 줄어든다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-linter"));
  await page.evaluate(() => window.loadLinterSample(0));
  await page.click("#runLintBtn");
  const before = await page.$$eval("#lintIssuesContainer .lint-issue-card", (els) => els.length);
  assert.ok(before >= 3, `검출 건수 ${before}`);
  await page.click("#applyAllFixesBtn");
  await page.click("#runLintBtn");
  const afterCount = await page.$$eval("#lintIssuesContainer .lint-issue-card", (els) => els.length);
  assert.ok(afterCount < before, `교정 후 ${afterCount} < 교정 전 ${before}`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("강사수당 계산기가 금액을 계산한다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-calc"));
  await page.fill("#instHoursPerDay", "2");
  await page.fill("#instVisits", "3");
  await page.fill("#instCount", "1");
  const text = await page.textContent("#instCalcResultBox");
  assert.match(text, /[\d,]+\s*원/);
  await ctx.close();
});

test("개산급 정산 요약이 잔액을 보여준다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  await page.fill("#settleReceived", "640000");
  await page.dispatchEvent("#settleReceived", "input");
  const text = await page.textContent("#settleSummaryBanner");
  assert.match(text, /잔액/);
  await ctx.close();
});

test("퀴즈 답이 저장되어 새로고침 뒤에도 남는다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  await page.click("#quizListContainer .quiz-option:not([disabled])");
  const badgeBefore = await page.textContent("#quizScoreBadge");
  await page.reload();
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  const answered = await page.$$eval("#quizListContainer .quiz-option[disabled]", (els) => els.length);
  assert.ok(answered > 0, "답한 문항이 잠겨 있어야 함");
  assert.equal(await page.textContent("#quizScoreBadge"), badgeBefore);
  await ctx.close();
});

test("통합 검색(Ctrl+K)이 결과를 보여준다", async () => {
  const { ctx, page } = await openPage();
  await page.keyboard.press("Control+k");
  await page.fill("#globalSearchModalInput", "강사");
  const count = await page.$$eval("#globalSearchResults [role=option]", (els) => els.length);
  assert.ok(count > 0, "검색 결과가 있어야 함");
  await page.click("#globalSearchResults [role=option]");
  assert.ok(!(await page.isVisible("#globalSearchModalInput")), "결과를 누르면 검색 창이 닫히고 이동");
  await ctx.close();
});

test("기안문 제목에 넣은 HTML이 실행되지 않는다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => { window.__xss = 0; });
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.fill("#bTitle", '<img src=x onerror="window.__xss=1">테스트');
  await page.evaluate(() => window.saveCurrentDraft());
  await page.evaluate(() => window.switchMainTab("tab-home"));
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__xss), 0);
  await ctx.close();
});

test("휴대폰에서 어느 탭도 가로로 넘치지 않는다", async () => {
  const { ctx, page, errors } = await openPage(devices["iPhone 13"]);
  for (const tab of MAIN_TABS) {
    await page.evaluate((t) => window.switchMainTab(t), tab);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, `${tab} 가로 넘침 ${overflow}px`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("휴대폰 헤더가 한 줄로 작고, 아래로 스크롤하면 숨고 뒤로 바는 고정된다", async () => {
  const { ctx, page } = await openPage(devices["iPhone 13"]);
  const headerH = await page.$eval(".app-header", (h) => h.getBoundingClientRect().height);
  assert.ok(headerH <= 72, `헤더 높이 ${headerH}px`);
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  await page.waitForTimeout(600);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => document.body.classList.contains("header-hidden")), "헤더 숨김");
  const barTop = await page.$eval("#tab-budget .tool-back-bar", (n) => n.getBoundingClientRect().top);
  assert.ok(barTop >= 0 && barTop < 20, `뒤로 바 위치 ${barTop}px`);
  // 더보기 메뉴로 설정을 열 수 있다
  await page.click("#headerMoreBtn");
  assert.ok(await page.isVisible("#openSettingsBtn"));
  await page.click("#openSettingsBtn");
  assert.ok(await page.isVisible("#settingsModalBackdrop.open"));
  await ctx.close();
});

test("홈 화면은 첫 방문과 재방문 모두 1줄 헤더·검색창 1개·핵심 4타일로 간결하게 유지된다", async () => {
  const { ctx, page } = await openPage();
  const headerH = await page.$eval(".app-header", (h) => h.getBoundingClientRect().height);
  assert.ok(headerH <= 68, `데스크톱 1줄 헤더 높이 ${headerH}px`);
  assert.equal(await page.locator("#homeWorkPanel .home-tile").count(), 4, "핵심 4타일");
  assert.equal(await page.locator("#tab-home details").count(), 0, "홈에 아코디언 없음");
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  assert.equal(await page.locator("#homeWorkPanel .home-tile").count(), 4, "재방문에도 동일한 4타일");
  await ctx.close();
});

test("계산기 결과마다 기준 연도가 표시되고 기준표가 열린다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-calc"));
  assert.match(await page.textContent("#instCalcResultBox"), /연수 자료 기준/);
  await page.click("#tab-budget .tool-back-btn");
  await page.click("#rateBasisBanner button");
  assert.ok(await page.isVisible("#rateBasisModalBackdrop.open"));
  const rows = await page.$$eval("#rateBasisModalBody tbody tr", (r) => r.length);
  assert.ok(rows >= 10, `기준표 행 ${rows}`);
  await ctx.close();
});

test("서비스 워커 버전과 index.html·review.html의 ?v= 버전이 같고, 미리 저장할 파일이 모두 있다", () => {
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const html = ["index.html", "review.html"].map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
  const version = sw.match(/const VERSION = "([^"]+)"/)[1];
  const used = [...html.matchAll(/\?v=([\d.]+)/g)].map((m) => m[1]);
  assert.ok(used.length >= 6, "CSS·JS에 버전이 붙어 있어야 함");
  assert.deepEqual([...new Set(used)], [version]);
  const assets = [...sw.matchAll(/"\.\/([^"`?]*)"|`\.\/([^`?]+)\?v=/g)].map((m) => m[1] ?? m[2]).filter(Boolean);
  for (const a of assets) assert.ok(fs.existsSync(path.join(ROOT, a)), `${a} 파일 없음`);
});

test("한 번 연 뒤에는 인터넷이 끊겨도 앱·글꼴·주요 탭·검토용 인쇄본이 열린다 (서비스 워커)", async () => {
  // 이 테스트만 서비스 워커를 켠다(다른 테스트는 helpers에서 막음).
  // 저장 목록(sw.js의 ASSETS)에서 파일이 빠지면 오프라인에서 그 화면이 깨져 실패한다.
  const ctx = await app.browser.newContext({ viewport: { width: 1000, height: 800 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(app.BASE);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open(keys.find((k) => k.startsWith("ys2027-")));
    return (await c.keys()).length;
  });
  assert.ok(cached >= 20, `저장된 파일 ${cached}개`);

  await ctx.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  assert.ok(await page.isVisible("#tab-home"));
  assert.ok((await page.locator("#modulesOverviewGrid > *").count()) >= 6, "홈 화면");
  assert.ok(await page.evaluate(() => document.fonts.check("16px Pretendard")), "글꼴");
  for (const [tab, sub, sel] of [
    ["tab-doc", "doc-sub-linter", "#lintSampleSelect option"],
    ["tab-budget", "budget-sub-calc", "#rateBasisBanner"],
    ["tab-quiz", undefined, "#quizTotalCount"],
  ]) {
    await page.evaluate(([t, s]) => window.switchMainTab(t, s), [tab, sub]);
    assert.ok((await page.locator(sel).count()) >= 1, `${tab} 화면`);
  }
  await page.goto(app.BASE.replace("index.html", "review.html"));
  await page.waitForFunction(() => document.documentElement.dataset.reviewReady === "1");
  assert.equal(await page.locator("#r-quiz .item").count(), 50, "검토용 인쇄본(오프라인)");
  assert.deepEqual(errors, []);
  await ctx.setOffline(false);
  await ctx.close();
});

test("저장에 실패하면 알리고, 백업하면 홈에 마지막 백업이 표시된다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-home"));
  assert.match(await page.textContent("#homeBackupResume"), /백업/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#homeBackupResume")]);
  // (헤드리스 Chromium은 한글 파일명을 'download'로 바꾸므로 내용으로 확인한다)
  const backup = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
  assert.ok(backup.lastBackupAt, "백업 파일에 백업 시각이 있어야 함");
  assert.ok(backup.settlement && Array.isArray(backup.savedDrafts), "앱 기록이 담겨 있어야 함");
  assert.match(await page.textContent("#homeBackupResume"), /오늘/);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new Error("QuotaExceededError"); };
  });
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  await page.click("#quizListContainer .quiz-option:not([disabled])");
  await page.waitForTimeout(100);
  assert.match(await page.textContent("#toastContainer"), /저장하지 못했습니다/);
  await ctx.close();
});

test("모든 입력칸에 이름(라벨)이 있다", async () => {
  const { ctx, page } = await openPage();
  const missing = await page.evaluate(() =>
    [...document.querySelectorAll("input,textarea,select")]
      .filter((i) => i.type !== "hidden" && !i.labels?.length && !i.getAttribute("aria-label") && !i.getAttribute("aria-labelledby"))
      .map((i) => i.id || i.className)
  );
  assert.deepEqual(missing, []);
  await ctx.close();
});

test("발표 모드를 켜면 글씨가 커지고 Esc로 끈다", async () => {
  const { ctx, page } = await openPage();
  await page.click("#introEnterBtn");
  const base = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await page.click("#openSettingsBtn");
  await page.click("#presentModeBtn");
  assert.equal(await page.isVisible("#settingsModalBackdrop.open"), false, "발표 모드 전환 시 설정 모달 자동 닫힘");
  const big = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  assert.ok(big >= base * 1.35, `글씨 ${base} → ${big}`);
  assert.ok(await page.isVisible("#presentExitBtn"));
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.present), undefined);
  await ctx.close();
});

test("악성 백업 파일을 불러와도 스크립트가 실행되지 않고, 정상 기록은 복원된다", async () => {
  const { ctx, page, errors } = await openPage();
  const evil = "x\\');window.__xss=1;//";
  const tag = '<img src=x onerror="window.__xss=1">';
  const backup = {
    theme: "dark",
    profile: { teacherName: tag },
    recentSearches: [evil, "강사료"],
    checkedTasks: { [evil]: true },
    quizAnswers: { 1: 0, "<b>": 2 },
    savedDrafts: [
      { id: evil, name: tag, savedAt: tag, payload: { bTitle: tag, tableRows: [{ id: evil, time: tag, content: tag, owner: tag }] } },
      { id: "draft-1", name: "정상 기안문", savedAt: "2026. 12. 1.", payload: { bTitle: "정상 기안문" } }
    ],
    customTasks: [{ id: evil, deptId: "dept-academic", month: `3${tag}`, title: tag, detail: tag }],
    pumuiItems: [{ id: "1);window.__xss=1;//", name: tag, spec: tag, unit: tag, qty: '1" onfocus="window.__xss=1" autofocus="', price: 1000 }],
    preBudgetDraft: { projectName: tag, totalGrant: 100, rows: [{ id: evil, bimok: tag, desc: tag, formula: tag, amount: "1<script>" }] },
    settlement: { className: tag, received: 1000, rows: [{ id: evil, date: tag, vendor: tag, proof: tag, desc: tag, amount: '5" onmouseover="window.__xss=1' }] }
  };
  const file = path.join(await fs.promises.mkdtemp(path.join((await import("node:os")).tmpdir(), "ys-")), "evil.json");
  fs.writeFileSync(file, JSON.stringify(backup));
  await page.evaluate(() => { window.__xss = 0; });
  await page.setInputFiles("#importBackupFile", file);
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");

  for (const tab of MAIN_TABS) {
    await page.evaluate((t) => window.switchMainTab(t), tab);
    const count = await page.locator(`#${tab} .tab-hub-card[data-sub]`).count();
    for (let i = 0; i < count; i++) {
      await page.locator(`#${tab} .tab-hub-card[data-sub]`).nth(i).click();
      await page.click(`#${tab} .tool-back-btn`);
    }
  }
  await page.keyboard.press("Control+k");
  const chips = await page.$$("#globalSearchResults .search-chip");
  if (chips.length) await chips[0].click();
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  const draftButtons = await page.$$("#builderDraftsBar button[data-id]");
  for (const b of draftButtons) await b.hover();
  await page.waitForTimeout(200);

  assert.equal(await page.evaluate(() => window.__xss), 0, "스크립트가 실행되면 안 됨");
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem("EDU_PORTAL_STATE_2027_V2")));
  assert.ok(state.savedDrafts.some((d) => d.name === "정상 기안문"), "정상 기안문 복원");
  assert.equal(state.quizAnswers["1"], 0, "정상 퀴즈 답 복원");
  assert.equal(state.quizAnswers["<b>"], undefined, "잘못된 키 제거");
  assert.equal(typeof state.pumuiItems[0].qty, "number");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("보안 정책(CSP): 인라인 스크립트가 없고, 탭·버튼을 써도 차단 위반이 나지 않는다", async () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /http-equiv="Content-Security-Policy" content="[^"]*script-src 'self';/);
  const inline = / on(click|change|input|keydown|keyup|submit|load|error|focus|blur|mouse\w+)=/;
  for (const f of ["index.html", ...fs.readdirSync(path.join(ROOT, "js/app")).map((n) => `js/app/${n}`)]) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, f), "utf8"), inline, `${f}에 인라인 이벤트 처리기가 남아 있음`);
  }
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, "src 없는 인라인 <script>가 있음");

  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  for (const tab of MAIN_TABS) {
    await page.evaluate((t) => window.switchMainTab(t), tab);
    const count = await page.locator(`#${tab} .tab-hub-card[data-sub]`).count();
    for (let i = 0; i < count; i++) {
      await page.locator(`#${tab} .tab-hub-card[data-sub]`).nth(i).click();
      await page.click(`#${tab} .tool-back-btn`);
    }
  }
  // HTML에 적힌 연결(data-on-click)과 JS가 그린 연결이 실제로 동작하는지
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-linter"));
  await page.selectOption("#lintSampleSelect", "1");
  assert.ok((await page.inputValue("#lintBodyInput")).includes("에듀테크"), "예문 고르기(data-on-change + $value) 동작");
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.selectOption("#builderPresetSelect", "instructor");
  assert.match(await page.inputValue("#bTitle"), /외부강사/, "기안문 예시 드롭다운(data-on-change) 동작");
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  const rowsBefore = await page.$$eval("#settlementTableBody tr", (r) => r.length);
  await page.click('[data-on-click="addSettlementRow"]');
  assert.equal(await page.$$eval("#settlementTableBody tr", (r) => r.length), rowsBefore + 1);
  await page.fill("#settlementTableBody tr:last-child input[aria-label$='사용금액(원)']", "7700");
  assert.equal(await page.evaluate(() => appState.settlement.rows.at(-1).amount), 7700, "입력 연결(data-on-input) 동작");
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-faq"));
  const faq = page.locator("#faqAccordionContainer .faq-question").first();
  await faq.click();
  assert.equal(await faq.getAttribute("aria-expanded"), "true");
  await page.evaluate(() => window.switchMainTab("tab-doc"));
  await page.focus(".brand-wrap");
  await page.keyboard.press("Enter");
  assert.ok(await page.isVisible("#tab-home"), "로고에서 Enter로 홈 이동");

  // 브라우저 기본 함수(eval 등)는 data-on-click으로 부를 수 없다
  await page.evaluate(() => {
    window.__evil = 0;
    const b = document.createElement("button");
    b.id = "evilBtn";
    b.setAttribute("data-on-click", "eval");
    b.setAttribute("data-args", JSON.stringify(["window.__evil = 1"]));
    document.body.appendChild(b);
  });
  await page.click("#evilBtn");
  assert.equal(await page.evaluate(() => window.__evil), 0);

  assert.deepEqual(await page.evaluate(() => window.__csp), []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("실습 1·2 모범 답안은 4/4로 통과하고, 강사 단가를 바꾸면 실습 1 정답도 따라 바뀐다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-1"));
  await page.evaluate(() => window.fillLab1Answer());
  assert.match(await page.textContent("#lab1FeedbackBox"), /완벽 통과 \(4\/4\)/);
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-2"));
  await page.evaluate(() => window.fillLab2Answer());
  assert.match(await page.textContent("#lab2FeedbackBox"), /통과 \(4\/4\)/);

  await page.evaluate(() => {
    const r = window.EDU_DATA.instructorRates.find((x) => x.id === "general2");
    r.baseRate = 100000;
    r.extraRate = 70000;
    window.switchMainTab("tab-lab", "lab-sub-1");
    window.fillLab1Answer();
  });
  assert.equal(await page.inputValue("#lab1Amt3"), "510000", "170,000원 × 1명 × 3회");
  assert.equal(await page.inputValue("#lab1Formula3"), "170,000원×1명×3회=510,000원");
  assert.match(await page.textContent("#lab1FeedbackBox"), /완벽 통과 \(4\/4\)/);
  await page.fill("#lab1Amt3", "450000");
  await page.evaluate(() => window.gradeLab1());
  assert.match(await page.textContent("#lab1FeedbackBox"), /170,000원 × 1명 × 3회 = 510,000원이어야/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("지운 항목은 알림의 '되돌리기'로 같은 자리에 되살아난다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  const before = await page.evaluate(() => appState.settlement.rows.map((r) => r.id));
  assert.ok(before.length >= 2);
  await page.click("#settlementTableBody tr:nth-child(2) button[aria-label$='삭제']");
  assert.deepEqual(await page.evaluate(() => appState.settlement.rows.map((r) => r.id)), before.filter((_, i) => i !== 1));
  await page.click("#toastContainer .toast-action");
  assert.deepEqual(await page.evaluate(() => appState.settlement.rows.map((r) => r.id)), before, "같은 순서로 복원");
  assert.equal(await page.$$eval("#settlementTableBody tr", (r) => r.length), before.length);

  // 내 기안함: 저장 → 삭제 → 되돌리기, 새로고침해도 남아 있음
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.evaluate(() => window.saveCurrentDraft());
  const drafts = await page.evaluate(() => appState.savedDrafts.length);
  assert.ok(drafts >= 1);
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.click('[data-on-click="deleteSavedDraft"]');
  assert.equal(await page.evaluate(() => appState.savedDrafts.length), drafts - 1);
  await page.click("#toastContainer .toast-action");
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  assert.equal(await page.evaluate(() => appState.savedDrafts.length), drafts);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("아이폰 Safari에서 기록이 쌓이면 기록 보호 안내가 뜨고, 백업하거나 닫으면 사라진다", async () => {
  const { ctx, page, errors } = await openPage(devices["iPhone 13"]);
  await page.evaluate(() => window.switchMainTab("tab-home"));
  assert.ok(!(await page.isVisible("#homeStorageNotice")), "기록이 없으면 안내 없음");
  await page.evaluate(() => { appState.quizAnswers = { 1: 0 }; saveState(); });
  assert.ok(await page.isVisible("#homeStorageNotice"));
  assert.match(await page.textContent("#homeStorageNotice"), /7일/);
  await Promise.all([page.waitForEvent("download"), page.click('#homeStorageNotice [data-on-click="exportBackupJson"]')]);
  assert.ok(!(await page.isVisible("#homeStorageNotice")), "백업하면 사라짐");

  await page.evaluate(() => { appState.lastBackupAt = null; saveState(); });
  assert.ok(await page.isVisible("#homeStorageNotice"));
  await page.click('#homeStorageNotice [data-on-click="dismissStorageNotice"]');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  assert.ok(!(await page.isVisible("#homeStorageNotice")), "닫으면 다시 뜨지 않음");
  assert.deepEqual(errors, []);
  await ctx.close();

  const desktop = await openPage();
  await desktop.page.evaluate(() => { appState.quizAnswers = { 1: 0 }; saveState(); });
  assert.ok(!(await desktop.page.isVisible("#homeStorageNotice")), "아이폰이 아니면 안내 없음");
  await desktop.ctx.close();
});

test("통합 검색이 화면의 도구·메뉴를 찾고, 두 단어·붙여 쓴 검색어도 찾는다", async () => {
  const { ctx, page, errors } = await openPage();
  const search = async (q) => {
    await page.evaluate(() => window.closeAllModals && window.closeAllModals());
    await page.keyboard.press("Control+k");
    await page.fill("#globalSearchModalInput", q);
    return page.$$eval("#globalSearchResults [role=option]", (els) => els.map((e) => e.innerText));
  };
  for (const q of ["기준표", "CSV", "캘린더", "한글 병기", "프롬프트", "실습 1", "T-닥터", "학급운영비 계산기", "개산급정산"]) {
    assert.ok((await search(q)).length > 0, `'${q}' 검색 결과 없음`);
  }
  const found = await search("학급운영비 계산기");
  assert.match(found[0], /학급운영비[^\n]*계산기/, "제목에 두 단어가 다 있는 도구가 맨 위");
  assert.ok(found.slice(0, 3).some((t) => t.includes("학급운영비 최저 편성 기준 계산기")));
  await page.click("#globalSearchResults [role=option]");
  await page.waitForTimeout(200);
  assert.ok(await page.isVisible("#budget-sub-guide"), "도구가 있는 화면으로 이동");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("금액 입력칸 아래에 쉼표와 만 원 단위가 보인다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  assert.equal(await page.textContent("#settleReceived-hint"), "640,000원 (64만 원)");
  await page.fill("#settleReceived", "1234500");
  assert.equal(await page.textContent("#settleReceived-hint"), "1,234,500원 (123만 4,500원)");
  await page.evaluate(() => window.switchMainTab("tab-budget"));
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetToolsContractPane"]');
  await page.fill("#contractAmountInput", "150000000");
  assert.equal(await page.textContent("#contractAmountInput-hint"), "150,000,000원 (1억 5,000만 원)");
  assert.equal(await page.getAttribute("#contractAmountInput", "aria-describedby"), "contractAmountInput-hint");
  // 코드가 값을 채워도(모범 답안) 표시가 따라온다
  await page.evaluate(() => { window.switchMainTab("tab-lab", "lab-sub-1"); window.fillLab1Answer(); });
  assert.equal(await page.textContent("#lab1Amt3-hint"), "450,000원 (45만 원)");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("휴대폰에서 긴 목록은 접혀 있고 '더 보기'로 펼친다", async () => {
  const { ctx, page, errors } = await openPage(devices["iPhone 13"]);
  const visibleRows = () => page.evaluate(() => [...document.querySelectorAll("#dictTableBody tr")].filter((r) => r.offsetParent).length);
  const total = await page.evaluate(() => window.EDU_DATA.purifiedTerms.length);
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-dict"));
  assert.equal(await visibleRows(), 12);
  const more = page.locator("#doc-sub-dict .mc-toggle");
  assert.equal(await more.textContent(), `나머지 ${total - 12}개 더 보기 ▾`);
  await more.click();
  assert.equal(await visibleRows(), total);
  assert.equal(await more.getAttribute("aria-expanded"), "true");
  await more.click();
  assert.equal(await visibleRows(), 12);
  // 검색하면 접지 않고 찾은 것을 모두 보인다
  await page.fill("#dictSearchInput", "익일");
  assert.ok(await more.isHidden());
  // 통합 검색으로 접힌 비목 카드에 가면 펼쳐서 보여 준다
  await page.fill("#dictSearchInput", "");
  const last = await page.evaluate(() => window.EDU_DATA.costFinderCases.at(-1));
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-finder"));
  assert.ok(await page.isHidden(`#cost-card-${last.id}`), "처음에는 접혀 있음");
  await page.keyboard.press("Control+k");
  await page.fill("#globalSearchModalInput", last.item);
  await page.locator("#globalSearchResults [role=option]", { hasText: `원가통계비목 (${last.code})` }).first().click();
  await page.waitForTimeout(300);
  assert.ok(await page.isVisible(`#cost-card-${last.id}`), "검색으로 가면 펼쳐짐");
  // 홈 화면이 예전보다 크게 짧아졌다
  await page.evaluate(() => window.switchMainTab("tab-home"));
  const h = await page.evaluate(() => document.getElementById("modulesOverviewGrid").getBoundingClientRect().height);
  assert.ok(h < 1400, `모듈 요약 높이 ${h}px`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("데스크톱에서는 목록을 접지 않는다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-dict"));
  const total = await page.evaluate(() => window.EDU_DATA.purifiedTerms.length);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll("#dictTableBody tr")].filter((r) => r.offsetParent).length), total);
  assert.ok(await page.isHidden("#doc-sub-dict .mc-toggle"));
  await ctx.close();
});

test("보안 정책(CSP): <style>은 허락한 설치 안내 스타일만 쓰이고, 아이콘은 일반·마스크용이 따로 있다", async () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /style-src-elem 'self' 'sha256-[A-Za-z0-9+/=]+';/);
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.click("#introEnterBtn");
  await page.locator("[data-ys-install]:visible").first().click();
  await page.waitForSelector(".ysi-card");
  // 설치 안내 스타일이 막히지 않고 적용된다(ys-install.js의 CSS를 바꾸면 index.html의 해시도 바꿔야 함)
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".ysi-card")).borderRadius), "22px");
  // 허락하지 않은 <style>은 막힌다
  const blocked = await page.evaluate(() => {
    const s = document.createElement("style");
    s.textContent = "body{outline:7px solid red}";
    document.head.appendChild(s);
    return getComputedStyle(document.body).outlineWidth;
  });
  assert.notEqual(blocked, "7px");
  await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate(() => window.__csp.map((v) => v.split(" ")[0])), ["style-src-elem"]);
  assert.deepEqual(errors.filter((e) => !e.includes("Content Security Policy")), []);
  await ctx.close();

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
  assert.ok(manifest.icons.every((i) => i.purpose === "any" || i.purpose === "maskable"), "any와 maskable을 한 아이콘에 섞지 않음");
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(ROOT, icon.src)), `${icon.src} 없음`);
  assert.equal(manifest.icons.filter((i) => i.purpose === "maskable").length, 2);
});

test("퀴즈: 문항 수가 화면에 맞게 나오고, 해설에 근거가 보이며, 예전 최고점(20문항)은 100점 만점으로 옮겨진다", async () => {
  const { ctx, page, errors } = await openPage({ viewport: { width: 1366, height: 850 } }, (p) =>
    p.addInitScript(() => {
      if (!localStorage.getItem("EDU_PORTAL_STATE_2027_V2")) localStorage.setItem("EDU_PORTAL_STATE_2027_V2", JSON.stringify({ quizBestScore: 16 }));
    })
  );
  assert.equal(await page.evaluate(() => appState.quizBestPct), 80, "예전 16/20 → 80점");
  const total = await page.evaluate(() => window.EDU_DATA.quizQuestions.length);
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  assert.equal(await page.textContent("#quizTotalCount"), String(total));
  await page.evaluate(() => window.EDU_DATA.quizQuestions.forEach((q) => window.answerQuiz(q.id, q.answer)));
  assert.equal(await page.evaluate(() => appState.quizBestPct), 100);
  assert.match(await page.textContent("#quizScoreBadge"), new RegExp(`${total} / ${total} \\(100점\\)`));
  assert.match(await page.textContent("#quizContainer, #tab-quiz"), /근거: /);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("린터 예문 7개: 오류 예문은 찾고 일괄 교정하면 0건, 모범 예문은 0건 / 기안 예시 9개가 모두 열린다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-linter"));
  const samples = await page.evaluate(() => window.EDU_DATA.linterSamples.map((s) => ({ name: s.name, mode: s.mode || "external" })));
  assert.equal(await page.$$eval("#lintSampleSelect option", (o) => o.length), samples.length);
  const count = () => page.$$eval("#lintIssuesContainer .lint-issue-card", (els) => els.length);
  for (const [i, s] of samples.entries()) {
    await page.selectOption("#lintSampleSelect", String(i));
    assert.equal(await page.inputValue("#lintDocModeSelect"), s.mode, `${s.name} 문서 성격`);
    const n = await count();
    if (s.name.includes("오류 0건")) assert.equal(n, 0, `${s.name}: ${n}건`);
    else {
      assert.ok(n >= 3, `${s.name}: ${n}건`);
      await page.click("#applyAllFixesBtn");
      assert.equal(await count(), 0, `${s.name} 일괄 교정 뒤`);
    }
  }
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  for (const key of await page.evaluate(() => Object.keys(window.EDU_DATA.builderPresets))) {
    await page.selectOption("#builderPresetSelect", key);
    const title = await page.inputValue("#bTitle");
    assert.ok(title.length > 5 && (await page.textContent("#builderPreviewCard")).includes(title), `${key} 미리보기`);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("린터가 알린 항목에서 '사전 ▸'을 누르면 순화 사전의 설명으로 간다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => { window.switchMainTab("tab-doc", "doc-sub-linter"); window.loadLinterSample(0); });
  const cards = page.locator("#lintIssuesContainer .lint-issue-card");
  const total = await cards.count();
  const linked = await page.locator("#lintIssuesContainer .lint-issue-card button", { hasText: "사전 ▸" }).count();
  assert.ok(linked >= total - 2, `사전 연결 ${linked}/${total}`);
  // 낱말 순화(익일)
  await cards.filter({ hasText: "익일" }).getByRole("button", { name: /^사전 보기/ }).click();
  assert.ok(await page.isVisible("#doc-sub-dict"));
  assert.equal(await page.inputValue("#dictSearchInput"), "익일");
  assert.match(await page.textContent("#dictTableBody"), /다음 날/);
  // 규칙(날짜 표기법) → 공문서 표기·띄어쓰기 설명
  await page.evaluate(() => { window.switchMainTab("tab-doc", "doc-sub-linter"); window.loadLinterSample(0); });
  await cards.filter({ hasText: "날짜 표기법" }).first().getByRole("button", { name: /^사전 보기/ }).click();
  const rows = await page.$$eval("#dictTableBody tr", (r) => r.map((x) => x.textContent));
  assert.equal(rows.length, 1);
  assert.match(rows[0], /공문서 표기·띄어쓰기.*2026\. 7\. 17\./);
  // 규칙 설명 항목은 린터가 글자 그대로 찾지 않는다(모범 예문은 여전히 0건)
  await page.evaluate(() => { window.switchMainTab("tab-doc", "doc-sub-linter"); window.loadLinterSample(2); });
  assert.equal(await cards.count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("보직 한해살이에 학년부장이 있고, 강의안 외 업무에는 '보강' 표시가 붙는다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-role", "role-sub-dept"));
  await page.locator("#deptSelectorBar button", { hasText: "학년부장" }).click();
  assert.match(await page.textContent("#deptDetailContainer"), /학년부장 \(학년 운영\) 연간 한해살이/);
  assert.equal(await page.locator("#deptDetailContainer .check-title .badge", { hasText: "보강" }).count(), 9);
  await page.locator("#deptSelectorBar button", { hasText: "교무부장 (학사)" }).click();
  assert.equal(await page.locator("#deptDetailContainer .check-title .badge", { hasText: "보강" }).count(), 0, "강의안 업무에는 표시 없음");
  assert.match(await page.textContent("#role-sub-dept [data-basis]"), /보강/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("연수 단골 주제 카드와 '틀린 내용 알리기'가 GitHub 이슈 작성 화면을 연다", async () => {
  const { ctx, page, errors } = await openPage();
  await ctx.route("https://github.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "ok" }));
  await page.evaluate(() => window.switchMainTab("tab-role", "role-sub-tools"));
  assert.ok((await page.locator("#policyTopicsGrid > .surface-box").count()) >= 6);
  assert.match(await page.textContent("#pt-safety"), /2025\. 6\. 21\./);
  const [popup] = await Promise.all([
    ctx.waitForEvent("page"),
    page.locator("#pt-rights .report-link").click(),
  ]);
  const url = new URL(popup.url());
  assert.equal(url.origin + url.pathname, "https://github.com/gmlduqzhd123-lab/ys2027/issues/new");
  assert.match(url.searchParams.get("title"), /^\[내용 오류\] 연수 단골 주제: 교육활동 보호/);
  assert.equal(url.searchParams.get("template"), "content-error.yml");
  assert.match(url.searchParams.get("where"), /^연수 단골 주제: 교육활동 보호/);
  assert.match(url.searchParams.get("page"), /^http:\/\/127\.0\.0\.1:\d+\/index\.html/);
  await popup.close();
  assert.ok((await page.locator("[data-basis] .report-link").count()) >= 1, "근거 줄에도 알리기 버튼");
  assert.equal(await page.locator("#reportIssueSettingsBtn").count(), 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("검토용 인쇄본: 퀴즈 전체·주제·보강 항목·금액 기준이 한 장에 나오고 CSP 위반이 없다", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => window.openSettingsModal());
  const [review] = await Promise.all([ctx.waitForEvent("page"), page.click("#openReviewPageLink")]);
  const csp = [];
  review.on("console", (m) => { if (m.type() === "error") csp.push(m.text()); });
  await review.waitForFunction(() => document.documentElement.dataset.reviewReady === "1");
  assert.equal(await review.locator("#r-quiz .item").count(), 50);
  assert.equal(await review.locator("#r-quiz .ok").count(), 50, "문항마다 정답 표시");
  assert.ok((await review.locator("#r-topics .item").count()) >= 6);
  assert.ok((await review.locator("#r-tasks tbody tr").count()) >= 16, "보강 업무");
  assert.equal(await review.locator("#r-cost tbody tr").count(), 10, "보강 비목 사례");
  assert.match(await review.textContent("#r-rates"), /강사수당/);
  assert.match(await review.textContent("#reviewMeta"), /2026년 연수 자료 기준/);
  // 인쇄할 때는 버튼·목차를 숨긴다
  await review.emulateMedia({ media: "print" });
  assert.equal(await review.isVisible("#printBtn"), false);
  assert.deepEqual(csp, []);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("글꼴: 첫 화면은 작은 core 글꼴만 받고, 나머지 글자는 화면에 나올 때만 ext를 받는다", async (t) => {
  const css = fs.readFileSync(path.join(ROOT, "css/fonts.css"), "utf8");
  const ranges = [...css.matchAll(/unicode-range: ([^;]+);/g)].map((m) =>
    m[1].split(", ").map((r) => r.replace("U+", "").split("-").map((h) => parseInt(h, 16)))
  );
  assert.equal(ranges.length, 2, "core·ext 두 조각");
  const inRange = (cp, rs) => rs.some(([a, b = a]) => cp >= a && cp <= b);
  // 앱 문구 글자가 core에 다 있는지(없으면 첫 화면에서 ext까지 받게 됨 → subset-font.py 다시 실행)
  const appText = ["index.html", "js/data.js", ...fs.readdirSync(path.join(ROOT, "js/app")).map((n) => `js/app/${n}`)]
    .map((f) => fs.readFileSync(path.join(ROOT, f), "utf8")).join("");
  const notInCore = [...new Set(appText)].filter((c) => /[가-힣]/.test(c) && !inRange(c.codePointAt(0), ranges[0]));
  if (notInCore.length) t.diagnostic(`core 글꼴에 없는 앱 글자 ${notInCore.length}자(${notInCore.join("")}): scripts/subset-font.py를 다시 실행하면 첫 화면이 더 빨라집니다`);

  const fontsLoaded = [];
  const { ctx, page, errors } = await openPage({ viewport: { width: 1366, height: 850 } }, (p) =>
    p.on("request", (r) => r.url().includes("/fonts/") && fontsLoaded.push(r.url().split("/").pop()))
  );
  await page.evaluate(() => document.fonts.ready);
  assert.deepEqual(fontsLoaded, ["pretendard-core.woff2"], "첫 화면에는 core만");
  // ext에만 있는 한글을 화면에 쓰면 그때 ext를 받는다
  const extOnly = String.fromCodePoint(ranges[1].flat().find((cp) => cp >= 0xac00 && cp <= 0xd7a3));
  await page.evaluate((ch) => {
    document.querySelector("#lintTitleInput").value = `${ch}${ch}`;
    const s = document.createElement("span");
    s.textContent = ch;
    document.body.append(s);
  }, extOnly);
  await page.waitForFunction(() => document.fonts.ready.then(() => true));
  await page.waitForTimeout(200);
  assert.ok(fontsLoaded.includes("pretendard-ext.woff2"), `'${extOnly}'이 나오면 ext를 받음`);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("글꼴 굵기: CSS·화면에서 쓰는 굵기가 글꼴에 담긴 400~800 안에 있다", () => {
  const css = fs.readFileSync(path.join(ROOT, "css/fonts.css"), "utf8");
  const [, lo, hi] = css.match(/font-weight: (\d+) (\d+);/).map(Number);
  const files = ["css/styles.css", "css/review.css", "index.html", "ys-install.js", ...fs.readdirSync(path.join(ROOT, "js/app")).map((n) => `js/app/${n}`)];
  const bad = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, f), "utf8");
    for (const m of src.matchAll(/font-weight:\s*(\d+|bold|bolder|lighter)/g)) {
      const w = m[1] === "bold" ? 700 : Number(m[1]);
      if (!(w >= lo && w <= hi)) bad.push(`${f}: ${m[0]}`);
    }
  }
  assert.deepEqual(bad, [], "굵기를 넓히려면 scripts/subset-font.py의 WEIGHT도 넓혀 다시 만드세요");
});

test("v3.6 UI/UX: 시뮬레이터 체크박스 단회 토글, 실습 2 오답 안내, 보직 열람/담당 분리, 퀴즈 팔레트·랜덤, 린터 비우기·필터, 프리셋 되돌리기", async () => {
  const { ctx, page, errors } = await openPage();

  // 1. 시뮬레이터 체크박스 직접 클릭 시 이중 토글 없이 정상 체크
  await page.evaluate(() => window.switchMainTab("tab-budget"));
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetGuideSimPane"]');
  await page.click('#edufineRecallSim .sim-row input[type="checkbox"]');
  assert.equal(await page.isChecked('#edufineRecallSim .sim-row input[type="checkbox"]'), true, "체크박스 직접 클릭 1회로 선택됨");

  // 2. 실습 2 미충족 시 '보완 필요' 피드백 출력
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-2"));
  await page.fill("#lab2Title", "계획에 관한 건");
  await page.fill("#lab2Body", "짧은 본문");
  await page.evaluate(() => window.gradeLab2());
  assert.match(await page.textContent("#lab2FeedbackBox"), /보완 필요:/);

  // 3. 보직 탭 단순 열람 시 내 담당 부서(selectedDepts) 오염 없음 + ★ 지정 버튼으로만 변경
  await page.evaluate(() => window.switchMainTab("tab-role", "role-sub-dept"));
  const beforeDepts = await page.evaluate(() => [...appState.selectedDepts]);
  await page.locator("#deptSelectorBar button", { hasText: "과학부장" }).click();
  assert.deepEqual(await page.evaluate(() => [...appState.selectedDepts]), beforeDepts, "열람만으로는 담당 부서 미변경");
  await page.click('[data-on-click="togglePinMyDept"]');
  assert.ok(await page.evaluate(() => appState.selectedDepts.includes("dept-science")), "★ 지정 버튼으로 담당 부서 추가");

  // 4. 퀴즈 50문항 팔레트 점프 및 10문항 랜덤
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  await page.click("#quizListContainer .quiz-nav-details summary");
  await page.click('#quizListContainer .quiz-nav-dot[aria-label="25번 문항으로 이동"]');
  assert.match(await page.textContent("#quizListContainer"), /문제 25/);
  await page.click("#quizModeRandomBtn");
  assert.match(await page.textContent("#quizListContainer"), /1 \/ 10 문항/);

  // 5. 린터 필터 칩 & 새 문서 비우기 + 실행 취소
  await page.evaluate(() => { window.switchMainTab("tab-doc", "doc-sub-linter"); window.loadLinterSample(0); });
  assert.ok((await page.$$("#lintFilterBar .lint-filter-chip")).length === 3, "필터 칩 3개");
  await page.click('[data-on-click="clearLinterDoc"]');
  assert.equal(await page.inputValue("#lintBodyInput"), "");
  await page.click("#undoLintBtn");
  assert.ok((await page.inputValue("#lintBodyInput")).length > 20, "비우기 실행 취소 복구");

  // 6. 기안문 빌더 프리셋 되돌리기
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.fill("#bTitle", "나만의 소중한 초안 제목");
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.selectOption("#builderPresetSelect", "eco");
  assert.match(await page.inputValue("#bTitle"), /생태환경교육/);
  await page.click("#toastContainer .toast-action");
  assert.equal(await page.inputValue("#bTitle"), "나만의 소중한 초안 제목", "프리셋 덮어쓰기 되돌리기 성공");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v3.7 고도화: 강사료 8.8%/소액부징수, 품의·정산 일괄 복붙, 출장 박수 동기화, 결재·개인정보 도우미, QR 크게 보기, 단골 주제 검색, 검토본 필터", async () => {
  const { ctx, page, errors } = await openPage();

  // 1. 강사료 원천징수 8.8% vs 125,000원 소액부징수
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-calc"));
  await page.fill("#instHoursPerDay", "2");
  await page.fill("#instCount", "1");
  await page.fill("#instVisits", "3");
  assert.match(await page.textContent("#instCalcResultBox"), /39,600원/);
  assert.match(await page.textContent("#instCalcResultBox"), /410,400원/);
  await page.fill("#instHoursPerDay", "1");
  await page.fill("#instVisits", "1");
  assert.match(await page.textContent("#instCalcResultBox"), /소액부징수/);

  // 2. 품의 CSV 여러 줄 복붙 일괄 추가 + 되돌리기
  await page.click("#tab-budget .tool-back-btn");
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetCalcPumuiPane"]');
  const pumuiBefore = await page.evaluate(() => appState.pumuiItems.length);
  await page.click("#budget-sub-calc .bulk-paste-box summary");
  await page.fill("#pumuiBulkInput", "품명\t규격\t단위\t수량\t단가\n도화지\t8절\t묶음\t10\t4500\n목공풀\t205g\t개\t20\t1800");
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.click('[data-on-click="importPumuiBulk"]');
  assert.equal(await page.evaluate(() => appState.pumuiItems.length), pumuiBefore + 2, "품목 2건 일괄 추가");
  await page.click("#toastContainer .toast-action");
  assert.equal(await page.evaluate(() => appState.pumuiItems.length), pumuiBefore, "품목 일괄 추가 되돌리기");

  // 3. 출장 일수 <-> 박수 상한 동기화
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-tools"));
  await page.selectOption("#travelScopeSelect", "out");
  await page.fill("#travelDays", "2");
  await page.fill("#travelNights", "5");
  assert.equal(await page.inputValue("#travelNights"), "1", "2일 출장 시 숙박 1박으로 자동 제한");
  assert.equal(await page.getAttribute("#travelNights", "max"), "1");

  // 4. 개산급 영수증 일괄 복붙 추가
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  const settleBefore = await page.evaluate(() => appState.settlement.rows.length);
  await page.click("#budget-sub-guide .bulk-paste-box summary");
  await page.fill("#settleBulkInput", "2027-04-12\t행복문구\t전산자료\t게시판 용품\t38000");
  await page.click('[data-on-click="importSettlementBulk"]');
  assert.equal(await page.evaluate(() => appState.settlement.rows.length), settleBefore + 1);

  // 5. 공문서 결재선·공개구분 판별 & 개인정보 고지문 생성기
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-assist"));
  await page.check("#assistPiiCheck");
  assert.match(await page.textContent("#docAssistResultBox"), /부분공개 \(비공개 6호/);
  await page.click("#tab-doc .tool-back-btn");
  await page.click('#tab-doc .tab-hub-card[data-tool-pane="docAssistPane2"]');
  await page.selectOption("#privacyPresetSelect", "fieldtrip");
  assert.match(await page.inputValue("#privacyNoticeOutput"), /개인정보 보호법.*민감정보 별도 동의/s);
  await page.click('[data-on-click="addPrivacyToBuilder"]');
  assert.ok(await page.isVisible("#doc-sub-builder"));
  assert.match(await page.inputValue("#bAttachments"), /개인정보 수집·이용 동의서/);

  // 6. 내 기안함 같은 이름 중복 저장 방지 (업데이트)
  await page.fill("#bTitle", "중복 방지 테스트 기안");
  await page.evaluate(() => window.saveCurrentDraft());
  const draftCount1 = await page.evaluate(() => appState.savedDrafts.length);
  await page.evaluate(() => window.saveCurrentDraft());
  assert.equal(await page.evaluate(() => appState.savedDrafts.length), draftCount1, "같은 제목 재저장 시 업데이트");

  // 7. QR 크게 보기 토글
  await page.evaluate(() => window.openQrModal());
  await page.click("#qrLargeToggleBtn");
  assert.ok(await page.evaluate(() => document.getElementById("qrModalCard").classList.contains("qr-large")));
  await page.evaluate(() => window.closeQrModal());

  // 8. 통합 검색(Ctrl+K) 연수 단골 주제 개별 인덱싱
  await page.keyboard.press("Control+k");
  await page.fill("#globalSearchModalInput", "아동학대");
  assert.ok((await page.locator("#globalSearchResults [role=option]", { hasText: "연수 단골 주제" }).count()) >= 1);
  await page.keyboard.press("Escape");

  // 9. 이수 리포트 상세 그리드 확인
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  assert.match(await page.textContent("#certDetailGrid"), /실습 1.*퀴즈 영역별 정답 현황/s);

  // 10. 검토용 인쇄본 섹션 선택 필터
  const review = await ctx.newPage();
  await review.goto(app.BASE.replace("index.html", "review.html"));
  await review.waitForFunction(() => document.documentElement.dataset.reviewReady === "1");
  await review.click("#reviewSelectCoreBtn");
  assert.equal(await review.isVisible("#r-quiz"), false, "금액·보강만 선택 시 퀴즈 섹션 숨김");
  assert.equal(await review.isVisible("#r-rates"), true, "금액 기준 섹션 유지");
  await review.click("#reviewSelectAllBtn");
  assert.equal(await review.isVisible("#r-quiz"), true, "전체 선택 시 복원");
  await review.close();

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v3.9 초단순 홈(선택지 1): 1줄 슬림 헤더, 단축키·실습 참고자료 제자리 이동, 설정 내 QR·다크 통합", async () => {
  const { ctx, page, errors } = await openPage();
  await page.click("#introEnterBtn");

  // 1. 데스크톱 1줄 슬림 헤더(유틸 4개: 검색·설치·QR·설정)
  assert.equal(await page.locator("#headerTools > button").count(), 4, "헤더 우측 버튼 4개");
  await page.click("#ysDesktopQrBtn");
  assert.ok(await page.isVisible("#qrModalBackdrop.open"), "맨 윗줄 QR로 QR 모달 열림");
  await page.keyboard.press("Escape");

  // 2. 홈 검색창 클릭 -> '단축키' 검색 -> 공문서 빌더 탭으로 이동하며 참고표 아코디언 자동 펼침
  await page.click("#homeSearchBtn");
  assert.ok(await page.isVisible("#searchModalBackdrop.open"));
  await page.fill("#globalSearchModalInput", "단축키");
  await page.locator("#globalSearchResults [role=option]", { hasText: "에듀파인 단축키" }).first().click();
  await page.waitForTimeout(150);
  assert.ok(await page.isVisible("#doc-sub-builder"), "단축키 검색 시 기안문 빌더로 이동");
  assert.equal(await page.evaluate(() => document.getElementById("docRefDetails").open), true, "단축키 참고표 자동 펼침");

  // 3. 홈 1줄 이어하기 '실습 참고자료' 클릭 -> 실습 탭 하단 참고자료 자동 펼침
  await page.evaluate(() => window.switchMainTab("tab-home"));
  await page.click('[data-on-click="openLabReferences"]');
  await page.waitForTimeout(150);
  assert.ok(await page.isVisible("#tab-lab"));
  assert.equal(await page.evaluate(() => document.getElementById("labRefDetails").open), true, "실습 참고자료 자동 펼침");

  // 4. 설정 모달 내 QR 공유 클릭 시 설정 모달 닫히고 QR 모달 열림
  await page.click("#openSettingsBtn");
  assert.ok(await page.isVisible("#settingsModalBackdrop.open"));
  await page.click("#openQrShareBtn");
  assert.equal(await page.isVisible("#settingsModalBackdrop.open"), false, "설정 모달 자동 닫힘");
  assert.ok(await page.isVisible("#qrModalBackdrop.open"), "QR 모달 열림");
  await page.keyboard.press("Escape");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v4.0 전 탭 1화면 1도구 단순화: 프리셋 드롭다운, 회계·결재 도구 전환, 퀴즈 부가옵션 접힘", async () => {
  const { ctx, page, errors } = await openPage();

  // 1. 기안문 빌더: 9개 버튼 대신 1개 드롭다운
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  assert.equal(await page.locator("#builderFormCol [data-on-click='loadBuilderPreset']").count(), 0, "개별 프리셋 버튼 제거");
  assert.equal(await page.locator("#builderPresetSelect option").count(), 10, "placeholder + 9개 프리셋");

  // 2. 회계 > 강사료·예산: 한 번에 1개 도구만 표시 (목록 -> 집중 화면 전환)
  await page.evaluate(() => window.switchMainTab("tab-budget"));
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetCalcInstPane"]');
  assert.equal(await page.isVisible("#budgetCalcInstPane"), true);
  assert.equal(await page.isVisible("#budgetCalcPrePane"), false);
  assert.equal(await page.isVisible("#budgetCalcPumuiPane"), false);
  await page.click("#tab-budget .tool-back-btn");
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetCalcPrePane"]');
  assert.equal(await page.isVisible("#budgetCalcInstPane"), false);
  assert.equal(await page.isVisible("#budgetCalcPrePane"), true);

  // 3. 회계 > 정산·에듀파인: 7개 카드 스택 -> 1개 도구씩 전환
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  assert.equal(await page.isVisible("#budgetGuideSettlePane"), true);
  assert.equal(await page.isVisible("#budgetGuideSimPane"), false);
  assert.equal(await page.isVisible("#budgetGuideLimitPane"), false);
  assert.equal(await page.isVisible("#budgetGuideFlowPane"), false);

  // 4. 퀴즈: 부가 옵션·이수 리포트는 기본 접힘
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  assert.equal(await page.evaluate(() => document.getElementById("quizMoreDetails").open), false);
  assert.equal(await page.evaluate(() => document.getElementById("certDetails").open), false);
  await page.click("#quizMoreDetails > summary");
  assert.ok(await page.isVisible("#quizPresenterToggleBtn"), "풀이 옵션 펼치면 정답 가리기 표시");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v4.1 신규 교사 패키지 1: 3분 생존 미션 자동 완료, 1분 O/X, 행정 용어 뒤집기 카드, 5단계 성장 스탬프", async () => {
  const { ctx, page, errors } = await openPage();
  await page.click("#introEnterBtn");

  // 1. 홈 1줄 링크에서 신규 교사 가이드 모달 열기
  await page.click("#openNewbieHubBtn");
  assert.ok(await page.isVisible("#newbieModalBackdrop.open"), "신규 교사 가이드 모달 열림");
  assert.equal(await page.locator("#newbiePaneMission .mission-card").count(), 3, "3분 생존 미션 3개");

  // 2. 미션 1 체험하기 -> 린터 일괄 교정 -> m1 자동 완료 & 스탬프 1/5 획득
  await page.click('#newbiePaneMission [data-on-click="startNewbieMission"]');
  assert.ok(await page.isVisible("#doc-sub-linter"));
  await page.click("#applyAllFixesBtn");
  assert.equal(await page.evaluate(() => appState.newbie.m1), true, "미션 1 자동 완료");

  // 3. 1분 O/X 상식 풀이 & 해설 표시 & 상태 유지
  await page.evaluate(() => window.openNewbieModal("newbiePaneOx"));
  await page.click("#newbiePaneOx .ox-btn-x");
  assert.match(await page.textContent("#newbiePaneOx"), /정답입니다/);

  // 4. 행정 용어 뒤집기 카드 -> 펼치기 -> 관련 도구 바로 이동
  await page.click('[data-tool-pane="newbiePaneGlossary"]');
  assert.equal(await page.locator("#newbiePaneGlossary .glossary-card").count(), 18, "행정 용어 18선");
  await page.locator("#newbiePaneGlossary .glossary-face").first().click();
  await page.locator('#newbiePaneGlossary [data-on-click="jumpFromGlossary"]').first().click();
  assert.equal(await page.isVisible("#newbieModalBackdrop.open"), false, "도구 이동 시 모달 닫힘");
  assert.ok(await page.isVisible("#budget-sub-guide"), "지출품의 관련 도구로 이동");

  // 5. 성장 스탬프 5칸 & 등급 표시
  await page.evaluate(() => window.openNewbieModal("newbiePaneStamps"));
  assert.equal(await page.locator("#newbiePaneStamps .stamp-item").count(), 5, "성장 스탬프 5칸");
  assert.match(await page.textContent("#newbiePaneStamps"), /1 \/ 5 스탬프|2 \/ 5 스탬프/);

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v4.2 전략 A: 3층 탭 철거 -> 평평한 도구 목록(Hub) · 1도구 집중 화면 · 뒤로 바", async () => {
  const { ctx, page, errors } = await openPage();
  await page.click("#introEnterBtn");

  // 1. 2층 하위 탭(.sub-nav) 완전 제거 확인
  assert.equal(await page.locator(".sub-nav").count(), 0, "하위 탭(.sub-nav) 완전 제거");

  // 2. 홈 4타일 '학교회계' 클릭 -> 도구 목록(Hub) 표시, 뒤로 바 숨김, 금액 기준 배너 표시
  await page.locator("#homeWorkPanel .home-tile", { hasText: "학교회계" }).click();
  assert.equal(await page.getAttribute("#tab-budget", "data-view"), "hub");
  assert.ok(await page.isVisible("#tab-budget .tab-hub"), "회계 도구 목록 표시");
  assert.ok(await page.isVisible("#rateBasisBanner"), "목록 상단 금액 기준 배너 표시");
  assert.equal(await page.isVisible("#tab-budget .tool-back-bar"), false, "목록에서는 뒤로 바 숨김");

  // 3. 카드 1번 클릭 -> 1도구 집중 화면 진입 + 뒤로 바 제목 정확성
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetCalcInstPane"]');
  assert.equal(await page.getAttribute("#tab-budget", "data-view"), "tool");
  assert.equal(await page.isVisible("#tab-budget .tab-hub"), false, "도구 화면에서 목록 숨김");
  assert.ok(await page.isVisible("#budgetCalcInstPane"), "강사수당 계산기만 표시");
  assert.equal((await page.textContent("#tab-budget .tool-back-title")).trim(), "교육강사수당 계산기");

  // 4. 계산기 -> '성립전 예산 요구서 추가' -> 토스트 '예산서 보기' 클릭 시 뒤로 바 제목도 동기화
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.click('[data-on-click="addInstructorToBudget"]');
  await page.click("#toastContainer .toast-action");
  assert.ok(await page.isVisible("#budgetCalcPrePane"), "성립전 예산 요구서 전환");
  assert.equal((await page.textContent("#tab-budget .tool-back-title")).trim(), "성립전 예산 요구서");

  // 5. '← 회계 목록' 클릭 시 Hub 복귀
  await page.click("#tab-budget .tool-back-btn");
  assert.equal(await page.getAttribute("#tab-budget", "data-view"), "hub");
  assert.ok(await page.isVisible("#tab-budget .tab-hub"), "목록 복귀");

  // 6. 퀴즈·FAQ Hub의 '1분 O/X · 용어 카드' 클릭 시 신규 교사 모달 O/X 바로 열림
  await page.evaluate(() => window.switchMainTab("tab-quiz"));
  await page.locator("#tab-quiz .tab-hub-card", { hasText: "1분 O/X" }).click();
  assert.ok(await page.isVisible("#newbieModalBackdrop.open"), "신규 교사 모달 열림");
  assert.ok(await page.isVisible("#newbiePaneOx"), "1분 O/X 패널 표시");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v4.3 1안 도식화: 공문 4단계 흐름도, 회계 4단계 보드, 실습 연결 로드맵, 퀴즈 SVG 진도 링 실시간 연동", async () => {
  const { ctx, page, errors } = await openPage();

  // 1. 공문서 4단계 파이프라인 + 하단 보조 사전
  await page.evaluate(() => window.switchMainTab("tab-doc"));
  assert.equal(await page.locator("#tab-doc .hub-flow-4 .hub-flow-card").count(), 4, "공문 4단계 노드");
  assert.equal(await page.locator("#tab-doc .hub-aux-card").count(), 1, "공문 보조 사전 바");

  // 2. 학교회계 4단계 생애주기 보드 (4레인 · 10도구)
  await page.evaluate(() => window.switchMainTab("tab-budget"));
  assert.equal(await page.locator("#tab-budget .hub-cycle-node").count(), 4, "회계 4단계 표시");
  assert.equal(await page.locator("#tab-budget .hub-lanes-grid .hub-lane").count(), 4, "회계 4개 레인");
  assert.equal(await page.locator("#tab-budget .hub-lane-card").count(), 10, "회계 10개 도구 카드");

  // 3. 연수 실습 3단계 로드맵: 실습 1 완료 -> 체크 노드 & 실습 2 다음 강조로 실시간 전환
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-1"));
  await page.evaluate(() => window.fillLab1Answer());
  await page.click("#tab-lab .tool-back-btn");
  assert.equal((await page.textContent("#hubLabSummaryText")).trim(), "1 / 3 완료");
  assert.equal((await page.textContent("#hubLabNode1")).trim(), "✔");
  assert.equal((await page.textContent("#hubLabStatus1")).trim(), "통과 완료");
  assert.equal((await page.textContent("#hubLabStatus2")).trim(), "다음 실습");
  assert.ok(await page.evaluate(() => document.getElementById("hubLabCard1").classList.contains("is-done")));
  assert.ok(await page.evaluate(() => document.getElementById("hubLabCard2").classList.contains("is-next")));

  // 4. 퀴즈·FAQ 3열 학습 보드: 1문항 응시 -> SVG 진도 링 & 응시 수 실시간 갱신
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  await page.click("#quizListContainer .quiz-option:not([disabled])");
  await page.click("#tab-quiz .tool-back-btn");
  assert.equal((await page.textContent("#hubQuizRingText")).trim(), "2%");
  assert.equal((await page.textContent("#hubQuizStatText")).trim(), "1/50 응시");
  assert.equal(await page.locator("#hubNewbieDots > span").count(), 5, "스탬프 점 5개");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v4.4 기안문 미리보기 직접 수정: 제목·본문·일정표 편집, 복사·린터·새로고침 유지 및 입력폼 복원", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => {
    window.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } }
    });
    window.switchMainTab("tab-doc", "doc-sub-builder");
  });

  // 1. 미리보기 제목 직접 수정 -> 좌측 #bTitle 입력칸과 양방향 동기화
  const titleEl = page.locator('#edufinePreviewBox [data-preview-part="title"]');
  await titleEl.click();
  await titleEl.evaluate((el) => {
    el.textContent = "직접 수정한 현장체험학습 계획";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.equal(await page.inputValue("#bTitle"), "직접 수정한 현장체험학습 계획", "제목 양방향 동기화");

  // 2. 미리보기 일정표 셀 직접 수정 -> 좌측 일정표 입력칸 동기화
  const cellEl = page.locator('#edufinePreviewBox [data-preview-cell="0:1"]');
  await cellEl.evaluate((el) => {
    el.textContent = "현장 도착 및 안전 교육";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.equal(await page.evaluate(() => builderTableRows[0].content), "현장 도착 및 안전 교육", "일정표 셀 동기화");

  // 3. 미리보기 본문·기관명 직접 수정 -> 되돌리기 버튼 표시 & 복사/린터에 반영
  await page.locator('#edufinePreviewBox [data-preview-part="orgName"]').evaluate((el) => {
    el.textContent = "푸 른 초 등 학 교";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator('#edufinePreviewBox [data-preview-part="body"]').evaluate((el) => {
    el.textContent = "1. 미리보기에서 직접 다듬은 본문 문장입니다.  끝.";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.ok(await page.isVisible("#resetPreviewEditsBtn"), "직접 수정 시 되돌리기 버튼 표시");

  await page.evaluate(() => window.copyBuilderOutput());
  const copied = await page.evaluate(() => window.__copied.at(-1));
  assert.match(copied, /직접 수정한 현장체험학습 계획/);
  assert.match(copied, /미리보기에서 직접 다듬은 본문 문장입니다/);
  assert.match(copied, /현장 도착 및 안전 교육/);

  // 4. 새로고침 후에도 직접 수정한 미리보기 내용 유지
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  assert.match(await page.textContent('#edufinePreviewBox [data-preview-part="orgName"]'), /푸 른 초 등 학 교/);
  assert.match(await page.textContent('#edufinePreviewBox [data-preview-part="body"]'), /미리보기에서 직접 다듬은 본문/);

  // 5. 린터 점검으로 넘기면 직접 수정한 본문이 그대로 전달
  await page.evaluate(() => window.sendBuilderToLinter());
  assert.equal(await page.inputValue("#lintTitleInput"), "직접 수정한 현장체험학습 계획");
  assert.match(await page.inputValue("#lintBodyInput"), /미리보기에서 직접 다듬은 본문/);

  // 6. 입력폼 기준으로 되돌리기 + 토스트 되돌리기로 복원
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.click("#resetPreviewEditsBtn");
  assert.equal(await page.isVisible("#resetPreviewEditsBtn"), false, "복원 후 버튼 숨김");
  assert.doesNotMatch(await page.textContent('#edufinePreviewBox [data-preview-part="body"]'), /직접 다듬은 본문/);
  await page.click("#toastContainer .toast-action");
  assert.match(await page.textContent('#edufinePreviewBox [data-preview-part="body"]'), /미리보기에서 직접 다듬은 본문/);

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v4.5 내부 도식화, 실습 3 직접 편집, .doc 저장, 덮어쓰기 보호, Ctrl+K 용어·O/X 검색, 파비콘", async () => {
  const { ctx, page, errors } = await openPage();

  // 1. 공문서 항목 위계 계단 도해 & 좌측 폼 변경 시 미리보기 직접 편집 되돌리기 보호 & .doc 다운로드
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.click("#docRefDetails > summary");
  assert.ok((await page.locator("#hierarchyStairsBox .stair-row").count()) >= 6, "항목 위계 계단 도해");

  await page.locator('#edufinePreviewBox [data-preview-part="body"]').evaluate((el) => {
    el.textContent = "1. 보호할 직접 편집 문장입니다.  끝.";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.fill("#bPlace", "변경된 장소");
  await page.click("#toastContainer .toast-action");
  assert.match(await page.textContent('#edufinePreviewBox [data-preview-part="body"]'), /보호할 직접 편집 문장/);

  const [docDl] = await Promise.all([page.waitForEvent("download"), page.click('[data-on-click="exportBuilderDoc"]')]);
  const docHtml = fs.readFileSync(await docDl.path(), "utf8");
  assert.match(docHtml, /보호할 직접 편집 문장/, ".doc 파일에 직접 편집 본문 포함");

  // 2. 수의계약 금액 구간 스케일 바 (1인 수의 -> 2인·S2B -> 경쟁입찰)
  await page.evaluate(() => window.switchMainTab("tab-budget"));
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetToolsContractPane"]');
  await page.fill("#contractAmountInput", "15000000");
  assert.equal(await page.locator("#contractResultBox .contract-scale-seg.seg-one.active").count(), 1, "1인 수의 구간 활성화");
  await page.fill("#contractAmountInput", "60000000");
  assert.equal(await page.locator("#contractResultBox .contract-scale-seg.seg-two.active").count(), 1, "2인·S2B 구간 활성화");
  await page.fill("#contractAmountInput", "150000000");
  assert.equal(await page.locator("#contractResultBox .contract-scale-seg.seg-bid.active").count(), 1, "경쟁입찰 구간 활성화");

  // 3. 지출·회수·정산 내부 플로우차트 3종
  await page.click("#tab-budget .tool-back-btn");
  await page.click('#tab-budget .tab-hub-card[data-tool-pane="budgetGuideFlowPane"]');
  assert.equal(await page.locator("#budgetGuideFlowPane .flow-diagram").count(), 3, "절차 플로우차트 3개");
  assert.ok((await page.locator("#budgetGuideFlowPane .flow-sys-tag").count()) >= 3, "업무관리·학교회계 시스템 태그");

  // 4. 실습 3 미리보기 직접 수정 -> 좌측 입력칸 동기화 + .doc 다운로드
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-3"));
  await page.locator('#lab3PreviewBox [data-lab3-part="title"]').evaluate((el) => {
    el.textContent = "직접 수정한 생태 프로젝트 계획";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.equal(await page.inputValue("#lab3Title"), "직접 수정한 생태 프로젝트 계획", "실습 3 제목 양방향 동기화");
  const [lab3Dl] = await Promise.all([page.waitForEvent("download"), page.click('[data-on-click="exportLab3Doc"]')]);
  assert.match(fs.readFileSync(await lab3Dl.path(), "utf8"), /직접 수정한 생태 프로젝트 계획/);

  // 5. Ctrl+K 통합 검색: 신규 교사 행정 용어 카드 검색 -> 클릭 시 모달 열리고 카드 펼쳐짐
  await page.keyboard.press("Control+k");
  await page.fill("#globalSearchModalInput", "원인행위");
  await page.locator("#globalSearchResults [role=option]", { hasText: "행정 용어" }).first().click();
  assert.ok(await page.isVisible("#newbieModalBackdrop.open"), "용어 검색 클릭 시 모달 열림");
  assert.ok(await page.isVisible("#newbiePaneGlossary"), "행정 용어 탭 표시");
  assert.ok((await page.locator("#newbiePaneGlossary .glossary-card.flipped").count()) >= 1, "선택한 용어 카드 자동 펼침");
  await page.keyboard.press("Escape");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v5.0 A-1 고급 인트로 메인 화면: 첫 방문 표시, 아트워크·4독 진입, 건너뛰기 저장, 설정에서 다시 열기, 모바일 가로 넘침 0", async () => {
  const { ctx, page, errors } = await openPage();

  // 1. 첫 방문 시 A-1 인트로 표시 + 아트워크 정상 로드 + 4아이콘 독
  assert.ok(await page.isVisible("#introLanding"), "첫 방문 인트로 메인 화면 표시");
  assert.equal(await page.locator("#introLanding .intro-dock-card").count(), 4, "4개 아이콘 독");
  const artW = await page.$eval("#introLanding img", (img) => img.naturalWidth);
  assert.ok(artW >= 800, `아트워크 로드 확인 (${artW}px)`);

  // 2. '포털 시작하기' 클릭 -> 인트로 숨김 + 본 화면 표시
  await page.click("#introEnterBtn");
  assert.equal(await page.isVisible("#introLanding"), false, "입장 후 인트로 닫힘");
  assert.ok(await page.isVisible("#homeSearchBtn"), "본 화면 홈 표시");

  // 3. 설정 모달 -> '인트로 표지 보기' 클릭 -> 인트로 재오픈 -> '공문서' 독 클릭 시 공문서 허브로 바로 진입
  await page.click("#openSettingsBtn");
  await page.click("#openIntroSettingsBtn");
  assert.ok(await page.isVisible("#introLanding"), "설정에서 인트로 다시 열기");
  await page.locator("#introLanding .intro-dock-card", { hasText: "공문서" }).click();
  assert.equal(await page.isVisible("#introLanding"), false);
  assert.ok(await page.isVisible("#tab-doc .tab-hub"), "공문서 허브 직행");

  // 4. '다음 방문부터 바로 열기' 체크 -> 새 탭에서도 인트로 건너뛰기
  await page.evaluate(() => window.openIntroLanding());
  await page.check("#introSkipCheck");
  assert.equal(await page.evaluate(() => appState.skipIntro), true);
  const page2 = await ctx.newPage();
  await page2.goto(app.BASE, { waitUntil: "load" });
  await page2.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  assert.equal(await page2.isVisible("#introLanding"), false, "skipIntro 저장 시 재방문 건너뜀");
  await page2.close();

  assert.deepEqual(errors, []);
  await ctx.close();

  // 5. 모바일(iPhone 13) 인트로 가로 넘침 0 확인
  const mob = await openPage(devices["iPhone 13"]);
  assert.ok(await mob.page.isVisible("#introLanding"), "모바일 첫 방문 인트로 표시");
  const overflow = await mob.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `모바일 인트로 가로 넘침 ${overflow}px`);
  assert.deepEqual(mob.errors, []);
  await mob.ctx.close();
});

test("v5.1 고도화: 인트로 QR·검색·퀴즈 직행, 오프라인 배지, 보직 검색·A4 인쇄, FAQ 복사·오답 노트, 린터→빌더 역방향 연동, 폐기 CSS 정리", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => {
    window.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } }
    });
    window.__printedTargets = [];
    window.print = () => window.__printedTargets.push(document.body.dataset.printTarget || "");
  });

  // 1. 인트로 상단 QR·검색 버튼은 표지 위에 모달을 띄우고, 닫아도 표지가 유지됨 + 퀴즈·FAQ 직행
  const hasPreload = await page.locator('head link[rel="preload"][href="icons/landing-editorial.jpg"]').count();
  assert.equal(hasPreload, 1, "인트로 아트워크 preload 태그 존재");
  await page.click("#introQrBtn");
  assert.ok(await page.isVisible("#qrModalBackdrop.open"), "표지 상단 QR 모달 열림");
  await page.keyboard.press("Escape");
  assert.ok(await page.isVisible("#introLanding"), "QR 닫아도 인트로 표지 유지");
  await page.click("#introSearchBtn");
  assert.ok(await page.isVisible("#searchModalBackdrop.open"), "표지 상단 검색 모달 열림");
  await page.keyboard.press("Escape");
  assert.ok(await page.isVisible("#introLanding"), "검색 취소해도 인트로 표지 유지");
  await page.click("#introQuizBtn");
  assert.equal(await page.isVisible("#introLanding"), false, "퀴즈 직행 클릭 시 표지 닫힘");
  assert.ok(await page.isVisible("#tab-quiz .tab-hub"), "퀴즈·FAQ 허브 직행");

  // 2. 오프라인 연결 상태 배지: 온라인 숨김 -> 오프라인 표시 -> 온라인 숨김
  assert.equal(await page.isVisible("#offlineStatusBanner"), false, "온라인 상태에서는 배지 숨김");
  await ctx.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  assert.ok(await page.isVisible("#offlineStatusBanner"), "오프라인 전환 시 상태 배지 표시");
  await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  assert.equal(await page.isVisible("#offlineStatusBanner"), false, "온라인 복구 시 상태 배지 숨김");

  // 3. 린터 -> 기안문 빌더 역방향 연동 + 되돌리기 보호
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.fill("#bTitle", "기존 작성 중인 기안 제목");
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-linter"));
  await page.fill("#lintTitleInput", "린터에서 다듬은 현장학습 계획");
  await page.fill("#lintBodyInput", "1. 교정 완료된 본문입니다.\n\n붙임  세부 계획 1부.  끝.");
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.click("#sendLinterToBuilderBtn");
  assert.ok(await page.isVisible("#doc-sub-builder"), "기안문 빌더로 전환");
  assert.equal(await page.inputValue("#bTitle"), "린터에서 다듬은 현장학습 계획");
  assert.match(await page.textContent('#edufinePreviewBox [data-preview-part="body"]'), /교정 완료된 본문입니다/);
  assert.match(await page.textContent('#edufinePreviewBox [data-preview-part="attach"]'), /붙임 {2}세부 계획 1부/);
  await page.click("#toastContainer .toast-action");
  assert.equal(await page.inputValue("#bTitle"), "기존 작성 중인 기안 제목", "되돌리기로 직전 기안 복원");

  // 4. 보직 한해살이 전체 부서 키워드 검색 + A4 체크리스트 인쇄
  await page.evaluate(() => window.switchMainTab("tab-role", "role-sub-dept"));
  await page.fill("#roleSearchInput", "생기부");
  assert.ok(await page.isVisible("#roleSearchClearBtn"), "검색어 입력 시 초기화 버튼 표시");
  assert.match(await page.textContent("#deptDetailContainer"), /전체 부서 업무 검색 결과/);
  assert.ok((await page.locator("#deptDetailContainer .check-item").count()) >= 1, "생기부 관련 업무 검색됨");
  await page.click("#roleSearchClearBtn");
  assert.equal(await page.inputValue("#roleSearchInput"), "", "검색 초기화 동작");
  await page.click("#rolePrintBtn");
  await page.waitForTimeout(100);
  assert.match(await page.textContent("#roleChecklistPrintZone"), /연간 한해살이 체크리스트/);
  assert.ok((await page.locator("#roleChecklistPrintZone tbody tr").count()) >= 3, "인쇄용 체크리스트 행 생성");

  // 5. 학교회계 FAQ 답변 복사 + 퀴즈 오답 노트 복사/인쇄
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-faq"));
  await page.locator("#faqAccordionContainer .faq-question").first().click();
  await page.locator("#faqAccordionContainer .faq-copy-btn").first().click();
  assert.match(await page.evaluate(() => window.__copied.at(-1)), /\[학교회계 FAQ/);

  await page.evaluate(() => {
    window.switchMainTab("tab-quiz", "quiz-sub-play");
    const q = window.EDU_DATA.quizQuestions[0];
    window.answerQuiz(q.id, (q.answer + 1) % q.options.length);
  });
  await page.click("#quizModeWrongBtn");
  assert.ok(await page.isVisible("#quizListContainer .wrong-notes-bar"), "오답 모드 상단 오답 노트 바 표시");
  await page.click('#quizListContainer .wrong-notes-bar [data-on-click="copyWrongQuizNotes"]');
  assert.match(await page.evaluate(() => window.__copied.at(-1)), /오답 노트/);
  await page.click('#quizListContainer .wrong-notes-bar [data-on-click="printWrongQuizNotes"]');
  await page.waitForTimeout(100);
  assert.match(await page.textContent("#quizWrongPrintZone"), /교직실무 종합 퀴즈 오답 노트/);

  // 6. 폐기된 구버전 .hero-card CSS 제거 확인
  const stylesSrc = fs.readFileSync(path.join(ROOT, "css/styles.css"), "utf8");
  assert.doesNotMatch(stylesSrc, /\.hero-card\b|\.hero-stats\b|\.hero-eyebrow\b/, "구버전 hero CSS 제거 확인");

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v6.0 연수 콘텐츠 대폭 보강: 3과목 워크숍·타이머·인수인계카드·케이스스터디·학급경영·교직관·협의록·첨삭·소통문장·감사TOP10·이용전용·심화매뉴얼", async () => {
  const { ctx, page, errors } = await openPage();
  await page.evaluate(() => {
    window.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } }
    });
  });

  // 1. 3시간 연수 진행 보드 · 분임 타이머 (3과목 전환 + 5분 설정)
  await page.evaluate(() => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsFacilitatorPane", "3시간 연수 진행 보드"));
  await page.locator("#wsFacilitatorContent button", { hasText: "5분" }).first().click();
  assert.equal((await page.textContent("#wsTimerClock")).trim(), "05:00");
  await page.locator("#wsFacilitatorContent button", { hasText: "23번" }).click();
  assert.match(await page.textContent("#wsFacilitatorContent"), /규칙과 루틴으로 만드는 학급 문화/);
  await page.locator("#wsFacilitatorContent button", { hasText: "25번" }).click();
  assert.match(await page.textContent("#wsFacilitatorContent"), /일상을 살피며 성장하는 교사/);

  // 2. 24번 산출물 · 업무 인수인계 카드 빌더 (예시 2 불러오기 + 실시간 반영 + .doc 저장)
  await page.evaluate(() => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsHandoverPane", "업무 인수인계 카드"));
  await page.locator("#wsHandoverPane button", { hasText: "예시 2" }).click();
  assert.match(await page.textContent("#wsHandoverPreview"), /교구 물품 구입/);
  const [hoDl] = await Promise.all([page.waitForEvent("download"), page.click('[data-on-click="exportHandoverDoc"]')]);
  assert.match(fs.readFileSync(await hoDl.path(), "utf8"), /업무 인수인계 카드/);

  // 3. 24번 분임 돌발 상황 케이스 스터디 3종
  await page.evaluate(() => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsCasesPane", "케이스 스터디"));
  await page.locator("#wsCasesContainer .quiz-option").nth(1).click();
  assert.match(await page.textContent("#wsCasesContainer"), /권장 상태\(조건 확인\)/);
  await page.locator("#wsCasesContainer button", { hasText: "사례 B" }).click();
  await page.fill("#wsCaseQty2", "2");
  assert.match(await page.textContent("#wsBudgetCaseDelta"), /124,000원/);
  await page.locator("#wsCasesContainer button", { hasText: "모범 대응안 확인하기" }).click();
  assert.match(await page.textContent("#wsCasesContainer"), /연계반송/);
  await page.locator("#wsCasesContainer button", { hasText: "사례 C" }).click();
  await page.locator("#wsCasesContainer .quiz-option").nth(1).click();
  assert.match(await page.textContent("#wsCasesContainer"), /전달 문장 예시/);

  // 4. 23번 ① 학급경영 · 4장면 루틴 & 학급 경영 계획 1장 (.doc 저장)
  await page.evaluate(() => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsClassroomPane", "학급경영"));
  assert.equal(await page.locator("#wsClassroomRoutinesBody tr").count(), 4);
  assert.equal(await page.locator("#wsClassroomCasesGrid > .surface-box").count(), 4);
  const [crDl] = await Promise.all([page.waitForEvent("download"), page.click('[data-on-click="exportClassroomDoc"]')]);
  assert.match(fs.readFileSync(await crDl.path(), "utf8"), /빛깔 있는 학급 경영 계획/);

  // 5. 25번 ③ 교직관 · 4관점 & 성장 약속 1장 + 4주 점검일(.ics) 다운로드
  await page.evaluate(() => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsReflectionPane", "교직관"));
  assert.equal(await page.locator("#wsLensesGrid > .surface-box").count(), 4);
  await page.locator("#wsScenePresetsBar button").nth(2).click();
  assert.match(await page.textContent("#wsReflectionPreview"), /마감 일정/);
  const [rfIcs] = await Promise.all([page.waitForEvent("download"), page.click('[data-on-click="exportReflectionIcs"]')]);
  assert.match(fs.readFileSync(await rfIcs.path(), "utf8"), /BEGIN:VCALENDAR[\s\S]*성장 약속 점검일/);

  // 6. 공문서 확장: 회의 협의록 · Before/After 첨삭 6종 · 소통 첫 문장 16종
  await page.evaluate(() => window.openTabTool("tab-doc", "doc-sub-extra", "doc-extra", "docExtraMinutesPane", "회의 협의록"));
  await page.click('[data-on-click="copyMinutesMessenger"]');
  assert.match(await page.evaluate(() => window.__copied.at(-1)), /확정 사항/);
  await page.evaluate(() => window.openTabTool("tab-doc", "doc-sub-extra", "doc-extra", "docExtraRedlinePane", "첨삭 사례집"));
  assert.equal(await page.locator("#docRedlinesContainer .redline-before").count(), 6);
  await page.evaluate(() => window.openTabTool("tab-doc", "doc-sub-extra", "doc-extra", "docExtraPhrasesPane", "소통 문장"));
  assert.equal(await page.locator("#docPhrasesContainer .surface-box").count(), 16);
  await page.fill("#commPhraseSearchInput", "민원");
  assert.ok((await page.locator("#docPhrasesContainer .surface-box").count()) >= 1);
  await page.locator("#docPhrasesContainer button", { hasText: "문장 복사" }).first().click();
  assert.match(await page.evaluate(() => window.__copied.at(-1)), /어머님|학교/);

  // 7. 학교회계 심화: 감사 지적 TOP 10 체크 & 예산 이용·전용 판별기
  await page.evaluate(() => window.openTabTool("tab-budget", "budget-sub-audit", "budget-audit", "budgetAuditTop10Pane", "감사 TOP 10"));
  assert.equal(await page.locator("#budgetAuditTop10Container .check-item").count(), 10);
  await page.locator('#budgetAuditTop10Container input[type="checkbox"]').first().click();
  assert.match(await page.textContent("#budgetAuditTop10Container"), /1 \/ 10 확인/);
  await page.evaluate(() => window.openTabTool("tab-budget", "budget-sub-audit", "budget-audit", "budgetAuditTransferPane", "예산 이용·전용"));
  await page.selectOption("#transferScopeSelect", "diff_policy");
  assert.match(await page.textContent("#budgetTransferResultBox"), /예산 이용/);
  await page.selectOption("#transferRestrictedSelect", "yes");
  assert.match(await page.textContent("#budgetTransferResultBox"), /전용 제한 과목/);

  // 8. 보직 심화 매뉴얼 (골든타임·체험학습 6단계·복무·NEIS) & 디지털 레시피 복사
  await page.evaluate(() => window.openTabTool("tab-role", "role-sub-tools", "role-tools", "roleToolsPolicyPane", "연수 단골 주제"));
  assert.equal(await page.locator("#roleGoldenTimelinesBody .surface-box").count(), 4);
  await page.click('[data-tool-pane="roleDeepTripPane"]');
  assert.equal(await page.locator('#roleTripChecklistBody input[type="checkbox"]').count(), 14);
  await page.locator('#roleTripChecklistBody input[type="checkbox"]').first().click();
  assert.match(await page.textContent("#roleTripChecklistBody"), /1 \/ 14 완료/);
  await page.click('[data-tool-pane="roleDeepLeavePane"]');
  assert.equal(await page.locator("#roleLeaveCompareBody tr").count(), 8);
  await page.evaluate(() => window.openTabTool("tab-role", "role-sub-tools", "role-tools", "roleToolsGuidePane", "협업 도구"));
  assert.equal(await page.locator("#roleDigitalRecipesGrid > .surface-box").count(), 4);
  await page.locator("#roleDigitalRecipesGrid button", { hasText: "예시 문구 복사" }).first().click();
  assert.match(await page.evaluate(() => window.__copied.at(-1)), /개산급/);

  assert.deepEqual(errors, []);
  await ctx.close();
});

test("v6.1 연수장 완성도: 플로팅 미니 타이머, 빈 양식 비우기+되돌리기, 짝 피드백, Ctrl+K v6.0 세부 색인, 이수 리포트·review.html 동기화", async () => {
  const { ctx, page, errors } = await openPage();
  await page.click("#introEnterBtn");

  // 1. 홈 1줄 이어하기 '3과목 워크숍 · 타이머' 클릭 -> 타이머 시작 -> 다른 탭 이동 시 플로팅 미니 타이머 표시 -> 닫기
  await page.click("#homeWorkshopResumeBtn");
  assert.ok(await page.isVisible("#wsFacilitatorPane"), "홈에서 3과목 진행 보드 직행");
  await page.click("#wsTimerToggleBtn");
  assert.equal(await page.isVisible("#wsFloatingTimer"), false, "진행 보드에서는 플로팅 타이머 중복 숨김");
  await page.evaluate(() => window.switchMainTab("tab-doc"));
  assert.ok(await page.isVisible("#wsFloatingTimer"), "다른 탭 이동 시 플로팅 미니 타이머 표시");
  await page.click("#wsFloatingBoardBtn");
  assert.ok(await page.isVisible("#wsFacilitatorPane"), "플로팅 타이머 [보드] 클릭 시 진행 보드 복귀");
  await page.evaluate(() => window.switchMainTab("tab-doc"));
  await page.click("#wsFloatingCloseBtn");
  assert.equal(await page.isVisible("#wsFloatingTimer"), false, "미니 타이머 닫기 동작");

  // 2. 업무 인수인계 카드: 빈 양식 비우기 + 되돌리기 + 짝 피드백 미리보기 반영
  await page.evaluate(() => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsHandoverPane", "업무 인수인계 카드"));
  const beforeTask = await page.inputValue("#hoTaskName");
  assert.ok(beforeTask.length > 0);
  await page.evaluate(() => document.querySelectorAll("#toastContainer .toast").forEach((t) => t.remove()));
  await page.click("#clearHandoverBtn");
  assert.equal(await page.inputValue("#hoTaskName"), "", "빈 양식 초기화 확인");
  await page.click("#toastContainer .toast-action");
  assert.equal(await page.inputValue("#hoTaskName"), beforeTask, "되돌리기로 복원 확인");
  await page.check("#hoPeer1");
  await page.fill("#hoPeerNote", "첫 자료 위치가 명확해 바로 인수인계 가능!");
  assert.match(await page.textContent("#wsHandoverPreview"), /동료 상호 검토.*바로 인수인계 가능/s);

  // 3. Ctrl+K 통합 검색: v6.0 세부 항목 ('사후 품의', '육아시간', '브룩필드') 검색 및 직행
  const searchAndPick = async (q, expectedBadge) => {
    await page.keyboard.press("Control+k");
    await page.fill("#globalSearchModalInput", q);
    const opt = page.locator("#globalSearchResults [role=option]", { hasText: expectedBadge }).first();
    assert.ok((await opt.count()) >= 1, `'${q}' -> '${expectedBadge}' 검색 결과 존재`);
    await opt.click();
    await page.waitForTimeout(150);
  };
  await searchAndPick("사후 품의", "감사 지적 TOP 01");
  assert.ok(await page.isVisible("#budgetAuditTop10Pane"), "감사 TOP 10 직행");
  await searchAndPick("육아시간", "교원 복무 비교");
  assert.ok(await page.isVisible("#roleDeepLeavePane"), "교원 복무 비교표 직행");
  await searchAndPick("브룩필드", "25번 교직관 성찰");
  assert.ok(await page.isVisible("#wsReflectionPane"), "교직관 성찰 직행");

  // 4. 이수 리포트에 3과목 산출물·감사 점검 현황 표시
  await page.evaluate(() => window.switchMainTab("tab-quiz", "quiz-sub-play"));
  assert.match(await page.textContent("#certDetailGrid"), /3과목 워크숍 산출물.*감사 지적 TOP 10/s);

  // 5. 검토용 인쇄본(review.html)에 v6.0 신규 섹션 3종(감사 TOP 10 · 골든타임/복무 · 3과목 운영) 출력
  const review = await ctx.newPage();
  await review.goto(app.BASE.replace("index.html", "review.html"));
  await review.waitForFunction(() => document.documentElement.dataset.reviewReady === "1");
  assert.equal(await review.locator("#r-audit tbody tr").count(), 10, "검토본 감사 TOP 10 행");
  assert.equal(await review.locator("#r-deep tbody tr").count(), 8, "검토본 복무 비교 8행");
  assert.equal(await review.locator("#r-subjects .item").count(), 3, "검토본 3과목 운영 요약");
  await review.close();

  assert.deepEqual(errors, []);
  await ctx.close();
});
