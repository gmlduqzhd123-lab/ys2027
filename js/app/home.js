// 교직실무 포털 · 홈 대시보드 · 이달의 할 일 · 이어하기 · 통계
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 3. 홈 대시보드 & 통계
  // ==========================================
  // 첫 방문자는 깔끔한 핵심 4카드만 보이고, 재방문자·작업 기록이 있는 사용자는 '내 작업 이어하기'가 자동으로 펼쳐진다
  function hasHomeActivity() {
    return (
      hasMeaningfulData() ||
      Boolean(appState.lastBackupAt) ||
      Boolean(appState.builderDraft) ||
      (appState.lintCount || 0) > 0
    );
  }

  function applyHomeLayout() {
    applyHomeModeUi(appState.homeMode === "train" ? "train" : "work");
    const myWorkDetails = document.getElementById("homeMyWorkDetails");
    if (myWorkDetails && !myWorkDetails.dataset.userToggled) {
      myWorkDetails.open = appState.visitCount > 1 || hasHomeActivity();
    }
    if (myWorkDetails && !myWorkDetails.dataset.toggleWired) {
      myWorkDetails.dataset.toggleWired = "1";
      myWorkDetails.addEventListener("toggle", () => {
        myWorkDetails.dataset.userToggled = "1";
      });
    }
  }

  function applyHomeModeUi(mode) {
    const isTrain = mode === "train";
    const workBtn = document.getElementById("homeModeWorkBtn");
    const trainBtn = document.getElementById("homeModeTrainBtn");
    const workPanel = document.getElementById("homeWorkPanel");
    const trainPanel = document.getElementById("homeTrainPanel");
    if (workBtn) {
      workBtn.classList.toggle("active", !isTrain);
      workBtn.setAttribute("aria-selected", String(!isTrain));
    }
    if (trainBtn) {
      trainBtn.classList.toggle("active", isTrain);
      trainBtn.setAttribute("aria-selected", String(isTrain));
    }
    if (workPanel) workPanel.hidden = isTrain;
    if (trainPanel) trainPanel.hidden = !isTrain;
  }

  window.setHomeMode = function (mode) {
    const next = mode === "train" ? "train" : "work";
    appState.homeMode = next;
    applyHomeModeUi(next);
    persistState();
  };

  function renderHomeTrainingRoadmap() {
    const panel = document.getElementById("homeTrainPanel");
    if (!panel) return;
    const labs = appState.labsCompleted || {};
    const labsDone = Object.values(labs).filter(Boolean).length;
    const quizBest = appState.quizBestPct !== null ? `${appState.quizBestPct}점` : "미응시";
    const pct = Math.round(((labsDone + (appState.quizBestPct !== null ? 1 : 0)) / 4) * 100);
    const steps = [
      { no: 1, title: "실습 1 · 성립전 예산 수립 (p.52)", desc: "공생의 길 120만 원 예산 편성 및 간식비 30% 미만 검증", done: Boolean(labs.lab1), tab: "tab-lab", sub: "lab-sub-1" },
      { no: 2, title: "실습 2 · 사전답사 공문 기안 (p.40)", desc: "근거·예산·붙임 1·2 및 끝. 표기 자동 채점", done: Boolean(labs.lab2), tab: "tab-lab", sub: "lab-sub-2" },
      { no: 3, title: "실습 3 · 나만의 업무 추진계획 초안", desc: "사업계획서 초안 작성 및 A4 인쇄 미리보기", done: Boolean(labs.lab3), tab: "tab-lab", sub: "lab-sub-3" },
      { no: 4, title: "실무 퀴즈 & 이수 리포트 인쇄", desc: "10문항 실전 테스트·50문항 종합 평가 및 이수증 출력", done: appState.quizBestPct !== null, tab: "tab-quiz", sub: "quiz-sub-play" }
    ];

    panel.innerHTML = `
      <div class="card-header">
        <div>
          <h2 class="card-title">연수 진행 순서대로 따라 하세요</h2>
          <div class="card-subtitle">실습 1 → 2 → 3 → 퀴즈 순서로 완료하면 이수 리포트가 자동 완성됩니다.</div>
        </div>
        <span class="badge ${labsDone === 3 ? "badge-green" : "badge-blue"}">실습 ${labsDone}/3 · 퀴즈 ${escapeHtml(quizBest)}</span>
      </div>
      <div class="progress-track mb-2"><div class="progress-fill success" style="width:${pct}%;"></div></div>
      <div class="home-roadmap-list mb-2">
        ${steps
          .map(
            (s) => `
          <button type="button" class="home-roadmap-step ${s.done ? "done" : ""}" ${bindAction("click", "switchMainTab", s.tab, s.sub)}>
            <span class="home-step-num">${s.done ? "✔" : s.no}</span>
            <span class="flex-1 min-w-0">
              <span class="home-step-title">${escapeHtml(s.title)}</span>
              <span class="home-step-desc">${escapeHtml(s.desc)}</span>
            </span>
            <span class="badge ${s.done ? "badge-green" : "badge-blue"}">${s.done ? "완료" : "시작 →"}</span>
          </button>
        `
          )
          .join("")}
      </div>
      <div class="surface-box row-between">
        <span class="text-xs text-secondary"><strong>연수 외부 실습 링크</strong> (공통 비밀번호: <strong>123456</strong>)</span>
        <div class="row-wrap">
          <a class="btn btn-sm btn-secondary" href="https://bit.ly/26교직실무실습자료" target="_blank" rel="noopener">참고자료</a>
          <a class="btn btn-sm btn-secondary" href="https://bit.ly/26교직실무실습" target="_blank" rel="noopener">구글 시트</a>
          <a class="btn btn-sm btn-secondary" href="https://bit.ly/26교직실무실습구글폼" target="_blank" rel="noopener">구글 폼</a>
          <button type="button" class="btn btn-sm btn-outline" ${bindAction("click", "copyText", "123456", "공통 비밀번호(123456)가 복사되었습니다.")}>비밀번호 복사</button>
        </div>
      </div>
    `;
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

  function renderHomeDashboard() {
    document.getElementById("modulesOverviewGrid").innerHTML = window.EDU_DATA.modulesOverview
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
    applyMobileCollapse(document.getElementById("modulesOverviewGrid"));

    document.getElementById("shortcutsTableBody").innerHTML = window.EDU_DATA.shortcuts
      .map((s) => `<tr><td class="nowrap"><kbd>${escapeHtml(s.key)}</kbd></td><td>${escapeHtml(s.desc)}</td></tr>`)
      .join("");

    document.getElementById("hierarchyTableBody").innerHTML = window.EDU_DATA.itemHierarchy
      .map(
        (h) => `
      <tr>
        <td><span class="badge badge-gray">${escapeHtml(h.level)}</span></td>
        <td class="fw-800 text-brand">${escapeHtml(h.symbol)}</td>
        <td>${escapeHtml(h.indent)}</td>
        <td class="font-mono text-xs" style="white-space:pre;">${escapeHtml(h.example)}</td>
      </tr>
    `
      )
      .join("");

    renderHomeTrainingRoadmap();
    renderHomeWorkspaceHub();
  }

  window.openRoleMonthView = function () {
    selectedMonth = new Date().getMonth() + 1;
    window.switchMainTab("tab-role", "role-sub-dept");
    renderMonthFilterBar();
    window.setRoleViewMode("month");
  };

  function renderHomeWorkspaceHub() {
    renderStorageNotice();
    const tasksWrap = document.getElementById("homeMonthTasksWidget");
    const resumeWrap = document.getElementById("homeQuickResumeWidget");
    const titleEl = document.getElementById("homeMonthTasksTitle");
    if (!tasksWrap || !resumeWrap) return;

    const curMonth = new Date().getMonth() + 1;
    if (titleEl) titleEl.textContent = `${curMonth}월 이달의 내 보직 할 일`;

    const myDepts = window.EDU_DATA.departments.filter((d) => (appState.selectedDepts || ["dept-academic"]).includes(d.id));
    const monthTasks = [];
    myDepts.forEach((d) => {
      const shortDept = d.name.split(" ")[0];
      d.periods.forEach((p) =>
        p.tasks.forEach((t) => {
          const months = (window.EDU_DATA.taskMonthsMap && window.EDU_DATA.taskMonthsMap[t.id]) || [];
          if (months.includes(curMonth)) monthTasks.push({ id: t.id, title: t.title, dept: shortDept });
        })
      );
      (appState.customTasks || []).forEach((ct) => {
        if (ct.deptId === d.id && ct.month === curMonth) monthTasks.push({ id: ct.id, title: ct.title, dept: `${shortDept}·추가` });
      });
    });

    const doneCnt = monthTasks.filter((t) => appState.checkedTasks && appState.checkedTasks[t.id]).length;
    const sorted = [...monthTasks].sort((a, b) => Number(Boolean(appState.checkedTasks[a.id])) - Number(Boolean(appState.checkedTasks[b.id]))).slice(0, 4);

    const quickDeptPickerHtml = `
      <details class="home-dept-picker">
        <summary>★ 내 담당 부서 빠른 설정 (${myDepts.length}개 선택됨) ▾</summary>
        <div class="row-wrap mt-1">
          ${window.EDU_DATA.departments
            .map((d) => {
              const pinned = (appState.selectedDepts || []).includes(d.id);
              const shortName = d.name.split(" ")[0];
              return `<button type="button" class="search-chip ${pinned ? "search-chip-cmd" : ""}" aria-pressed="${pinned}" ${bindAction("click", "toggleHomeMyDept", d.id)}>${pinned ? "★ " : ""}${escapeHtml(shortName)}</button>`;
            })
            .join("")}
        </div>
      </details>
    `;

    if (monthTasks.length === 0) {
      tasksWrap.innerHTML = `<div class="surface-box text-sm text-muted text-center">${curMonth}월 등록된 내 부서 과업이 없습니다. 아래에서 담당 부서를 변경하거나 보직 탭에서 업무를 추가해 보세요.</div>${quickDeptPickerHtml}`;
    } else {
      const pct = Math.round((doneCnt / monthTasks.length) * 100);
      tasksWrap.innerHTML = `
        <div class="row-between text-xs text-muted mb-1">
          <span>담당 부서: <strong>${escapeHtml(myDepts.map((d) => d.name.split(" ")[0]).join(" · "))}</strong></span>
          <span>완료 ${doneCnt} / ${monthTasks.length} (${pct}%)</span>
        </div>
        <div class="progress-track mb-1"><div class="progress-fill success" style="width:${pct}%;"></div></div>
        <div>
          ${sorted
            .map((t) => {
              const checked = Boolean(appState.checkedTasks && appState.checkedTasks[t.id]);
              return `<label class="check-item ${checked ? "checked" : ""}" style="padding:0.5rem 0.72rem; margin-bottom:0.4rem;">
                <input type="checkbox" ${checked ? "checked" : ""} data-id="${escapeHtml(t.id)}" ${bindAction("change", "toggleDeptTask", "$data.id")} />
                <div class="flex-1 min-w-0">
                  <div class="row-between" style="gap:0.4rem;">
                    <span class="check-title text-sm fw-700 nowrap" style="overflow:hidden; text-overflow:ellipsis;">${escapeHtml(t.title)}</span>
                    <span class="badge badge-blue" style="font-size:0.68rem;">${escapeHtml(t.dept)}</span>
                  </div>
                </div>
              </label>`;
            })
            .join("")}
        </div>
        ${quickDeptPickerHtml}
      `;
    }

    // 우측: 최근 작업 이어하기
    const draftTitle = (appState.builderDraft && appState.builderDraft.bTitle) || localizeExampleText("2026학년도 1학기 현장체험학습 사전답사 실시 계획");
    const draftCnt = (appState.savedDrafts || []).length;

    const received = appState.settlement.received || 0;
    const spent = (appState.settlement.rows || []).reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const remain = received - spent;
    let dTag = "정산 기한 확인";
    let dCls = "badge-blue";
    const dl = settlementDeadline(appState.settlement.endDate);
    if (dl) {
      const diff = dl.diff;
      dTag = diff < 0 ? `마감 D+${Math.abs(diff)}` : diff === 0 ? "오늘 마감" : `마감 D-${diff}`;
      dCls = diff < 0 ? "badge-red" : diff <= 2 ? "badge-amber" : "badge-green";
    }

    const labsDone = Object.values(appState.labsCompleted || {}).filter(Boolean).length;
    const nextLabSub = !appState.labsCompleted.lab1 ? "lab-sub-1" : !appState.labsCompleted.lab2 ? "lab-sub-2" : "lab-sub-3";
    const nextLabText = labsDone === 3 ? "실습 3종 모두 완료!" : !appState.labsCompleted.lab1 ? "다음: 실습 1 (성립전 예산)" : !appState.labsCompleted.lab2 ? "다음: 실습 2 (사전답사 기안문)" : "다음: 실습 3 (업무 추진계획)";

    resumeWrap.innerHTML = `
      <button type="button" class="resume-item" ${bindAction("click", "switchMainTab", "tab-doc", "doc-sub-builder")}>
        <div class="min-w-0 flex-1">
          <div class="text-xs text-muted">임시저장 기안문 · 내 기안함 ${draftCnt}건</div>
          <div class="fw-700 nowrap" style="font-size:0.88rem; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(draftTitle)}</div>
        </div>
        <span class="badge badge-blue">이어쓰기 →</span>
      </button>
      <button type="button" class="resume-item" ${bindAction("click", "switchMainTab", "tab-budget", "budget-sub-guide")}>
        <div class="min-w-0 flex-1">
          <div class="text-xs text-muted">학급운영비 개산급 정산 (${escapeHtml(appState.settlement.className)})</div>
          <div class="tabular-nums fw-700" style="font-size:0.88rem;">집행 ${formatNumber(spent)}원 · 잔액 ${formatNumber(remain)}원</div>
        </div>
        <span class="badge ${dCls}">${escapeHtml(dTag)}</span>
      </button>
      ${renderBackupResumeItem()}
      <button type="button" class="resume-item" ${bindAction("click", "switchMainTab", "tab-lab", nextLabSub)}>
        <div class="min-w-0 flex-1">
          <div class="text-xs text-muted">연수 실습 워크북 (${labsDone} / 3 완료)</div>
          <div class="fw-700" style="font-size:0.88rem;">${escapeHtml(nextLabText)}</div>
        </div>
        <span class="badge ${labsDone === 3 ? "badge-green" : "badge-amber"}">${labsDone === 3 ? "완료 ✔" : "바로 시작 →"}</span>
      </button>
    `;

    const summaryMeta = document.getElementById("homeMyWorkSummaryMeta");
    if (summaryMeta) {
      const parts = [`${curMonth}월 할 일 ${doneCnt}/${monthTasks.length}`];
      if (dl && dl.diff <= 2) parts.push(dTag);
      else parts.push(`실습 ${labsDone}/3`);
      summaryMeta.textContent = parts.join(" · ");
    }

    const roleBadge = document.getElementById("homeCardRoleBadge");
    if (roleBadge) roleBadge.textContent = monthTasks.length ? `${curMonth}월 ${doneCnt}/${monthTasks.length}` : `${curMonth}월 확인`;
    const docBadge = document.getElementById("homeCardDocBadge");
    if (docBadge) docBadge.textContent = draftCnt > 0 ? `기안함 ${draftCnt}건` : "바로 시작";
    const labBadge = document.getElementById("homeCardLabBadge");
    if (labBadge) {
      labBadge.textContent = labsDone === 3 ? "실습 완료 ✔" : `실습 ${labsDone}/3`;
      labBadge.className = `badge ${labsDone === 3 ? "badge-green" : "badge-amber"}`;
    }
  }

  // 홈 '이어하기'에 붙는 백업 알림: 기록이 쌓였는데 오래 백업하지 않았으면 눈에 띄게
  function hasMeaningfulData() {
    return (
      (appState.savedDrafts || []).length > 0 ||
      Object.keys(appState.checkedTasks || {}).length > 0 ||
      Object.keys(appState.quizAnswers || {}).length > 0 ||
      Object.values(appState.labsCompleted || {}).some(Boolean) ||
      (appState.customTasks || []).length > 0
    );
  }

  function renderBackupResumeItem() {
    const last = appState.lastBackupAt ? new Date(appState.lastBackupAt) : null;
    // 달력 날짜로 센다(어제 밤에 백업했으면 오늘 아침엔 '1일 전')
    const days = last && !isNaN(last) ? Math.round((parseLocalDate(localDateStr()) - parseLocalDate(localDateStr(last))) / 86400000) : null;
    const meaningful = hasMeaningfulData();
    let text;
    let badge;
    let cls;
    if (days === null) {
      text = meaningful ? "아직 백업하지 않았습니다 · 브라우저 기록을 지우면 사라져요" : "기록이 쌓이면 백업 파일로 다른 기기에 옮길 수 있어요";
      badge = "지금 백업";
      cls = meaningful ? "badge-amber" : "badge-gray";
    } else {
      text = days === 0 ? "마지막 백업: 오늘" : `마지막 백업: ${days}일 전`;
      badge = days > 14 ? "다시 백업" : "백업됨 ✔";
      cls = days > 14 ? "badge-amber" : "badge-green";
    }
    return `
      <button type="button" class="resume-item" id="homeBackupResume" ${bindAction("click", "exportBackupJson")}>
        <div class="min-w-0 flex-1">
          <div class="text-xs text-muted">내 기록 백업 (.json)</div>
          <div class="fw-700" style="font-size:0.88rem;">${escapeHtml(text)}</div>
        </div>
        <span class="badge ${cls}">${escapeHtml(badge)}</span>
      </button>`;
  }

  window.toggleHomeMyDept = function (deptId) {
    const idx = appState.selectedDepts.indexOf(deptId);
    if (idx >= 0) {
      if (appState.selectedDepts.length <= 1) {
        window.showToast("최소 1개 이상의 담당 부서가 선택되어 있어야 합니다.");
        return;
      }
      appState.selectedDepts.splice(idx, 1);
    } else {
      appState.selectedDepts.push(deptId);
      currentDeptId = deptId;
    }
    saveState();
    if (document.getElementById("deptSelectorBar")?.children.length) renderDepartments();
  };

  function updateDashboardStats() {
    const labsDone = Object.values(appState.labsCompleted || {}).filter(Boolean).length;
    const elLab = document.getElementById("statLabDone");
    if (elLab) elLab.textContent = `${labsDone} / 3`;
    const navBadge = document.getElementById("navLabBadge");
    if (navBadge) navBadge.textContent = `${labsDone}/3`;
    const mobileBadge = document.getElementById("mobileLabBadge");
    if (mobileBadge) mobileBadge.textContent = `${labsDone}/3`;

    const myDepts = new Set(appState.selectedDepts || ["dept-academic"]);
    let totalTasks = 0;
    let checkedCount = 0;
    window.EDU_DATA.departments.forEach((d) => {
      if (!myDepts.has(d.id)) return;
      d.periods.forEach((p) =>
        p.tasks.forEach((t) => {
          totalTasks++;
          if (appState.checkedTasks && appState.checkedTasks[t.id]) checkedCount++;
        })
      );
    });
    (appState.customTasks || []).forEach((ct) => {
      if (!myDepts.has(ct.deptId)) return;
      totalTasks++;
      if (appState.checkedTasks && appState.checkedTasks[ct.id]) checkedCount++;
    });

    const pct = totalTasks > 0 ? Math.round((checkedCount / totalTasks) * 100) : 0;
    const elRole = document.getElementById("statRoleProgress");
    if (elRole) elRole.textContent = `${pct}%`;

    const elQuiz = document.getElementById("statQuizBest");
    if (elQuiz) elQuiz.textContent = appState.quizBestPct !== null ? `${appState.quizBestPct}점` : "- 점";

    const elLint = document.getElementById("statLintCount");
    if (elLint) elLint.textContent = `${appState.lintCount || 0} 회`;

    renderHomeTrainingRoadmap();
  }
