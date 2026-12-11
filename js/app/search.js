// 교직실무 포털 · 통합 검색 · 빠른 실행(Ctrl+K)
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 9. 글로벌 통합 검색 · 커맨드 팔레트 v3.0
  // ==========================================
  const QUICK_COMMANDS = [
    { id: "cmd-travel", keywords: "출장 여비 관내 관외 일비 식비 숙박 계산기", title: "공무원 국내 출장 여비 계산기 열기", desc: "관내·관외 출장 여비 및 공용차량 감액 자동 산출", run: () => window.switchMainTab("tab-budget", "budget-sub-tools") },
    { id: "cmd-contract", keywords: "수의계약 계약 방법 s2b g2b 추정가격 입찰 판별기", title: "물품·용역·공사 계약 방법 판별기 열기", desc: "추정가격 환산 및 1인 수의·S2B·입찰 필수 서류 확인", run: () => window.switchMainTab("tab-budget", "budget-sub-tools") },
    { id: "cmd-settle-sim", keywords: "개산급 정산 등록 시뮬레이터 전산자료 9단계", title: "개산급 정산등록 9단계 시뮬레이터 체험", desc: "카드 영수증 '전산자료' 선택 포함 9단계 모의 실습", run: () => { window.switchMainTab("tab-budget", "budget-sub-guide"); window.switchEdufineSim("settle"); } },
    { id: "cmd-theme", keywords: "다크 모드 라이트 테마 야간 화면", title: "다크 / 라이트 모드 전환", desc: "화면 테마를 즉시 전환합니다", run: () => document.getElementById("themeToggleBtn").click() },
    { id: "cmd-font", keywords: "큰 글씨 확대 빔프로젝터 발표 폰트", title: "큰 글씨 모드 전환 (가+ / 가-)", desc: "빔프로젝터·연수 발표용 글자 크기를 전환합니다", run: () => document.getElementById("fontScaleToggleBtn").click() },
    { id: "cmd-print-settle", keywords: "정산서 인쇄 a4 학급운영비 출력", title: "학급운영비 공식 정산서 A4 인쇄", desc: "작성 중인 개산급 정산서를 공식 서식으로 인쇄합니다", run: () => window.printSettlementOfficial() },
    { id: "cmd-backup", keywords: "백업 json 내보내기 저장 동기화", title: "내 데이터 백업 파일(.json) 다운로드", desc: "체크리스트·기안함·실습·퀴즈 기록 전체 백업", run: () => window.exportBackupJson() },
    { id: "cmd-qr", keywords: "qr 큐알 공유 링크 스캔", title: "현재 화면 QR 코드 공유 열기", desc: "오프라인 QR 코드로 현재 페이지를 즉시 공유합니다", run: () => window.openQrModal() }
  ];

  function openSearchModal() {
    const input = document.getElementById("globalSearchModalInput");
    input.value = "";
    activeSearchIdx = -1;
    renderGlobalSearchResults("");
    openModalAccessible("searchModalBackdrop", input);
  }

  window.closeSearchModal = function () {
    closeModalAccessible("searchModalBackdrop");
  };

  window.applySearchChip = function (keyword) {
    const input = document.getElementById("globalSearchModalInput");
    if (!input) return;
    input.value = keyword;
    input.focus();
    renderGlobalSearchResults(keyword);
  };

  window.clearRecentSearches = function () {
    appState.recentSearches = [];
    saveState();
    renderGlobalSearchResults("");
  };

  window.runQuickCommandById = function (cmdId) {
    const cmd = QUICK_COMMANDS.find((c) => c.id === cmdId);
    if (!cmd) return;
    window.closeSearchModal();
    cmd.run();
  };

  function recordRecentSearch(q) {
    const clean = String(q || "").trim();
    if (!clean || clean.length < 2) return;
    const prev = (appState.recentSearches || []).filter((item) => item !== clean);
    prev.unshift(clean);
    appState.recentSearches = prev.slice(0, 6);
    saveState();
  }

  function handleSearchModalKeydown(e) {
    if (currentSearchResults.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); activeSearchIdx = (activeSearchIdx + 1) % currentSearchResults.length; updateActiveSearchItem(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); activeSearchIdx = (activeSearchIdx - 1 + currentSearchResults.length) % currentSearchResults.length; updateActiveSearchItem(); }
    else if (e.key === "Enter" && activeSearchIdx >= 0) { e.preventDefault(); window.jumpFromSearch(activeSearchIdx); }
  }

  function updateActiveSearchItem() {
    document.querySelectorAll(".search-result-item").forEach((el, idx) => {
      const on = idx === activeSearchIdx;
      el.classList.toggle("active", on);
      el.setAttribute("aria-selected", String(on));
      if (on) el.scrollIntoView({ block: "nearest" });
    });
    document.getElementById("globalSearchModalInput").setAttribute("aria-activedescendant", `search-opt-${activeSearchIdx}`);
  }

  window.jumpFromSearch = function (idx) {
    const item = currentSearchResults[idx];
    if (!item) return;
    const currentInput = document.getElementById("globalSearchModalInput")?.value || "";
    recordRecentSearch(currentInput);
    window.closeSearchModal();

    if (item.cmdRun) {
      item.cmdRun();
      return;
    }

    window.switchMainTab(item.tab, item.sub);
    setTimeout(() => {
      if (item.faqId) {
        document.getElementById("faqCatFilter").value = "ALL";
        document.getElementById("faqSearchInput").value = "";
        renderFaqList(item.faqId);
        focusAndPulse(`faq-box-${item.faqId}`);
      } else if (item.deptId) {
        roleViewMode = "dept";
        currentDeptId = item.deptId;
        window.setRoleViewMode("dept");
        focusAndPulse(item.taskId ? `role-task-${item.taskId}` : `dept-panel-${item.deptId}`);
      } else if (item.costId) {
        document.getElementById("costTargetFilter").value = "ALL";
        document.getElementById("costSearchInput").value = "";
        renderCostFinder();
        focusAndPulse(`cost-card-${item.costId}`);
      } else if (item.dictWord) {
        document.getElementById("dictCategoryFilter").value = "ALL";
        document.getElementById("dictSearchInput").value = item.dictWord;
        renderPurifiedDict();
      } else if (item.draftId) {
        window.loadSavedDraft(item.draftId);
      } else if (typeof item.quizIdx === "number") {
        document.getElementById("quizCategoryFilter").value = "ALL";
        quizMode = "focus";
        quizFocusIndex = item.quizIdx;
        window.setQuizMode("focus");
        quizFocusIndex = item.quizIdx;
        renderQuiz();
      }
    }, 80);
  };

  function focusAndPulse(elId) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    el.classList.remove("flash-highlight");
    void el.offsetWidth;
    el.classList.add("flash-highlight");
  }

  function renderGlobalSearchResults(query) {
    const rawQ = query.trim();
    const q = rawQ.toLowerCase();
    const box = document.getElementById("globalSearchResults");
    activeSearchIdx = -1;
    if (!q) {
      currentSearchResults = [];
      const recKeywords = ["개산급", "출장 여비", "수의계약", "일반강사", "교육운영비", "익일", "연계반송", "경조사비", "봉사료"];
      const recent = appState.recentSearches || [];
      box.innerHTML = `
        <div class="stack-md">
          ${
            recent.length > 0
              ? `<div>
                  <div class="row-between mb-1"><span class="text-xs text-muted fw-700">최근 검색어</span><button type="button" class="btn btn-sm btn-secondary" style="padding:0.15rem 0.5rem; font-size:0.72rem;" ${bindAction("click", "clearRecentSearches")}>지우기</button></div>
                  <div class="row-wrap">${recent.map((r) => `<button type="button" class="search-chip" data-keyword="${escapeHtml(r)}" ${bindAction("click", "applySearchChip", "$data.keyword")}>${escapeHtml(r)}</button>`).join("")}</div>
                </div>`
              : ""
          }
          <div>
            <div class="text-xs text-muted mb-1 fw-700">추천 검색어 (클릭하여 바로 검색)</div>
            <div class="row-wrap">${recKeywords.map((k) => `<button type="button" class="search-chip" data-keyword="${escapeHtml(k)}" ${bindAction("click", "applySearchChip", "$data.keyword")}>${escapeHtml(k)}</button>`).join("")}</div>
          </div>
          <div>
            <div class="text-xs text-muted mb-1 fw-700">빠른 실행 명령 (커맨드 팔레트)</div>
            <div class="row-wrap">
              ${QUICK_COMMANDS.map((c) => `<button type="button" class="search-chip search-chip-cmd" ${bindAction("click", "runQuickCommandById", c.id)}>⚡ ${escapeHtml(c.title)}</button>`).join("")}
            </div>
          </div>
        </div>
      `;
      return;
    }

    const results = [];
    QUICK_COMMANDS.forEach((c) => {
      if (c.title.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q)) {
        results.push({ badge: "⚡ 빠른 실행", title: c.title, desc: c.desc, cmdRun: c.run });
      }
    });
    (appState.savedDrafts || []).forEach((d) => {
      if (d.name.toLowerCase().includes(q) || (d.payload?.bTitle || "").toLowerCase().includes(q)) {
        results.push({ badge: "내 기안함", title: d.name, desc: `${d.savedAt} 저장된 기안문 불러오기`, tab: "tab-doc", sub: "doc-sub-builder", draftId: d.id });
      }
    });
    window.EDU_DATA.purifiedTerms.forEach((t) => {
      if (t.wrong.toLowerCase().includes(q) || t.right.toLowerCase().includes(q) || t.reason.toLowerCase().includes(q)) {
        results.push({ badge: "공공언어·순화어", title: `${t.wrong} → ${t.right}`, desc: t.reason, tab: "tab-doc", sub: "doc-sub-dict", dictWord: t.wrong });
      }
    });
    window.EDU_DATA.costFinderCases.forEach((c) => {
      if (c.category.toLowerCase().includes(q) || c.item.toLowerCase().includes(q) || c.note.toLowerCase().includes(q)) {
        results.push({ badge: `원가통계비목 (${c.code})`, title: `${c.category} → ${c.item}`, desc: c.note, tab: "tab-budget", sub: "budget-sub-finder", costId: c.id });
      }
    });
    window.EDU_DATA.costItemComparisons.forEach((v) => {
      if (v.title.toLowerCase().includes(q) || v.leftDesc.toLowerCase().includes(q) || v.rightDesc.toLowerCase().includes(q)) {
        results.push({ badge: "비목 8대 비교", title: v.title, desc: `${v.leftName} vs ${v.rightName}`, tab: "tab-budget", sub: "budget-sub-finder" });
      }
    });
    window.EDU_DATA.accountingFaqs.forEach((f) => {
      if (f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)) {
        results.push({ badge: `학교회계 FAQ · ${f.cat}`, title: f.q, desc: f.a.slice(0, 105) + "...", tab: "tab-quiz", sub: "quiz-sub-faq", faqId: f.id });
      }
    });
    window.EDU_DATA.departments.forEach((d) => {
      d.periods.forEach((p) => p.tasks.forEach((t) => {
        if (t.title.toLowerCase().includes(q) || t.detail.toLowerCase().includes(q) || d.name.toLowerCase().includes(q)) {
          results.push({ badge: `${d.name} (${p.period})`, title: t.title, desc: t.detail, tab: "tab-role", sub: "role-sub-dept", deptId: d.id, taskId: t.id });
        }
      }));
    });
    (appState.customTasks || []).forEach((ct) => {
      if (ct.title.toLowerCase().includes(q) || (ct.detail || "").toLowerCase().includes(q)) {
        results.push({ badge: `내 추가 업무 (${ct.month}월)`, title: ct.title, desc: ct.detail || "사용자 추가 업무", tab: "tab-role", sub: "role-sub-dept", deptId: ct.deptId });
      }
    });
    window.EDU_DATA.shortcuts.forEach((s) => {
      if (s.key.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q)) {
        results.push({ badge: "에듀파인 단축키", title: s.key, desc: s.desc, tab: "tab-home" });
      }
    });
    window.EDU_DATA.quizQuestions.forEach((qz, idx) => {
      if (qz.q.toLowerCase().includes(q) || qz.explanation.toLowerCase().includes(q)) {
        results.push({ badge: `능력평가 퀴즈 #${qz.id}`, title: qz.q, desc: qz.explanation.slice(0, 95) + "...", tab: "tab-quiz", sub: "quiz-sub-play", quizIdx: idx });
      }
    });

    currentSearchResults = results.slice(0, 24);
    const input = document.getElementById("globalSearchModalInput");
    const status = document.getElementById("globalSearchStatus");
    if (currentSearchResults.length === 0) {
      box.innerHTML = `<div class="text-muted text-center" style="padding:1.5rem;">'${escapeHtml(rawQ)}'에 대한 검색 결과가 없습니다.</div>`;
      if (status) status.textContent = "검색 결과가 없습니다.";
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      return;
    }

    activeSearchIdx = 0;
    if (status) status.textContent = `검색 결과 ${currentSearchResults.length}건. 위아래 화살표로 고르고 Enter로 이동합니다.`;
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-activedescendant", "search-opt-0");
    box.innerHTML = currentSearchResults
      .map((r, i) => `<div class="search-result-item ${i === 0 ? "active" : ""}" id="search-opt-${i}" role="option" aria-selected="${i === 0}" ${bindAction("click", "jumpFromSearch", i)}><div class="row-between" style="margin-bottom:0.2rem;"><span class="badge ${r.cmdRun ? "badge-purple" : "badge-blue"}">${escapeHtml(r.badge)}</span><span class="text-xs text-brand fw-700">${r.cmdRun ? "즉시 실행 →" : "바로 이동 →"}</span></div><div class="fw-700" style="font-size:0.91rem;">${highlightText(r.title, rawQ)}</div><div class="text-xs text-secondary" style="margin-top:0.15rem;">${highlightText(r.desc, rawQ)}</div></div>`)
      .join("");
  }
