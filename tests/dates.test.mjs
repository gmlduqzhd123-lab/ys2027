// 날짜 테스트: 한국 시간 오전(영국 기준시로는 전날)에도 날짜가 맞는지 확인한다.
// (GitHub Actions는 영국 기준시로 돌아서, 시간대를 정해 주지 않으면 이런 오류를 놓친다)
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./helpers.mjs";

const app = useApp();
const KOREA = { viewport: { width: 1366, height: 850 }, timezoneId: "Asia/Seoul", locale: "ko-KR" };
const at = (iso) => (page) => page.clock.install({ time: new Date(iso) });

test("한국 시간 오전 8시: 오늘 날짜·새 영수증 날짜·정산 기한이 하루 밀리지 않는다", async () => {
  const { ctx, page, errors } = await app.openPage(KOREA, at("2026-12-14T08:00:00+09:00"));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
  assert.equal(await page.evaluate(() => appState.settlement.endDate), "2026-12-14", "기본 집행 완료일 = 오늘");

  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  await page.evaluate(() => window.addSettlementRow());
  assert.equal(await page.evaluate(() => appState.settlement.rows.at(-1).date), "2026-12-14", "새 영수증 날짜 = 오늘");

  await page.fill("#settleEndDate", "2026-12-10");
  await page.dispatchEvent("#settleEndDate", "input");
  const banner = await page.textContent("#settleSummaryBanner");
  assert.match(banner, /정산 기한\(\+5일\): 2026-12-15 \(마감 D-1\)/, banner);

  await page.fill("#settleEndDate", "2026-12-09");
  await page.dispatchEvent("#settleEndDate", "input");
  assert.match(await page.textContent("#settleSummaryBanner"), /2026-12-14 \(오늘 마감 \(D-Day\)\)/);
  await page.evaluate(() => window.switchMainTab("tab-home"));
  assert.match(await page.textContent("#homeQuickResumeWidget"), /오늘 마감/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("한국 시간 자정 직후·월말: 정산 기한이 달을 넘어가도 맞다", async () => {
  const { ctx, page } = await app.openPage(KOREA, at("2027-01-01T00:30:00+09:00"));
  assert.deepEqual(await page.evaluate(() => [localDateStr(), settlementDeadline("2026-12-29")]), ["2027-01-01", { dateStr: "2027-01-03", diff: 2 }]);
  assert.equal(await page.evaluate(() => settlementDeadline("잘못된 날짜")), null);
  await ctx.close();
});

test("백업 '오늘/1일 전'은 달력 날짜로 센다", async () => {
  const { ctx, page } = await app.openPage(KOREA, at("2026-12-14T08:00:00+09:00"));
  await page.evaluate(() => {
    appState.lastBackupAt = new Date("2026-12-13T23:00:00+09:00").toISOString();
    window.switchMainTab("tab-home");
    renderHomeDashboard();
  });
  assert.match(await page.textContent("#homeBackupResume"), /마지막 백업: 1일 전/);
  await ctx.close();
});

test("새 학년도(2027. 3.)에는 예문·기안 예시가 2027학년도로 바뀌고 요일도 맞다", async () => {
  const { ctx, page, errors } = await app.openPage(KOREA, at("2027-03-02T09:00:00+09:00"));
  // 3월 1일 기준 학년도
  assert.deepEqual(await page.evaluate(() => [currentSchoolYear(new Date(2027, 1, 28)), currentSchoolYear(new Date(2027, 2, 1))]), [2026, 2027]);
  // 모든 예문·프리셋의 'YYYY. M. D.(요일)'이 실제 달력과 맞는다
  const bad = await page.evaluate(() => {
    const W = "일월화수목금토";
    const texts = [];
    const walk = (v) => (typeof v === "string" ? texts.push(v) : v && typeof v === "object" && Object.values(v).forEach(walk));
    walk(localizeExample(window.EDU_DATA.builderPresets));
    walk(localizeExample(window.EDU_DATA.linterSamples));
    const out = [];
    for (const t of texts) {
      if (/2026(학년도|\.)/.test(t)) out.push(`2026이 남음: ${t.slice(0, 40)}`);
      for (const m of t.matchAll(/(20\d\d)\. (\d{1,2})\. (\d{1,2})\.\s?\((.)\)/g)) {
        const d = new Date(+m[1], +m[2] - 1, +m[3]);
        if (W[d.getDay()] !== m[4]) out.push(m[0]);
      }
    }
    return out;
  });
  assert.deepEqual(bad, []);
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-linter"));
  assert.match(await page.inputValue("#lintBodyInput"), /2027\. 5\. 19\. \(수\)/);
  await page.evaluate(() => window.loadLinterSample(2));
  assert.equal(await page.$$eval("#lintIssuesContainer .lint-issue-card", (els) => els.length), 0, "모범 예문은 여전히 오류 0건");
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  assert.equal(await page.inputValue("#bTitle"), "2027학년도 1학기 현장체험학습 사전답사 실시 계획");
  assert.equal(await page.inputValue("#bDate"), "2027. 5. 19.(수) 14:00~17:00");
  assert.deepEqual(await page.$$eval("#icsYearSelect option", (o) => o.map((x) => `${x.value}${x.selected ? "*" : ""}`)), ["2027*", "2028"]);
  // 연수 실습 문서도 올해 학년도로 (금액·채점은 그대로)
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-1"));
  const lab1 = await page.textContent("#lab-sub-1");
  assert.match(lab1, /「2027\. 공생의 길 프로젝트 운영」/);
  assert.match(lab1, /2027년 공생의 길 프로젝트 운영/);
  assert.doesNotMatch(lab1, /2026/);
  await page.evaluate(() => window.fillLab1Answer());
  await page.evaluate(() => window.gradeLab1());
  assert.match(await page.textContent("#lab1FeedbackBox"), /완벽 통과/);
  await page.evaluate(() => window.switchMainTab("tab-lab", "lab-sub-2"));
  assert.match(await page.textContent("#lab-sub-2"), /2027년 현장체험학습 매뉴얼/);
  await page.evaluate(() => window.fillLab2Answer());
  assert.match(await page.inputValue("#lab2Body"), /2027\. 5\. 19\.\(수\)/);
  assert.match(await page.textContent("#lab2FeedbackBox"), /2027년 현장체험학습 매뉴얼/);
  assert.equal(await page.inputValue("#lab3Title"), "2027학년도 '초록 빛깔 생태 스케치' 운영 계획");
  // 금액 기준(2026)이 지난 학년도가 되면 경고가 세진다
  await page.evaluate(() => window.switchMainTab("tab-budget"));
  assert.equal(await page.getAttribute("#rateBasisBanner", "data-stale"), "yes");
  assert.match(await page.textContent("#rateBasisBanner"), /2026학년도 기준 금액입니다.*2027학년도/);
  assert.ok(await page.locator(".basis-tag-stale").count() >= 1);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("예문 연도 바꾸기는 두 번 거쳐도 결과가 같다", async () => {
  const { ctx, page, errors } = await app.openPage(KOREA, at("2027-03-02T09:00:00+09:00"));
  const out = await page.evaluate(() => {
    const W = window.EDU_DATA;
    const texts = [];
    const walk = (v) => (typeof v === "string" ? texts.push(v) : v && typeof v === "object" && Object.values(v).forEach(walk));
    walk(W.builderPresets); walk(W.linterSamples);
    texts.push("「2026. 공생의 길 프로젝트」 2026. 5. 20.(수) ~ 5. 22.(금), 2027. 1. 8.(금)");
    return texts.filter((t) => { const once = localizeExampleText(t); return localizeExampleText(once) !== once; }).map((t) => t.slice(0, 50));
  });
  assert.deepEqual(out, []);
  assert.equal(
    await page.evaluate(() => localizeExampleText("「2026. 공생의 길」 2026. 5. 20.(수) ~ 5. 22.(금), 2027. 1. 8.(금)")),
    "「2027. 공생의 길」 2027. 5. 19.(수) ~ 5. 21.(금), 2028. 1. 7.(금)"
  );
  assert.deepEqual(errors, []);
  await ctx.close();
});
