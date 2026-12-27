// 교직실무 포털 · 초단순 홈 화면 · 1줄 이어하기 · 참고표 렌더링 · 진행 배지
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 3. 홈 화면 & 참고표 · 통계
  // ==========================================
  function applyHomeLayout() {
    // v3.9: 첫 방문과 재방문 모두 동일한 초단순 Zen 홈 유지 (자동 펼침 대시보드 제거)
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
    window.switchMainTab("tab-lab", "lab-sub-1");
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

    const hiBody = document.getElementById("hierarchyTableBody");
    if (hiBody) {
      hiBody.innerHTML = window.EDU_DATA.itemHierarchy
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
    }

    renderHomeWorkspaceHub();
  }

  function hasMeaningfulData() {
    return (
      (appState.savedDrafts || []).length > 0 ||
      Object.keys(appState.checkedTasks || {}).length > 0 ||
      Object.keys(appState.quizAnswers || {}).length > 0 ||
      Object.values(appState.labsCompleted || {}).some(Boolean) ||
      (appState.customTasks || []).length > 0
    );
  }

  function renderHomeWorkspaceHub() {
    renderStorageNotice();
    const strip = document.getElementById("homeQuickResumeWidget");
    if (!strip) return;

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
      <button type="button" class="home-strip-link" ${bindAction("click", "switchMainTab", "tab-doc", "doc-sub-builder")}>기안문 이어쓰기</button>
      <span class="home-strip-dot" aria-hidden="true">·</span>
      <button type="button" class="home-strip-link${settleUrgent ? " urgent" : ""}" ${bindAction("click", "switchMainTab", "tab-budget", "budget-sub-guide")}>${escapeHtml(settleLabel)}</button>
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
    if (tileDesc) tileDesc.textContent = `실습 ${labsDone}/3 · 50문항 · FAQ`;
  }
