// 교직실무 포털 · 8대 보직 한해살이 · 월별 타임라인 · 캘린더(.ics) · AI 프롬프트 개인정보 가드
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 6. MODULE 4: 8대 보직 한해살이 (학년도 동적 .ics + 커스텀 업무 포함) & AI PII 가드
  // ==========================================
  function renderPolicyTopics() {
    const P = window.EDU_DATA.policyTopics;
    const grid = document.getElementById("policyTopicsGrid");
    if (!P || !grid) return;
    grid.innerHTML = P.items
      .map(
        (t) => `<div class="surface-box" id="${escapeHtml(t.id)}">
          <div class="fw-800 text-brand" style="font-size:0.95rem; margin-bottom:0.45rem;">${escapeHtml(t.title)}</div>
          <ul class="stack-sm text-sm" style="padding-left:1.1rem;">${t.points.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
          <div class="text-xs fw-700 mt-1">꼭 확인할 것</div>
          <ul class="text-xs text-secondary" style="padding-left:1.1rem;">${t.check.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
          <div class="quiz-source">근거: ${escapeHtml(t.sources)} · ${escapeHtml(P.asOf)} 기준 ${reportIssueButton(`연수 단골 주제: ${t.title}`)}</div>
        </div>`
      )
      .join("");
    applyMobileCollapse(grid);
  }

  function initRoleModule() {
    renderPolicyTopics();
    // 캘린더 내보내기 학년도: 올해와 다음 학년도. 11월부터는 다음 학년도를 미리 고른다.
    const sy = currentSchoolYear();
    const now = new Date();
    const pick = now.getMonth() >= 10 || now.getMonth() <= 1 ? sy + 1 : sy;
    document.getElementById("icsYearSelect").innerHTML = [sy, sy + 1].map((y) => `<option value="${y}"${y === pick ? " selected" : ""}>${y}학년도</option>`).join("");
    document.getElementById("customTaskDept").innerHTML = window.EDU_DATA.departments.map((d) => `<option value="${d.id}">${escapeHtml(d.name)}</option>`).join("");
    document.getElementById("customTaskMonth").value = String(selectedMonth);
    const searchEl = document.getElementById("roleSearchInput");
    if (searchEl) {
      searchEl.addEventListener("input", (e) => {
        roleSearchQuery = e.target.value.trim();
        const clearBtn = document.getElementById("roleSearchClearBtn");
        if (clearBtn) clearBtn.hidden = !roleSearchQuery;
        renderDepartments();
      });
    }
    renderMonthFilterBar();
    renderDepartments();

    document.getElementById("aiTaskSelect").addEventListener("change", generateAiPrompt);
    document.getElementById("aiKeywordsInput").addEventListener("input", generateAiPrompt);
    generateAiPrompt();
  }

  window.setRoleViewMode = function (mode) {
    roleViewMode = mode;
    document.getElementById("roleViewDeptBtn").className = `btn btn-sm ${mode === "dept" ? "btn-primary" : "btn-secondary"}`;
    document.getElementById("roleViewMonthBtn").className = `btn btn-sm ${mode === "month" ? "btn-primary" : "btn-secondary"}`;
    document.getElementById("monthFilterWrap").style.display = mode === "month" ? "block" : "none";
    renderDepartments();
  };

  window.selectMonthFilter = function (month) {
    selectedMonth = month;
    renderMonthFilterBar();
    renderDepartments();
  };

  function renderMonthFilterBar() {
    const months = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];
    const bar = document.getElementById("monthFilterBar");
    if (!bar) return;
    bar.innerHTML = months.map((m) => `<button type="button" class="month-chip ${selectedMonth === m ? "active" : ""}" ${bindAction("click", "selectMonthFilter", m)}>${m}월</button>`).join("");
  }

  window.selectOrToggleDepartment = function (deptId) {
    if (roleViewMode === "month") {
      const idx = appState.selectedDepts.indexOf(deptId);
      if (idx >= 0) {
        if (appState.selectedDepts.length > 1) appState.selectedDepts.splice(idx, 1);
        else return window.showToast("최소 1개 이상의 담당 부서가 선택되어 있어야 합니다.");
      } else {
        appState.selectedDepts.push(deptId);
      }
      saveState();
      renderDepartments();
    } else {
      // 부서별 상세 보기에서는 단순 열람만 수행 (내 담당 부서 목록 오염 방지)
      currentDeptId = deptId;
      renderDepartments();
    }
  };

  window.togglePinMyDept = function (deptId) {
    const idx = appState.selectedDepts.indexOf(deptId);
    const dept = window.EDU_DATA.departments.find((d) => d.id === deptId);
    const label = dept ? dept.name.split(" ")[0] : "부서";
    if (idx >= 0) {
      if (appState.selectedDepts.length <= 1) {
        window.showToast("최소 1개 이상의 담당 부서가 지정되어 있어야 합니다.");
        return;
      }
      appState.selectedDepts.splice(idx, 1);
      window.showToast(`'${label}'을(를) 내 담당 부서에서 해제했습니다.`);
    } else {
      appState.selectedDepts.push(deptId);
      window.showToast(`'${label}'을(를) 내 담당 부서(★)로 지정했습니다. 홈과 월별 뷰에 반영됩니다.`);
    }
    saveState();
    renderDepartments();
  };

  window.toggleRoleUncheckedOnly = function () {
    roleUncheckedOnly = !roleUncheckedOnly;
    const btn = document.getElementById("roleUncheckedFilterBtn");
    if (btn) {
      btn.className = `btn btn-sm ${roleUncheckedOnly ? "btn-primary" : "btn-secondary"}`;
      btn.setAttribute("aria-pressed", String(roleUncheckedOnly));
    }
    renderDepartments();
  };

  window.clearRoleSearch = function () {
    roleSearchQuery = "";
    const input = document.getElementById("roleSearchInput");
    if (input) input.value = "";
    const clearBtn = document.getElementById("roleSearchClearBtn");
    if (clearBtn) clearBtn.hidden = true;
    renderDepartments();
  };

  function matchesRoleQuery(q, ...fields) {
    if (!q) return true;
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
    const text = fields.filter(Boolean).join(" ").toLowerCase();
    return tokens.every((tok) => text.includes(tok));
  }

  window.toggleDeptTask = function (taskId) {
    appState.checkedTasks[taskId] = !appState.checkedTasks[taskId];
    saveState();
    renderDepartments();
  };

  window.addCustomRoleTask = function () {
    const deptId = document.getElementById("customTaskDept").value;
    const month = parseInt(document.getElementById("customTaskMonth").value, 10) || 3;
    const title = document.getElementById("customTaskTitle").value.trim();
    if (!title) return window.showToast("추가할 업무 내용을 입력해 주세요.");
    appState.customTasks.push({ id: "custom-" + Date.now(), deptId, month, title, detail: `${month}월 우리 학교 특색·사용자 추가 업무` });
    if (!appState.selectedDepts.includes(deptId)) appState.selectedDepts.push(deptId);
    document.getElementById("customTaskTitle").value = "";
    saveState();
    renderDepartments();
    window.showToast("나만의 학교 업무가 추가되었습니다.");
  };

  window.deleteCustomRoleTask = function (taskId, e) {
    if (e) e.stopPropagation();
    const wasChecked = Boolean(appState.checkedTasks[taskId]);
    delete appState.checkedTasks[taskId];
    removeWithUndo({
      get: () => appState.customTasks,
      set: (tasks) => { appState.customTasks = tasks; },
      match: (t) => t.id === taskId,
      message: "추가한 업무를 지웠습니다.",
      after: () => { saveState(); renderDepartments(); },
      restore: () => { if (wasChecked) appState.checkedTasks[taskId] = true; }
    });
  };

  function getDeptTaskStats(dept) {
    let total = 0;
    let done = 0;
    dept.periods.forEach((p) => p.tasks.forEach((t) => { total++; if (appState.checkedTasks[t.id]) done++; }));
    (appState.customTasks || []).forEach((ct) => { if (ct.deptId === dept.id) { total++; if (appState.checkedTasks[ct.id]) done++; } });
    return { total, done };
  }

  // 강의안에 없는 일반 업무 예시(보강)는 따로 표시한다.
  function extraBadge(t) {
    return t.extra ? ` <span class="badge badge-gray" title="강의안 외 보강 항목: 학교마다 업무 분장이 다르니 우리 학교 분장표를 확인하세요">보강</span>` : "";
  }

  function renderDepartments() {
    document.getElementById("deptSelectorBar").innerHTML = window.EDU_DATA.departments
      .map((d) => {
        const { total, done } = getDeptTaskStats(d);
        const isPinned = appState.selectedDepts.includes(d.id);
        const isSelected = roleViewMode === "month" ? isPinned : d.id === currentDeptId;
        const prefix = roleViewMode === "month" ? (isPinned ? "☑ " : "☐ ") : isPinned ? "★ " : "";
        return `<button type="button" class="btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "selectOrToggleDepartment", d.id)}><span>${prefix}${escapeHtml(d.name)}</span><span class="badge ${isSelected ? "badge-gray" : "badge-blue"}">${done}/${total}</span></button>`;
      })
      .join("");

    const detail = document.getElementById("deptDetailContainer");
    if (roleViewMode === "month") {
      const myDepts = window.EDU_DATA.departments.filter((d) => appState.selectedDepts.includes(d.id));
      const monthTasks = [];
      myDepts.forEach((d) => {
        d.periods.forEach((p) => p.tasks.forEach((t) => {
          const months = (window.EDU_DATA.taskMonthsMap && window.EDU_DATA.taskMonthsMap[t.id]) || [];
          if (months.includes(selectedMonth)) monthTasks.push({ ...t, deptName: d.name, period: p.period, isCustom: false });
        }));
        (appState.customTasks || []).forEach((ct) => {
          if (ct.deptId === d.id && ct.month === selectedMonth) monthTasks.push({ ...ct, deptName: d.name, period: `${selectedMonth}월 추가 업무`, isCustom: true });
        });
      });

      const doneCnt = monthTasks.filter((t) => appState.checkedTasks[t.id]).length;
      const pct = monthTasks.length > 0 ? Math.round((doneCnt / monthTasks.length) * 100) : 0;
      let shownTasks = roleUncheckedOnly ? monthTasks.filter((t) => !appState.checkedTasks[t.id]) : monthTasks;
      if (roleSearchQuery) {
        shownTasks = shownTasks.filter((t) => matchesRoleQuery(roleSearchQuery, t.title, t.detail, t.deptName, t.period));
      }
      detail.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div><h2 class="card-title">${selectedMonth}월 이달의 필수 보직 업무 (${myDepts.map((d) => d.name.split(" ")[0]).join(" · ")})</h2><div class="card-subtitle">${roleSearchQuery ? `'${escapeHtml(roleSearchQuery)}' 검색 결과 ${shownTasks.length}건` : `선택된 ${myDepts.length}개 담당 부서의 ${selectedMonth}월 과업을 한눈에 관리합니다.`}</div></div>
            <div class="text-right" style="min-width:180px;"><div class="text-xs fw-700" style="margin-bottom:0.25rem;">${selectedMonth}월 달성률: ${pct}% (${doneCnt}/${monthTasks.length})</div><div class="progress-track"><div class="progress-fill success" style="width:${pct}%;"></div></div></div>
          </div>
          ${shownTasks.length === 0 ? `<div class="surface-box text-muted text-center" style="padding:1.5rem;">${roleSearchQuery ? `'${escapeHtml(roleSearchQuery)}'와 일치하는 ${selectedMonth}월 업무가 없습니다.` : monthTasks.length === 0 ? `${selectedMonth}월 예정된 기본 과업이 없습니다.` : `${selectedMonth}월 미완료 업무를 모두 마쳤습니다!`}</div>` : `<div class="grid-2">${shownTasks.map((t) => {
            const checked = Boolean(appState.checkedTasks[t.id]);
            return `<label class="check-item ${checked ? "checked" : ""}" id="role-task-${escapeHtml(t.id)}"><input type="checkbox" ${checked ? "checked" : ""} data-id="${escapeHtml(t.id)}" ${bindAction("change", "toggleDeptTask", "$data.id")} /><div class="flex-1"><div class="row-between"><span class="badge badge-blue">${escapeHtml(t.deptName)}</span>${t.isCustom ? `<button type="button" class="btn btn-sm btn-secondary" data-id="${escapeHtml(t.id)}" ${bindAction("click", "deleteCustomRoleTask", "$data.id", "$event")}>삭제</button>` : `<span class="text-xs text-muted">${escapeHtml(t.period)}</span>`}</div><div class="check-title fw-700" style="font-size:0.89rem; margin-top:0.25rem;">${highlightText(t.title, roleSearchQuery)}${extraBadge(t)}</div><div class="text-xs text-secondary">${highlightText(t.detail, roleSearchQuery)}</div></div></label>`;
          }).join("")}</div>`}
        </div>
      `;
      return;
    }

    if (roleSearchQuery) {
      const hits = [];
      window.EDU_DATA.departments.forEach((d) => {
        d.periods.forEach((p) => {
          p.tasks.forEach((t) => {
            if (roleUncheckedOnly && appState.checkedTasks[t.id]) return;
            if (matchesRoleQuery(roleSearchQuery, d.name, p.period, t.title, t.detail)) {
              hits.push({ ...t, deptName: d.name, period: p.period, isCustom: false });
            }
          });
        });
        (appState.customTasks || []).forEach((ct) => {
          if (ct.deptId !== d.id) return;
          if (roleUncheckedOnly && appState.checkedTasks[ct.id]) return;
          if (matchesRoleQuery(roleSearchQuery, d.name, `${ct.month}월`, ct.title, ct.detail)) {
            hits.push({ ...ct, deptName: d.name, period: `${ct.month}월 추가 업무`, isCustom: true });
          }
        });
      });
      detail.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">전체 부서 업무 검색 결과 <span class="badge badge-blue">${hits.length}건</span></h2>
              <div class="card-subtitle">'${escapeHtml(roleSearchQuery)}' 키워드로 전체 ${window.EDU_DATA.departments.length}개 부서에서 찾았습니다.</div>
            </div>
            <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "clearRoleSearch")}>검색 초기화</button>
          </div>
          ${hits.length === 0 ? `<div class="surface-box text-muted text-center" style="padding:1.5rem;">'${escapeHtml(roleSearchQuery)}'와 일치하는 보직 업무가 없습니다.</div>` : `<div class="grid-2">${hits.map((t) => {
            const checked = Boolean(appState.checkedTasks[t.id]);
            return `<label class="check-item ${checked ? "checked" : ""}" id="role-task-${escapeHtml(t.id)}"><input type="checkbox" ${checked ? "checked" : ""} data-id="${escapeHtml(t.id)}" ${bindAction("change", "toggleDeptTask", "$data.id")} /><div class="flex-1"><div class="row-between"><span class="badge badge-blue">${escapeHtml(t.deptName)}</span><span class="text-xs text-muted">${escapeHtml(t.period)}</span></div><div class="check-title fw-700" style="font-size:0.88rem; margin-top:0.25rem;">${highlightText(t.title, roleSearchQuery)}${extraBadge(t)}</div><div class="text-xs text-secondary">${highlightText(t.detail, roleSearchQuery)}</div></div></label>`;
          }).join("")}</div>`}
        </div>
      `;
      return;
    }

    const dept = window.EDU_DATA.departments.find((d) => d.id === currentDeptId) || window.EDU_DATA.departments[0];
    const { total: deptTotal, done: deptDone } = getDeptTaskStats(dept);
    const deptPct = deptTotal > 0 ? Math.round((deptDone / deptTotal) * 100) : 0;
    const isPinnedDept = appState.selectedDepts.includes(dept.id);
    const myCustomForDept = (appState.customTasks || []).filter((ct) => ct.deptId === dept.id && (!roleUncheckedOnly || !appState.checkedTasks[ct.id]));

    detail.innerHTML = `
      <div class="card" id="dept-panel-${dept.id}">
        <div class="card-header">
          <div>
            <h2 class="card-title">${escapeHtml(dept.name)} 연간 한해살이 <span class="badge badge-blue">${escapeHtml(dept.badge)}</span></h2>
            <div class="card-subtitle">${escapeHtml(dept.desc)}</div>
          </div>
          <div class="row-wrap">
            <button type="button" class="btn btn-sm ${isPinnedDept ? "btn-primary" : "btn-outline"}" aria-pressed="${isPinnedDept}" ${bindAction("click", "togglePinMyDept", dept.id)}>${isPinnedDept ? "★ 내 담당 부서" : "☆ 내 담당 부서로 지정"}</button>
            <div class="text-right" style="min-width:170px;"><div class="text-xs fw-700" style="margin-bottom:0.25rem;">부서 달성률: ${deptPct}% (${deptDone}/${deptTotal})</div><div class="progress-track"><div class="progress-fill success" style="width:${deptPct}%;"></div></div></div>
          </div>
        </div>
        <div class="grid-3">
          ${dept.periods.map((p) => {
            const periodTasks = roleUncheckedOnly ? p.tasks.filter((t) => !appState.checkedTasks[t.id]) : p.tasks;
            return `<div class="surface-box"><div class="fw-800 text-brand" style="font-size:0.94rem; margin-bottom:0.7rem;">${escapeHtml(p.period)}</div>${
              periodTasks.length === 0
                ? `<div class="text-xs text-muted">이 시기 미완료 과업이 없습니다.</div>`
                : periodTasks.map((t) => {
                    const isChecked = Boolean(appState.checkedTasks[t.id]);
                    return `<label class="check-item ${isChecked ? "checked" : ""}" id="role-task-${escapeHtml(t.id)}"><input type="checkbox" ${isChecked ? "checked" : ""} data-id="${escapeHtml(t.id)}" ${bindAction("change", "toggleDeptTask", "$data.id")} /><div><div class="check-title fw-700" style="font-size:0.86rem;">${escapeHtml(t.title)}${extraBadge(t)}</div><div class="text-xs text-secondary" style="margin-top:0.15rem;">${escapeHtml(t.detail)}</div></div></label>`;
                  }).join("")
            }</div>`;
          }).join("")}
        </div>
        ${myCustomForDept.length > 0 ? `<div class="surface-box mt-2"><div class="fw-800" style="font-size:0.9rem; margin-bottom:0.55rem; color:var(--purple);">우리 학교 추가 업무 (${myCustomForDept.length}건)</div><div class="grid-2">${myCustomForDept.map((ct) => {
          const isChecked = Boolean(appState.checkedTasks[ct.id]);
          return `<label class="check-item ${isChecked ? "checked" : ""}"><input type="checkbox" ${isChecked ? "checked" : ""} data-id="${escapeHtml(ct.id)}" ${bindAction("change", "toggleDeptTask", "$data.id")} /><div class="flex-1"><div class="row-between"><span class="badge badge-purple">${Number(ct.month)}월</span><button type="button" class="btn btn-sm btn-secondary" data-id="${escapeHtml(ct.id)}" ${bindAction("click", "deleteCustomRoleTask", "$data.id", "$event")}>삭제</button></div><div class="check-title fw-700" style="font-size:0.86rem; margin-top:0.2rem;">${escapeHtml(ct.title)}</div></div></label>`;
        }).join("")}</div></div>` : ""}
      </div>
    `;
  }

  // .ics 글자 규칙(RFC 5545): 역슬래시·쉼표·세미콜론·줄바꿈을 이스케이프한다.
  function icsText(s) {
    return String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }

  // .ics 한 줄은 75바이트를 넘지 않게 접는다(이어지는 줄은 공백으로 시작).
  function icsFold(line) {
    const enc = new TextEncoder();
    const parts = [];
    let cur = "";
    let bytes = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes + b > (parts.length ? 74 : 75)) {
        parts.push(cur);
        cur = "";
        bytes = 0;
      }
      cur += ch;
      bytes += b;
    }
    parts.push(cur);
    return parts.join("\r\n ");
  }

  function icsEvent(uid, date, summary, description, stamp) {
    return [
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${date}`,
      `SUMMARY:${icsText(summary)}`,
      `DESCRIPTION:${icsText(description)}`,
      "END:VEVENT"
    ].map(icsFold).join("\r\n");
  }

  // 학년도 선택(올해·다음 학년도) + 사용자 추가 업무(customTasks) 모두 .ics 포함
  window.exportRoleIcs = function () {
    const year = parseInt(document.getElementById("icsYearSelect")?.value, 10) || currentSchoolYear();
    const myDepts = window.EDU_DATA.departments.filter((d) => appState.selectedDepts.includes(d.id));
    const events = [];
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");

    myDepts.forEach((d) => {
      const shortDept = d.name.split(" ")[0];
      d.periods.forEach((p) =>
        p.tasks.forEach((t) => {
          if (appState.checkedTasks[t.id]) return;
          const months = (window.EDU_DATA.taskMonthsMap && window.EDU_DATA.taskMonthsMap[t.id]) || [3];
          const m = months[0];
          const y = m <= 2 ? year + 1 : year;
          const dt = `${y}${String(m).padStart(2, "0")}02`;
          events.push(icsEvent(`${t.id}-${year}@ys2027`, dt, `[${shortDept}] ${t.title}`, t.detail, stamp));
        })
      );
      (appState.customTasks || []).forEach((ct) => {
        if (ct.deptId !== d.id || appState.checkedTasks[ct.id]) return;
        const m = ct.month || 3;
        const y = m <= 2 ? year + 1 : year;
        const dt = `${y}${String(m).padStart(2, "0")}05`;
        events.push(icsEvent(`${ct.id}-${year}@ys2027`, dt, `[${shortDept}·추가] ${ct.title}`, ct.detail, stamp));
      });
    });

    if (events.length === 0) return window.showToast("내보낼 미완료 업무가 없습니다.");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//YS2027 EduPortal//KR", "CALSCALE:GREGORIAN", icsFold(`X-WR-CALNAME:${year}학년도 보직 업무`), ...events, "END:VCALENDAR"].join("\r\n") + "\r\n";
    downloadFile(`${year}학년도_보직교사_연간업무일정.ics`, ics, "text/calendar;charset=utf-8");
    window.showToast(`${year}학년도 미완료 업무 ${events.length}건(추가 업무 포함)이 .ics로 저장되었습니다.`);
  };

  window.printRoleChecklist = function () {
    const zone = document.getElementById("roleChecklistPrintZone");
    if (!zone) return;
    const year = parseInt(document.getElementById("icsYearSelect")?.value, 10) || currentSchoolYear();
    const rows = [];
    let sheetTitle = "";
    let sheetSub = "";

    if (roleViewMode === "month") {
      const myDepts = window.EDU_DATA.departments.filter((d) => appState.selectedDepts.includes(d.id));
      sheetTitle = `${year}학년도 ${selectedMonth}월 보직 업무 체크리스트`;
      sheetSub = `담당 부서: ${myDepts.map((d) => d.name.split(" ")[0]).join(" · ")}`;
      myDepts.forEach((d) => {
        d.periods.forEach((p) => p.tasks.forEach((t) => {
          const months = (window.EDU_DATA.taskMonthsMap && window.EDU_DATA.taskMonthsMap[t.id]) || [];
          if (!months.includes(selectedMonth)) return;
          if (roleUncheckedOnly && appState.checkedTasks[t.id]) return;
          if (roleSearchQuery && !matchesRoleQuery(roleSearchQuery, d.name, p.period, t.title, t.detail)) return;
          rows.push({ group: d.name.split(" ")[0], title: t.title, detail: t.detail, done: Boolean(appState.checkedTasks[t.id]) });
        }));
        (appState.customTasks || []).forEach((ct) => {
          if (ct.deptId !== d.id || ct.month !== selectedMonth) return;
          if (roleUncheckedOnly && appState.checkedTasks[ct.id]) return;
          if (roleSearchQuery && !matchesRoleQuery(roleSearchQuery, d.name, `${ct.month}월`, ct.title, ct.detail)) return;
          rows.push({ group: `${d.name.split(" ")[0]}·추가`, title: ct.title, detail: ct.detail, done: Boolean(appState.checkedTasks[ct.id]) });
        });
      });
    } else if (roleSearchQuery) {
      sheetTitle = `${year}학년도 보직 업무 검색 체크리스트 ('${roleSearchQuery}')`;
      sheetSub = `전체 부서 검색 결과`;
      window.EDU_DATA.departments.forEach((d) => {
        d.periods.forEach((p) => p.tasks.forEach((t) => {
          if (roleUncheckedOnly && appState.checkedTasks[t.id]) return;
          if (!matchesRoleQuery(roleSearchQuery, d.name, p.period, t.title, t.detail)) return;
          rows.push({ group: `${d.name.split(" ")[0]} · ${p.period}`, title: t.title, detail: t.detail, done: Boolean(appState.checkedTasks[t.id]) });
        }));
      });
    } else {
      const dept = window.EDU_DATA.departments.find((d) => d.id === currentDeptId) || window.EDU_DATA.departments[0];
      sheetTitle = `${year}학년도 ${dept.name} 연간 한해살이 체크리스트`;
      sheetSub = dept.desc;
      dept.periods.forEach((p) => p.tasks.forEach((t) => {
        if (roleUncheckedOnly && appState.checkedTasks[t.id]) return;
        rows.push({ group: p.period, title: t.title, detail: t.detail, done: Boolean(appState.checkedTasks[t.id]) });
      }));
      (appState.customTasks || []).forEach((ct) => {
        if (ct.deptId !== dept.id) return;
        if (roleUncheckedOnly && appState.checkedTasks[ct.id]) return;
        rows.push({ group: `${ct.month}월 추가`, title: ct.title, detail: ct.detail, done: Boolean(appState.checkedTasks[ct.id]) });
      });
    }

    if (rows.length === 0) {
      window.showToast("인쇄할 보직 업무 항목이 없습니다.");
      return;
    }

    const doneCnt = rows.filter((r) => r.done).length;
    zone.innerHTML = `
      <div class="print-sheet-header">
        <h2>${escapeHtml(sheetTitle)}</h2>
        <div class="print-sheet-meta">${escapeHtml(sheetSub)} · 작성자: ${escapeHtml(appState.profile.teacherName)} · 완료 ${doneCnt}/${rows.length}건${roleUncheckedOnly ? " (미완료만 표시)" : ""} · 출력일: ${new Date().toLocaleDateString("ko-KR")}</div>
      </div>
      <table class="data-table">
        <thead><tr><th style="width:7%; text-align:center;">확인</th><th style="width:22%;">시기 / 구분</th><th>업무 내용 및 세부 사항</th></tr></thead>
        <tbody>
          ${rows.map((r) => `<tr><td style="text-align:center; font-size:1rem;">${r.done ? "☑" : "□"}</td><td class="fw-700">${escapeHtml(r.group)}</td><td><div class="fw-700">${escapeHtml(r.title)}</div><div class="text-xs text-secondary">${escapeHtml(r.detail)}</div></td></tr>`).join("")}
        </tbody>
      </table>
    `;
    window.printIsolatedZone("role");
  };

  // JneGPT 안전 프롬프트 + PII 가드 v3 (주민번호·전화·이메일·계좌번호·차량번호·학반+학생실명)
  function detectPii(text) {
    const hits = [];
    const phoneRe = /0(?:1[016789]|2|[3-6][1-5])-?\d{3,4}-?\d{4}/g;
    if (/\b\d{6}-?[1-4]\d{6}\b/.test(text)) hits.push("주민등록번호");
    if (phoneRe.test(text)) hits.push("전화·휴대폰 번호");
    if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)) hits.push("이메일 주소");
    const withoutPhones = text.replace(phoneRe, "");
    if (/\b\d{3,4}-\d{2,6}-\d{3,6}(?:-\d{1,3})?\b/.test(withoutPhones)) hits.push("은행 계좌번호");
    if (/\b\d{2,3}[가-힣]\s?\d{4}\b/.test(text)) hits.push("차량번호");
    if (/(?:\d\s*학년\s*\d{1,2}\s*반|\d-\d{1,2})\s+[가-힣]{2,4}(?=\s|,|\.|$|학생|어린이|군|양)/.test(text)) hits.push("학반·학생 실명");
    return hits;
  }

  window.maskAiPiiInput = function () {
    const el = document.getElementById("aiKeywordsInput");
    el.value = el.value
      .replace(/\b\d{6}-?[1-4]\d{6}\b/g, "[주민번호 보호]")
      .replace(/0(?:1[016789]|2|[3-6][1-5])-?\d{3,4}-?\d{4}/g, "[연락처 보호]")
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[이메일 보호]")
      .replace(/\b\d{3,4}-\d{2,6}-\d{3,6}(?:-\d{1,3})?\b/g, "[계좌번호 보호]")
      .replace(/\b\d{2,3}[가-힣]\s?\d{4}\b/g, "[차량번호 보호]")
      .replace(/(\d\s*학년\s*\d{1,2}\s*반|\d-\d{1,2})\s+[가-힣]{2,4}(?=\s|,|\.|$|학생|어린이|군|양)/g, "$1 [학생명 보호]");
    generateAiPrompt();
    window.showToast("민감정보(개인식별·계좌·학생 실명 등)가 안전하게 비식별 처리되었습니다.");
  };

  window.openLinterForAiCheck = function () {
    window.switchMainTab("tab-doc", "doc-sub-linter");
    setTimeout(() => {
      const bodyEl = document.getElementById("lintBodyInput");
      if (bodyEl) {
        bodyEl.focus();
        bodyEl.select();
      }
      window.showToast("AI가 생성한 초안을 붙여넣기(Ctrl+V)해 공문서 규범을 최종 점검하세요!");
    }, 80);
  };

  function generateAiPrompt() {
    const task = document.getElementById("aiTaskSelect").value;
    const kw = document.getElementById("aiKeywordsInput").value.trim() || "초등학교 생태환경 교육활동";
    const piiHits = detectPii(kw);
    const alertBox = document.getElementById("aiPiiAlertBox");

    if (piiHits.length > 0) {
      alertBox.style.display = "block";
      alertBox.innerHTML = `<div class="callout callout-danger row-between text-xs"><span><strong>개인정보 감지 경고!</strong> (${escapeHtml(piiHits.join(", "))}) — JneGPT에 민감정보를 입력하지 마세요.</span><button type="button" class="btn btn-sm btn-danger" ${bindAction("click", "maskAiPiiInput")}>자동 마스킹</button></div>`;
    } else {
      alertBox.style.display = "none";
    }

    let prompt = "";
    if (task === "plan") {
      prompt = `[역할] 당신은 초등학교 교무행정 및 교육과정 전문가입니다.\n[주제] ${kw}\n[요청사항]\n위 주제로 누구든 바로 실행할 수 있는 '학교 업무 추진계획서' 초안을 작성해 주세요.\n공문서 어문규범(날짜 마침표 뒤 공백, 24시간제, 쉬운 공공언어)과 7대 표준 목차를 준수해 주세요.\n1. 목적 및 필요성 (관련 근거)\n2. 추진 방침\n3. 세부 추진 계획 (일시·장소·대상·시간대별 프로그램 표)\n4. 업무 분장표\n5. 안전 관리 계획 및 유의사항 (※ 우천·악천후 시 대체 계획 Plan B 필수)\n6. 예산 소요 계획 (원가통계비목 및 '단가 × 수량 × 횟수 = 금액' 산출식)\n7. 기대 효과`;
    } else if (task === "letter") {
      prompt = `[역할] 당신은 학부모님과 따뜻하고 명확하게 소통하는 초등학교 담당 교사입니다.\n[주제] ${kw}\n[요청사항]\n국립국어원 '공공언어 바로 쓰기' 원칙에 따라 어려운 한자어·일본어 투를 피하고 쉽고 정중한 가정통신문 초안을 작성해 주세요. (목적, 일시 '${localizeExampleText("2026. 5. 20.(수)")}' 형식, 장소, 준비물, 안전 유의사항, 신청 회신서 포함)`;
    } else if (task === "press") {
      prompt = `[역할] 당신은 전라남도교육청 학교 홍보·보도자료 전문 담당자입니다.\n[주제] ${kw}\n[요청사항]\n지역 언론사 배포용 보도자료 초안을 작성해 주세요. 헤드라인·부제목 후보 3개와 육하원칙 기반 간결한 문장(한 문장 2~3줄 이내), 학생·학교장 인터뷰 인용문을 포함해 주세요.`;
    } else if (task === "reply") {
      prompt = `[역할] 당신은 경청과 공감을 바탕으로 학부모와 소통하며 교사를 보호하는 보직교사입니다.\n[상황/키워드] ${kw}\n[요청사항]\n① 공감·경청 → ② 학교 규정·사실관계 설명 → ③ 향후 지원 및 협조 요청 순으로 전화 상담용·문자 발송용 답변 초안을 각 1부 작성해 주세요. (개인식별정보는 [학생명]으로 비식별 표기)`;
    } else if (task === "compare") {
      prompt = `[NotebookLM 소스 분석 전용 프롬프트]\n업로드한 구버전 및 신버전 지침 문서만 근거로 분석해 주세요.\n1. 구버전 대비 신설·개정·삭제 항목을 '신·구 대조표(개정 전 / 개정 후 / 학교 현장 조치)'로 정리\n2. '${kw}'와 관련해 올해 우리 학교 규정에 반영할 필수 체크리스트 5가지 도출`;
    }
    document.getElementById("aiPromptOutput").value = prompt;
  }

  window.copyAiPrompt = function () {
    if (detectPii(document.getElementById("aiKeywordsInput").value).length > 0) {
      return window.showToast("개인정보가 감지되었습니다! 먼저 [자동 마스킹]을 눌러 제거해 주세요.");
    }
    window.copyText(document.getElementById("aiPromptOutput").value, "안전 프롬프트가 복사되었습니다.");
  };
