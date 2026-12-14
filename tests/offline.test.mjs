// 오프라인: 한 번 연 뒤에는 인터넷이 끊겨도 앱이 열리고 주요 화면이 동작한다(서비스 워커 저장본).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./helpers.mjs";

const app = useApp();

test("오프라인: 처음 방문 뒤 인터넷이 끊겨도 앱·글꼴·주요 탭이 열린다", async () => {
  // 이 테스트만 서비스 워커를 켠다(다른 테스트는 helpers에서 막음).
  const ctx = await app.browser.newContext({ viewport: { width: 1366, height: 850 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(app.BASE, { waitUntil: "load" });
  // 설치(저장)가 끝나고 이 화면을 맡을 때까지 기다린다.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true }));
    }
  });
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const c = await caches.open(keys.find((k) => k.startsWith("ys2027-")));
    return (await c.keys()).length;
  });
  assert.ok(cached >= 20, `저장된 파일 ${cached}개`);

  await ctx.setOffline(true);
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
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
  assert.deepEqual(errors, []);
  await ctx.close();
});
