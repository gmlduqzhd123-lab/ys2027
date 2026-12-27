// 검토용 인쇄본(review.html): 퀴즈·연수 단골 주제·보강 항목·금액 기준을 한 장으로 모아 인쇄한다.
// js/data.js와 js/app/core.js(escapeHtml·rateBasisRows 등)를 먼저 불러온다.
"use strict";

function renderReview() {
  const D = window.EDU_DATA;
  const esc = escapeHtml;
  const check = '<div class="check">□ 확인 &nbsp; □ 수정 필요</div>';
  const now = new Date();
  const stamp = `${now.getFullYear()}. ${now.getMonth() + 1}. ${now.getDate()}.`;
  document.getElementById("reviewMeta").textContent =
    `${stamp} 출력 · ${D.rateBasis.label}${rateBasisIsStale() ? " (올해 지침 확인 필요)" : ""} · 연수 단골 주제 ${D.policyTopics.asOf} 기준`;

  const quiz = D.quizQuestions
    .map(
      (q) => `<div class="item">
        <h3>${q.id}. <span class="tag">${esc(q.category)}</span>${esc(q.q)}</h3>
        <ol>${q.options.map((o, i) => `<li>${i === q.answer ? `<span class="ok">${esc(o)} ✔ 정답</span>` : esc(o)}</li>`).join("")}</ol>
        <div>해설: ${esc(q.explanation)}</div>
        <div class="src">근거: ${esc(q.source || "-")}</div>${check}
      </div>`
    )
    .join("");

  const topics = D.policyTopics.items
    .map(
      (t) => `<div class="item">
        <h3>${esc(t.title)}</h3>
        <ul>${t.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <div><strong>꼭 확인할 것:</strong> ${t.check.map(esc).join(" · ")}</div>
        <div class="src">근거: ${esc(t.sources)}</div>${check}
      </div>`
    )
    .join("");

  const tasks = D.departments
    .flatMap((d) => d.periods.flatMap((p) => p.tasks.filter((t) => t.extra).map((t) => ({ d, p, t }))))
    .map(({ d, p, t }) => `<tr><td>${esc(d.name)}</td><td>${esc(p.period)}</td><td><strong>${esc(t.title)}</strong><br>${esc(t.detail || "")}</td><td>□ 확인<br>□ 수정</td></tr>`)
    .join("");

  const costs = D.costFinderCases
    .filter((c) => c.extra)
    .map((c) => `<tr><td>${esc(c.target)}</td><td>${esc(c.category)}</td><td><strong>${esc(c.item)}</strong> (${esc(c.code)})<br>${esc(c.note)}</td><td>□ 확인<br>□ 수정</td></tr>`)
    .join("");

  const rates = rateBasisRows()
    .map((r) => `<tr><td>${esc(r.group)}</td><td>${esc(r.item)}</td><td><strong>${esc(r.value)}</strong></td><td>${esc(r.src)}</td></tr>`)
    .join("");

  const costSource = (D.costFinderCases.find((c) => c.extra) || {}).source || "";
  document.getElementById("reviewRoot").innerHTML = `
    <section id="r-quiz"><h2>1. 실전 퀴즈 (${D.quizQuestions.length}문항)</h2>${quiz}</section>
    <section id="r-topics"><h2>2. 연수 단골 주제 (${D.policyTopics.asOf} 기준)</h2>${topics}</section>
    <section id="r-tasks"><h2>3. 보직 한해살이 보강 업무 (강의안 외)</h2>
      <table><thead><tr><th>보직</th><th>시기</th><th>업무</th><th>검토</th></tr></thead><tbody>${tasks}</tbody></table></section>
    <section id="r-cost"><h2>4. 비목 찾기 보강 사례 (강의안 외)</h2>
      <p class="muted">근거: ${esc(costSource)}</p>
      <table><thead><tr><th>대상</th><th>사례</th><th>비목</th><th>검토</th></tr></thead><tbody>${costs}</tbody></table></section>
    <section id="r-rates"><h2>5. 금액 기준 (${esc(D.rateBasis.label)})</h2>
      <table><thead><tr><th>구분</th><th>항목</th><th>기준 금액</th><th>출처</th></tr></thead><tbody>${rates}</tbody></table></section>`;
  document.documentElement.dataset.reviewReady = "1";
}

function applyReviewSectionFilter() {
  const checks = [...document.querySelectorAll(".r-sec-chk")];
  let selectedCount = 0;
  checks.forEach((chk) => {
    const id = chk.dataset.section;
    const on = chk.checked;
    if (on) selectedCount++;
    const sec = document.getElementById(id);
    if (sec) sec.classList.toggle("r-hidden", !on);
    const tocLink = document.querySelector(`.toc a[href="#${id}"]`);
    if (tocLink) tocLink.classList.toggle("r-hidden", !on);
  });
  const status = document.getElementById("reviewFilterStatus");
  if (status) status.textContent = `${selectedCount} / ${checks.length}개 영역 선택`;
}

document.addEventListener("DOMContentLoaded", () => {
  renderReview();
  document.getElementById("printBtn").addEventListener("click", () => window.print());
  document.querySelectorAll(".r-sec-chk").forEach((chk) => {
    chk.addEventListener("change", applyReviewSectionFilter);
  });
  const selectAllBtn = document.getElementById("reviewSelectAllBtn");
  if (selectAllBtn) {
    selectAllBtn.addEventListener("click", () => {
      document.querySelectorAll(".r-sec-chk").forEach((chk) => { chk.checked = true; });
      applyReviewSectionFilter();
    });
  }
  const selectCoreBtn = document.getElementById("reviewSelectCoreBtn");
  if (selectCoreBtn) {
    selectCoreBtn.addEventListener("click", () => {
      document.querySelectorAll(".r-sec-chk").forEach((chk) => {
        chk.checked = chk.dataset.section !== "r-quiz";
      });
      applyReviewSectionFilter();
    });
  }
  applyReviewSectionFilter();
});
