// 교직실무 포털 · 통합 검색 · 빠른 실행(Ctrl+K)
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 9. 글로벌 통합 검색 · 커맨드 팔레트 v3.0
  // ==========================================
  const QUICK_COMMANDS = [
    { id: "cmd-travel", keywords: "출장 여비 관내 관외 일비 식비 숙박 계산기", title: "공무원 국내 출장 여비 계산기 열기", desc: "관내·관외 출장 여비 및 공용차량 감액 자동 산출", run: () => window.openTabTool("tab-budget", "budget-sub-tools", "budget-tools", "budgetToolsTravelPane", "출장 여비 계산기") },
    { id: "cmd-contract", keywords: "수의계약 계약 방법 s2b g2b 추정가격 입찰 판별기", title: "물품·용역·공사 계약 방법 판별기 열기", desc: "추정가격 환산 및 1인 수의·S2B·입찰 필수 서류 확인", run: () => window.openTabTool("tab-budget", "budget-sub-tools", "budget-tools", "budgetToolsContractPane", "수의계약 방법 판별") },
    { id: "cmd-settle-sim", keywords: "개산급 정산 등록 시뮬레이터 전산자료 9단계", title: "개산급 정산등록 9단계 시뮬레이터 체험", desc: "카드 영수증 '전산자료' 선택 포함 9단계 모의 실습", run: () => { window.openTabTool("tab-budget", "budget-sub-guide", "budget-guide", "budgetGuideSimPane", "에듀파인 모의 체험"); window.switchEdufineSim("settle"); } },
    { id: "cmd-theme", keywords: "다크 모드 라이트 테마 야간 화면", title: "다크 / 라이트 모드 전환", desc: "화면 테마를 즉시 전환합니다", run: () => document.getElementById("themeToggleBtn").click() },
    { id: "cmd-font", keywords: "큰 글씨 확대 빔프로젝터 발표 폰트", title: "큰 글씨 모드 전환 (가+ / 가-)", desc: "빔프로젝터·연수 발표용 글자 크기를 전환합니다", run: () => document.getElementById("fontScaleToggleBtn").click() },
    { id: "cmd-print-settle", keywords: "정산서 인쇄 a4 학급운영비 출력", title: "학급운영비 공식 정산서 A4 인쇄", desc: "작성 중인 개산급 정산서를 공식 서식으로 인쇄합니다", run: () => window.printSettlementOfficial() },
    { id: "cmd-backup", keywords: "백업 json 내보내기 저장 동기화", title: "내 데이터 백업 파일(.json) 다운로드", desc: "체크리스트·기안함·실습·퀴즈 기록 전체 백업", run: () => window.exportBackupJson() },
    { id: "cmd-rate-basis", keywords: "금액 기준표 한도 단가 강사수당 여비 수의계약 학급운영비 업무추진비 기준 연도", title: "금액 · 한도 기준표 보기", desc: "계산기에 쓰인 강사수당·여비·계약·학급운영비·업무추진비 기준을 한 표로 봅니다", run: () => window.openRateBasisTable() },
    { id: "cmd-ics", keywords: "캘린더 ics 구글 네이버 일정 내보내기 보직 한해살이", title: "보직 업무 캘린더(.ics) 내보내기", desc: "선택한 부서의 미완료 업무를 구글·네이버 캘린더용 파일로 받습니다", run: () => { window.switchMainTab("tab-role", "role-sub-dept"); window.exportRoleIcs(); } },
    { id: "cmd-qr", keywords: "qr 큐알 공유 링크 스캔", title: "현재 화면 QR 코드 공유 열기", desc: "오프라인 QR 코드로 현재 페이지를 즉시 공유합니다", run: () => window.openQrModal() },
    { id: "cmd-present", keywords: "화면 확대 프로젝터 발표 1.4배 고대비 연수", title: "화면 확대(프로젝터) 모드 켜기", desc: "글씨 1.4배·고대비·부가 UI 정리로 강의 화면에 최적화합니다", run: () => document.getElementById("presentModeBtn").click() },
    { id: "cmd-random-quiz", keywords: "10문항 랜덤 퀴즈 모의 테스트 복습 평가", title: "실전 10문항 랜덤 퀴즈 시작", desc: "미응시·오답 우선으로 10문항을 뽑아 바로 풀어봅니다", run: () => { window.switchMainTab("tab-quiz", "quiz-sub-play"); window.startRandomQuiz(10); } },
    { id: "cmd-review", keywords: "검토용 인쇄본 검수 pdf 출력 동료 확인", title: "검토용 인쇄본 열기 (새 창)", desc: "퀴즈 50문항·단골 주제·보강 항목·금액 기준을 인쇄용으로 봅니다", run: () => window.open("review.html", "_blank", "noopener") },
    { id: "cmd-report", keywords: "틀린 내용 알리기 오류 제보 수정 신고 이슈", title: "틀린 내용 알리기 (GitHub 이슈)", desc: "잘못된 금액·규정·해설을 GitHub 이슈로 제보합니다", run: () => window.reportContentIssue("빠른 실행 검색") },
    { id: "cmd-newbie", keywords: "신규 교사 처음 체험 미션 ox 상식 용어 카드 스탬프 입문", title: "신규 교사 3분 체험 · 1분 O/X · 용어 카드 열기", desc: "3분 생존 미션, 1분 O/X 상식, 행정 용어 뒤집기 카드, 성장 스탬프를 엽니다", run: () => window.openNewbieModal() },
    { id: "cmd-ws-timer", keywords: "분임 타이머 3시간 연수 진행 보드 토의 1교시 2교시 3교시", title: "3시간 연수 진행 보드 · 분임 타이머 열기", desc: "23·24·25번 과목별 차시 흐름·토의 질문·카운트다운 타이머", run: () => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsFacilitatorPane", "3시간 연수 진행 보드 · 분임 타이머") },
    { id: "cmd-ws-handover", keywords: "인수인계 카드 업무DB 담당 기한 근거 24번 산출물", title: "업무 인수인계 카드 빌더 열기 (24번 산출물)", desc: "담당·기한·근거·완료 기준이 담긴 A4 인수인계 카드 작성·인쇄", run: () => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsHandoverPane", "업무 인수인계 카드 빌더 (24번)") },
    { id: "cmd-ws-cases", keywords: "돌발 상황 케이스 스터디 대회 출결 품의 변경 행사 상태표 분임", title: "돌발 상황 분임 케이스 스터디 (3종) 열기", desc: "대회 출결 B-01~03 · 품의 수량 변경 · 행사 운영 상태표 실습", run: () => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsCasesPane", "돌발 상황 분임 케이스 스터디") },
    { id: "cmd-ws-classroom", keywords: "학급경영 규칙 루틴 23번 빛깔 학급 문화 모둠 전환", title: "학급경영 루틴 · 학급 경영 계획 1장 (23번)", desc: "교실 4장면 루틴 설계표와 빛깔 있는 학급 경영 계획 작성·인쇄", run: () => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsClassroomPane", "23번 ① 학급경영 · 규칙과 루틴") },
    { id: "cmd-ws-reflection", keywords: "교직관 성찰 브룩필드 4관점 5줄 돌아보기 성장 약속 25번 STEP", title: "교직관 4관점 성찰 · 성장 약속 1장 (25번)", desc: "브룩필드 4관점·5줄 돌아보기·4주 점검일 .ics 캘린더 등록", run: () => window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsReflectionPane", "25번 ③ 교직관 · 성찰과 성장 약속") },
    { id: "cmd-minutes", keywords: "회의 협의록 안건 후속 조치 회신 기한 메신저 요약", title: "회의 협의록 작성기 열기", desc: "협의 내용·결정·후속 조치 표 작성 및 메신저 요약 복사·A4 인쇄", run: () => window.openTabTool("tab-doc", "doc-sub-extra", "doc-extra", "docExtraMinutesPane", "회의 협의록 작성기") },
    { id: "cmd-phrases", keywords: "소통 첫 문장 행정실 동료 학부모 민원 메신저 템플릿 복사", title: "행정실 · 동료 · 학부모 소통 첫 문장 (16종)", desc: "품의 문의·협의 공유·민원 3단계 응대 등 1클릭 복사 템플릿", run: () => window.openTabTool("tab-doc", "doc-sub-extra", "doc-extra", "docExtraPhrasesPane", "소통 첫 문장 템플릿 (16종)") },
    { id: "cmd-redlines", keywords: "첨삭 사례집 공문 보도자료 가정통신문 전후 비교 before after", title: "공문 · 보도자료 Before/After 첨삭 사례집", desc: "기안문·가정통신문·보도자료·협의록 6종 실전 첨삭 비교", run: () => window.openTabTool("tab-doc", "doc-sub-extra", "doc-extra", "docExtraRedlinePane", "공문 · 보도자료 첨삭 사례집") },
    { id: "cmd-audit10", keywords: "감사 지적 TOP 10 사후 품의 쪼개기 경조사비 간식비 체크", title: "학교회계 감사 지적 사례 TOP 10 점검", desc: "현장 최빈출 감사 지적 10대 사례와 예방 자가 점검표", run: () => window.openTabTool("tab-budget", "budget-sub-audit", "budget-audit", "budgetAuditTop10Pane", "학교회계 감사 지적 TOP 10") },
    { id: "cmd-transfer", keywords: "예산 이용 전용 본예산 추경 성립전 학운위 판별기", title: "예산 이용 · 전용 판별기 & 3종 비교", desc: "정책사업 간 이용 vs 전용 vs 전용 제한 과목 3초 판별", run: () => window.openTabTool("tab-budget", "budget-sub-audit", "budget-audit", "budgetAuditTransferPane", "예산 이용 · 전용 판별") }
  ];

  function openSearchModal(opts = {}) {
    const input = document.getElementById("globalSearchModalInput");
    input.value = "";
    activeSearchIdx = -1;
    renderGlobalSearchResults("");
    openModalAccessible("searchModalBackdrop", input, opts);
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

  // 검색어를 띄어쓰기로 나눈 단어가 모두 들어 있으면 찾는다. '개산급정산'처럼 붙여 써도 찾는다.
  function makeMatcher(q) {
    const tokens = q.split(/\s+/).filter(Boolean);
    const compact = q.replace(/\s+/g, "");
    return (...fields) => {
      const text = fields.filter(Boolean).join(" ").toLowerCase();
      return tokens.every((t) => text.includes(t)) || text.replace(/\s+/g, "").includes(compact);
    };
  }

  function highlightTokens(rawText, rawQ) {
    const safe = escapeHtml(rawText);
    const tokens = rawQ.split(/\s+/).filter(Boolean).map((t) => escapeRegex(escapeHtml(t)));
    if (!tokens.length) return safe;
    return safe.replace(new RegExp(`(${tokens.join("|")})`, "gi"), '<mark class="search-hl">$1</mark>');
  }

  // 화면의 도구(카드 제목)와 메뉴(하위 탭)도 검색되게 한 번 모아 둔다.
  let toolSearchIndex = null;
  function getToolSearchIndex() {
    if (toolSearchIndex) return toolSearchIndex;
    toolSearchIndex = [];
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      const tabId = panel.id;
      const tabName = (document.querySelector(`.nav-tab[data-tab="${tabId}"]`)?.textContent || "").replace(/\d+\/\d+/, "").trim();
      panel.querySelectorAll(".tab-hub-card[data-sub]").forEach((btn) => {
        const title = btn.querySelector(".tab-hub-title")?.textContent.trim() || btn.textContent.trim();
        const desc = btn.querySelector(".tab-hub-desc")?.textContent.trim() || `${tabName} > ${title}`;
        let toolGroup = null;
        let toolPane = null;
        try {
          const parsed = JSON.parse(btn.dataset.args || "[]");
          if (parsed.length >= 4) {
            toolGroup = parsed[2];
            toolPane = parsed[3];
          }
        } catch (e) {}
        toolSearchIndex.push({ badge: `메뉴 · ${tabName}`, title, desc, tab: tabId, sub: btn.dataset.sub, toolGroup, toolPane, haystack: `${title} ${desc}` });
      });
      panel.querySelectorAll("h2.card-title").forEach((h, n) => {
        const card = h.closest(".card");
        if (!card) return;
        if (!card.id) card.id = `tool-card-${tabId}-${n}`;
        const sub = card.closest(".sub-panel")?.id || null;
        const subtitle = card.querySelector(".card-subtitle")?.textContent.trim() || "";
        const buttons = [...card.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t) => t.length < 40).join(" ");
        toolSearchIndex.push({ badge: `도구 · ${tabName}`, title: h.textContent.trim(), desc: subtitle, tab: tabId, sub, cardId: card.id, haystack: `${h.textContent} ${subtitle} ${buttons}` });
      });
    });
    return toolSearchIndex;
  }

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
    if (typeof item.glossaryIdx === "number") {
      window.openNewbieGlossaryAt(item.glossaryIdx);
      return;
    }
    if (typeof item.oxIdx === "number") {
      window.openNewbieOxAt(item.oxIdx);
      return;
    }

    if (item.toolGroup && item.toolPane) {
      window.openTabTool(item.tab, item.sub, item.toolGroup, item.toolPane, item.title);
    } else {
      window.switchMainTab(item.tab, item.sub);
    }
    setTimeout(() => {
      if (item.nestedGroup && item.nestedPane) {
        window.switchToolPane(item.nestedGroup, item.nestedPane);
      }
      if (item.phraseQuery) {
        wsPhraseCat = "ALL";
        wsPhraseQuery = item.phraseQuery;
        const pInput = document.getElementById("commPhraseSearchInput");
        if (pInput) pInput.value = item.phraseQuery;
        renderCommPhrases();
      }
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
      } else if (item.cardId) {
        focusAndPulse(item.cardId);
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
    const subPanel = el.closest(".sub-panel");
    const tabPanel = el.closest(".tab-panel");
    if (subPanel && tabPanel && tabPanel.querySelector(".tab-hub")) {
      tabPanel.dataset.view = "tool";
      activateSubTab(tabPanel.id, subPanel.id, false);
    }
    const toolPanel = el.closest("[data-tool-panel-group]");
    if (toolPanel && toolPanel.hidden) {
      window.switchToolPane(toolPanel.dataset.toolPanelGroup, toolPanel.id);
    }
    if (subPanel && tabPanel) syncToolBackTitle(tabPanel, subPanel.id, "");
    const det = el.closest("details");
    if (det && !det.open) det.open = true;
    revealCollapsed(el);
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
    const match = makeMatcher(q);
    QUICK_COMMANDS.forEach((c) => {
      if (match(c.title, c.desc, c.keywords)) {
        results.push({ badge: "⚡ 빠른 실행", title: c.title, desc: c.desc, cmdRun: c.run });
      }
    });
    getToolSearchIndex().forEach((t) => {
      if (match(t.haystack)) results.push(t);
    });
    (appState.savedDrafts || []).forEach((d) => {
      if (match(d.name, d.payload?.bTitle)) {
        results.push({ badge: "내 기안함", title: d.name, desc: `${d.savedAt} 저장된 기안문 불러오기`, tab: "tab-doc", sub: "doc-sub-builder", draftId: d.id });
      }
    });
    window.EDU_DATA.purifiedTerms.forEach((t) => {
      if (match(t.wrong, t.right, t.reason)) {
        results.push({ badge: "공공언어·순화어", title: `${t.wrong} → ${t.right}`, desc: t.reason, tab: "tab-doc", sub: "doc-sub-dict", dictWord: t.wrong });
      }
    });
    window.EDU_DATA.costFinderCases.forEach((c) => {
      if (match(c.category, c.item, c.note)) {
        results.push({ badge: `원가통계비목 (${c.code})`, title: `${c.category} → ${c.item}`, desc: c.note, tab: "tab-budget", sub: "budget-sub-finder", costId: c.id });
      }
    });
    window.EDU_DATA.costItemComparisons.forEach((v) => {
      if (match(v.title, v.leftDesc, v.rightDesc)) {
        results.push({ badge: "비목 8대 비교", title: v.title, desc: `${v.leftName} vs ${v.rightName}`, tab: "tab-budget", sub: "budget-sub-finder" });
      }
    });
    window.EDU_DATA.accountingFaqs.forEach((f) => {
      if (match(f.q, f.a)) {
        results.push({ badge: `학교회계 FAQ · ${f.cat}`, title: f.q, desc: f.a.slice(0, 105) + "...", tab: "tab-quiz", sub: "quiz-sub-faq", faqId: f.id });
      }
    });
    window.EDU_DATA.departments.forEach((d) => {
      d.periods.forEach((p) => p.tasks.forEach((t) => {
        if (match(t.title, t.detail, d.name)) {
          results.push({ badge: `${d.name} (${p.period})`, title: t.title, desc: t.detail, tab: "tab-role", sub: "role-sub-dept", deptId: d.id, taskId: t.id });
        }
      }));
    });
    (appState.customTasks || []).forEach((ct) => {
      if (match(ct.title, (ct.detail || ""))) {
        results.push({ badge: `내 추가 업무 (${ct.month}월)`, title: ct.title, desc: ct.detail || "사용자 추가 업무", tab: "tab-role", sub: "role-sub-dept", deptId: ct.deptId });
      }
    });
    ((window.EDU_DATA.policyTopics && window.EDU_DATA.policyTopics.items) || []).forEach((t) => {
      if (match(t.title, (t.points || []).join(" "), (t.check || []).join(" "), t.sources)) {
        results.push({ badge: "연수 단골 주제", title: t.title, desc: (t.points && t.points[0]) || t.sources, tab: "tab-role", sub: "role-sub-tools", cardId: t.id });
      }
    });
    window.EDU_DATA.shortcuts.forEach((s) => {
      if (match(s.key, s.desc, "단축키")) {
        results.push({ badge: "에듀파인 단축키", title: s.key, desc: s.desc, tab: "tab-doc", sub: "doc-sub-builder", cardId: "homeShortcutsCard" });
      }
    });
    window.EDU_DATA.quizQuestions.forEach((qz, idx) => {
      if (match(qz.q, qz.explanation)) {
        results.push({ badge: `능력평가 퀴즈 #${qz.id}`, title: qz.q, desc: qz.explanation.slice(0, 95) + "...", tab: "tab-quiz", sub: "quiz-sub-play", quizIdx: idx });
      }
    });
    (window.EDU_DATA.newbieGlossary || []).forEach((g, idx) => {
      if (match(g.term, g.easy, g.example, g.cat)) {
        results.push({ badge: `행정 용어 · ${g.cat}`, title: g.term, desc: g.easy, glossaryIdx: idx });
      }
    });
    (window.EDU_DATA.newbieOxQuiz || []).forEach((ox, idx) => {
      if (match(ox.q, ox.exp, ox.cat, "ox")) {
        results.push({ badge: `1분 O/X · ${ox.cat}`, title: ox.q, desc: ox.exp.slice(0, 95) + "...", oxIdx: idx });
      }
    });
    const W = window.EDU_WORKSHOP_DATA;
    if (W) {
      (W.auditTop10 || []).forEach((a) => {
        if (match(a.title, a.bad, a.right, a.basis, "감사 지적")) {
          results.push({ badge: `감사 지적 TOP ${a.rank}`, title: a.title, desc: a.right, tab: "tab-budget", sub: "budget-sub-audit", toolGroup: "budget-audit", toolPane: "budgetAuditTop10Pane" });
        }
      });
      (W.commPhrases || []).forEach((p) => {
        if (match(p.title, p.text, p.cat, "소통 문장")) {
          results.push({ badge: `소통 첫 문장 · ${p.cat}`, title: p.title, desc: p.text.slice(0, 95) + "...", tab: "tab-doc", sub: "doc-sub-extra", toolGroup: "doc-extra", toolPane: "docExtraPhrasesPane", phraseQuery: p.title.split(" ")[0] });
        }
      });
      (W.docRedlines || []).forEach((r) => {
        if (match(r.title, r.type, r.before, r.after, (r.points || []).join(" "), "첨삭")) {
          results.push({ badge: `공문 첨삭 · ${r.type}`, title: r.title, desc: (r.points && r.points[0]) || r.after.slice(0, 90), tab: "tab-doc", sub: "doc-sub-extra", toolGroup: "doc-extra", toolPane: "docExtraRedlinePane" });
        }
      });
      (W.goldenTimelines || []).forEach((g) => {
        if (match(g.title, g.badge, g.note, (g.steps || []).join(" "), "골든타임")) {
          results.push({ badge: `골든타임 · ${g.badge}`, title: g.title, desc: g.steps[0] || g.note, tab: "tab-role", sub: "role-sub-tools", toolGroup: "role-tools", toolPane: "roleToolsPolicyPane", nestedGroup: "role-deep", nestedPane: "roleDeepGoldenPane" });
        }
      });
      (W.leaveComparison || []).forEach((l) => {
        if (match(l.kind, l.when, l.limit, l.proof, l.note, "복무 휴가")) {
          results.push({ badge: "교원 복무 비교", title: `${l.kind} (${l.limit})`, desc: `${l.when} · ${l.proof}`, tab: "tab-role", sub: "role-sub-tools", toolGroup: "role-tools", toolPane: "roleToolsPolicyPane", nestedGroup: "role-deep", nestedPane: "roleDeepLeavePane" });
        }
      });
      (W.digitalRecipes || []).forEach((dr) => {
        if (match(dr.tool, dr.tag, (dr.steps || []).join(" "), dr.samplePrompt, "레시피")) {
          results.push({ badge: `디지털 레시피 · ${dr.tag}`, title: dr.tool, desc: dr.steps[0] || dr.samplePrompt.slice(0, 90), tab: "tab-role", sub: "role-sub-tools", toolGroup: "role-tools", toolPane: "roleToolsGuidePane", cardId: "roleDigitalRecipesCard" });
        }
      });
      (W.classroomRoutines || []).forEach((cr) => {
        if (match(cr.scene, cr.signal, cr.actions, cr.observe, "학급경영 루틴")) {
          results.push({ badge: "23번 학급경영 루틴", title: `교실 루틴 · ${cr.scene}`, desc: `${cr.signal} → ${cr.actions}`, tab: "tab-lab", sub: "lab-sub-workshop", toolGroup: "lab-workshop", toolPane: "wsClassroomPane" });
        }
      });
      (W.reflectionLenses || []).forEach((rl) => {
        if (match(rl.lens, rl.question, rl.source, "브룩필드 교직관 성찰 STEP")) {
          results.push({ badge: "25번 교직관 성찰", title: `브룩필드 4관점 · ${rl.lens}`, desc: rl.question, tab: "tab-lab", sub: "lab-sub-workshop", toolGroup: "lab-workshop", toolPane: "wsReflectionPane" });
        }
      });
    }

    // 제목에 검색어가 그대로 있는 결과를 앞으로 (같은 점수끼리는 원래 순서 유지)
    const compactQ = q.replace(/\s+/g, "");
    const score = (r) => {
      const title = String(r.title || "").toLowerCase();
      if (title.includes(q)) return 3;
      if (title.replace(/\s+/g, "").includes(compactQ)) return 2;
      return q.split(/\s+/).every((t) => title.includes(t)) ? 1 : 0;
    };
    currentSearchResults = results.map((r, i) => ({ r, i, s: score(r) })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.r).slice(0, 24);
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
      .map((r, i) => `<div class="search-result-item ${i === 0 ? "active" : ""}" id="search-opt-${i}" role="option" aria-selected="${i === 0}" ${bindAction("click", "jumpFromSearch", i)}><div class="row-between" style="margin-bottom:0.2rem;"><span class="badge ${r.cmdRun ? "badge-purple" : "badge-blue"}">${escapeHtml(r.badge)}</span><span class="text-xs text-brand fw-700">${r.cmdRun ? "즉시 실행 →" : "바로 이동 →"}</span></div><div class="fw-700" style="font-size:0.91rem;">${highlightTokens(r.title, rawQ)}</div><div class="text-xs text-secondary" style="margin-top:0.15rem;">${highlightTokens(r.desc, rawQ)}</div></div>`)
      .join("");
  }
