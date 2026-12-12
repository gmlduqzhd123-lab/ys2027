// 테스트 공용 도구: 앱 폴더를 그대로 내보내는 작은 웹 서버 + Chromium
import { before, after } from "node:test";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
export const { chromium, devices } = require("playwright");

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2"
};

// before/after를 등록하고, 테스트에서 쓸 browser·BASE를 담은 객체를 돌려준다.
export function useApp() {
  const env = { browser: null, BASE: "" };
  let server;

  before(async () => {
    server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const file = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    env.BASE = `http://127.0.0.1:${server.address().port}/index.html`;
    env.browser = await chromium.launch();
  });

  after(async () => {
    await env.browser?.close();
    await new Promise((r) => server.close(r));
  });

  // 서비스 워커는 테스트마다 캐시가 섞이지 않도록 막는다.
  // beforeGoto(page): 페이지를 열기 전에 할 일(예: 시계 고정)
  env.openPage = async (contextOptions = { viewport: { width: 1366, height: 850 } }, beforeGoto = null) => {
    const ctx = await env.browser.newContext({ ...contextOptions, serviceWorkers: "block" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
    page.on("dialog", (d) => d.accept());
    if (beforeGoto) await beforeGoto(page);
    await page.goto(env.BASE, { waitUntil: "load" });
    await page.waitForFunction(() => document.documentElement.dataset.appReady === "1");
    return { ctx, page, errors };
  };

  return env;
}
