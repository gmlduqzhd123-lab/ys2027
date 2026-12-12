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
