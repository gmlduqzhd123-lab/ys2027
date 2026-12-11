// 행정실·에듀파인·캘린더에 실제로 내는 파일 테스트 (CSV · 정산서 인쇄 · .ics · 복사)
// 실행: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { useApp } from "./helpers.mjs";

const app = useApp();

// 다운로드를 기다렸다가 내용을 문자열로 돌려준다.
async function grabDownload(page, action) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.evaluate(action)]);
  return fs.readFileSync(await download.path(), "utf8");
}

// 큰따옴표로 감싼 CSV 한 줄을 칸으로 나눈다.
function parseCsvLine(line) {
  const cells = [];
  const re = /"((?:[^"]|"")*)"(?:,|$)/g;
  let m;
  while ((m = re.exec(line))) cells.push(m[1].replace(/""/g, '"'));
  return cells;
}

test("품의 CSV: 엑셀용 BOM·머리글이 있고, 금액 합계가 화면과 같으며, 수식은 실행되지 않는다", async () => {
  const { ctx, page, errors } = await app.openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-calc"));
  await page.evaluate(() => {
    const first = appState.pumuiItems[0];
    window.updatePumuiCell(first.id, "name", '=HYPERLINK("http://x","클릭")');
    window.updatePumuiCell(first.id, "spec", 'A4, "고급"');
  });
  const csv = await grabDownload(page, () => window.exportPumuiCsv());
  assert.equal(csv.charCodeAt(0), 0xfeff, "UTF-8 BOM으로 시작해야 엑셀에서 한글이 안 깨짐");
  const lines = csv.slice(1).split("\r\n");
  assert.deepEqual(parseCsvLine(lines[0]), ["품명", "규격", "단위", "수량", "예상단가", "예상금액"]);
  const rows = lines.slice(1).map(parseCsvLine);
  assert.ok(rows.length >= 1);
  assert.ok(rows[0][0].startsWith("'="), "=로 시작하는 품명 앞에 ' 가 붙어야 함");
  assert.equal(rows[0][1], 'A4, "고급"', "쉼표·따옴표가 한 칸 안에 그대로 남아야 함");
  for (const r of rows) assert.equal(Number(r[3]) * Number(r[4]), Number(r[5]), "수량×단가 = 금액");
  const total = rows.reduce((a, r) => a + Number(r[5]), 0);
  const shown = (await page.textContent("#pumuiCsvTotalDisplay")).replace(/[^\d]/g, "");
  assert.equal(String(total), shown, "CSV 합계 = 화면 총액");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("개산급 정산 CSV와 공식 정산서 인쇄: 합계·잔액·한글 금액이 맞고 인쇄 때는 정산서만 보인다", async () => {
  const { ctx, page, errors } = await app.openPage();
  await page.evaluate(() => window.switchMainTab("tab-budget", "budget-sub-guide"));
  await page.fill("#settleReceived", "640000");
  await page.dispatchEvent("#settleReceived", "input");
  await page.evaluate(() => {
    appState.settlement.rows = [];
    appState.settlement.className = "3학년 2/반";
    window.addSettlementRow();
    window.addSettlementRow();
    const [a, b] = appState.settlement.rows;
    b.id = a.id + 1;
    window.updateSettlementCell(a.id, "vendor", "문구점");
    window.updateSettlementCell(a.id, "desc", "학급 게시판 꾸미기, 색지");
    window.updateSettlementCell(a.id, "amount", "123400");
    window.updateSettlementCell(b.id, "vendor", "+마트");
    window.updateSettlementCell(b.id, "amount", "56600");
  });

  const csv = await grabDownload(page, () => window.exportSettlementCsv());
  assert.equal(csv.charCodeAt(0), 0xfeff);
  const rows = csv.slice(1).split("\r\n").map(parseCsvLine);
  assert.deepEqual(rows[0], ["사용일자", "사용업체명", "증빙구분", "사용내역", "사용금액"]);
  assert.equal(rows.length, 3);
  assert.equal(rows[1][3], "학급 게시판 꾸미기, 색지");
  assert.equal(rows[2][1], "'+마트", "+로 시작하는 업체명은 수식이 되지 않게 ' 를 붙임");
  assert.equal(Number(rows[1][4]) + Number(rows[2][4]), 180000);

  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await page.evaluate(() => window.printSettlementOfficial());
  await page.waitForFunction(() => window.__printed === 1);
  const sheet = await page.textContent("#settlementOfficialPrint");
  assert.match(sheet, /수령액\(A\):\s*금640,000원 \(금육십사만원\)/);
  assert.match(sheet, /집행액\(B\):\s*금180,000원 \(금일십팔만원\)/);
  assert.match(sheet, /잔 액\(A-B\):\s*금460,000원/);
  assert.match(sheet, /합 계\s*180,000/);
  await page.emulateMedia({ media: "print" });
  assert.ok(await page.isVisible("#settlementOfficialPrint"), "인쇄 때 정산서가 보여야 함");
  assert.ok(!(await page.isVisible(".app-header")), "인쇄 때 머리글은 숨김");
  assert.ok(!(await page.isVisible("#settlementTableBody")), "인쇄 때 입력 표는 숨김");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("보직 캘린더(.ics): 표준 형식(75바이트 줄 접기·쉼표 이스케이프·DTSTAMP)을 지킨다", async () => {
  const { ctx, page, errors } = await app.openPage();
  await page.evaluate(() => window.switchMainTab("tab-role", "role-sub-dept"));
  await page.evaluate(() => {
    appState.checkedTasks = {};
    appState.customTasks.push({ id: "custom-1", deptId: appState.selectedDepts[0], month: 4, title: "체험학습 답사; 버스, 보험 확인\n사전 안전교육", detail: "긴 설명 ".repeat(30) });
  });
  const ics = await grabDownload(page, () => window.exportRoleIcs());
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
  const physical = ics.split("\r\n").slice(0, -1);
  for (const line of physical) assert.ok(Buffer.byteLength(line, "utf8") <= 75, `75바이트 초과: ${line}`);
  assert.ok(!/\n(?<!\r\n)/.test(ics.replace(/\r\n/g, "")), "줄바꿈은 모두 CRLF");
  const unfolded = ics.replace(/\r\n /g, "").split("\r\n");
  const begins = unfolded.filter((l) => l === "BEGIN:VEVENT").length;
  assert.ok(begins >= 2);
  assert.equal(unfolded.filter((l) => l === "END:VEVENT").length, begins);
  assert.equal(unfolded.filter((l) => /^DTSTAMP:\d{8}T\d{6}Z$/.test(l)).length, begins);
  assert.equal(unfolded.filter((l) => /^DTSTART;VALUE=DATE:\d{8}$/.test(l)).length, begins);
  assert.ok(unfolded.includes("SUMMARY:[" + (await page.evaluate(() => window.EDU_DATA.departments.find((d) => d.id === appState.selectedDepts[0]).name.split(" ")[0])) + "·추가] 체험학습 답사\\; 버스\\, 보험 확인\\n사전 안전교육"));
  const uids = unfolded.filter((l) => l.startsWith("UID:"));
  assert.equal(new Set(uids).size, uids.length, "UID가 겹치지 않아야 함");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("복사 버튼: 금액 한글 병기·교정 기안문·빌더 기안문이 올바른 글자로 복사된다", async () => {
  const { ctx, page, errors } = await app.openPage();
  await page.evaluate(() => {
    window.__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (t) => { window.__copied.push(t); return Promise.resolve(); } }
    });
  });
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-linter"));
  await page.fill("#korAmountInput", "1234500");
  await page.dispatchEvent("#korAmountInput", "input");
  await page.evaluate(() => window.copyKorAmount());
  await page.fill("#lintTitleInput", "현장체험학습 운영 계획");
  await page.fill("#lintBodyInput", "1. 관련: 교무-123");
  await page.evaluate(() => window.copyCorrectedDoc());
  await page.evaluate(() => window.switchMainTab("tab-doc", "doc-sub-builder"));
  await page.fill("#bTitle", "2027학년도 봄 현장체험학습 계획");
  await page.dispatchEvent("#bTitle", "input");
  await page.evaluate(() => window.copyBuilderOutput());
  const copied = await page.evaluate(() => window.__copied);
  assert.equal(copied[0], "금1,234,500원(금일백이십삼만사천오백원)");
  assert.equal(copied[1], "제목: 현장체험학습 운영 계획\n\n1. 관련: 교무-123");
  assert.match(copied[2], /^제목: 2027학년도 봄 현장체험학습 계획\n\n/);
  assert.doesNotMatch(copied[2], /undefined|null|\[object/);
  assert.match(await page.textContent("#toastContainer"), /복사/);
  assert.deepEqual(errors, []);
  await ctx.close();
});
