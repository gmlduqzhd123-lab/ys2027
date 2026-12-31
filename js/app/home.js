// 교직실무 포털 · 초단순 홈 화면 · 1줄 이어하기 · 신규 교사 시작 가이드(3분 미션·1분 O/X·용어 카드·성장 스탬프)
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 3. 홈 화면 & 참고표 · 통계
  // ==========================================
  function applyHomeLayout() {
    // v3.9+: 첫 방문과 재방문 모두 동일한 초단순 홈 유지
  }

  // 아이폰·아이패드에서 홈 화면에 추가하지 않고 Safari 탭으로 쓰는 중인지
  function isIosBrowserTab() {
    const ua = navigator.userAgent || "";
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone = navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
    return ios && !standalone;
  }

  // Safari는 홈 화면에 추가하지 않은 사이트의 저장 기록을 7일 동안 방문하지 않으면 지울 수 있다.
  // 기록이 쌓였는데 백업도 설치도 안 했다면 한 번 알려 준다(닫으면 다시 뜨지 않음).
  function renderStorageNotice() {
    const box = document.getElementById("homeStorageNotice");
    if (!box) return;
    const show = isIosBrowserTab() && hasMeaningfulData() && !appState.storageNoticeDismissed && !appState.lastBackupAt;
    box.hidden = !show;
    if (!show) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = `
      <div class="callout callout-warn storage-notice mb-2" role="note">
        <div class="min-w-0">
          <strong>아이폰에서는 기록이 지워질 수 있어요</strong>
          <div class="text-sm" style="margin-top:0.2rem;">Safari는 홈 화면에 추가하지 않은 사이트의 기록(실습·정산·기안문)을 7일 동안 열지 않으면 지울 수 있습니다. 홈 화면에 추가하거나 백업 파일을 받아 두세요.</div>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-sm btn-primary" data-ys-install>홈 화면에 추가</button>
          <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "exportBackupJson")}>백업 받기</button>
          <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "dismissStorageNotice")}>닫기</button>
        </div>
      </div>`;
  }

  window.dismissStorageNotice = function () {
    appState.storageNoticeDismissed = true;
    saveState();
    renderStorageNotice();
  };

  window.openRoleMonthView = function () {
    selectedMonth = new Date().getMonth() + 1;
    window.switchMainTab("tab-role", "role-sub-dept");
    renderMonthFilterBar();
    window.setRoleViewMode("month");
  };

  window.openLabReferences = function () {
    window.switchMainTab("tab-lab");
    setTimeout(() => {
      const det = document.getElementById("labRefDetails");
      if (det) {
        det.open = true;
        det.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      }
    }, 60);
  };

  function renderHomeDashboard() {
    const modGrid = document.getElementById("modulesOverviewGrid");
    if (modGrid) {
      modGrid.innerHTML = window.EDU_DATA.modulesOverview
        .map(
          (m) => `
        <div class="card card-hover cursor-pointer" ${bindAction("click", "switchMainTab", m.targetTab)}>
          <div class="row-between mb-1">
            <span class="badge badge-blue">MODULE ${m.num}</span>
            <span class="text-xs text-brand fw-700">도구 열기 →</span>
          </div>
          <div class="fw-800" style="font-size:1.02rem; margin-bottom:0.2rem;">${escapeHtml(m.title)}</div>
          <div class="text-xs text-muted mb-1">${escapeHtml(m.sub)}</div>
          <ul style="padding-left:1.1rem; font-size:0.83rem; color:var(--text-secondary);" class="stack-sm">
            ${m.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}
          </ul>
        </div>
      `
        )
        .join("");
      applyMobileCollapse(modGrid);
    }

    const scBody = document.getElementById("shortcutsTableBody");
    if (scBody) {
      scBody.innerHTML = window.EDU_DATA.shortcuts
        .map((s) => `<tr><td class="nowrap"><kbd>${escapeHtml(s.key)}</kbd></td><td>${escapeHtml(s.desc)}</td></tr>`)
        .join("");
    }

    const stairsBox = document.getElementById("hierarchyStairsBox");
    if (stairsBox) {
      const tones = ["tone-blue", "tone-indigo", "tone-violet", "tone-emerald", "tone-teal", "tone-amber", "tone-rose", "tone-blue"];
      stairsBox.innerHTML = window.EDU_DATA.itemHierarchy
        .map((h, idx) => {
          const indentPx = Math.min(idx * 14, 98);
          return `
            <div class="stair-row ${tones[idx % tones.length]}" style="--stair-indent:${indentPx}px;">
              <span class="stair-level">${escapeHtml(h.level)}</span>
              <span class="stair-sym">${escapeHtml(h.symbol)}</span>
              <span class="stair-example font-mono">${escapeHtml(h.example.trim())}</span>
              <span class="stair-indent">${escapeHtml(h.indent)}</span>
            </div>
          `;
        })
        .join("");
    }

    renderHomeWorkspaceHub();
  }

  function hasMeaningfulData() {
    const nb = appState.newbie || {};
    return (
      (appState.savedDrafts || []).length > 0 ||
      Object.keys(appState.checkedTasks || {}).length > 0 ||
      Object.keys(appState.quizAnswers || {}).length > 0 ||
      Object.values(appState.labsCompleted || {}).some(Boolean) ||
      (appState.customTasks || []).length > 0 ||
      Boolean(nb.m1 || nb.m2 || nb.m3) ||
      Object.keys(nb.oxAnswers || {}).length > 0
    );
  }

  function renderHomeWorkspaceHub() {
    renderStorageNotice();
    const strip = document.getElementById("homeQuickResumeWidget");
    if (!strip) return;

    const stats = getNewbieStampStats();
    const dl = settlementDeadline(appState.settlement.endDate);
    let settleLabel = "개산급 정산";
    let settleUrgent = false;
    if (dl && dl.diff <= 2) {
      const tag = dl.diff < 0 ? `마감 D+${Math.abs(dl.diff)}` : dl.diff === 0 ? "오늘 마감" : `D-${dl.diff}`;
      settleLabel = `개산급 정산 (${tag})`;
      settleUrgent = true;
    }

    const last = appState.lastBackupAt ? new Date(appState.lastBackupAt) : null;
    const days = last && !isNaN(last) ? Math.round((parseLocalDate(localDateStr()) - parseLocalDate(localDateStr(last))) / 86400000) : null;
    const backupLabel = days === null ? "기록 백업" : days === 0 ? "마지막 백업: 오늘" : `마지막 백업: ${days}일 전`;

    strip.innerHTML = `
      <button type="button" id="openNewbieHubBtn" class="home-strip-pill" ${bindAction("click", "openNewbieModal")}>신규 교사 3분 체험 (${stats.earned}/5)</button>
      <span class="home-strip-dot" aria-hidden="true">·</span>
      <button type="button" id="homeWorkshopResumeBtn" class="home-strip-link" ${bindAction("click", "openTabTool", "tab-lab", "lab-sub-workshop", "lab-workshop", "wsFacilitatorPane", "3시간 연수 진행 보드 · 분임 타이머")}>3과목 워크숍 · 타이머</button>
      <span class="home-strip-dot" aria-hidden="true">·</span>
      <button type="button" class="home-strip-link" ${bindAction("click", "switchMainTab", "tab-doc", "doc-sub-builder")}>기안문 이어쓰기</button>
      <span class="home-strip-dot" aria-hidden="true">·</span>
      <button type="button" class="home-strip-link${settleUrgent ? " urgent" : ""}" ${bindAction("click", "openTabTool", "tab-budget", "budget-sub-guide", "budget-guide", "budgetGuideSettlePane", "개산급 영수증 정산서")}>${escapeHtml(settleLabel)}</button>
      <span class="home-strip-dot" aria-hidden="true">·</span>
      <button type="button" class="home-strip-link" id="homeBackupResume" ${bindAction("click", "exportBackupJson")}>${escapeHtml(backupLabel)}</button>
      <span class="home-strip-dot" aria-hidden="true">·</span>
      <button type="button" class="home-strip-link" ${bindAction("click", "openLabReferences")}>실습 참고자료</button>
    `;
  }

  function updateDashboardStats() {
    const labsDone = Object.values(appState.labsCompleted || {}).filter(Boolean).length;
    const navBadge = document.getElementById("navLabBadge");
    if (navBadge) navBadge.textContent = `${labsDone}/3`;
    const mobileBadge = document.getElementById("mobileLabBadge");
    if (mobileBadge) mobileBadge.textContent = `${labsDone}/3`;
    const tileDesc = document.getElementById("homeTileLabDesc");
    if (tileDesc) tileDesc.textContent = `실습 ${labsDone}/3 · 3과목 워크숍 · 퀴즈`;
    updateHubVisualStats();
  }

  function updateHubVisualStats() {
    // 1. 학교회계 개산급 정산 마감 뱃지
    const settleBadge = document.getElementById("hubSettleBadge");
    if (settleBadge) {
      const dl = settlementDeadline(appState.settlement?.endDate);
      if (dl) {
        const tag = dl.diff < 0 ? `마감 D+${Math.abs(dl.diff)}` : dl.diff === 0 ? "오늘 마감" : `정산 D-${dl.diff}`;
        settleBadge.textContent = tag;
        settleBadge.classList.toggle("urgent", dl.diff <= 2);
      } else {
        settleBadge.textContent = "5일 마감";
        settleBadge.classList.remove("urgent");
      }
    }

    // 2. 보직 한해살이 월별 기준 & 체크 진행률
    const monthPill = document.getElementById("hubRoleMonthPill");
    if (monthPill) monthPill.textContent = `${new Date().getMonth() + 1}월 기준`;
    const roleFill = document.getElementById("hubRoleBarFill");
    const roleCount = document.getElementById("hubRoleCount");
    if (roleFill || roleCount) {
      const selected = new Set(appState.selectedDepts || ["dept-academic"]);
      const depts = (window.EDU_DATA?.departments || []).filter((d) => selected.has(d.id));
      const allIds = [];
      depts.forEach((d) => d.periods.forEach((p) => p.tasks.forEach((t) => allIds.push(t.id))));
      (appState.customTasks || []).forEach((ct) => { if (selected.has(ct.deptId)) allIds.push(ct.id); });
      const checkedMap = appState.checkedTasks || {};
      const doneInSelected = allIds.filter((id) => checkedMap[id]).length;
      const total = allIds.length;
      const pct = total > 0 ? Math.round((doneInSelected / total) * 100) : 0;
      if (roleFill) roleFill.style.width = `${pct}%`;
      if (roleCount) roleCount.textContent = total > 0 ? `담당 완료 ${doneInSelected}/${total}` : `완료 ${Object.values(checkedMap).filter(Boolean).length}건`;
    }

    // 3. 연수 실습 3단계 연결 로드맵 상태
    const labs = appState.labsCompleted || {};
    const labFlags = [Boolean(labs.lab1), Boolean(labs.lab2), Boolean(labs.lab3)];
    const labsDone = labFlags.filter(Boolean).length;
    const firstUndone = labFlags.indexOf(false);
    const labSummary = document.getElementById("hubLabSummaryText");
    const labFill = document.getElementById("hubLabProgressFill");
    if (labSummary) labSummary.textContent = labsDone === 3 ? "3 / 3 모두 완주!" : `${labsDone} / 3 완료`;
    if (labFill) labFill.style.width = `${Math.round((labsDone / 3) * 100)}%`;
    labFlags.forEach((done, idx) => {
      const n = idx + 1;
      const card = document.getElementById(`hubLabCard${n}`);
      const node = document.getElementById(`hubLabNode${n}`);
      const status = document.getElementById(`hubLabStatus${n}`);
      const isNext = !done && firstUndone === idx;
      if (card) {
        card.classList.toggle("is-done", done);
        card.classList.toggle("is-next", isNext);
      }
      if (node) node.textContent = done ? "✔" : String(n);
      if (status) status.textContent = done ? "통과 완료" : isNext ? "다음 실습" : "대기 중";
    });

    // 4. 퀴즈 SVG 원형 진도 링 & 신규 교사 5스탬프 점
    const totalQuiz = (window.EDU_DATA?.quizQuestions || []).length || 50;
    const answeredQuiz = Object.keys(appState.quizAnswers || {}).length;
    const quizPct = Math.min(100, Math.round((answeredQuiz / totalQuiz) * 100));
    const ringArc = document.getElementById("hubQuizRingArc");
    const ringText = document.getElementById("hubQuizRingText");
    const quizStat = document.getElementById("hubQuizStatText");
    if (ringArc) ringArc.style.strokeDashoffset = (113.1 * (1 - quizPct / 100)).toFixed(1);
    if (ringText) ringText.textContent = `${quizPct}%`;
    if (quizStat) quizStat.textContent = `${answeredQuiz}/${totalQuiz} 응시`;

    const stats = getNewbieStampStats();
    const stampText = document.getElementById("hubNewbieStampText");
    if (stampText) stampText.textContent = `스탬프 ${stats.earned}/5`;
    const dotsWrap = document.getElementById("hubNewbieDots");
    if (dotsWrap) {
      [...dotsWrap.children].forEach((dot, i) => dot.classList.toggle("on", i < stats.earned));
    }
  }

  // ==========================================
  // 3-B. 신규 교사 시작 가이드 (3분 미션 · 1분 O/X · 용어 카드 · 5단계 성장 스탬프)
  // ==========================================
  function ensureNewbieState() {
    if (!appState.newbie || typeof appState.newbie !== "object") {
      appState.newbie = { m1: false, m2: false, m3: false, oxAnswers: {} };
    }
    if (!appState.newbie.oxAnswers || typeof appState.newbie.oxAnswers !== "object") {
      appState.newbie.oxAnswers = {};
    }
    return appState.newbie;
  }

  function markNewbieMission(key) {
    const nb = ensureNewbieState();
    if (nb[key]) return;
    nb[key] = true;
    persistState();
    renderHomeWorkspaceHub();
    updateHubVisualStats();
    if (document.getElementById("newbieModalBackdrop")?.classList.contains("open")) {
      renderAllNewbiePanes();
    }
    const allDone = nb.m1 && nb.m2 && nb.m3;
    const labels = { m1: "미션 1(공문 교정)", m2: "미션 2(비목 찾기)", m3: "미션 3(전산자료 선택)" };
    if (allDone) {
      window.showToast("축하합니다! 신규 교사 3분 생존 미션을 모두 완료했습니다!", {
        actionLabel: "스탬프 보기",
        onAction: () => window.openNewbieModal("newbiePaneStamps")
      });
    } else if (labels[key]) {
      window.showToast(`신규 교사 ${labels[key]} 완료!`, {
        actionLabel: "다음 미션",
        onAction: () => window.openNewbieModal("newbiePaneMission")
      });
    }
  }

  function getNewbieStampStats() {
    const nb = ensureNewbieState();
    const oxList = window.EDU_DATA.newbieOxQuiz || [];
    const oxCorrect = oxList.filter((q) => nb.oxAnswers[q.id] === q.answer).length;
    const labsDone = Object.values(appState.labsCompleted || {}).filter(Boolean).length;
    const quizAnswered = Object.keys(appState.quizAnswers || {}).length;
    const checkedTasks = Object.values(appState.checkedTasks || {}).filter(Boolean).length;

    const stamps = [
      { id: "s1", title: "공문서 첫 교정", desc: "바른말 린터로 공문서 오류 1회 이상 교정", done: Boolean(nb.m1 || (appState.lintCount || 0) > 0), actionPane: "newbiePaneMission" },
      { id: "s2", title: "회계·비목 첫 탐색", desc: "비목 3초 마법사 또는 개산급 전산자료 체험", done: Boolean(nb.m2 || nb.m3), actionPane: "newbiePaneMission" },
      { id: "s3", title: "1분 O/X 5문제 정답", desc: `현재 ${oxCorrect} / ${oxList.length}문제 정답`, done: oxCorrect >= 5, actionPane: "newbiePaneOx" },
      { id: "s4", title: "연수 실습 첫 통과", desc: `실습 워크북 ${labsDone} / 3 완료`, done: labsDone >= 1, jumpTab: ["tab-lab", "lab-sub-1"] },
      { id: "s5", title: "실무 퀴즈 · 보직 실천", desc: "실무 퀴즈 5문항 이상 응시 또는 보직 할 일 체크", done: quizAnswered >= 5 || checkedTasks >= 1, jumpTab: ["tab-quiz", "quiz-sub-play"] }
    ];
    const earned = stamps.filter((s) => s.done).length;
    const ranks = [
      "입문 교사",
      "공문 루키 교사",
      "회계 탐험 교사",
      "실무 적응 교사",
      "학년 핵심 교사",
      "슬기로운 교직 마스터"
    ];
    return { stamps, earned, rank: ranks[earned] || ranks[0], oxCorrect };
  }

  function renderAllNewbiePanes() {
    const stats = getNewbieStampStats();
    const sub = document.getElementById("newbieModalRankSub");
    if (sub) sub.textContent = `현재 등급: ${stats.rank} · 성장 스탬프 ${stats.earned}/5`;
    renderNewbieMissions();
    renderNewbieOx();
    renderNewbieGlossary();
    renderNewbieStamps();
  }

  window.openNewbieModal = function (paneId) {
    closeAllModals();
    renderAllNewbiePanes();
    window.switchToolPane("newbie-hub", paneId || "newbiePaneMission");
    openModalAccessible("newbieModalBackdrop");
  };

  window.closeNewbieModal = function () {
    closeModalAccessible("newbieModalBackdrop");
  };

  window.startNewbieMission = function (step) {
    window.closeNewbieModal();
    if (step === 1) {
      window.switchMainTab("tab-doc", "doc-sub-linter");
      window.loadLinterSample(0);
      window.showToast("미션 1: 아래 파란 [오류 일괄 교정] 버튼을 눌러 기안문을 한 번에 고쳐 보세요!");
    } else if (step === 2) {
      window.switchMainTab("tab-budget", "budget-sub-finder");
      window.switchToolPane("budget-finder", "budgetFinderWizardPane");
      window.resetCostWizard();
      window.showToast("미션 2: '학생 교육활동' -> '학생 식비·간식비' 순서로 눌러 비목을 찾아보세요!");
    } else if (step === 3) {
      window.switchMainTab("tab-budget", "budget-sub-guide");
      window.switchToolPane("budget-guide", "budgetGuideSimPane");
      window.switchEdufineSim("settle");
      window.resetSettleSim();
      window.showToast("미션 3: [1. 수령일 조회] -> 미정산 클릭 -> 증빙구분 '전산자료'를 골라 보세요!");
    }
  };

  function renderNewbieMissions() {
    const el = document.getElementById("newbiePaneMission");
    if (!el) return;
    const nb = ensureNewbieState();
    const doneCnt = [nb.m1, nb.m2, nb.m3].filter(Boolean).length;
    const missions = [
      { step: 1, done: nb.m1, title: "미션 1 · 결재 올리기 전 공문 오류 1초 교정", desc: "잘못된 날짜·오후 시간·붙임 표기를 린터로 한 번에 고쳐 봅니다." },
      { step: 2, done: nb.m2, title: "미션 2 · 학생 간식비 원가통계비목 3초 판별", desc: "업무추진비와 헷갈리는 학생 간식비 비목을 마법사로 찾아봅니다." },
      { step: 3, done: nb.m3, title: "미션 3 · 카드 영수증 '전산자료'로 반려 막기", desc: "에듀파인 개산급 정산 모의 화면에서 올바른 증빙구분을 선택합니다." }
    ];

    el.innerHTML = `
      <div class="callout ${doneCnt === 3 ? "callout-success" : "callout-info"} mb-2 text-sm">
        ${doneCnt === 3
          ? "<strong>3분 생존 미션 모두 통과!</strong> 이제 공문서·비목·에듀파인 정산의 핵심 흐름을 익히셨습니다."
          : `<strong>처음 오셨나요?</strong> 아래 3가지 현장 상황을 순서대로 눌러 보면 3분 만에 핵심 기능을 익힐 수 있습니다. (${doneCnt}/3 완료)`}
      </div>
      <div class="stack-sm">
        ${missions
          .map(
            (m) => `
          <div class="mission-card ${m.done ? "done" : ""}">
            <div class="flex-1 min-w-0">
              <div class="fw-700 text-sm">${m.done ? "✔ " : ""}${escapeHtml(m.title)}</div>
              <div class="text-xs text-secondary" style="margin-top:0.2rem;">${escapeHtml(m.desc)}</div>
            </div>
            <button type="button" class="btn btn-sm ${m.done ? "btn-secondary" : "btn-primary"}" ${bindAction("click", "startNewbieMission", m.step)}>${m.done ? "다시 해보기" : "체험하기 →"}</button>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  window.answerNewbieOx = function (qId, choice) {
    const nb = ensureNewbieState();
    nb.oxAnswers[qId] = choice;
    saveState();
    renderAllNewbiePanes();
  };

  window.moveNewbieOx = function (delta) {
    const list = window.EDU_DATA.newbieOxQuiz || [];
    if (!list.length) return;
    newbieOxIndex = (newbieOxIndex + delta + list.length) % list.length;
    renderNewbieOx();
  };

  window.resetNewbieOx = function () {
    const nb = ensureNewbieState();
    nb.oxAnswers = {};
    newbieOxIndex = 0;
    saveState();
    renderAllNewbiePanes();
    window.showToast("1분 O/X 기록을 초기화했습니다.");
  };

  function renderNewbieOx() {
    const el = document.getElementById("newbiePaneOx");
    if (!el) return;
    const list = window.EDU_DATA.newbieOxQuiz || [];
    if (!list.length) return;
    const nb = ensureNewbieState();
    if (newbieOxIndex < 0 || newbieOxIndex >= list.length) newbieOxIndex = 0;
    const q = list[newbieOxIndex];
    const userAns = nb.oxAnswers[q.id];
    const answered = typeof userAns === "boolean";
    const isRight = answered && userAns === q.answer;
    const correctCnt = list.filter((item) => nb.oxAnswers[item.id] === item.answer).length;
    const answeredCnt = Object.keys(nb.oxAnswers).length;

    el.innerHTML = `
      <div class="row-between text-xs text-muted mb-1">
        <span>문제 ${newbieOxIndex + 1} / ${list.length} · <strong class="text-brand">${escapeHtml(q.cat)}</strong></span>
        <span>정답 ${correctCnt} / ${answeredCnt}응시</span>
      </div>
      <div class="ox-card mb-2">
        <div class="ox-question">${escapeHtml(q.q)}</div>
        <div class="ox-btn-row">
          <button type="button" class="ox-btn ox-btn-o ${answered && q.answer === true ? "correct" : answered && userAns === true && !isRight ? "wrong" : ""}" ${answered ? "disabled" : ""} ${bindAction("click", "answerNewbieOx", q.id, true)}>O<span class="ox-btn-sub">맞다</span></button>
          <button type="button" class="ox-btn ox-btn-x ${answered && q.answer === false ? "correct" : answered && userAns === false && !isRight ? "wrong" : ""}" ${answered ? "disabled" : ""} ${bindAction("click", "answerNewbieOx", q.id, false)}>X<span class="ox-btn-sub">틀리다</span></button>
        </div>
        ${answered ? `<div class="callout ${isRight ? "callout-success" : "callout-danger"} mt-2 text-sm"><strong>${isRight ? "정답입니다!" : `아쉬워요! 정답은 ${q.answer ? "O" : "X"}입니다.`}</strong><div class="mt-1">${escapeHtml(q.exp)}</div></div>` : ""}
      </div>
      <div class="row-between">
        <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "moveNewbieOx", -1)}>← 이전</button>
        <button type="button" class="btn btn-sm btn-ghost" ${bindAction("click", "resetNewbieOx")}>다시 풀기</button>
        <button type="button" class="btn btn-sm btn-primary" ${bindAction("click", "moveNewbieOx", 1)}>다음 문제 →</button>
      </div>
    `;
  }

  window.setNewbieGlossaryCat = function (cat) {
    newbieGlossaryCat = cat;
    renderNewbieGlossary();
  };

  window.toggleGlossaryCard = function (idx) {
    newbieGlossaryFlipped[idx] = !newbieGlossaryFlipped[idx];
    renderNewbieGlossary();
  };

  window.openNewbieGlossaryAt = function (idx) {
    newbieGlossaryCat = "ALL";
    newbieGlossaryFlipped[idx] = true;
    window.openNewbieModal("newbiePaneGlossary");
    setTimeout(() => {
      const card = document.getElementById(`glossary-card-${idx}`);
      if (card) {
        card.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
        card.classList.remove("flash-highlight");
        void card.offsetWidth;
        card.classList.add("flash-highlight");
      }
    }, 60);
  };

  window.openNewbieOxAt = function (idx) {
    const list = window.EDU_DATA.newbieOxQuiz || [];
    if (idx >= 0 && idx < list.length) newbieOxIndex = idx;
    window.openNewbieModal("newbiePaneOx");
  };

  window.jumpFromGlossary = function (idx) {
    const item = (window.EDU_DATA.newbieGlossary || [])[idx];
    if (!item) return;
    window.closeNewbieModal();
    window.switchMainTab(item.tab, item.sub);
    if (item.toolGroup && item.toolPane) {
      window.switchToolPane(item.toolGroup, item.toolPane);
    }
  };

  function renderNewbieGlossary() {
    const el = document.getElementById("newbiePaneGlossary");
    if (!el) return;
    const all = window.EDU_DATA.newbieGlossary || [];
    const cats = ["ALL", "공문서", "학교회계", "에듀파인"];
    const indexed = all.map((item, idx) => ({ item, idx })).filter(({ item }) => newbieGlossaryCat === "ALL" || item.cat === newbieGlossaryCat);

    el.innerHTML = `
      <div class="row-between mb-1">
        <div class="row-wrap">
          ${cats.map((c) => `<button type="button" class="lint-filter-chip ${newbieGlossaryCat === c ? "active" : ""}" ${bindAction("click", "setNewbieGlossaryCat", c)}>${c === "ALL" ? `전체 (${all.length})` : escapeHtml(c)}</button>`).join("")}
        </div>
        <span class="text-xs text-muted">카드를 눌러 쉬운 뜻 확인</span>
      </div>
      <div class="glossary-grid">
        ${indexed
          .map(({ item, idx }) => {
            const flipped = Boolean(newbieGlossaryFlipped[idx]);
            return `
            <div id="glossary-card-${idx}" class="glossary-card ${flipped ? "flipped" : ""}">
              <button type="button" class="glossary-face" aria-expanded="${flipped}" ${bindAction("click", "toggleGlossaryCard", idx)}>
                <div class="row-between mb-1">
                  <span class="badge badge-gray">${escapeHtml(item.cat)}</span>
                  <span class="text-xs text-brand fw-700">${flipped ? "접기 ▴" : "뜻 보기 ▾"}</span>
                </div>
                <div class="fw-800" style="font-size:0.96rem;">${escapeHtml(item.term)}</div>
                ${flipped
                  ? `<div class="text-sm text-secondary mt-1">${escapeHtml(item.easy)}</div><div class="text-xs text-muted mt-1">예: ${escapeHtml(item.example)}</div>`
                  : `<div class="text-xs text-muted mt-1">눌러서 쉬운 10초 설명 보기</div>`}
              </button>
              ${flipped ? `<div class="mt-1"><button type="button" class="btn btn-sm btn-ghost" ${bindAction("click", "jumpFromGlossary", idx)}>관련 도구 열기 →</button></div>` : ""}
            </div>
          `;
          })
          .join("")}
      </div>
    `;
  }

  window.goFromStamp = function (stampId) {
    const stats = getNewbieStampStats();
    const st = stats.stamps.find((s) => s.id === stampId);
    if (!st) return;
    if (st.actionPane) {
      window.switchToolPane("newbie-hub", st.actionPane);
    } else if (st.jumpTab) {
      window.closeNewbieModal();
      window.switchMainTab(st.jumpTab[0], st.jumpTab[1]);
    }
  };

  function renderNewbieStamps() {
    const el = document.getElementById("newbiePaneStamps");
    if (!el) return;
    const stats = getNewbieStampStats();
    const pct = Math.round((stats.earned / stats.stamps.length) * 100);
    el.innerHTML = `
      <div class="rank-banner mb-2">
        <div class="row-between mb-1">
          <div>
            <div class="text-xs text-muted">나의 현재 실무 등급</div>
            <div class="fw-800 text-brand" style="font-size:1.15rem;">${escapeHtml(stats.rank)}</div>
          </div>
          <span class="badge ${stats.earned === 5 ? "badge-green" : "badge-blue"}">${stats.earned} / 5 스탬프</span>
        </div>
        <div class="progress-track"><div class="progress-fill success" style="width:${pct}%;"></div></div>
      </div>
      <div class="stamp-grid">
        ${stats.stamps
          .map(
            (s, i) => `
          <button type="button" class="stamp-item ${s.done ? "done" : ""}" ${bindAction("click", "goFromStamp", s.id)}>
            <span class="stamp-circle">${s.done ? "✔" : i + 1}</span>
            <span class="flex-1 min-w-0">
              <span class="fw-700 text-sm" style="display:block;">${escapeHtml(s.title)}</span>
              <span class="text-xs text-secondary" style="display:block;">${escapeHtml(s.desc)}</span>
            </span>
            <span class="badge ${s.done ? "badge-green" : "badge-gray"}">${s.done ? "획득" : "도전"}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `;
  }
