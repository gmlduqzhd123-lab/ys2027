// 앱 버전을 한 번에 올린다: sw.js의 VERSION과 index.html·review.html의 ?v= 를 함께 바꾼다.
// 사용법: node scripts/bump-version.mjs 3.2.0
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const next = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(next || "")) {
  console.error("사용법: node scripts/bump-version.mjs 3.2.0");
  process.exit(1);
}

const swPath = path.join(root, "sw.js");
const sw = fs.readFileSync(swPath, "utf8");
fs.writeFileSync(swPath, sw.replace(/const VERSION = "[^"]+";/, `const VERSION = "${next}";`));

const [major, minor] = next.split(".");
for (const name of ["index.html", "review.html"]) {
  const htmlPath = path.join(root, name);
  const html = fs.readFileSync(htmlPath, "utf8");
  fs.writeFileSync(
    htmlPath,
    html.replace(/\?v=\d+\.\d+\.\d+/g, `?v=${next}`).replace(/(연수 v)\d+\.\d+/, `$1${major}.${minor}`)
  );
}

console.log(`버전을 ${next}(으)로 올렸습니다. sw.js · index.html · review.html을 함께 커밋하세요.`);
