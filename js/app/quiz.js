// 교직실무 포털 · 퀴즈(집중·발표 모드) · 학교회계 FAQ · 이수 리포트
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 8. MODULE 6: 퀴즈 & FAQ
  // ==========================================
  function initQuizAndFaqModule() {
    document.getElementById("quizTotalCount").textContent = String(window.EDU_DATA.quizQuestions.length);
    document.getElementById("quizCategoryFilter").addEventListener("change", () => { quizFocusIndex = 0; renderQuiz(); });
    renderQuiz();
    document.getElementById("faqCatFilter").addEventListener("change", () => renderFaqList());
    document.getElementById("faqSearchInput").addEventListener("input", () => renderFaqList());
    renderFaqList();
  }

  function mapQuizDomain(cat) {
    if (cat.includes("공문서") || cat.includes("공공언어") || cat.includes("계획서")) return "공문서";
    if (cat.includes("회계") || cat.includes("품의") || cat.includes("학급운영비") || cat.includes("업무추진비")) return "회계";
    return "보직";
  }

  function updateQuizModeButtons() {
    const modes = [
      ["quizModeFocusBtn", "focus", "btn-secondary"],
      ["quizModeUnansweredBtn", "unanswered", "btn-secondary"],
      ["quizModeRandomBtn", "random", "btn-secondary"],
      ["quizModeAllBtn", "all", "btn-secondary"],
      ["quizModeWrongBtn", "wrong", "btn-danger"]
    ];
    modes.forEach(([id, key, idleCls]) => {
      const btn = document.getElementById(id);
      if (btn) btn.className = `btn btn-sm ${quizMode === key ? "btn-primary" : idleCls}`;
    });
  }

  window.setQuizMode = function (mode) {
    quizMode = mode;
    quizFocusIndex = 0;
    if (mode === "unanswered") {
      quizRandomIds = window.EDU_DATA.quizQuestions.filter((q) => appState.quizAnswers[q.id] === undefined).map((q) => q.id);
    } else if (mode !== "random") {
      quizRandomIds = null;
    }
    updateQuizModeButtons();
    renderQuiz();
  };

  window.startRandomQuiz = function (count = 10) {
    const questions = window.EDU_DATA.quizQuestions;
    const filter = document.getElementById("quizCategoryFilter")?.value || "ALL";
    const pool = questions.filter((q) => filter === "ALL" || mapQuizDomain(q.category) === filter);
    const shuffle = (arr) => {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };
    const priority = shuffle(pool.filter((q) => appState.quizAnswers[q.id] === undefined || appState.quizAnswers[q.id] !== q.answer));
    const rest = shuffle(pool.filter((q) => appState.quizAnswers[q.id] === q.answer));
    quizRandomIds = [...priority, ...rest].slice(0, Math.min(count, pool.length)).map((q) => q.id);
    quizMode = "random";
    quizFocusIndex = 0;
    updateQuizModeButtons();
    renderQuiz();
    window.showToast(`실전 랜덤 ${quizRandomIds.length}문항 테스트를 시작합니다.`);
  };

  window.moveQuizFocus = function (delta) { quizFocusIndex += delta; renderQuiz(); };
  window.jumpQuizFocus = function (idx) { quizFocusIndex = Number(idx) || 0; renderQuiz(); };
  window.retrySingleQuiz = function (qId) { delete appState.quizAnswers[qId]; saveState(); renderQuiz(); };

  window.toggleQuizPresenterMode = function () {
    quizPresenterMode = !quizPresenterMode;
    quizRevealedMap = {};
    const btn = document.getElementById("quizPresenterToggleBtn");
    if (btn) {
      btn.textContent = `정답 가리기: ${quizPresenterMode ? "ON" : "OFF"}`;
      btn.className = `btn btn-sm ${quizPresenterMode ? "btn-primary" : "btn-secondary"}`;
    }
    renderQuiz();
    window.showToast(quizPresenterMode ? "토론용 정답 가리기 모드를 켰습니다. [정답·해설 공개]로 확인하세요." : "일반 학습 모드로 전환되었습니다.");
  };

  window.togglePresenterReveal = function (qId) {
    quizRevealedMap[qId] = !quizRevealedMap[qId];
    renderQuiz();
  };

  function isSingleCardQuizMode() {
    return quizMode === "focus" || quizMode === "unanswered" || quizMode === "random";
  }

  function getFilteredQuizList() {
    const questions = window.EDU_DATA.quizQuestions;
    const filter = document.getElementById("quizCategoryFilter")?.value || "ALL";
    if ((quizMode === "random" || quizMode === "unanswered") && Array.isArray(quizRandomIds)) {
      const byId = new Map(questions.map((q) => [q.id, q]));
      return quizRandomIds.map((id) => byId.get(id)).filter((q) => q && (filter === "ALL" || mapQuizDomain(q.category) === filter));
    }
    let list = questions.filter((q) => filter === "ALL" || mapQuizDomain(q.category) === filter);
    if (quizMode === "wrong") list = list.filter((q) => appState.quizAnswers[q.id] !== undefined && appState.quizAnswers[q.id] !== q.answer);
    return list;
  }

  function handleQuizKeyboardShortcuts(e) {
    const tag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (document.querySelector(".modal-backdrop.open")) return;
    const quizTab = document.getElementById("tab-quiz");
    const quizSub = document.getElementById("quiz-sub-play");
    if (!quizTab?.classList.contains("active") || !quizSub?.classList.contains("active")) return;
    if (!isSingleCardQuizMode()) return;

    const list = getFilteredQuizList();
    if (list.length === 0) return;
    const q = list[Math.max(0, Math.min(quizFocusIndex, list.length - 1))];
    if (!q) return;

    if (e.key === "ArrowRight") {
      if (quizFocusIndex < list.length - 1) {
        e.preventDefault();
        window.moveQuizFocus(1);
      }
    } else if (e.key === "ArrowLeft") {
      if (quizFocusIndex > 0) {
        e.preventDefault();
        window.moveQuizFocus(-1);
      }
    } else if (["1", "2", "3", "4"].includes(e.key) && !quizPresenterMode) {
      const optIdx = parseInt(e.key, 10) - 1;
      if (appState.quizAnswers[q.id] === undefined && q.options[optIdx] !== undefined) {
        e.preventDefault();
        window.answerQuiz(q.id, optIdx);
      }
    } else if (e.key === " " && quizPresenterMode) {
      e.preventDefault();
      window.togglePresenterReveal(q.id);
    }
  }

  function renderQuiz() {
    const questions = window.EDU_DATA.quizQuestions;
    let totalCorrect = 0;
    let totalWrong = 0;
    let totalUnanswered = 0;
    const domainStats = {
      공문서: { label: "공문서 · 공공언어", total: 0, correct: 0 },
      회계: { label: "학교회계 · 비목 · 품의", total: 0, correct: 0 },
      보직: { label: "보직교사 · 협업 · AI", total: 0, correct: 0 }
    };

    questions.forEach((q) => {
      const dom = mapQuizDomain(q.category);
      domainStats[dom].total++;
      const ans = appState.quizAnswers[q.id];
      if (ans !== undefined) {
        if (ans === q.answer) { totalCorrect++; domainStats[dom].correct++; }
        else totalWrong++;
      } else {
        totalUnanswered++;
      }
    });

    document.getElementById("quizScoreBadge").textContent = quizPresenterMode ? "정답 가리기 진행 중" : `점수: ${totalCorrect} / ${questions.length} (${Math.round((totalCorrect / questions.length) * 100)}점)`;
    document.getElementById("quizWrongCount").textContent = String(totalWrong);
    const unansEl = document.getElementById("quizUnansweredCount");
    if (unansEl) unansEl.textContent = String(totalUnanswered);

    document.getElementById("quizAnalyticsBar").innerHTML = Object.values(domainStats)
      .map((s) => {
        const pct = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
        return `<div class="surface-box"><div class="row-between text-xs mb-1"><strong>${escapeHtml(s.label)}</strong><span>${s.correct}/${s.total} (${pct}%)</span></div><div class="progress-track"><div class="progress-fill ${pct >= 80 ? "success" : ""}" style="width:${pct}%;"></div></div></div>`;
      })
      .join("");

    const list = getFilteredQuizList();

    const container = document.getElementById("quizListContainer");
    if (list.length === 0) {
      const emptyMsg =
        quizMode === "wrong"
          ? "현재 기록된 오답이 없습니다! 훌륭합니다."
          : quizMode === "unanswered"
            ? "모든 문항에 응시 완료했습니다! 오답만 보거나 10문항 랜덤 복습을 진행해 보세요."
            : "해당 영역에 문항이 없습니다.";
      container.innerHTML = `<div class="callout callout-success text-center" style="padding:1.75rem;">${emptyMsg}</div>`;
      return;
    }

    const presenterBannerHtml = quizPresenterMode
      ? `<div class="presenter-banner"><span><strong>토론 · 정답 가리기 모드 작동 중</strong> — 선택지 클릭이 잠기며 정답이 가려집니다. 연수생과 토론 후 <strong>[정답·해설 공개]</strong>(또는 <code>Space</code>)를 눌러 확인하세요.</span><button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "toggleQuizPresenterMode")}>정답 가리기 종료</button></div>`
      : "";

    const renderCard = (q, displayIndex, totalLen) => {
      if (quizPresenterMode) {
        const revealed = Boolean(quizRevealedMap[q.id]);
        return `
          <div class="surface-box">
            <div class="row-between mb-1">
              <span class="badge badge-purple">토론 문항 ${q.id} (${displayIndex + 1}/${totalLen}) · ${escapeHtml(q.category)}</span>
              <button type="button" class="btn btn-sm ${revealed ? "btn-secondary" : "btn-primary"}" ${bindAction("click", "togglePresenterReveal", q.id)}>${revealed ? "정답 숨기기" : "정답 · 해설 공개"}</button>
            </div>
            <div class="fw-700" style="font-size:1.02rem; margin-bottom:0.85rem;">${escapeHtml(q.q)}</div>
            <div>${q.options
              .map((opt, oIdx) => {
                const cls = revealed && oIdx === q.answer ? "quiz-option correct" : "quiz-option";
                return `<button type="button" class="${cls}" disabled><span class="badge badge-gray">${oIdx + 1}</span><span>${escapeHtml(opt)}</span></button>`;
              })
              .join("")}</div>
            ${revealed ? `<div class="callout callout-info mt-1 text-sm"><strong>정답 (${q.answer + 1}번) 해설:</strong> ${escapeHtml(q.explanation)}${q.source ? `<div class="quiz-source">근거: ${escapeHtml(q.source)} ${reportIssueButton(`퀴즈 ${q.id}번`)}</div>` : ""}</div>` : ""}
          </div>
        `;
      }

      const userAns = appState.quizAnswers[q.id];
      const answered = userAns !== undefined;
      return `
        <div class="surface-box">
          <div class="row-between mb-1">
            <span class="badge badge-blue">문제 ${q.id} (${displayIndex + 1}/${totalLen}) · ${escapeHtml(q.category)}</span>
            <div class="row-wrap">${answered ? `<span class="badge ${userAns === q.answer ? "badge-green" : "badge-red"}">${userAns === q.answer ? "정답" : "오답"}</span>${userAns !== q.answer ? `<button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "retrySingleQuiz", q.id)}>다시 풀기</button>` : ""}` : `<span class="badge badge-gray">미응시</span>`}</div>
          </div>
          <div class="fw-700" style="font-size:0.97rem; margin-bottom:0.85rem;">${escapeHtml(q.q)}</div>
          <div>${q.options.map((opt, oIdx) => {
            let cls = "quiz-option";
            if (answered) { if (oIdx === q.answer) cls += " correct"; else if (oIdx === userAns) cls += " wrong"; }
            return `<button type="button" class="${cls}" ${answered ? "disabled" : ""} ${bindAction("click", "answerQuiz", q.id, oIdx)}><span class="badge badge-gray">${oIdx + 1}</span><span>${escapeHtml(opt)}</span></button>`;
          }).join("")}</div>
          ${answered ? `<div class="callout callout-info mt-1 text-sm"><strong>해설:</strong> ${escapeHtml(q.explanation)}${q.source ? `<div class="quiz-source">근거: ${escapeHtml(q.source)} ${reportIssueButton(`퀴즈 ${q.id}번`)}</div>` : ""}</div>` : ""}
        </div>
      `;
    };

    if (isSingleCardQuizMode()) {
      if (quizFocusIndex < 0) quizFocusIndex = 0;
      if (quizFocusIndex >= list.length) quizFocusIndex = list.length - 1;
      const q = list[quizFocusIndex];
      const progressPct = Math.round(((quizFocusIndex + 1) / list.length) * 100);
      const modeTitle = quizMode === "random" ? "10문항 랜덤 테스트" : quizMode === "unanswered" ? "미응시 집중 학습" : "집중 학습 진행도";
      const paletteHtml = `
        <details class="quiz-nav-details"${list.length <= 15 ? " open" : ""}>
          <summary><span>문항 바로가기 팔레트 (${list.length}문항) ▾</span><span class="text-xs text-muted">초록: 정답 · 빨강: 오답 · 회색: 미응시</span></summary>
          <div class="quiz-nav-grid">
            ${list
              .map((item, i) => {
                const a = appState.quizAnswers[item.id];
                const stateCls = a === undefined ? "" : a === item.answer ? "correct" : "wrong";
                const curCls = i === quizFocusIndex ? "current" : "";
                return `<button type="button" class="quiz-nav-dot ${stateCls} ${curCls}" aria-label="${item.id}번 문항으로 이동" ${bindAction("click", "jumpQuizFocus", i)}>${item.id}</button>`;
              })
              .join("")}
          </div>
        </details>
      `;
      const randomRefresh = quizMode === "random" ? `<button type="button" class="btn btn-sm btn-outline" ${bindAction("click", "startRandomQuiz", 10)}>새 10문항 뽑기</button>` : "";
      container.innerHTML = `${presenterBannerHtml}${paletteHtml}<div class="mb-1"><div class="row-between text-xs text-muted mb-1"><span>${modeTitle} (키보드 1~4 선택 · ←/→ 이동)</span><span>${quizFocusIndex + 1} / ${list.length} 문항</span></div><div class="progress-track"><div class="progress-fill" style="width:${progressPct}%;"></div></div></div>${renderCard(q, quizFocusIndex, list.length)}<div class="row-between mt-2"><button type="button" class="btn btn-secondary" ${quizFocusIndex === 0 ? "disabled" : ""} ${bindAction("click", "moveQuizFocus", -1)}>← 이전 문제</button>${randomRefresh}<button type="button" class="btn btn-primary" ${quizFocusIndex === list.length - 1 ? "disabled" : ""} ${bindAction("click", "moveQuizFocus", 1)}>다음 문제 →</button></div>`;
    } else {
      const wrongBarHtml =
        quizMode === "wrong" && list.length > 0
          ? `<div class="wrong-notes-bar"><span class="text-sm fw-700">오답 노트 ${list.length}문항 — 복습용으로 복사하거나 A4로 인쇄할 수 있습니다.</span><div class="row-wrap"><button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "copyWrongQuizNotes")}>오답 노트 복사</button><button type="button" class="btn btn-sm btn-outline" ${bindAction("click", "printWrongQuizNotes")}>오답 노트 A4 인쇄</button></div></div>`
          : "";
      container.innerHTML = `${presenterBannerHtml}${wrongBarHtml}<div class="stack-md">${list.map((q, i) => renderCard(q, i, list.length)).join("")}</div>`;
    }
  }

  function getWrongQuizItems() {
    const filter = document.getElementById("quizCategoryFilter")?.value || "ALL";
    const allWrong = window.EDU_DATA.quizQuestions.filter((q) => appState.quizAnswers[q.id] !== undefined && appState.quizAnswers[q.id] !== q.answer);
    if (filter === "ALL") return allWrong;
    const scoped = allWrong.filter((q) => mapQuizDomain(q.category) === filter);
    return scoped.length > 0 ? scoped : allWrong;
  }

  window.copyWrongQuizNotes = function () {
    const wrongs = getWrongQuizItems();
    if (wrongs.length === 0) {
      window.showToast("기록된 오답이 없습니다. 문제를 푼 뒤 이용해 주세요.");
      return;
    }
    const lines = [
      `[2027 교직실무 퀴즈 오답 노트 · 총 ${wrongs.length}문항]`,
      `작성자: ${appState.profile.teacherName} · ${new Date().toLocaleDateString("ko-KR")}`,
      ""
    ];
    wrongs.forEach((q, idx) => {
      const myIdx = appState.quizAnswers[q.id];
      lines.push(`${idx + 1}. [문제 ${q.id} · ${q.category}] ${q.q}`);
      lines.push(`   - 내가 고른 답: ${myIdx + 1}번 ${q.options[myIdx] || ""}`);
      lines.push(`   - 정답: ${q.answer + 1}번 ${q.options[q.answer] || ""}`);
      lines.push(`   - 해설: ${q.explanation}`);
      if (q.source) lines.push(`   - 근거: ${q.source}`);
      lines.push("");
    });
    window.copyText(lines.join("\n").trim(), `오답 노트 ${wrongs.length}문항이 클립보드에 복사되었습니다.`);
  };

  window.printWrongQuizNotes = function () {
    const wrongs = getWrongQuizItems();
    if (wrongs.length === 0) {
      window.showToast("인쇄할 오답 문항이 없습니다. 문제를 푼 뒤 이용해 주세요.");
      return;
    }
    const zone = document.getElementById("quizWrongPrintZone");
    if (!zone) return;
    zone.innerHTML = `
      <div class="print-sheet-header">
        <h2>교직실무 종합 퀴즈 오답 노트 (${wrongs.length}문항)</h2>
        <div class="print-sheet-meta">작성자: ${escapeHtml(appState.profile.teacherName)} · 출력일: ${new Date().toLocaleDateString("ko-KR")} · 2027 초등 1급 정교사 자격연수</div>
      </div>
      ${wrongs.map((q, idx) => {
        const myIdx = appState.quizAnswers[q.id];
        return `
          <div class="print-wrong-item">
            <div class="text-xs text-muted fw-700" style="margin-bottom:0.2rem;">${idx + 1}. 문제 ${q.id} · ${escapeHtml(q.category)}</div>
            <div class="fw-700" style="margin-bottom:0.35rem;">${escapeHtml(q.q)}</div>
            <div class="text-xs" style="margin-bottom:0.2rem;"><strong>내 선택:</strong> ${myIdx + 1}번 ${escapeHtml(q.options[myIdx] || "")}</div>
            <div class="text-xs" style="margin-bottom:0.25rem;"><strong>정답:</strong> ${q.answer + 1}번 ${escapeHtml(q.options[q.answer] || "")}</div>
            <div class="text-xs text-secondary"><strong>해설:</strong> ${escapeHtml(q.explanation)}${q.source ? ` (근거: ${escapeHtml(q.source)})` : ""}</div>
          </div>
        `;
      }).join("")}
    `;
    window.printIsolatedZone("quiz-wrong");
  };

  window.answerQuiz = function (qId, optionIdx) {
    appState.quizAnswers[qId] = optionIdx;
    let score = 0;
    window.EDU_DATA.quizQuestions.forEach((q) => { if (appState.quizAnswers[q.id] === q.answer) score++; });
    const pct = Math.round((score / window.EDU_DATA.quizQuestions.length) * 100);
    if (appState.quizBestPct === null || pct > appState.quizBestPct) appState.quizBestPct = pct;
    saveState();
    renderQuiz();
  };

  window.resetQuiz = function () {
    appState.quizAnswers = {};
    quizFocusIndex = 0;
    saveState();
    renderQuiz();
    window.showToast("퀴즈 답안이 초기화되었습니다.");
  };

  function renderCertificate() {
    const sub = document.getElementById("certSubtitle");
    const grid = document.getElementById("certSummaryGrid");
    const detailGrid = document.getElementById("certDetailGrid");
    const ts = document.getElementById("certTimestamp");
    if (!sub || !grid || !ts) return;
    const labs = appState.labsCompleted || {};
    const labsDone = Object.values(labs).filter(Boolean).length;
    const score = appState.quizBestPct !== null ? appState.quizBestPct : 0;
    const myDepts = window.EDU_DATA.departments.filter((d) => (appState.selectedDepts || []).includes(d.id)).map((d) => d.name.split(" ")[0]).join(", ");
    sub.textContent = `${appState.profile.teacherName} (관심 보직: ${myDepts || "교무부장"})`;
    grid.innerHTML = `<div class="surface-box"><div class="text-xs text-muted">연수 실습 워크북</div><div class="fw-800 text-brand" style="font-size:1.3rem;">${labsDone} / 3 완료</div></div><div class="surface-box"><div class="text-xs text-muted">종합 능력평가 최고점</div><div style="font-size:1.3rem; font-weight:800; color:${score >= 80 ? "var(--success)" : "var(--brand-primary)"};">${score}점 / 100점</div></div><div class="surface-box"><div class="text-xs text-muted">공문서 린터 점검 누적</div><div class="fw-800 text-brand" style="font-size:1.3rem;">${appState.lintCount || 0}회</div></div>`;

    if (detailGrid) {
      const labLabels = [
        ["실습 1 · 성립전 예산 수립", Boolean(labs.lab1)],
        ["실습 2 · 사전답사 공문 기안", Boolean(labs.lab2)],
        ["실습 3 · 업무 추진계획 초안", Boolean(labs.lab3)]
      ];
      const domains = {
        공문서: { label: "공문서 · 공공언어", total: 0, correct: 0 },
        회계: { label: "학교회계 · 비목 · 품의", total: 0, correct: 0 },
        보직: { label: "보직교사 · 협업 · AI", total: 0, correct: 0 }
      };
      window.EDU_DATA.quizQuestions.forEach((q) => {
        const d = domains[mapQuizDomain(q.category)];
        if (!d) return;
        d.total++;
        if (appState.quizAnswers[q.id] === q.answer) d.correct++;
      });
      const hasClassroom = Boolean(appState.workshopClassroom && String(appState.workshopClassroom.crScene || "").trim());
      const hasHandover = Boolean(appState.workshopHandover && String(appState.workshopHandover.hoTaskName || "").trim());
      const hasReflection = Boolean(appState.workshopReflection && String(appState.workshopReflection.rfValue || "").trim());
      const auditDone = Object.values(appState.auditChecks || {}).filter(Boolean).length;
      const auditTotal = (window.EDU_WORKSHOP_DATA?.auditTop10 || []).length || 10;
      detailGrid.innerHTML = `
        <div class="surface-box">
          <div class="text-xs fw-700 text-muted mb-1">실습 3종 개별 이수 현황</div>
          <div class="stack-sm text-xs">
            ${labLabels.map(([name, ok]) => `<div class="row-between"><span>${escapeHtml(name)}</span><span class="badge ${ok ? "badge-green" : "badge-gray"}">${ok ? "완료" : "미완료"}</span></div>`).join("")}
          </div>
        </div>
        <div class="surface-box">
          <div class="text-xs fw-700 text-muted mb-1">퀴즈 영역별 정답 현황</div>
          <div class="stack-sm text-xs">
            ${Object.values(domains).map((d) => {
              const pct = d.total ? Math.round((d.correct / d.total) * 100) : 0;
              return `<div class="row-between"><span>${escapeHtml(d.label)}</span><strong>${d.correct}/${d.total} (${pct}%)</strong></div>`;
            }).join("")}
          </div>
        </div>
        <div class="surface-box">
          <div class="text-xs fw-700 text-muted mb-1">3과목 워크숍 산출물 · 감사 예방</div>
          <div class="stack-sm text-xs">
            <div class="row-between"><span>23번 학급 경영 계획</span><span class="badge ${hasClassroom ? "badge-green" : "badge-gray"}">${hasClassroom ? "작성됨" : "미작성"}</span></div>
            <div class="row-between"><span>24번 업무 인수인계 카드</span><span class="badge ${hasHandover ? "badge-green" : "badge-gray"}">${hasHandover ? "작성됨" : "미작성"}</span></div>
            <div class="row-between"><span>25번 1급 정교사 성장 약속</span><span class="badge ${hasReflection ? "badge-green" : "badge-gray"}">${hasReflection ? "작성됨" : "미작성"}</span></div>
            <div class="row-between"><span>감사 지적 TOP 10 점검</span><strong>${auditDone}/${auditTotal}</strong></div>
          </div>
        </div>
      `;
    }

    ts.textContent = `발급 일시: ${new Date().toLocaleDateString("ko-KR")} · 2027 초등 1급 정교사 자격연수 「슬기로운 교직실무 포털」`;
  }

  function highlightText(rawText, query) {
    const safe = escapeHtml(rawText);
    if (!query) return safe;
    return safe.replace(new RegExp(`(${escapeRegex(escapeHtml(query))})`, "gi"), '<mark class="search-hl">$1</mark>');
  }

  // 'Q14. …' → '『한눈에 쏙쏙!! 학교회계 FAQ』 Q14 · 2026년 연수 자료 기준'
  function faqSourceLabel(f) {
    const b = window.EDU_DATA.rateBasis;
    const no = (f.q.match(/^(Q\d+)\./) || f.q.match(/^\[([^\]]+)\]/) || [])[1] || "";
    return `${b.sources.faq}${no ? ` ${no}` : ""} · ${b.label}`;
  }

  function renderFaqList(forceExpandId = null) {
    const cat = document.getElementById("faqCatFilter").value;
    const q = document.getElementById("faqSearchInput").value.trim();
    const qLow = q.toLowerCase();
    const container = document.getElementById("faqAccordionContainer");
    const filtered = window.EDU_DATA.accountingFaqs.filter((f) => (cat === "ALL" || f.cat === cat) && (!qLow || f.q.toLowerCase().includes(qLow) || f.a.toLowerCase().includes(qLow)));
    if (filtered.length === 0) {
      container.innerHTML = `<div class="surface-box text-muted text-center" style="padding:1.5rem;">일치하는 FAQ 항목이 없습니다.</div>`;
      return;
    }
    container.innerHTML = filtered
      .map((f) => `<div class="faq-item ${Boolean(qLow) || forceExpandId === f.id ? "open" : ""}" id="faq-box-${f.id}"><button type="button" class="faq-question" aria-expanded="${Boolean(qLow) || forceExpandId === f.id}" ${bindAction("click", "toggleFaqItem", "$el")}><span><span class="badge badge-blue" style="margin-right:0.5rem;">${escapeHtml(f.cat)}</span>${highlightText(f.q, q)}</span><svg class="svg-icon faq-chevron" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg></button><div class="faq-answer pre-line">${highlightText(f.a, q)}<div class="faq-answer-footer"><div class="quiz-source">근거: ${escapeHtml(faqSourceLabel(f))} ${reportIssueButton(`FAQ ${f.id}`)}</div><button type="button" class="btn btn-sm btn-secondary faq-copy-btn" ${bindAction("click", "copyFaqAnswer", f.id)}>답변 복사</button></div></div></div>`)
      .join("");
  }

  window.copyFaqAnswer = function (faqId) {
    const f = window.EDU_DATA.accountingFaqs.find((x) => x.id === faqId);
    if (!f) return;
    const txt = `[학교회계 FAQ · ${f.cat}]\n${f.q}\n\n${f.a}\n\n근거: ${faqSourceLabel(f)}`;
    window.copyText(txt, "FAQ 질문과 답변이 복사되었습니다.");
  };

  window.toggleFaqItem = function (btn) {
    const open = btn.parentElement.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(open));
  };

  window.toggleAllFaqs = function (expand) {
    document.querySelectorAll("#faqAccordionContainer .faq-item").forEach((el) => {
      el.classList.toggle("open", expand);
      el.querySelector(".faq-question")?.setAttribute("aria-expanded", String(expand));
    });
  };
