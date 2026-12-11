// 교직실무 포털 스모크 테스트 (node:test + Playwright)
// 실행: npm test   (Playwright와 Chromium이 설치되어 있어야 합니다)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

let server;
let browser;
let BASE;

before(async () => {
  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  BASE = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((r) => server.close(r));
});

async function openPage(contextOptions = { viewport: { width: 1366, height: 850 } }) {
  // 서비스 워커는 테스트마다 캐시가 섞이지 않도록 막는다.
  const ctx = await browser.newContext({ ...contextOptions, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
  page.on("dialog", (d) => d.accept());
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.switchMainTab === "function");
  return { ctx, page, errors };
}

const MAIN_TABS = ["tab-home", "tab-doc", "tab-budget", "tab-role", "tab-lab", "tab-quiz"];

test("모든 탭과 하위 탭이 오류 없이 열린다 (데스크톱)", async () => {
  const { ctx, page, errors } = await openPage();
  for (const tab of MAIN_TABS) {
    await page.evaluate((t) => window.switchMainTab(t), tab);
    assert.ok(await page.isVisible(`#${tab}`), `${tab} 표시`);
    const subs = await page.$$eval(`#${tab} .sub-tab`, (els) => els.map((e) => e.dataset.sub));
    for (const sub of subs) {
      await page.click(`#${tab} .sub-tab[data-sub="${sub}"]`);
      assert.ok(await page.isVisible(`#${sub}`), `${sub} 표시`);
    }
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("해시 주소로 하위 탭에 바로 들어간다", async () => {
  const { ctx, page } = await openPage();
  await page.goto(BASE + "#tab-budget/budget-sub-calc");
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
  const count = await page.$$eval("#globalSearchResults [onclick], #globalSearchResults button", (els) => els.length);
  assert.ok(count > 0, "검색 결과가 있어야 함");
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

test("휴대폰 헤더가 한 줄로 작고, 아래로 스크롤하면 숨고 하위 탭은 고정된다", async () => {
  const { ctx, page } = await openPage(devices["iPhone 13"]);
  const headerH = await page.$eval(".app-header", (h) => h.getBoundingClientRect().height);
  assert.ok(headerH <= 72, `헤더 높이 ${headerH}px`);
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-finder"));
  await page.waitForTimeout(600);
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => document.body.classList.contains("header-hidden")), "헤더 숨김");
  const navTop = await page.$eval("#tab-budget .sub-nav", (n) => n.getBoundingClientRect().top);
  assert.ok(navTop >= 0 && navTop < 20, `하위 탭 위치 ${navTop}px`);
  // 더보기 메뉴로 설정을 열 수 있다
  await page.click("#headerMoreBtn");
  assert.ok(await page.isVisible("#openSettingsBtn"));
  await page.click("#openSettingsBtn");
  assert.ok(await page.isVisible("#settingsModalBackdrop.open"));
  await ctx.close();
});

test("다시 방문하면 홈에서 할 일 · 이어하기 카드가 소개 배너보다 먼저 나온다", async () => {
  const { ctx, page } = await openPage();
  const firstOrder = await page.evaluate(() => document.getElementById("homeWorkspaceHub").compareDocumentPosition(document.querySelector("#tab-home .hero-card")));
  const PRECEDING = 2;
  const FOLLOWING = 4;
  assert.equal(firstOrder & PRECEDING, PRECEDING, "첫 방문은 배너가 먼저");
  await page.reload();
  await page.waitForFunction(() => typeof window.switchMainTab === "function");
  const order = await page.evaluate(() => document.getElementById("homeWorkspaceHub").compareDocumentPosition(document.querySelector("#tab-home .hero-card")));
  assert.equal(order & FOLLOWING, FOLLOWING, "재방문은 할 일 카드가 먼저");
  await ctx.close();
});

test("계산기 결과마다 기준 연도가 표시되고 기준표가 열린다", async () => {
  const { ctx, page } = await openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-calc"));
  assert.match(await page.textContent("#instCalcResultBox"), /연수 자료 기준/);
  await page.click("#rateBasisBanner button");
  assert.ok(await page.isVisible("#rateBasisModalBackdrop.open"));
  const rows = await page.$$eval("#rateBasisModalBody tbody tr", (r) => r.length);
  assert.ok(rows >= 10, `기준표 행 ${rows}`);
  await ctx.close();
});
