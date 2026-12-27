// 금액 기준(js/data.js)과 퀴즈·FAQ·실습·기안문 예시 문구가 서로 맞는지 확인한다.
// 해마다 지침이 바뀌어 단가를 고쳤는데 다른 곳을 빠뜨리면 여기서 실패하고, 고칠 곳을 알려 준다.
// 실행: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "js/data.js"), "utf8"), sandbox);
const D = sandbox.window.EDU_DATA;
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const won = (n) => `${n.toLocaleString("en-US")}원`;
const man = (n) => `${n / 10000}만 원`;
const rate = (id) => D.instructorRates.find((r) => r.id === id);

test("기준 연도 표시가 rateBasis.year와 같다", () => {
  assert.ok(D.rateBasis.label.includes(String(D.rateBasis.year)), "rateBasis.label에 연도를 같이 고쳐 주세요");
  for (const key of ["instructor", "travel", "contract", "classOp", "promo"]) assert.ok(D.rateBasis.sources[key], `rateBasis.sources.${key} 없음`);
});

test("강사 단가표의 설명(note)이 단가와 같다", () => {
  const num = (m) => (m ? Number(m[1].replace(/,/g, "")) : null);
  for (const r of D.instructorRates) {
    const first = num(r.note.match(/첫 1시간 ([\d,]+)원/)) ?? num(r.note.match(/시간당 정액 ([\d,]+)원/));
    const extra = num(r.note.match(/초과 시간당 ([\d,]+)원/));
    if (first !== null) assert.equal(first, r.baseRate, `${r.name}: note의 첫 1시간 금액`);
    if (extra !== null) assert.equal(extra, r.extraRate, `${r.name}: note의 초과 시간당 금액`);
  }
});

test("회계 FAQ Q17의 강사수당 단가가 단가표와 같다", () => {
  const q17 = D.accountingFaqs.find((f) => f.q.startsWith("Q17."));
  assert.ok(q17, "FAQ Q17 없음");
  for (const id of ["special1", "special2", "general1", "general2"]) {
    const r = rate(id);
    const name = r.name.replace(/\s*\(.*\)$/, "");
    assert.ok(q17.a.includes(`**${name}**: 기본 ${man(r.baseRate)} / 초과 ${man(r.extraRate)}`), `FAQ Q17의 ${name} 단가를 ${man(r.baseRate)} / ${man(r.extraRate)}로 고쳐 주세요`);
  }
  assert.ok(q17.a.includes(`실기 ${man(rate("assist_prac").baseRate)} / 전산 ${man(rate("assist_it").baseRate)}`), "FAQ Q17의 보조강사 단가");
});

test("실습 1 정답 · 퀴즈 8번 · 기안문 예시 · 비목 마법사의 강사수당이 단가표 계산과 같다", () => {
  const lab = D.labs.lab1;
  const r = rate(lab.instructor.rateId);
  const perVisit = r.baseRate + r.extraRate * (lab.instructor.hoursPerDay - 1);
  const amount = perVisit * lab.instructor.people * lab.instructor.visits;
  const snackLimit = Math.round(lab.total * lab.snackMaxRatio);

  assert.ok(lab.snackAnswer < snackLimit, "labs.lab1.snackAnswer는 간식비 상한보다 작아야 함");
  assert.ok(lab.total - lab.snackAnswer - amount > 0, "교육 자료 구입비가 0원 이하가 됨 (labs.lab1.total 확인)");
  assert.ok(html.includes(`교부금액: <strong>${won(lab.total)}</strong>`), "index.html 실습 1 조건의 교부금액");
  assert.ok(html.includes(`(${won(snackLimit)} 미만)`), "index.html 실습 1 조건의 간식비 상한");

  const quiz = D.quizQuestions.find((q) => q.id === 8);
  assert.equal(quiz.options[quiz.answer], won(amount), "퀴즈 8번 정답 보기");
  assert.ok(quiz.explanation.includes(won(r.baseRate)) && quiz.explanation.includes(won(r.extraRate)) && quiz.explanation.includes(`= ${won(amount)}`), "퀴즈 8번 해설의 금액");

  const preset = JSON.stringify(D.builderPresets);
  assert.ok(preset.includes(`금${won(amount)}`) && preset.includes(`[${won(perVisit)}×1명×3회]`), "기안문 빌더 예시(builderPresets)의 강사수당");
  const wizard = JSON.stringify(D.costWizardTree);
  assert.ok(wizard.includes(`일반강사Ⅱ 기본 ${r.baseRate / 10000}만+초과 ${r.extraRate / 10000}만`), "비목 마법사(costWizardTree)의 일반강사Ⅱ 안내");
});

test("퀴즈: 문항마다 근거가 있고, 정답 위치가 고르며, 금액 문제는 기준표와 같다", () => {
  const Q = D.quizQuestions;
  assert.equal(new Set(Q.map((q) => q.id)).size, Q.length, "문항 번호 중복 없음");
  for (const q of Q) {
    assert.ok(q.source && q.source.length > 3, `${q.id}번 근거 없음`);
    assert.equal(q.options.length, 4, `${q.id}번 보기 4개`);
    assert.ok(q.answer >= 0 && q.answer < 4, `${q.id}번 정답 번호`);
    assert.equal(new Set(q.options).size, 4, `${q.id}번 보기 중복`);
  }
  const counts = [0, 1, 2, 3].map((i) => Q.filter((q) => q.answer === i).length);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= Math.ceil(Q.length / 8), `정답 위치 쏠림: ${counts}`);

  const L = D.limits;
  const T = D.travelRules;
  const answerOf = (id) => { const q = Q.find((x) => x.id === id); return q.options[q.answer]; };
  assert.equal(answerOf(38), won(L.classOpPerClass + L.classOpPerStudent * 25), "38번 학급운영비");
  assert.match(answerOf(39), new RegExp(`축·조의금 ${L.condolenceCash / 10000}만 원, 화환·조화 ${L.condolenceWreath / 10000}만 원`), "39번 경조사비");
  assert.equal(answerOf(43), won(T.inRegionOver4h - T.inRegionOfficialCarDeduct), "43번 관내 여비");
  assert.ok(L.contractOneQuoteRecommendTwoOver < 15000000 && 15000000 <= L.contractOneQuote, "45번 수의계약 구간");
});

