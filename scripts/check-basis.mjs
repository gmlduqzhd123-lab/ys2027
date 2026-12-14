// 기준 연도 점검: 금액 기준(rateBasis.year)과 '연수 단골 주제' 기준 시점(policyTopics.asOf)이
// 지금(한국 시간) 학년도에 비해 낡았는지 본다. 매달 GitHub Actions(basis-check.yml)가 돌린다.
// 사용법: node scripts/check-basis.mjs [--now 2027-03-02]   → 낡은 것이 있으면 내용을 출력하고 종료 코드 2
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "js/data.js"), "utf8"), sandbox);
const D = sandbox.window.EDU_DATA;

const i = process.argv.indexOf("--now");
const now = i > 0 ? new Date(`${process.argv[i + 1]}T12:00:00+09:00`) : new Date();
// 한국 시간 기준 연·월
const kst = new Date(now.getTime() + 9 * 3600 * 1000);
const y = kst.getUTCFullYear();
const m = kst.getUTCMonth() + 1;
const schoolYear = m >= 3 ? y : y - 1;

const problems = [];
if (D.rateBasis.year < schoolYear) {
  problems.push(
    `- 금액·한도 기준이 **${D.rateBasis.year}학년도**입니다. 지금은 ${schoolYear}학년도입니다. ` +
      "올해 학교회계 예산편성 기본지침이 나왔으면 README의 '새 지침이 나오면: 체크리스트'대로 `js/data.js`를 고치세요."
  );
}
const asOf = /^(\d{4})\. (\d{1,2})\.$/.exec(D.policyTopics?.asOf || "");
if (asOf) {
  const months = (y - Number(asOf[1])) * 12 + (m - Number(asOf[2]));
  if (months >= 12) {
    problems.push(`- '연수 단골 주제'(policyTopics) 기준 시점이 **${D.policyTopics.asOf}**로 ${months}개월 지났습니다. 바뀐 법령·지침이 없는지 확인하고 \`asOf\`를 고치세요.`);
  }
}

if (problems.length) {
  console.log(`기준 연도 점검 (${y}. ${m}. 한국 시간 기준)\n\n${problems.join("\n")}\n\n이 이슈는 매달 자동 점검이 열었습니다. 고친 뒤 닫아 주세요.`);
  process.exit(2);
}
console.log(`기준 연도 이상 없음 (${schoolYear}학년도, 금액 기준 ${D.rateBasis.year}, 주제 기준 ${D.policyTopics?.asOf})`);
