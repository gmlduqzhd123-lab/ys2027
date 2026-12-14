// 코드 검사(ESLint)도 테스트로 돈다: 정의되지 않은 함수 이름 오타 등을 화면을 열기 전에 잡는다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { ROOT } from "./helpers.mjs";

const require = createRequire(import.meta.url);

test("코드 검사(ESLint): 오류 0건", async () => {
  const { ESLint } = require("eslint");
  const eslint = new ESLint({ cwd: ROOT });
  const results = await eslint.lintFiles(["."]);
  const problems = results.flatMap((r) => r.messages.map((m) => `${r.filePath.replace(ROOT, "")}:${m.line} ${m.ruleId} ${m.message}`));
  assert.deepEqual(problems, []);
});