test("기안 예시·린터 예문의 날짜 요일이 달력과 맞다 (2026 기준 원문)", () => {
  const W = "일월화수목금토";
  const texts = [];
  const walk = (v) => (typeof v === "string" ? texts.push(v) : v && typeof v === "object" && Object.values(v).forEach(walk));
  walk(D.builderPresets);
  walk(D.linterSamples);
  let checked = 0;
  for (const t of texts) {
    for (const m of t.matchAll(/(20\d\d)\.\s?(\d{1,2})\.\s?(\d{1,2})\.\s?\((.)\)/g)) {
      const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      assert.equal(W[d.getUTCDay()], m[4], `${m[0]}의 요일`);
      checked++;
    }
  }
  assert.ok(checked >= 15, `확인한 날짜 ${checked}개`);
  assert.equal(Object.keys(D.builderPresets).length, 9);
  assert.equal(D.linterSamples.length, 7);
  for (const s of D.linterSamples) assert.ok(!s.mode || ["internal", "external"].includes(s.mode), s.name);
  for (const k of Object.keys(D.builderPresets)) assert.match(html, new RegExp(`<option value="${k}">`), `${k} 프리셋 옵션`);
});

test("근거 줄: 화면의 data-basis 자리마다 근거가 있고, 콘텐츠 묶음마다 출처가 정해져 있다", () => {
  const keys = [...html.matchAll(/data-basis="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 4, `근거 자리 ${keys.length}곳`);
  for (const k of keys) assert.ok((D.rateBasis.sources[k] || "").length > 5, `${k} 근거 없음`);
  for (const k of ["instructor", "travel", "contract", "classOp", "promo", "faq", "costFinder", "costCompare", "roleTasks"]) {
    assert.ok(D.rateBasis.sources[k], `${k} 출처`);
  }
  // FAQ는 번호(Q01~, [부록…])로 근거를 만든다
  for (const f of D.accountingFaqs) assert.match(f.q, /^(Q\d+\.|\[[^\]]+\])/, f.q);
});

test("보직 한해살이: 모든 업무에 달(月)이 있고, 강의안 외 업무는 '보강'(extra)으로 표시된다", () => {
  const tasks = D.departments.flatMap((d) => d.periods.flatMap((p) => p.tasks.map((t) => ({ ...t, dept: d.id }))));
  assert.equal(new Set(tasks.map((t) => t.id)).size, tasks.length, "업무 번호 중복");
  for (const t of tasks) {
    const m = D.taskMonthsMap[t.id];
    assert.ok(Array.isArray(m) && m.length && m.every((x) => x >= 1 && x <= 12), `${t.id} 달`);
  }
  assert.deepEqual(Object.keys(D.taskMonthsMap).filter((k) => !tasks.some((t) => t.id === k)), [], "없는 업무의 달");
  assert.ok(tasks.filter((t) => t.dept === "dept-grade").every((t) => t.extra), "학년부장은 모두 보강");
  for (const dept of D.departments) assert.ok(dept.periods.flatMap((p) => p.tasks).length >= 8, `${dept.name} 업무 수`);
});

test("비목 찾기: 사례마다 세목 코드가 체계표와 맞고, 보강 사례는 근거가 있다", () => {
  const codes = { 교육운영비: "B10-02", 학습준비물: "B10-02", 학생복지비: "B10-02", 운영수당: "B10-01", 일반수용비: "B10-01", 여비: "B10-01", 교직원복지비: "B10-01", 기타공공요금: "B10-01", 비품구입비: "C20-01", 도서구입비: "C20-01", 기타자산취득비: "C40-01" };
  assert.equal(new Set(D.costFinderCases.map((c) => c.id)).size, D.costFinderCases.length);
  for (const c of D.costFinderCases) {
    const name = c.item.split(" ")[0];
    if (codes[name]) assert.equal(c.code, codes[name], `${c.id} ${c.item}`);
    if (c.extra) assert.ok(c.source && c.source.includes("과목해설"), `${c.id} 근거`);
  }
  assert.ok(D.costFinderCases.length >= 26);
});

test("연수 단골 주제: 주제마다 요점·확인할 것·근거·기준 시점이 있다", () => {
  const P = D.policyTopics;
  assert.match(P.asOf, /^20\d\d\. \d{1,2}\.$/);
  assert.ok(P.items.length >= 6);
  for (const t of P.items) {
    assert.ok(t.points.length >= 2 && t.check.length >= 2, t.title);
    assert.ok(t.sources.length > 10, `${t.title} 근거`);
  }
});

test("기준 연도 점검 스크립트: 2027. 3.이 되면 2026 금액 기준을 낡았다고 알린다", async () => {
  const { spawnSync } = await import("node:child_process");
  const run = (now) => spawnSync(process.execPath, ["scripts/check-basis.mjs", "--now", now], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
  const year = D.rateBasis.year;
  assert.doesNotMatch(run(`${year + 1}-02-28`).stdout, /금액·한도 기준이/, "2월까지는 아직 같은 학년도");
  const late = run(`${year + 1}-03-02`);
  assert.equal(late.status, 2);
  assert.match(late.stdout, new RegExp(`${year}학년도`));
});
