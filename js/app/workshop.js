// 교직실무 포털 · v6.0 연수 워크숍(3과목 보드·타이머·인수인계·케이스스터디·학급경영·교직관) · 협의록/첨삭/소통문장 · 감사TOP10/이용전용 · 심화매뉴얼
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // v6.0 워크숍 · 심화 도구 런타임 상태
  // ==========================================
  let wsCurrentSubject = "sub24";
  let wsTimerTotalSec = 15 * 60;
  let wsTimerRemainSec = 15 * 60;
  let wsTimerHandle = null;
  let wsTimerActive = false;
  let wsCaseTab = "attendance";
  let wsAttendanceAnswers = {};
  let wsEventAnswers = {};
  let wsBudgetChangeShowModel = false;
  let wsPhraseCat = "ALL";
  let wsPhraseQuery = "";
  let wsRedlineCat = "ALL";
  let wsAuditUncheckedOnly = false;

  function initWorkshopModule() {
    if (!window.EDU_WORKSHOP_DATA) return;
    renderWsFacilitator();
    initWsHandover();
    renderWsCases();
    initWsClassroom();
    initWsReflection();
    initDocMinutes();
    renderDocRedlines();
    renderCommPhrases();
    initBudgetTransferWizard();
    renderAuditTop10();
    renderRoleDeepManuals();
    renderDigitalRecipes();
  }

  // ==========================================
  // A. 3시간 연수 진행 보드 · 분임 카운트다운 타이머
  // ==========================================
  function formatMmSs(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function isWsFacilitatorVisible() {
    const tab = document.getElementById("tab-lab");
    const sub = document.getElementById("lab-sub-workshop");
    const pane = document.getElementById("wsFacilitatorPane");
    return Boolean(tab?.classList.contains("active") && tab.dataset.view === "tool" && sub?.classList.contains("active") && pane && !pane.hidden);
  }

  function syncWsFloatingTimer() {
    const bar = document.getElementById("wsFloatingTimer");
    const clock = document.getElementById("wsFloatingClock");
    const btn = document.getElementById("wsFloatingToggleBtn");
    if (!bar) return;
    const show = wsTimerActive && !isWsFacilitatorVisible();
    bar.hidden = !show;
    bar.classList.toggle("urgent", wsTimerRemainSec > 0 && wsTimerRemainSec <= 60);
    if (clock) clock.textContent = formatMmSs(wsTimerRemainSec);
    if (btn) btn.textContent = wsTimerHandle ? "⏸" : "▶";
  }

  function updateWsTimerDisplay() {
    const timeEl = document.getElementById("wsTimerClock");
    const fillEl = document.getElementById("wsTimerBarFill");
    const toggleBtn = document.getElementById("wsTimerToggleBtn");
    if (timeEl) {
      timeEl.textContent = formatMmSs(wsTimerRemainSec);
      timeEl.classList.toggle("urgent", wsTimerRemainSec > 0 && wsTimerRemainSec <= 60);
    }
    if (fillEl) {
      const pct = wsTimerTotalSec > 0 ? Math.round((wsTimerRemainSec / wsTimerTotalSec) * 100) : 0;
      fillEl.style.width = `${pct}%`;
    }
    if (toggleBtn) {
      toggleBtn.textContent = wsTimerHandle ? "일시정지" : "시작";
      toggleBtn.className = `btn btn-sm ${wsTimerHandle ? "btn-danger" : "btn-primary"}`;
    }
    syncWsFloatingTimer();
  }

  function stopWsTimerInterval() {
    if (wsTimerHandle) {
      clearInterval(wsTimerHandle);
      wsTimerHandle = null;
    }
  }

  function playGentleTimerChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch (e) {}
  }

  window.setWsTimerMinutes = function (mins) {
    stopWsTimerInterval();
    const m = Math.max(1, Number(mins) || 15);
    wsTimerTotalSec = m * 60;
    wsTimerRemainSec = m * 60;
    updateWsTimerDisplay();
    window.showToast(`분임 타이머를 ${m}분으로 설정했습니다.`);
  };

  window.toggleWsTimer = function () {
    if (wsTimerHandle) {
      stopWsTimerInterval();
      updateWsTimerDisplay();
      return;
    }
    if (wsTimerRemainSec <= 0) wsTimerRemainSec = wsTimerTotalSec;
    wsTimerActive = true;
    wsTimerHandle = setInterval(() => {
      wsTimerRemainSec = Math.max(0, wsTimerRemainSec - 1);
      updateWsTimerDisplay();
      if (wsTimerRemainSec === 0) {
        stopWsTimerInterval();
        updateWsTimerDisplay();
        playGentleTimerChime();
        window.showToast("분임 활동 시간이 종료되었습니다! 나눔과 공유를 시작해 주세요.");
      }
    }, 1000);
    updateWsTimerDisplay();
  };

  window.resetWsTimer = function () {
    stopWsTimerInterval();
    wsTimerActive = false;
    wsTimerRemainSec = wsTimerTotalSec;
    updateWsTimerDisplay();
  };

  window.dismissWsFloatingTimer = function () {
    stopWsTimerInterval();
    wsTimerActive = false;
    updateWsTimerDisplay();
  };

  window.openWsTimerBoard = function () {
    window.openTabTool("tab-lab", "lab-sub-workshop", "lab-workshop", "wsFacilitatorPane", "3시간 연수 진행 보드 · 분임 타이머");
    syncWsFloatingTimer();
  };

  window.selectWsSubject = function (subId) {
    wsCurrentSubject = subId;
    renderWsFacilitator();
  };

  function renderWsFacilitator() {
    const box = document.getElementById("wsFacilitatorContent");
    const W = window.EDU_WORKSHOP_DATA;
    if (!box || !W) return;
    const sub = W.subjects.find((s) => s.id === wsCurrentSubject) || W.subjects[0];

    box.innerHTML = `
      <div class="row-wrap mb-2">
        ${W.subjects.map((s) => `<button type="button" class="btn btn-sm ${s.id === sub.id ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "selectWsSubject", s.id)}>${escapeHtml(s.code)} ${escapeHtml(s.title.split(" (")[0])}</button>`).join("")}
      </div>

      <div class="ws-timer-card mb-2">
        <div>
          <div class="text-xs text-muted fw-700">분임 실습 · 토의 카운트다운 타이머</div>
          <div id="wsTimerClock" class="ws-timer-clock tabular-nums">${formatMmSs(wsTimerRemainSec)}</div>
        </div>
        <div class="flex-1 min-w-0">
          <div class="row-wrap mb-1">
            ${[5, 10, 15, 20, 25].map((m) => `<button type="button" class="btn btn-sm btn-ghost" ${bindAction("click", "setWsTimerMinutes", m)}>${m}분</button>`).join("")}
          </div>
          <div class="progress-track mb-1"><div id="wsTimerBarFill" class="progress-fill" style="width:${Math.round((wsTimerRemainSec / wsTimerTotalSec) * 100)}%;"></div></div>
          <div class="row-wrap">
            <button type="button" id="wsTimerToggleBtn" class="btn btn-sm ${wsTimerHandle ? "btn-danger" : "btn-primary"}" ${bindAction("click", "toggleWsTimer")}>${wsTimerHandle ? "일시정지" : "시작"}</button>
            <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "resetWsTimer")}>초기화</button>
          </div>
        </div>
      </div>

      <div class="callout callout-info mb-2">
        <div class="row-between" style="gap:0.5rem; flex-wrap:wrap;">
          <div>
            <span class="badge badge-blue">${escapeHtml(sub.code)}</span>
            <strong style="margin-left:0.35rem;">${escapeHtml(sub.title)}</strong>
            <div class="text-xs text-secondary mt-1">핵심 산출물: <strong>${escapeHtml(sub.deliverable)}</strong> · ${escapeHtml(sub.schedule)}</div>
          </div>
          <button type="button" class="btn btn-sm btn-primary" ${bindAction("click", "openTabTool", "tab-lab", "lab-sub-workshop", "lab-workshop", sub.deliverablePane, sub.title)}>${escapeHtml(sub.deliverableLabel)}</button>
        </div>
      </div>

      <div class="surface-box mb-2">
        <div class="text-xs fw-800 text-brand mb-1">도입 발문 (수업 시작 10분)</div>
        <div class="text-sm fw-700">“${escapeHtml(sub.introPrompt)}”</div>
      </div>

      <div class="grid-3 mb-2">
        ${sub.periods.map((p) => `
          <div class="surface-box">
            <div class="row-between mb-1">
              <span class="badge badge-blue">${escapeHtml(p.no)}</span>
              <button type="button" class="btn btn-sm btn-ghost" ${bindAction("click", "setWsTimerMinutes", p.timerMin)}>${p.timerMin}분 타이머</button>
            </div>
            <div class="text-sm fw-700 mb-1">${escapeHtml(p.flow)}</div>
            <div class="text-xs text-secondary">활동 목표: ${escapeHtml(p.task)}</div>
          </div>
        `).join("")}
      </div>

      <div class="grid-2">
        <div class="surface-box">
          <div class="fw-800 text-brand mb-1" style="font-size:0.92rem;">분임 토의 질문 (3선)</div>
          <ol class="stack-sm text-sm" style="padding-left:1.15rem;">
            ${sub.discussions.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}
          </ol>
        </div>
        <div class="surface-box">
          <div class="fw-800 text-brand mb-1" style="font-size:0.92rem;">짝 · 분임 상호 검토 기준</div>
          <ul class="stack-sm text-sm" style="padding-left:1.15rem;">
            ${sub.peerChecks.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}
          </ul>
        </div>
      </div>
    `;
  }

  // ==========================================
  // B. 24번 산출물 · 업무 인수인계 카드 빌더
  // ==========================================
  const HANDOVER_IDS = [
    "hoTaskName", "hoPurpose", "hoTrigger", "hoFirstDoc",
    "hoWriter", "hoChecker", "hoCoop", "hoApprover",
    "hoDeadline", "hoMidCheck", "hoConditions",
    "hoDbItems", "hoArchiveLoc", "hoDoneMark", "hoNotifyWho",
    "hoPeer1", "hoPeer2", "hoPeerNote"
  ];

  function readFormValues(ids) {
    const out = {};
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      out[id] = el.type === "checkbox" ? Boolean(el.checked) : el.value;
    });
    return out;
  }

  function applyFormValues(ids, data) {
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || !data || data[id] === undefined) return;
      if (el.type === "checkbox") el.checked = Boolean(data[id]);
      else el.value = data[id];
    });
  }

  function clearFormWithUndo(ids, stateKey, defaults, onAfter, label) {
    const prev = readFormValues(ids);
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === "checkbox") el.checked = false;
      else el.value = (defaults && defaults[id]) || "";
    });
    appState[stateKey] = readFormValues(ids);
    saveState();
    onAfter();
    window.showToast(`${label}을(를) 빈 양식으로 비웠습니다.`, {
      actionLabel: "되돌리기",
      onAction: () => {
        applyFormValues(ids, prev);
        appState[stateKey] = prev;
        saveState();
        onAfter();
        window.showToast("비우기 전 작성 내용을 복원했습니다.");
      }
    });
  }

  function initWsHandover() {
    if (!document.getElementById("hoTaskName")) return;
    restoreHandoverFromState();
    HANDOVER_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => { captureHandoverState(); renderHandoverPreview(); });
      el.addEventListener("change", () => { captureHandoverState(); renderHandoverPreview(); });
    });
    renderHandoverPreview();
  }

  function restoreHandoverFromState() {
    const saved = appState.workshopHandover;
    if (saved && Object.keys(saved).length > 0) {
      applyFormValues(HANDOVER_IDS, saved);
    } else {
      applyHandoverPresetData("sports", false);
    }
  }

  window.clearHandoverForm = function () {
    clearFormWithUndo(HANDOVER_IDS, "workshopHandover", null, renderHandoverPreview, "업무 인수인계 카드");
  };

  function applyHandoverPresetData(key, notify) {
    const p = window.EDU_WORKSHOP_DATA?.handoverPresets?.[key];
    if (!p) return;
    const map = {
      hoTaskName: p.taskName, hoPurpose: p.purpose, hoTrigger: p.trigger, hoFirstDoc: p.firstDoc,
      hoWriter: p.writer, hoChecker: p.checker, hoCoop: p.coop, hoApprover: p.approver,
      hoDeadline: p.deadline, hoMidCheck: p.midCheck, hoConditions: p.conditions,
      hoDbItems: p.dbItems, hoArchiveLoc: p.archiveLoc, hoDoneMark: p.doneMark, hoNotifyWho: p.notifyWho
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
    if (notify) {
      captureHandoverState();
      renderHandoverPreview();
      window.showToast(`'${p.label}' 인수인계 예시를 불러왔습니다.`);
    }
  }

  window.loadHandoverPreset = function (key) {
    applyHandoverPresetData(key, true);
  };

  function captureHandoverState() {
    appState.workshopHandover = readFormValues(HANDOVER_IDS);
    saveState();
  }

  function getHandoverModel() {
    const v = (id) => (document.getElementById(id)?.value || "").trim();
    return {
      taskName: v("hoTaskName") || "업무 인수인계 카드",
      purpose: v("hoPurpose"),
      trigger: v("hoTrigger"),
      firstDoc: v("hoFirstDoc"),
      writer: v("hoWriter"),
      checker: v("hoChecker"),
      coop: v("hoCoop"),
      approver: v("hoApprover"),
      deadline: v("hoDeadline"),
      midCheck: v("hoMidCheck"),
      conditions: v("hoConditions"),
      dbItems: v("hoDbItems"),
      archiveLoc: v("hoArchiveLoc"),
      doneMark: v("hoDoneMark"),
      notifyWho: v("hoNotifyWho")
    };
  }

  function renderPeerFeedbackBlock(chk1Id, chk2Id, noteId, label1, label2) {
    const c1 = Boolean(document.getElementById(chk1Id)?.checked);
    const c2 = Boolean(document.getElementById(chk2Id)?.checked);
    const note = (document.getElementById(noteId)?.value || "").trim();
    if (!c1 && !c2 && !note) return "";
    return `
      <div class="surface-box mt-1" style="background:#f8fafc; color:#0f172a;">
        <div class="text-xs fw-800 text-brand mb-1">동료 상호 검토 · 피드백</div>
        <div class="text-xs">${c1 ? "☑" : "□"} ${escapeHtml(label1)} · ${c2 ? "☑" : "□"} ${escapeHtml(label2)}</div>
        ${note ? `<div class="text-xs mt-1"><strong>한 줄 피드백:</strong> ${escapeHtml(note)}</div>` : ""}
      </div>
    `;
  }

  function renderHandoverPreview() {
    const box = document.getElementById("wsHandoverPreview");
    if (!box) return;
    const m = getHandoverModel();
    const row = (label, body) => `<tr><th style="width:24%; background:#f8fafc;">${escapeHtml(label)}</th><td>${body}</td></tr>`;
    const peerHtml = renderPeerFeedbackBlock("hoPeer1", "hoPeer2", "hoPeerNote", "첫 자료 위치 명확", "변경·완료 기준 명확");
    box.innerHTML = `
      <div class="print-sheet-header">
        <h2>업무 인수인계 카드 · ${escapeHtml(m.taskName)}</h2>
        <div class="print-sheet-meta">작성자: ${escapeHtml(appState.profile.teacherName)} · 작성일: ${new Date().toLocaleDateString("ko-KR")} · 2027 초등 1급 정교사 자격연수</div>
      </div>
      <table class="data-table">
        <tbody>
          ${row("1. 업무와 목적", `<strong>${escapeHtml(m.taskName)}</strong><br/>${escapeHtml(m.purpose)}`)}
          ${row("2. 시작 신호 · 첫 자료", `<strong>시작 시점:</strong> ${escapeHtml(m.trigger)}<br/><strong>근거·서식:</strong> ${escapeHtml(m.firstDoc)}`)}
          ${row("3. 담당 · 협조 · 결재", `작성: <strong>${escapeHtml(m.writer)}</strong> / 확인: <strong>${escapeHtml(m.checker)}</strong><br/>협조: ${escapeHtml(m.coop)} / 결재: ${escapeHtml(m.approver)}`)}
          ${row("4. 기한 · 확인 조건", `<strong>마감:</strong> ${escapeHtml(m.deadline)}<br/><strong>중간 확인:</strong> ${escapeHtml(m.midCheck)}<br/><strong>예외·조건:</strong> ${escapeHtml(m.conditions)}`)}
          ${row("5. 업무DB · 증빙 보관", `<strong>업무DB 항목:</strong> ${escapeHtml(m.dbItems)}<br/><strong>공식·증빙 위치:</strong> ${escapeHtml(m.archiveLoc)}`)}
          ${row("6. 완료 기준 · 연락", `<strong>완료 표시:</strong> ${escapeHtml(m.doneMark)}<br/><strong>완료 알림 대상:</strong> ${escapeHtml(m.notifyWho)}`)}
        </tbody>
      </table>
      <div class="text-xs text-muted mt-1">한 줄 업무DB 요약: ${escapeHtml(m.taskName)} | ${escapeHtml(m.writer)}·${escapeHtml(m.coop)} | ${escapeHtml(m.deadline)} | ${escapeHtml(m.doneMark)}</div>
      ${peerHtml}
    `;
  }

  window.copyHandoverCard = function () {
    const m = getHandoverModel();
    const txt = [
      `[업무 인수인계 카드] ${m.taskName}`,
      `1. 목적: ${m.purpose}`,
      `2. 시작 신호 / 첫 자료: ${m.trigger} / ${m.firstDoc}`,
      `3. 역할: 작성(${m.writer}) · 확인(${m.checker}) · 협조(${m.coop}) · 결재(${m.approver})`,
      `4. 기한 / 중간 확인 / 조건: ${m.deadline} / ${m.midCheck} / ${m.conditions}`,
      `5. 업무DB / 공식 보관: ${m.dbItems} / ${m.archiveLoc}`,
      `6. 완료 기준 / 알림 대상: ${m.doneMark} / ${m.notifyWho}`
    ].join("\n");
    window.copyText(txt, "업무 인수인계 카드가 클립보드에 복사되었습니다.");
  };

  window.exportHandoverDoc = function () {
    const m = getHandoverModel();
    const body = document.getElementById("wsHandoverPreview")?.innerHTML || "";
    const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm;}body{font-family:'맑은 고딕',sans-serif;font-size:10pt;line-height:1.6;color:#111;}table{width:100%;border-collapse:collapse;margin-top:8pt;}th,td{border:1px solid #334155;padding:6pt 8pt;text-align:left;vertical-align:top;}th{background:#f1f5f9;}h2{font-size:14pt;margin:0 0 4pt;}</style></head><body>${body}</body></html>`;
    const file = `업무인수인계카드_${safeFileName(m.taskName)}.doc`;
    downloadFile(file, "\uFEFF" + html, "application/msword;charset=utf-8");
    window.showToast(`'${file}' 파일이 저장되었습니다.`);
  };

  // ==========================================
  // C. 24번 분임 · 돌발 상황 케이스 스터디 3종
  // ==========================================
  window.setWsCaseTab = function (tab) {
    wsCaseTab = tab;
    renderWsCases();
  };

  window.answerWsAttendance = function (idx, choiceIdx) {
    wsAttendanceAnswers[idx] = choiceIdx;
    renderWsCases();
  };

  window.answerWsEvent = function (idx, choiceIdx) {
    wsEventAnswers[idx] = choiceIdx;
    renderWsCases();
  };

  window.toggleWsBudgetModel = function () {
    wsBudgetChangeShowModel = !wsBudgetChangeShowModel;
    renderWsCases();
  };

  window.updateWsBudgetCaseCalc = function () {
    const q1 = Math.max(0, parseInt(document.getElementById("wsCaseQty1")?.value, 10) || 0);
    const q2 = Math.max(0, parseInt(document.getElementById("wsCaseQty2")?.value, 10) || 0);
    const orig = 12 * 8000 + 4 * 14000;
    const next = q1 * 8000 + q2 * 14000;
    const diff = next - orig;
    const out = document.getElementById("wsBudgetCaseDelta");
    if (out) {
      out.innerHTML = `당초 합계 <strong>${formatNumber(orig)}원</strong> → 변경 합계 <strong class="text-brand">${formatNumber(next)}원</strong> (차액: <strong>${diff >= 0 ? "+" : ""}${formatNumber(diff)}원</strong>)`;
    }
  };

  function renderWsCases() {
    const box = document.getElementById("wsCasesContainer");
    const C = window.EDU_WORKSHOP_DATA?.caseStudies;
    if (!box || !C) return;

    const tabs = [
      ["attendance", "사례 A · 대회 출결 확인표 (B-01~03)"],
      ["budgetChange", "사례 B · 구매 품의 수량 변경"],
      ["eventOps", "사례 C · 다부서 행사 운영 상태표"]
    ];

    let bodyHtml = "";
    if (wsCaseTab === "attendance") {
      bodyHtml = `
        <div class="callout callout-info mb-2 text-sm">
          <strong>분임 과제:</strong> 대회 참가 학생별 가상 자료(<code>B-01 · B-02 · B-03</code>)를 보고, 학급·출결 담당과 협업하기 위한 가장 적절한 다음 행동을 고르세요.
        </div>
        <div class="stack-md">
          ${C.attendance.map((item, idx) => {
            const picked = wsAttendanceAnswers[idx];
            const answered = picked !== undefined;
            const ok = answered && picked === item.correctIdx;
            return `
              <div class="surface-box">
                <div class="row-between mb-1">
                  <span class="badge badge-blue">${escapeHtml(item.code)}</span>
                  ${answered ? `<span class="badge ${ok ? "badge-green" : "badge-red"}">${ok ? `정답 · 상태: ${escapeHtml(item.answerStatus)}` : "다시 확인"}</span>` : `<span class="badge badge-gray">판별 대기</span>`}
                </div>
                <div class="fw-700 mb-1">${escapeHtml(item.info)}</div>
                <div class="stack-sm">
                  ${item.choices.map((ch, cIdx) => {
                    let cls = "quiz-option";
                    if (answered) {
                      if (cIdx === item.correctIdx) cls += " correct";
                      else if (cIdx === picked) cls += " wrong";
                    }
                    return `<button type="button" class="${cls}" ${bindAction("click", "answerWsAttendance", idx, cIdx)}><span class="badge badge-gray">${cIdx + 1}</span><span>${escapeHtml(ch)}</span></button>`;
                  }).join("")}
                </div>
                ${answered ? `<div class="callout ${ok ? "callout-success" : "callout-warn"} mt-1 text-xs"><strong>권장 상태(${escapeHtml(item.answerStatus)}):</strong> ${escapeHtml(item.explain)}</div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else if (wsCaseTab === "budgetChange") {
      const b = C.budgetChange;
      bodyHtml = `
        <div class="callout callout-warn mb-2 text-sm">
          <strong>분임 과제 (${escapeHtml(b.title)}):</strong> 당초 표식 12개(8,000원) + 협동 공 4개(14,000원) = 152,000원 품의를 준비했으나, 결재 직전 <strong>협동 공이 3개로 변경</strong>되었습니다.
        </div>
        <div class="grid-2 mb-2">
          <div class="surface-box">
            <div class="fw-800 mb-1">1. 변경 산출표 자동 계산</div>
            <div class="form-group">
              <label class="form-label" for="wsCaseQty1">활동 표식 (단가 8,000원) 수량</label>
              <input type="number" id="wsCaseQty1" class="form-input input-compact" value="12" min="0" ${bindAction("input", "updateWsBudgetCaseCalc")} />
            </div>
            <div class="form-group">
              <label class="form-label" for="wsCaseQty2">협동 공 (단가 14,000원) 변경 수량</label>
              <input type="number" id="wsCaseQty2" class="form-input input-compact" value="3" min="0" ${bindAction("input", "updateWsBudgetCaseCalc")} />
            </div>
            <div id="wsBudgetCaseDelta" class="callout callout-info text-sm">당초 합계 <strong>152,000원</strong> → 변경 합계 <strong class="text-brand">138,000원</strong> (차액: <strong>-14,000원</strong>)</div>
          </div>
          <div class="surface-box">
            <div class="fw-800 mb-1">2. 변경 대응 메모 (분임 토의)</div>
            <div class="form-group">
              <label class="form-label" for="wsCaseReason">변경 사유 및 다시 확인할 서류</label>
              <textarea id="wsCaseReason" class="form-textarea" style="min-height:95px;" placeholder="예: 모둠 수 조정에 따른 수량 변경, 수정 견적서·품의 금액 한글 병기 확인..."></textarea>
            </div>
            <button type="button" class="btn btn-sm btn-primary" ${bindAction("click", "toggleWsBudgetModel")}>${wsBudgetChangeShowModel ? "모범 대응안 접기" : "모범 대응안 확인하기"}</button>
          </div>
        </div>
        ${wsBudgetChangeShowModel ? `
          <div class="callout callout-success text-sm stack-sm">
            <div><strong>① 변경 사유:</strong> ${escapeHtml(b.modelAnswer.reason)}</div>
            <div><strong>② 다시 확인할 자료:</strong> ${escapeHtml(b.modelAnswer.recheckDocs)}</div>
            <div><strong>③ 시스템 처리 및 알림 대상:</strong> ${escapeHtml(b.modelAnswer.notifyWho)}</div>
          </div>
        ` : ""}
      `;
    } else {
      bodyHtml = `
        <div class="callout callout-info mb-2 text-sm">
          <strong>분임 과제:</strong> 촬영·수합·인쇄·등록 등 여러 교직원이 함께 움직이는 학교 행사에서 예외가 생겼을 때의 대응과 전달 문장을 골라 보세요.
        </div>
        <div class="stack-md">
          ${C.eventOps.map((ev, idx) => {
            const picked = wsEventAnswers[idx];
            const answered = picked !== undefined;
            const ok = answered && picked === ev.correctIdx;
            return `
              <div class="surface-box">
                <div class="row-between mb-1">
                  <span class="badge badge-purple">${escapeHtml(ev.stage)}</span>
                  ${answered ? `<span class="badge ${ok ? "badge-green" : "badge-red"}">${ok ? "최적 대응" : "보완 필요"}</span>` : `<span class="badge badge-gray">선택 대기</span>`}
                </div>
                <div class="fw-700 mb-1">${escapeHtml(ev.situation)}</div>
                <div class="stack-sm">
                  ${ev.choices.map((ch, cIdx) => {
                    let cls = "quiz-option";
                    if (answered) {
                      if (cIdx === ev.correctIdx) cls += " correct";
                      else if (cIdx === picked) cls += " wrong";
                    }
                    return `<button type="button" class="${cls}" ${bindAction("click", "answerWsEvent", idx, cIdx)}><span class="badge badge-gray">${cIdx + 1}</span><span>${escapeHtml(ch)}</span></button>`;
                  }).join("")}
                </div>
                ${answered ? `<div class="callout ${ok ? "callout-success" : "callout-warn"} mt-1 text-xs"><div><strong>해설:</strong> ${escapeHtml(ev.explain)}</div><div class="mt-1"><strong>전달 문장 예시:</strong> ${escapeHtml(ev.bestMsg)}</div></div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    box.innerHTML = `
      <div class="row-wrap mb-2">
        ${tabs.map(([id, label]) => `<button type="button" class="btn btn-sm ${wsCaseTab === id ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "setWsCaseTab", id)}>${escapeHtml(label)}</button>`).join("")}
      </div>
      ${bodyHtml}
    `;
  }

  // ==========================================
  // D. 23번 ① 학급경영 (루틴 설계표 · 4대 사례 · 빛깔 있는 학급 경영 계획 1장)
  // ==========================================
  const CLASSROOM_IDS = ["crScene", "crValue", "crSignal", "crActions", "crSupport", "crPractice", "crReviewDate", "crPeer1", "crPeer2", "crPeerNote"];

  function initWsClassroom() {
    const W = window.EDU_WORKSHOP_DATA;
    const rtBox = document.getElementById("wsClassroomRoutinesBody");
    if (rtBox && W) {
      rtBox.innerHTML = W.classroomRoutines
        .map((r) => `<tr><td class="fw-700 nowrap">${escapeHtml(r.scene)}</td><td>${escapeHtml(r.signal)}</td><td>${escapeHtml(r.actions)}</td><td>${escapeHtml(r.observe)}<div class="text-xs text-brand mt-1">${escapeHtml(r.teacherSay)}</div></td></tr>`)
        .join("");
    }
    const casesBox = document.getElementById("wsClassroomCasesGrid");
    if (casesBox && W) {
      casesBox.innerHTML = W.classroomCases
        .map((c) => `<div class="surface-box"><span class="badge badge-blue mb-1">${escapeHtml(c.badge)}</span><div class="fw-800 mb-1">${escapeHtml(c.title)}</div><div class="text-xs text-secondary mb-1">${escapeHtml(c.steps)}</div><div class="text-xs text-brand fw-700">${escapeHtml(c.tip)}</div></div>`)
        .join("");
    }
    if (!document.getElementById("crScene")) return;
    const saved = appState.workshopClassroom;
    if (saved && Object.keys(saved).length > 0) {
      applyFormValues(CLASSROOM_IDS, saved);
    } else {
      applyClassroomPreset(false);
    }
    CLASSROOM_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => { captureClassroomState(); renderClassroomPreview(); });
      el.addEventListener("change", () => { captureClassroomState(); renderClassroomPreview(); });
    });
    renderClassroomPreview();
  }

  window.clearClassroomForm = function () {
    clearFormWithUndo(CLASSROOM_IDS, "workshopClassroom", null, renderClassroomPreview, "학급 경영 계획");
  };

  function applyClassroomPreset(notify) {
    const p = window.EDU_WORKSHOP_DATA?.classroomPreset;
    if (!p) return;
    const map = { crScene: p.scene, crValue: p.value, crSignal: p.signal, crActions: p.actions, crSupport: p.support, crPractice: p.practice, crReviewDate: p.reviewDate };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
    if (notify) {
      captureClassroomState();
      renderClassroomPreview();
      window.showToast("5학년 모둠 전환 학급 경영 계획 예시를 불러왔습니다.");
    }
  }

  window.loadClassroomPreset = function () {
    applyClassroomPreset(true);
  };

  function captureClassroomState() {
    appState.workshopClassroom = readFormValues(CLASSROOM_IDS);
    saveState();
  }

  function renderClassroomPreview() {
    const box = document.getElementById("wsClassroomPreview");
    if (!box) return;
    const v = (id) => (document.getElementById(id)?.value || "").trim();
    const peerHtml = renderPeerFeedbackBlock("crPeer1", "crPeer2", "crPeerNote", "신호만으로 바로 시작 가능", "참여 지원·점검일 포함");
    box.innerHTML = `
      <div class="print-sheet-header">
        <h2>빛깔 있는 학급 경영 계획 (규칙과 루틴 1장)</h2>
        <div class="print-sheet-meta">작성자: ${escapeHtml(appState.profile.teacherName)} · 작성일: ${new Date().toLocaleDateString("ko-KR")}</div>
      </div>
      <table class="data-table">
        <tbody>
          <tr><th style="width:26%; background:#f8fafc;">교실의 구체적 장면</th><td>${escapeHtml(v("crScene"))}</td></tr>
          <tr><th style="background:#f8fafc;">함께 정할 가치</th><td><strong>${escapeHtml(v("crValue"))}</strong></td></tr>
          <tr><th style="background:#f8fafc;">시작 신호</th><td>${escapeHtml(v("crSignal"))}</td></tr>
          <tr><th style="background:#f8fafc;">학생 행동 절차</th><td class="pre-line">${escapeHtml(v("crActions"))}</td></tr>
          <tr><th style="background:#f8fafc;">예외 · 참여 지원</th><td>${escapeHtml(v("crSupport"))}</td></tr>
          <tr><th style="background:#f8fafc;">연습 · 관찰 근거</th><td>${escapeHtml(v("crPractice"))}</td></tr>
          <tr><th style="background:#f8fafc;">돌아보기 · 첫 점검일</th><td>${escapeHtml(v("crReviewDate"))}</td></tr>
        </tbody>
      </table>
      ${peerHtml}
    `;
  }

  window.copyClassroomPlan = function () {
    const txt = document.getElementById("wsClassroomPreview")?.innerText || "";
    window.copyText(txt, "학급 경영 계획 1장이 클립보드에 복사되었습니다.");
  };

  window.exportClassroomDoc = function () {
    const body = document.getElementById("wsClassroomPreview")?.innerHTML || "";
    const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm;}body{font-family:'맑은 고딕',sans-serif;font-size:10pt;line-height:1.6;color:#111;}table{width:100%;border-collapse:collapse;margin-top:8pt;}th,td{border:1px solid #334155;padding:7pt 9pt;text-align:left;vertical-align:top;}th{background:#f1f5f9;}h2{font-size:14pt;margin:0 0 4pt;}</style></head><body>${body}</body></html>`;
    downloadFile("빛깔있는_학급경영계획_1장.doc", "\uFEFF" + html, "application/msword;charset=utf-8");
    window.showToast("학급 경영 계획 .doc 파일이 저장되었습니다.");
  };

  // ==========================================
  // E. 25번 ③ 교직관 (4관점 · STEP · 5줄 돌아보기 · 성장 약속 1장 + .ics)
  // ==========================================
  const REFLECTION_IDS = ["rfFact", "rfInterpret", "rfAsk", "rfValue", "rfAction", "rfEvidence", "rfPartner", "rfCheckDate", "rfPeer1", "rfPeer2", "rfPeerNote"];

  function defaultCheckDateStr(offsetDays = 28) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return localDateStr(d);
  }

  function initWsReflection() {
    const W = window.EDU_WORKSHOP_DATA;
    const lensBox = document.getElementById("wsLensesGrid");
    if (lensBox && W) {
      lensBox.innerHTML = W.reflectionLenses
        .map((l) => `<div class="surface-box"><div class="fw-800 text-brand mb-1">${escapeHtml(l.lens)}</div><div class="text-sm fw-700 mb-1">${escapeHtml(l.question)}</div><div class="text-xs text-muted">확인 자료: ${escapeHtml(l.source)}</div></div>`)
        .join("");
    }
    const stepBox = document.getElementById("wsStepCaseBox");
    if (stepBox && W) {
      const s = W.reflectionStep;
      stepBox.innerHTML = `
        <div class="fw-800 text-brand mb-1">${escapeHtml(s.title)}</div>
        <div class="text-sm text-secondary mb-2">${escapeHtml(s.summary)}</div>
        <div class="grid-4">${s.stages.map((st) => `<div class="surface-box"><div class="fw-800 text-xs text-brand mb-1">${escapeHtml(st.step)}</div><div class="text-xs text-secondary">${escapeHtml(st.detail)}</div></div>`).join("")}</div>
      `;
    }
    const scenesBar = document.getElementById("wsScenePresetsBar");
    if (scenesBar && W) {
      scenesBar.innerHTML = W.reflectionScenes
        .map((sc, idx) => `<button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "loadReflectionScene", idx)}>${escapeHtml(sc.label)}</button>`)
        .join("");
    }
    if (!document.getElementById("rfValue")) return;
    const saved = appState.workshopReflection;
    if (saved && Object.keys(saved).length > 0) {
      applyFormValues(REFLECTION_IDS, saved);
    } else {
      applyReflectionPreset(false);
    }
    REFLECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => { captureReflectionState(); renderReflectionPreview(); });
      if (el) el.addEventListener("change", () => { captureReflectionState(); renderReflectionPreview(); });
    });
    renderReflectionPreview();
  }

  window.clearReflectionForm = function () {
    clearFormWithUndo(REFLECTION_IDS, "workshopReflection", { rfCheckDate: defaultCheckDateStr(28) }, renderReflectionPreview, "성찰·성장 약속");
  };

  window.loadReflectionScene = function (idx) {
    const sc = window.EDU_WORKSHOP_DATA?.reflectionScenes?.[idx];
    if (!sc) return;
    document.getElementById("rfFact").value = sc.fact;
    document.getElementById("rfInterpret").value = sc.interpret;
    document.getElementById("rfAsk").value = sc.ask;
    document.getElementById("rfAction").value = sc.nextAction;
    captureReflectionState();
    renderReflectionPreview();
    window.showToast(`'${sc.label}' 성찰 예시 장면을 불러왔습니다.`);
  };

  function applyReflectionPreset(notify) {
    const W = window.EDU_WORKSHOP_DATA;
    const p = W?.reflectionPreset;
    const sc0 = W?.reflectionScenes?.[0];
    if (!p) return;
    if (sc0) {
      document.getElementById("rfFact").value = sc0.fact;
      document.getElementById("rfInterpret").value = sc0.interpret;
      document.getElementById("rfAsk").value = sc0.ask;
    }
    document.getElementById("rfValue").value = p.value;
    document.getElementById("rfAction").value = p.nextAction;
    document.getElementById("rfEvidence").value = p.evidence;
    document.getElementById("rfPartner").value = p.partner;
    document.getElementById("rfCheckDate").value = defaultCheckDateStr(p.checkDateOffsetDays || 28);
    if (notify) {
      captureReflectionState();
      renderReflectionPreview();
      window.showToast("1급 정교사 성장 약속 예시를 불러왔습니다.");
    }
  }

  window.loadReflectionPreset = function () {
    applyReflectionPreset(true);
  };

  function captureReflectionState() {
    appState.workshopReflection = readFormValues(REFLECTION_IDS);
    saveState();
  }

  function renderReflectionPreview() {
    const box = document.getElementById("wsReflectionPreview");
    if (!box) return;
    const v = (id) => (document.getElementById(id)?.value || "").trim();
    const peerHtml = renderPeerFeedbackBlock("rfPeer1", "rfPeer2", "rfPeerNote", "사실과 해석 구분 명확", "다음 주 실행 가능한 행동");
    box.innerHTML = `
      <div class="print-sheet-header">
        <h2>1급 정교사 성찰 기록 · 나의 성장 약속</h2>
        <div class="print-sheet-meta">작성자: ${escapeHtml(appState.profile.teacherName)} · 작성일: ${new Date().toLocaleDateString("ko-KR")} · 첫 점검 예정일: ${escapeHtml(v("rfCheckDate") || "미정")}</div>
      </div>
      <div class="surface-box mb-1" style="background:#f8fafc; color:#0f172a;">
        <div class="text-xs fw-800 text-brand mb-1">다섯 줄 돌아보기 (사실과 해석 구분)</div>
        <div class="text-xs"><strong>• 관찰한 사실:</strong> ${escapeHtml(v("rfFact"))}</div>
        <div class="text-xs"><strong>• 나의 해석:</strong> (${escapeHtml(v("rfInterpret"))})</div>
        <div class="text-xs"><strong>• 학생·동료에게 물을 질문:</strong> ${escapeHtml(v("rfAsk"))}</div>
      </div>
      <table class="data-table">
        <tbody>
          <tr><th style="width:26%; background:#f8fafc;">내가 지키고 싶은 가치</th><td><strong>${escapeHtml(v("rfValue"))}</strong></td></tr>
          <tr><th style="background:#f8fafc;">다음 주에 바꿀 행동</th><td>${escapeHtml(v("rfAction"))}</td></tr>
          <tr><th style="background:#f8fafc;">확인할 말이나 자료</th><td>${escapeHtml(v("rfEvidence"))}</td></tr>
          <tr><th style="background:#f8fafc;">함께 살필 사람 · 점검일</th><td>${escapeHtml(v("rfPartner"))} · <strong>${escapeHtml(v("rfCheckDate"))}</strong></td></tr>
        </tbody>
      </table>
      ${peerHtml}
    `;
  }

  window.copyReflectionPromise = function () {
    window.copyText(document.getElementById("wsReflectionPreview")?.innerText || "", "나의 성장 약속이 클립보드에 복사되었습니다.");
  };

  window.exportReflectionDoc = function () {
    const body = document.getElementById("wsReflectionPreview")?.innerHTML || "";
    const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm;}body{font-family:'맑은 고딕',sans-serif;font-size:10pt;line-height:1.65;color:#111;}table{width:100%;border-collapse:collapse;margin-top:8pt;}th,td{border:1px solid #334155;padding:7pt 9pt;text-align:left;vertical-align:top;}th{background:#f1f5f9;}h2{font-size:14pt;margin:0 0 4pt;}</style></head><body>${body}</body></html>`;
    downloadFile("1급정교사_나의_성장약속.doc", "\uFEFF" + html, "application/msword;charset=utf-8");
    window.showToast("성장 약속 .doc 파일이 저장되었습니다.");
  };

  window.exportReflectionIcs = function () {
    const dateVal = (document.getElementById("rfCheckDate")?.value || defaultCheckDateStr(28)).replace(/-/g, "");
    const valueText = (document.getElementById("rfValue")?.value || "").trim();
    const actionText = (document.getElementById("rfAction")?.value || "").trim();
    const partner = (document.getElementById("rfPartner")?.value || "").trim();
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const ev = icsEvent(`growth-promise-${dateVal}@ys2027`, dateVal, "[1급 정교사] 나의 성장 약속 점검일", `가치: ${valueText}\n실천 행동: ${actionText}\n함께 볼 사람: ${partner}`, stamp);
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//YS2027 EduPortal//KR", "CALSCALE:GREGORIAN", icsFold("X-WR-CALNAME:1급 정교사 성장 약속 점검"), ev, "END:VCALENDAR"].join("\r\n") + "\r\n";
    downloadFile(`성장약속_점검일_${dateVal}.ics`, ics, "text/calendar;charset=utf-8");
    window.showToast("4주 뒤 성장 약속 점검일 캘린더(.ics)가 저장되었습니다.");
  };

  // ==========================================
  // F. 공문서 확장: 회의 협의록 · Before/After 첨삭집 · 소통 첫 문장 16종
  // ==========================================
  const MINUTES_IDS = ["minTitle", "minDateTime", "minPlace", "minAttendees", "minDiscussed", "minDecided", "minEtc", "minFollowups"];

  function initDocMinutes() {
    if (!document.getElementById("minTitle")) return;
    const saved = appState.docMinutes;
    if (saved && Object.keys(saved).length > 0) {
      MINUTES_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (el && saved[id] !== undefined) el.value = saved[id];
      });
    } else {
      applyMinutesPreset("aiShowcase", false);
    }
    MINUTES_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => { captureMinutesState(); renderMinutesPreview(); });
    });
    renderMinutesPreview();
  }

  window.clearMinutesForm = function () {
    clearFormWithUndo(MINUTES_IDS, "docMinutes", null, renderMinutesPreview, "회의 협의록");
  };

  function applyMinutesPreset(key, notify) {
    const p = window.EDU_WORKSHOP_DATA?.minutesPresets?.[key];
    if (!p) return;
    const map = {
      minTitle: localizeExampleText(p.title),
      minDateTime: localizeExampleText(p.dateTime),
      minPlace: p.place,
      minAttendees: p.attendees,
      minDiscussed: p.discussed,
      minDecided: p.decided,
      minEtc: p.etc,
      minFollowups: localizeExampleText(p.followups)
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
    if (notify) {
      captureMinutesState();
      renderMinutesPreview();
      window.showToast("회의 협의록 예시를 불러왔습니다.");
    }
  }

  window.loadMinutesPreset = function (key) {
    applyMinutesPreset(key, true);
  };

  function captureMinutesState() {
    const out = {};
    MINUTES_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) out[id] = el.value;
    });
    appState.docMinutes = out;
    saveState();
  }

  function parseFollowupRows(raw) {
    return String(raw || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split("|").map((s) => s.trim());
        return { owner: parts[0] || "-", action: parts[1] || line, due: parts[2] || "-" };
      });
  }

  function renderMinutesPreview() {
    const box = document.getElementById("docMinutesPreview");
    if (!box) return;
    const v = (id) => (document.getElementById(id)?.value || "").trim();
    const followups = parseFollowupRows(v("minFollowups"));
    box.innerHTML = `
      <div class="print-sheet-header">
        <h2>${escapeHtml(v("minTitle") || "회의 협의록")}</h2>
        <div class="print-sheet-meta">일시: ${escapeHtml(v("minDateTime"))} · 장소: ${escapeHtml(v("minPlace"))} · 참석: ${escapeHtml(v("minAttendees"))}</div>
      </div>
      <div class="stack-sm text-sm mb-2">
        <div><strong>1. 협의 내용</strong><div class="pre-line text-secondary">${escapeHtml(v("minDiscussed"))}</div></div>
        <div><strong>2. 협의 결과 (확정 사항)</strong><div class="pre-line">${escapeHtml(v("minDecided"))}</div></div>
        <div><strong>3. 기타 안건 · 추가 확인</strong><div class="pre-line text-secondary">${escapeHtml(v("minEtc"))}</div></div>
      </div>
      <div class="fw-700 text-sm mb-1">4. 후속 조치 및 회신 기한</div>
      <table class="data-table">
        <thead><tr><th style="width:22%;">담당</th><th>후속 행동</th><th style="width:26%;">회신 기한</th></tr></thead>
        <tbody>
          ${followups.length > 0 ? followups.map((f) => `<tr><td class="fw-700">${escapeHtml(f.owner)}</td><td>${escapeHtml(f.action)}</td><td>${escapeHtml(f.due)}</td></tr>`).join("") : `<tr><td colspan="3" class="text-muted text-center">후속 조치 없음</td></tr>`}
        </tbody>
      </table>
    `;
  }

  window.copyMinutesMessenger = function () {
    const v = (id) => (document.getElementById(id)?.value || "").trim();
    const followups = parseFollowupRows(v("minFollowups"));
    const lines = [
      `[${v("minTitle") || "회의 협의 결과 공유"}]`,
      `일시·장소: ${v("minDateTime")} (${v("minPlace")})`,
      "",
      "▶ 확정 사항",
      v("minDecided"),
      "",
      "▶ 담당별 후속 조치",
      ...followups.map((f) => `- ${f.owner}: ${f.action} (기한: ${f.due})`)
    ];
    window.copyText(lines.join("\n").trim(), "메신저 공유용 협의 요약이 복사되었습니다.");
  };

  window.exportMinutesDoc = function () {
    const title = (document.getElementById("minTitle")?.value || "회의_협의록").trim();
    const body = document.getElementById("docMinutesPreview")?.innerHTML || "";
    const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>@page{size:A4;margin:18mm;}body{font-family:'맑은 고딕',sans-serif;font-size:10pt;line-height:1.65;color:#111;}table{width:100%;border-collapse:collapse;margin-top:6pt;}th,td{border:1px solid #334155;padding:6pt 8pt;text-align:left;}th{background:#f1f5f9;}h2{font-size:14pt;margin:0 0 4pt;}.pre-line{white-space:pre-wrap;}</style></head><body>${body}</body></html>`;
    const file = `${safeFileName(title)}.doc`;
    downloadFile(file, "\uFEFF" + html, "application/msword;charset=utf-8");
    window.showToast(`'${file}' 파일이 저장되었습니다.`);
  };

  window.setDocRedlineCat = function (cat) {
    wsRedlineCat = cat;
    renderDocRedlines();
  };

  window.practiceRedlineInLinter = function (id) {
    const item = window.EDU_WORKSHOP_DATA?.docRedlines?.find((r) => r.id === id);
    if (!item) return;
    const lines = localizeExampleText(item.before).split("\n");
    const hasTitle = lines[0].startsWith("제목:");
    document.getElementById("lintTitleInput").value = hasTitle ? lines[0].replace(/^제목:\s*/, "") : item.title;
    document.getElementById("lintBodyInput").value = hasTitle ? lines.slice(1).join("\n").trim() : localizeExampleText(item.before);
    window.openTabTool("tab-doc", "doc-sub-linter", null, null, "바른말 자동 교정");
    runDocumentLinter();
    window.showToast("첨삭 원문을 린터로 불러왔습니다. 오류 교정을 직접 해 보세요!");
  };

  function renderDocRedlines() {
    const box = document.getElementById("docRedlinesContainer");
    const list = window.EDU_WORKSHOP_DATA?.docRedlines;
    if (!box || !list) return;
    const cats = ["ALL", ...new Set(list.map((r) => r.type))];
    const shown = wsRedlineCat === "ALL" ? list : list.filter((r) => r.type === wsRedlineCat);
    box.innerHTML = `
      <div class="row-wrap mb-2">
        ${cats.map((c) => `<button type="button" class="lint-filter-chip ${wsRedlineCat === c ? "active" : ""}" ${bindAction("click", "setDocRedlineCat", c)}>${c === "ALL" ? `전체 (${list.length})` : escapeHtml(c)}</button>`).join("")}
      </div>
      <div class="stack-md">
        ${shown.map((r) => `
          <div class="surface-box">
            <div class="row-between mb-1">
              <div><span class="badge badge-blue">${escapeHtml(r.type)}</span> <strong style="margin-left:0.35rem;">${escapeHtml(r.title)}</strong></div>
              <button type="button" class="btn btn-sm btn-outline" ${bindAction("click", "practiceRedlineInLinter", r.id)}>린터에서 연습 →</button>
            </div>
            <div class="grid-2 mb-1">
              <div class="redline-box redline-before"><div class="text-xs fw-800" style="color:var(--danger); margin-bottom:0.25rem;">고치기 전 (Before)</div><div class="pre-line text-sm">${escapeHtml(localizeExampleText(r.before))}</div></div>
              <div class="redline-box redline-after"><div class="text-xs fw-800" style="color:var(--success); margin-bottom:0.25rem;">고친 뒤 (After)</div><div class="pre-line text-sm">${escapeHtml(localizeExampleText(r.after))}</div></div>
            </div>
            <ul class="text-xs text-secondary stack-sm" style="padding-left:1.15rem;">${r.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
          </div>
        `).join("")}
      </div>
    `;
  }

  window.setCommPhraseCat = function (cat) {
    wsPhraseCat = cat;
    renderCommPhrases();
  };

  window.updateCommPhraseQuery = function (val) {
    wsPhraseQuery = String(val || "").trim();
    renderCommPhrases();
  };

  window.copyCommPhrase = function (id) {
    const p = window.EDU_WORKSHOP_DATA?.commPhrases?.find((x) => x.id === id);
    if (!p) return;
    window.copyText(p.text, `'${p.title}' 문장이 복사되었습니다.`);
  };

  function renderCommPhrases() {
    const box = document.getElementById("docPhrasesContainer");
    const list = window.EDU_WORKSHOP_DATA?.commPhrases;
    if (!box || !list) return;
    const cats = ["ALL", "행정실·회계", "동료·부서 협업", "행사·대회 안내", "학부모·가정 소통"];
    const qLow = wsPhraseQuery.toLowerCase();
    const shown = list.filter((p) => (wsPhraseCat === "ALL" || p.cat === wsPhraseCat) && (!qLow || p.title.toLowerCase().includes(qLow) || p.text.toLowerCase().includes(qLow) || p.cat.toLowerCase().includes(qLow)));

    box.innerHTML = `
      <div class="row-between mb-2" style="gap:0.5rem; flex-wrap:wrap;">
        <div class="row-wrap">
          ${cats.map((c) => `<button type="button" class="lint-filter-chip ${wsPhraseCat === c ? "active" : ""}" ${bindAction("click", "setCommPhraseCat", c)}>${c === "ALL" ? `전체 (${list.length})` : escapeHtml(c)}</button>`).join("")}
        </div>
      </div>
      ${shown.length === 0 ? `<div class="surface-box text-center text-muted" style="padding:1.4rem;">일치하는 소통 문장이 없습니다.</div>` : `
        <div class="grid-2">
          ${shown.map((p) => `
            <div class="surface-box">
              <div class="row-between mb-1">
                <span class="badge badge-blue">${escapeHtml(p.cat)}</span>
                <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "copyCommPhrase", p.id)}>문장 복사</button>
              </div>
              <div class="fw-800 text-sm mb-1">${highlightText(p.title, wsPhraseQuery)}</div>
              <div class="pre-line text-xs text-secondary">${highlightText(p.text, wsPhraseQuery)}</div>
            </div>
          `).join("")}
        </div>
      `}
    `;
  }

  // ==========================================
  // G. 학교회계 심화: 예산 3종 비교 · 이용/전용 판별 · 감사 TOP 10
  // ==========================================
  function initBudgetTransferWizard() {
    const W = window.EDU_WORKSHOP_DATA;
    const cmpBody = document.getElementById("budgetTypesCompareBody");
    if (cmpBody && W) {
      cmpBody.innerHTML = W.budgetTypesCompare
        .map((r) => `<tr><td class="fw-800 text-brand nowrap">${escapeHtml(r.type)}</td><td>${escapeHtml(r.when)}</td><td>${escapeHtml(r.review)}</td><td>${escapeHtml(r.useCase)}</td></tr>`)
        .join("");
    }
    const s1 = document.getElementById("transferScopeSelect");
    const s2 = document.getElementById("transferRestrictedSelect");
    if (s1 && s2) {
      s1.addEventListener("change", evaluateBudgetTransfer);
      s2.addEventListener("change", evaluateBudgetTransfer);
      evaluateBudgetTransfer();
    }
  }

  function evaluateBudgetTransfer() {
    const scope = document.getElementById("transferScopeSelect")?.value || "same_policy";
    const restricted = document.getElementById("transferRestrictedSelect")?.value || "no";
    const rules = window.EDU_WORKSHOP_DATA?.budgetTransferRules || [];
    const matched = restricted === "yes" ? rules.find((r) => r.restricted === "yes") : rules.find((r) => r.scope === scope && r.restricted === "no");
    const box = document.getElementById("budgetTransferResultBox");
    if (!box || !matched) return;
    box.innerHTML = `
      <div class="callout ${matched.badge === "badge-green" ? "callout-success" : matched.badge === "badge-amber" ? "callout-warn" : "callout-danger"}">
        <div class="mb-1"><span class="badge ${matched.badge}">${escapeHtml(matched.verdict)}</span></div>
        <div class="text-sm fw-700 mb-1">${escapeHtml(matched.summary)}</div>
        <ul class="text-xs text-secondary stack-sm" style="padding-left:1.15rem;">${matched.checks.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
      </div>
    `;
  }

  window.toggleAuditCheck = function (id) {
    if (!appState.auditChecks) appState.auditChecks = {};
    appState.auditChecks[id] = !appState.auditChecks[id];
    saveState();
    renderAuditTop10();
  };

  window.toggleAuditUncheckedOnly = function () {
    wsAuditUncheckedOnly = !wsAuditUncheckedOnly;
    renderAuditTop10();
  };

  function renderAuditTop10() {
    const box = document.getElementById("budgetAuditTop10Container");
    const list = window.EDU_WORKSHOP_DATA?.auditTop10;
    if (!box || !list) return;
    const checks = appState.auditChecks || {};
    const doneCnt = list.filter((x) => checks[x.id]).length;
    const pct = Math.round((doneCnt / list.length) * 100);
    const shown = wsAuditUncheckedOnly ? list.filter((x) => !checks[x.id]) : list;

    box.innerHTML = `
      <div class="row-between mb-2" style="gap:0.75rem; flex-wrap:wrap;">
        <div class="flex-1 min-w-0">
          <div class="row-between text-xs fw-700 mb-1"><span>감사 예방 자가 점검 진행도</span><span>${doneCnt} / ${list.length} 확인 (${pct}%)</span></div>
          <div class="progress-track"><div class="progress-fill success" style="width:${pct}%;"></div></div>
        </div>
        <button type="button" class="btn btn-sm ${wsAuditUncheckedOnly ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "toggleAuditUncheckedOnly")}>미확인만 보기</button>
      </div>
      ${shown.length === 0 ? `<div class="callout callout-success text-center">감사 지적 사례 TOP 10을 모두 점검 완료하셨습니다!</div>` : `
        <div class="stack-sm">
          ${shown.map((a) => {
            const checked = Boolean(checks[a.id]);
            return `
              <label class="check-item ${checked ? "checked" : ""}">
                <input type="checkbox" ${checked ? "checked" : ""} ${bindAction("change", "toggleAuditCheck", a.id)} />
                <div class="flex-1 min-w-0">
                  <div class="row-between mb-1">
                    <span class="fw-800 text-sm"><span class="badge badge-red" style="margin-right:0.35rem;">TOP ${escapeHtml(a.rank)}</span>${escapeHtml(a.title)}</span>
                    <span class="text-xs text-muted">${escapeHtml(a.basis)}</span>
                  </div>
                  <div class="text-xs" style="color:var(--danger); margin-bottom:0.2rem;">✕ 지적 사례: ${escapeHtml(a.bad)}</div>
                  <div class="text-xs" style="color:var(--success);">✔ 예방 원칙: ${escapeHtml(a.right)}</div>
                </div>
              </label>
            `;
          }).join("")}
        </div>
      `}
    `;
  }

  // ==========================================
  // H. 보직·단골 주제 심화 매뉴얼 (4종) & 디지털 도구 3분 레시피
  // ==========================================
  window.toggleTripCheck = function (id) {
    if (!appState.tripChecks) appState.tripChecks = {};
    appState.tripChecks[id] = !appState.tripChecks[id];
    saveState();
    renderTripChecklist();
  };

  window.resetTripChecks = function () {
    appState.tripChecks = {};
    saveState();
    renderTripChecklist();
    window.showToast("현장체험학습 체크리스트를 초기화했습니다.");
  };

  function renderTripChecklist() {
    const box = document.getElementById("roleTripChecklistBody");
    const list = window.EDU_WORKSHOP_DATA?.fieldTripChecklist;
    if (!box || !list) return;
    const checks = appState.tripChecks || {};
    const done = list.filter((x) => checks[x.id]).length;
    const pct = Math.round((done / list.length) * 100);
    const groups = [...new Set(list.map((x) => x.stage))];

    box.innerHTML = `
      <div class="row-between mb-2" style="gap:0.75rem; flex-wrap:wrap;">
        <div class="flex-1 min-w-0">
          <div class="row-between text-xs fw-700 mb-1"><span>현장체험학습 6단계 준비 현황</span><span>${done} / ${list.length} 완료 (${pct}%)</span></div>
          <div class="progress-track"><div class="progress-fill success" style="width:${pct}%;"></div></div>
        </div>
        <button type="button" class="btn btn-sm btn-ghost" ${bindAction("click", "resetTripChecks")}>체크 초기화</button>
      </div>
      <div class="grid-2">
        ${groups.map((st) => `
          <div class="surface-box">
            <div class="fw-800 text-brand text-sm mb-1">${escapeHtml(st)}</div>
            ${list.filter((x) => x.stage === st).map((item) => {
              const checked = Boolean(checks[item.id]);
              return `<label class="check-item ${checked ? "checked" : ""}"><input type="checkbox" ${checked ? "checked" : ""} ${bindAction("change", "toggleTripCheck", item.id)} /><span class="text-xs">${escapeHtml(item.text)}</span></label>`;
            }).join("")}
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderRoleDeepManuals() {
    const W = window.EDU_WORKSHOP_DATA;
    if (!W) return;
    const gt = document.getElementById("roleGoldenTimelinesBody");
    if (gt) {
      gt.innerHTML = `<div class="grid-2">${W.goldenTimelines.map((g) => `
        <div class="surface-box">
          <div class="row-between mb-1"><strong class="text-sm">${escapeHtml(g.title)}</strong><span class="badge badge-red">${escapeHtml(g.badge)}</span></div>
          <ul class="stack-sm text-xs mb-1" style="padding-left:1.1rem;">${g.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>
          <div class="callout callout-warn text-xs">${escapeHtml(g.note)}</div>
        </div>
      `).join("")}</div>`;
    }
    renderTripChecklist();
    const lv = document.getElementById("roleLeaveCompareBody");
    if (lv) {
      lv.innerHTML = W.leaveComparison
        .map((r) => `<tr><td class="fw-700 nowrap">${escapeHtml(r.kind)}</td><td>${escapeHtml(r.when)}</td><td class="nowrap">${escapeHtml(r.limit)}</td><td>${escapeHtml(r.proof)}</td><td class="text-xs text-secondary">${escapeHtml(r.note)}</td></tr>`)
        .join("");
    }
    const neis = document.getElementById("roleNeisChecklistBody");
    if (neis) {
      neis.innerHTML = `<div class="grid-2">${W.neisChecklist.map((n) => `
        <div class="surface-box">
          <div class="fw-800 text-brand text-sm mb-1">${escapeHtml(n.period)}</div>
          <ul class="stack-sm text-xs" style="padding-left:1.1rem;">${n.items.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}</ul>
        </div>
      `).join("")}</div>`;
    }
  }

  window.copyDigitalRecipePrompt = function (idx) {
    const r = window.EDU_WORKSHOP_DATA?.digitalRecipes?.[idx];
    if (!r) return;
    window.copyText(localizeExampleText(r.samplePrompt), `'${r.tool}' 실전 프롬프트/안내문이 복사되었습니다.`);
  };

  function renderDigitalRecipes() {
    const box = document.getElementById("roleDigitalRecipesGrid");
    const list = window.EDU_WORKSHOP_DATA?.digitalRecipes;
    if (!box || !list) return;
    box.innerHTML = list.map((r, idx) => `
      <div class="surface-box">
        <div class="row-between mb-1">
          <span class="fw-800 text-sm">${escapeHtml(r.tool)}</span>
          <span class="badge badge-blue">${escapeHtml(r.tag)}</span>
        </div>
        <ol class="stack-sm text-xs text-secondary mb-1" style="padding-left:1.15rem;">
          ${r.steps.map((st) => `<li>${escapeHtml(st)}</li>`).join("")}
        </ol>
        <div class="callout callout-info text-xs mb-1"><strong>바로 쓰는 예시:</strong> ${escapeHtml(localizeExampleText(r.samplePrompt))}</div>
        <div class="row-wrap">
          <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "copyDigitalRecipePrompt", idx)}>예시 문구 복사</button>
          ${r.url ? `<a class="btn btn-sm btn-ghost" href="${escapeHtml(r.url)}" target="_blank" rel="noopener">사이트 열기 ↗</a>` : ""}
        </div>
      </div>
    `).join("");
  }
