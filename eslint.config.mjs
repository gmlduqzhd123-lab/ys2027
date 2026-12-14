// 코드 검사(ESLint): `npm run lint` 또는 `npm test`(tests/lint.test.mjs)로 돈다.
// 앱 스크립트(js/)는 모듈이 아니라 차례로 불러오는 일반 스크립트라 맨 위 선언을 서로 함께 쓴다.
// 그래서 각 파일의 맨 위 함수·변수와 window.이름 = … 을 모아, 다른 파일에서는 전역으로 알려 준다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import js from "@eslint/js";
import globals from "globals";
import * as espree from "espree";

const root = path.dirname(fileURLToPath(import.meta.url));
const SHARED = ["js/data.js", "js/qr.js", ...fs.readdirSync(path.join(root, "js/app")).filter((f) => f.endsWith(".js")).map((f) => `js/app/${f}`), "js/app.js", "js/review.js"];

const own = {};
const windowProps = new Set();
for (const file of SHARED) {
  const src = fs.readFileSync(path.join(root, file), "utf8");
  const ast = espree.parse(src, { ecmaVersion: "latest", sourceType: "script" });
  own[file] = new Map(); // 이름 → "writable"(let·var) | "readonly"(const·function·class)
  for (const node of ast.body) {
    if ((node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") && node.id) own[file].set(node.id.name, "readonly");
    if (node.type === "VariableDeclaration") {
      node.declarations.forEach((d) => d.id.type === "Identifier" && own[file].set(d.id.name, node.kind === "const" ? "readonly" : "writable"));
    }
  }
  for (const m of src.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) windowProps.add(m[1]);
}

const sharedGlobalsFor = (file) => {
  const g = {};
  for (const name of windowProps) g[name] = "writable";
  for (const [other, names] of Object.entries(own)) if (other !== file) for (const [n, kind] of names) g[n] = kind;
  for (const n of own[file]?.keys() || []) delete g[n];
  return g;
};

const rules = {
  "no-unused-vars": ["error", { vars: "local", args: "none", caughtErrors: "none" }],
  "no-empty": ["error", { allowEmptyCatch: true }],
};

export default [
  { ignores: ["node_modules/**", "fonts/**", "icons/**"] },
  js.configs.recommended,
  ...SHARED.map((file) => ({
    files: [file],
    languageOptions: { sourceType: "script", globals: { ...globals.browser, ...sharedGlobalsFor(file) } },
    rules,
  })),
  { files: ["ys-install.js"], languageOptions: { sourceType: "script", globals: globals.browser }, rules },
  { files: ["sw.js"], languageOptions: { sourceType: "script", globals: globals.serviceworker }, rules },
  { files: ["scripts/**/*.mjs", "eslint.config.mjs"], languageOptions: { sourceType: "module", globals: globals.node }, rules },
  // 테스트의 page.evaluate(() => …) 안에서는 앱의 전역을 쓴다.
  { files: ["tests/**/*.mjs"], languageOptions: { sourceType: "module", globals: { ...globals.node, ...globals.browser, ...sharedGlobalsFor(null) } }, rules },
];
