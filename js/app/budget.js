// 교직실무 포털 · 학교회계: 비목 마법사 · 강사수당 · 성립전 예산 · 품의 CSV · 개산급 정산 · 여비 · 수의계약 · 에듀파인 시뮬레이터
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 5. MODULE 3: 학교회계 (비목 마법사 + 품의 CSV[IME 해결] + 개산급 정산서[IME/공식인쇄] + 회수 시뮬레이터)
  // ==========================================
  function initBudgetModule() {
    renderCostWizard();
    document.getElementById("costTargetFilter").addEventListener("change", renderCostFinder);
    document.getElementById("costSearchInput").addEventListener("input", renderCostFinder);
    renderCostFinder();
    renderCostVsCards();

    const instSelect = document.getElementById("instGradeSelect");
    instSelect.innerHTML = window.EDU_DATA.instructorRates.map((r) => `<option value="${r.id}">${escapeHtml(r.name)}</option>`).join("");
    instSelect.value = "general2";
    ["instGradeSelect", "instHoursPerDay", "instCount", "instVisits", "instTaxCalcCheck"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", calculateInstructorFee);
        el.addEventListener("change", calculateInstructorFee);
      }
    });
    calculateInstructorFee();

    // 성립전 예산 자동 임시저장 복원
    document.getElementById("preProjectName").value = appState.preBudgetDraft.projectName;
    document.getElementById("preTotalGrant").value = appState.preBudgetDraft.totalGrant;
    document.getElementById("preProjectName").addEventListener("input", () => {
      appState.preBudgetDraft.projectName = document.getElementById("preProjectName").value;
      saveState();
    });
    document.getElementById("preTotalGrant").addEventListener("input", () => {
      appState.preBudgetDraft.totalGrant = parseInt(document.getElementById("preTotalGrant").value, 10) || 0;
      saveState();
      renderPreBudgetTable();
    });
    renderPreBudgetTable();
    renderPumuiCsvTable();

    // 개산급 정산서 복원 (담임교사명 저장 포함)
    document.getElementById("settleReceived").value = appState.settlement.received;
    document.getElementById("settleEndDate").value = appState.settlement.endDate;
    document.getElementById("settleTeacher").value = appState.settlement.teacher || appState.profile.teacherName;
    document.getElementById("settleClassName").value = appState.settlement.className;

    ["settleReceived", "settleEndDate", "settleTeacher", "settleClassName"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => {
        appState.settlement.received = parseInt(document.getElementById("settleReceived").value, 10) || 0;
        appState.settlement.endDate = document.getElementById("settleEndDate").value;
        appState.settlement.teacher = document.getElementById("settleTeacher").value;
        appState.settlement.className = document.getElementById("settleClassName").value;
        saveState();
        updateSettlementSummaryOnly();
      });
    });
    renderSettlementTable();
    renderRecallSimulator();
    renderSettleSimulator();

    // v3.0 신규: 공무원 국내 출장 여비 계산기 & 물품·용역·공사 계약 판별기 초기화
    ["travelScopeSelect", "travelPeople", "travelInHours", "travelInCar", "travelDays", "travelNights", "travelRegion", "travelFare", "travelOutCar"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", calculateTravelAllowance);
        el.addEventListener("change", calculateTravelAllowance);
      }
    });
    calculateTravelAllowance();

    ["contractTypeSelect", "contractVatMode", "contractAmountInput", "contractPreferredCheck"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("input", evaluateContractMethod);
        el.addEventListener("change", evaluateContractMethod);
      }
    });
    evaluateContractMethod();

    ["classOpClasses", "classOpStudents"].forEach((id) => document.getElementById(id).addEventListener("input", calculateClassOperation));
    ["promoPeople", "promoTotal"].forEach((id) => document.getElementById(id).addEventListener("input", calculatePromoLimit));
    calculateClassOperation();
    calculatePromoLimit();
  }

  window.resetCostWizard = function () {
    costWizardPath = [];
    renderCostWizard();
  };
  window.chooseCostWizardOption = function (idx) {
    costWizardPath.push(idx);
    renderCostWizard();
  };
  window.stepBackCostWizard = function () {
    costWizardPath.pop();
    renderCostWizard();
  };

  function renderCostWizard() {
    const container = document.getElementById("costWizardContainer");
    if (!container) return;
    let node = window.EDU_DATA.costWizardTree;
    const breadcrumbs = [];
    for (const idx of costWizardPath) {
      const opt = node.options && node.options[idx];
      if (!opt) break;
      breadcrumbs.push(opt.label);
      if (opt.result) {
        markNewbieMission("m2");
        container.innerHTML = `
          <div class="wizard-steps">
            ${breadcrumbs.map((b, i) => `<span class="wizard-step-pill done">${i + 1}. ${escapeHtml(b)}</span>`).join("")}
            <span class="wizard-step-pill active">판별 완료</span>
          </div>
          <div class="card" style="border:2px solid var(--brand-primary);">
            <div class="row-between mb-1">
              <span class="badge badge-blue">세목 코드: ${escapeHtml(opt.result.code)}</span>
              <button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "stepBackCostWizard")}>← 이전 단계</button>
            </div>
            <div class="fw-800 text-brand" style="font-size:1.25rem; margin-bottom:0.4rem;">추천 원가통계비목: 『${escapeHtml(opt.result.item)}』</div>
            <p class="text-sm mb-1"><strong>판단 근거:</strong> ${escapeHtml(opt.result.reason)}</p>
            <div class="callout callout-warn text-xs"><strong>실무 주의사항:</strong> ${escapeHtml(opt.result.caution)}</div>
          </div>
        `;
        return;
      }
      node = opt.next;
    }

    container.innerHTML = `
      <div class="wizard-steps">
        ${breadcrumbs.map((b, i) => `<span class="wizard-step-pill done">${i + 1}. ${escapeHtml(b)}</span>`).join("")}
        <span class="wizard-step-pill active">Step ${costWizardPath.length + 1} 선택</span>
        ${costWizardPath.length > 0 ? `<button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "stepBackCostWizard")}>← 이전</button>` : ""}
      </div>
      <div class="fw-800" style="font-size:0.95rem; margin-bottom:0.65rem;">${escapeHtml(node.question)}</div>
      <div class="wizard-choices">
        ${node.options
          .map((opt, idx) => `<button type="button" class="wizard-choice-btn" ${bindAction("click", "chooseCostWizardOption", idx)}>${escapeHtml(opt.label)}<span class="wizard-choice-sub">${escapeHtml(opt.sub)}</span></button>`)
          .join("")}
      </div>
    `;
  }

  function renderCostFinder() {
    const target = document.getElementById("costTargetFilter").value;
    const q = document.getElementById("costSearchInput").value.trim().toLowerCase();
    const list = window.EDU_DATA.costFinderCases.filter((c) => {
      const mTarget = target === "ALL" || c.target === target;
      const mQ = !q || c.category.toLowerCase().includes(q) || c.item.toLowerCase().includes(q) || c.note.toLowerCase().includes(q);
      return mTarget && mQ;
    });
    document.getElementById("costFinderGrid").innerHTML = list
      .map(
        (c) => `
      <div class="surface-box" id="cost-card-${c.id}">
        <div class="row-between mb-1"><span class="badge badge-gray">대상: ${escapeHtml(c.target)}</span><span class="badge badge-blue">세목: ${escapeHtml(c.code)}</span></div>
        <div class="fw-700" style="font-size:0.93rem; margin-bottom:0.25rem;">${escapeHtml(c.category)}</div>
        <div class="fw-800 text-brand" style="font-size:1rem; margin-bottom:0.35rem;">→ 『${escapeHtml(c.item)}』</div>
        <div class="text-xs text-secondary">${escapeHtml(c.note)}</div>
        ${c.extra ? `<div class="quiz-source"><span class="badge badge-gray">보강</span> 근거: ${escapeHtml(c.source)} ${reportIssueButton(`비목 찾기 ${c.id}`)}</div>` : ""}
      </div>
    `
      )
      .join("");
    applyMobileCollapse(document.getElementById("costFinderGrid"), Boolean(q) || target !== "ALL");
  }

  function renderCostVsCards() {
    document.getElementById("costVsGrid").innerHTML = window.EDU_DATA.costItemComparisons
      .map(
        (v) => `
      <div class="card card-compact">
        <div class="fw-800 text-brand" style="font-size:0.95rem; margin-bottom:0.6rem;">${escapeHtml(v.title)}</div>
        <div class="grid-2" style="gap:0.6rem;">
          <div class="callout callout-info" style="border-left-width:3px;"><div class="fw-700" style="font-size:0.84rem; margin-bottom:0.2rem;">${escapeHtml(v.leftName)}</div><div class="text-xs text-secondary pre-line">${escapeHtml(v.leftDesc)}</div></div>
          <div class="surface-box"><div class="fw-700" style="font-size:0.84rem; margin-bottom:0.2rem;">${escapeHtml(v.rightName)}</div><div class="text-xs text-secondary pre-line">${escapeHtml(v.rightDesc)}</div></div>
        </div>
      </div>
    `
      )
      .join("");
    applyMobileCollapse(document.getElementById("costVsGrid"));
  }

  function getInstructorCalcData() {
    const gradeId = document.getElementById("instGradeSelect").value;
    const hours = Math.max(1, parseInt(document.getElementById("instHoursPerDay").value, 10) || 1);
    const count = Math.max(1, parseInt(document.getElementById("instCount").value, 10) || 1);
    const visits = Math.max(1, parseInt(document.getElementById("instVisits").value, 10) || 1);
    const rateObj = window.EDU_DATA.instructorRates.find((r) => r.id === gradeId) || window.EDU_DATA.instructorRates[3];
    const perVisitPerPerson = rateObj.isHourlyFlat ? rateObj.baseRate * hours : rateObj.baseRate + rateObj.extraRate * (hours - 1);
    const total = perVisitPerPerson * count * visits;
    const formula = `${formatNumber(perVisitPerPerson)}원×${count}명×${visits}회=${formatNumber(total)}원`;
    return { rateObj, hours, count, visits, perVisitPerPerson, total, formula };
  }

  function calcOtherIncomeTax(gross) {
    if (gross <= 125000) return { exempt: true, incomeTax: 0, localTax: 0, totalTax: 0, net: gross };
    const incomeTax = Math.floor((gross * 0.08) / 10) * 10;
    const localTax = Math.floor((incomeTax * 0.1) / 10) * 10;
    const totalTax = incomeTax + localTax;
    return { exempt: false, incomeTax, localTax, totalTax, net: gross - totalTax };
  }

  function calculateInstructorFee() {
    const d = getInstructorCalcData();
    const withTax = Boolean(document.getElementById("instTaxCalcCheck")?.checked);
    document.getElementById("instTargetDesc").textContent = `지급 대상: ${d.rateObj.target} (${d.rateObj.note})`;
    const breakdownText = d.rateObj.isHourlyFlat
      ? `시간당 정액 ${formatNumber(d.rateObj.baseRate)}원 × ${d.hours}시간 = 1회당 ${formatNumber(d.perVisitPerPerson)}원`
      : `기본(1시간) ${formatNumber(d.rateObj.baseRate)}원 + 초과(${d.hours - 1}시간 × ${formatNumber(d.rateObj.extraRate)}원) = 1회당 ${formatNumber(d.perVisitPerPerson)}원`;

    let taxHtml = "";
    if (withTax) {
      const perPersonGross = d.perVisitPerPerson * d.visits;
      const t = calcOtherIncomeTax(perPersonGross);
      const totalTaxAll = t.totalTax * d.count;
      const totalNetAll = t.net * d.count;
      const perVisitTax = d.visits > 1 ? calcOtherIncomeTax(d.perVisitPerPerson) : null;
      const splitHint =
        perVisitTax && perVisitTax.exempt && !t.exempt
          ? `<div class="text-xs text-secondary" style="margin-top:0.25rem;">※ 1회별(${formatNumber(d.perVisitPerPerson)}원) 분리 지급 시 125,000원 이하 과세최저한(0원) 적용 · 일괄 지급 시 8.8% 원천징수(행정실 지급 기준 확인)</div>`
          : "";
      taxHtml = t.exempt
        ? `<div class="surface-box mt-1 text-xs">
            <div><strong>원천징수(기타소득 8.8%):</strong> <span class="badge badge-green">0원 (125,000원 이하 소액부징수 · 과세최저한)</span></div>
            <div style="margin-top:0.25rem;"><strong>강사 실수령 예상액:</strong> <strong class="text-brand">${formatNumber(totalNetAll)}원</strong>${d.count > 1 ? ` (1인당 ${formatNumber(t.net)}원)` : ""}</div>
          </div>`
        : `<div class="surface-box mt-1 text-xs">
            <div><strong>예상 원천징수(기타소득 8.8%):</strong> <strong style="color:var(--danger);">${formatNumber(totalTaxAll)}원</strong> <span class="text-muted">(소득세 ${formatNumber(t.incomeTax * d.count)}원 + 지방소득세 ${formatNumber(t.localTax * d.count)}원 · 10원 미만 절사)</span></div>
            <div style="margin-top:0.25rem;"><strong>강사 실수령 예상액:</strong> <strong class="text-brand">${formatNumber(totalNetAll)}원</strong>${d.count > 1 ? ` (1인당 ${formatNumber(t.net)}원)` : ""}</div>
            ${splitHint}
          </div>`;
    }

    document.getElementById("instCalcResultBox").innerHTML = `
      <div class="text-xs text-secondary mb-1">${escapeHtml(breakdownText)}</div>
      <div class="fw-800 text-brand" style="font-size:1.25rem; margin-bottom:0.35rem;">총 강사수당: ${formatNumber(d.total)}원 <span class="badge badge-blue">운영수당</span></div>
      <div class="font-mono text-xs formula-box">에듀파인 산출식: <strong>${escapeHtml(d.formula)}</strong></div>
      ${taxHtml}
      ${basisNote("instructor")}
    `;
  }

  window.copyInstructorFormula = function () {
    const d = getInstructorCalcData();
    window.copyText(d.formula, `산출식(${d.formula})이 복사되었습니다.`);
  };

  window.addInstructorToBudget = function () {
    const d = getInstructorCalcData();
    appState.preBudgetDraft.rows.push({
      id: Date.now(),
      bimok: "운영수당",
      desc: `${d.rateObj.name.split("(")[0].trim()} 강사 수당 (${d.hours}시간)`,
      formula: d.formula,
      amount: d.total
    });
    saveState();
    renderPreBudgetTable();
    window.showToast("성립전 예산 세출표에 강사수당이 추가되었습니다.", {
      actionLabel: "예산서 보기",
      onAction: () => window.openTabTool("tab-budget", "budget-sub-calc", "budget-calc", "budgetCalcPrePane", "성립전 예산 요구서")
    });
  };

  window.sendInstructorToBuilder = function () {
    const d = getInstructorCalcData();
    const budgetText = `강사수당(운영수당·${d.rateObj.name.split("(")[0].trim()}): 금${formatNumber(d.total)}원(금${numberToKoreanWords(d.total)}원) [${d.formula}]`;
    document.getElementById("bBudget").value = budgetText;
    clearBuilderPreviewWithUndo(["body"]);
    captureBuilderDraft();
    renderBuilderPreview();
    window.switchMainTab("tab-doc", "doc-sub-builder");
    window.showToast("강사수당 산출식이 기안문 빌더의 소요 예산란에 반영되었습니다.");
  };

  window.sendPreBudgetToBuilder = function () {
    const name = document.getElementById("preProjectName").value.trim() || "교육활동 사업";
    const totalExp = (appState.preBudgetDraft.rows || []).reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const budgetText = `${name} 소요 예산(성립전): 금${formatNumber(totalExp)}원(금${numberToKoreanWords(totalExp)}원)`;
    document.getElementById("bBudget").value = budgetText;
    clearBuilderPreviewWithUndo(["body"]);
    captureBuilderDraft();
    renderBuilderPreview();
    window.switchMainTab("tab-doc", "doc-sub-builder");
    window.showToast("성립전 예산 합계가 기안문 빌더의 소요 예산란에 반영되었습니다.");
  };

  window.loadSamplePreBudget = function () {
    appState.preBudgetDraft = {
      projectName: localizeExampleText("2026년 공생의 길(물길, 숲길) 프로젝트 운영"),
      totalGrant: 1200000,
      rows: clone(defaultPreBudgetRows)
    };
    document.getElementById("preProjectName").value = appState.preBudgetDraft.projectName;
    document.getElementById("preTotalGrant").value = appState.preBudgetDraft.totalGrant;
    saveState();
    renderPreBudgetTable();
    window.showToast("공생의 길 프로젝트 예시가 로드되었습니다.");
  };

  window.addCustomPreBudgetRow = function () {
    const bimok = document.getElementById("newPreBimok").value;
    const desc = document.getElementById("newPreDesc").value.trim() || "교육활동 운영";
    const formula = document.getElementById("newPreFormula").value.trim() || "100,000원×1식=100,000원";
    const amount = parseInt(document.getElementById("newPreAmount").value, 10) || 0;
    if (amount <= 0) return window.showToast("올바른 요구액(원)을 입력해 주세요.");
    appState.preBudgetDraft.rows.push({ id: Date.now(), bimok, desc, formula, amount });
    document.getElementById("newPreDesc").value = "";
    document.getElementById("newPreFormula").value = "";
    document.getElementById("newPreAmount").value = "";
    saveState();
    renderPreBudgetTable();
  };

  window.removePreBudgetRow = function (id) {
    removeWithUndo({
      get: () => appState.preBudgetDraft.rows,
      set: (rows) => { appState.preBudgetDraft.rows = rows; },
      match: (r) => r.id === id,
      message: "예산 요구서 행을 지웠습니다.",
      after: () => { saveState(); renderPreBudgetTable(); }
    });
  };

  function renderPreBudgetTable() {
    const grant = parseInt(document.getElementById("preTotalGrant").value, 10) || 0;
    const rows = appState.preBudgetDraft.rows || [];
    const tbody = document.getElementById("preBudgetTableBody");
    let totalExp = 0;
    let snackExp = 0;

    tbody.innerHTML =
      rows
        .map((r) => {
          totalExp += r.amount;
          if (r.bimok.includes("간식") || r.desc.includes("간식")) snackExp += r.amount;
          return `<tr><td><span class="badge badge-blue">${escapeHtml(r.bimok.replace(/\(.*\)/, ""))}</span></td><td>${escapeHtml(r.desc)}</td><td class="font-mono text-xs">${escapeHtml(r.formula)}</td><td class="fw-700 text-right">${formatNumber(r.amount)}</td><td><button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "removePreBudgetRow", r.id)} aria-label="${escapeHtml(r.desc || '행')} 삭제">✕</button></td></tr>`;
        })
        .join("") +
      `<tr class="fw-800" style="background:var(--bg-accent);"><td colspan="3" class="text-center">합 계</td><td class="text-right text-brand">${formatNumber(totalExp)}원</td><td></td></tr>`;

    const snackRatio = grant > 0 ? ((snackExp / grant) * 100).toFixed(1) : "0.0";
    const isSnackOk = parseFloat(snackRatio) < 30.0;
    const diff = grant - totalExp;
    document.getElementById("preBudgetStatusPanel").innerHTML = `
      <div class="row-between mb-1 text-sm">
        <div><strong>교부금 잔액:</strong> <span class="badge ${diff === 0 ? "badge-green" : "badge-red"}">${diff === 0 ? "세입·세출 일치 (0원)" : `차액 ${formatNumber(diff)}원`}</span></div>
        <div><strong>간식비 비율(30% 미만):</strong> <span class="badge ${isSnackOk ? "badge-green" : "badge-red"}">${snackRatio}% (${formatNumber(snackExp)}원) ${isSnackOk ? "통과" : "초과 위반"}</span></div>
      </div>
      <div class="progress-track"><div class="progress-fill ${isSnackOk ? "success" : "danger"}" style="width:${Math.min(100, parseFloat(snackRatio))}%;"></div></div>
    `;
  }

  window.copyPreBudgetDoc = function () {
    const proj = document.getElementById("preProjectName").value.trim();
    const grant = parseInt(document.getElementById("preTotalGrant").value, 10) || 0;
    const rowsText = (appState.preBudgetDraft.rows || []).map((r, i) => `    ${i + 1}) [${r.bimok.replace(/\(.*\)/, "")}] ${r.desc}: ${r.formula}`).join("\n");
    const refDoc = localizeExampleText("교육지원과-6788(2026. 4. 13.)");
    const text = `제목: ${proj} 성립전 예산 요구\n\n1. 관련: ${refDoc}\n2. ${proj} 운영비가 교부되었으나, 추가경정예산에 편성하기에는 시간적 여유가 없어 다음과 같이 성립전 예산편성을 요구합니다.\n  가. 사업명: ${proj}\n  나. 교부금액: 금${formatNumber(grant)}원(금${numberToKoreanWords(grant)}원)\n  다. 예산편성 요구 내용\n    [세입예산] 교육비특별회계전입금(목적사업비전입금): ${formatNumber(grant)}원\n    [세출예산]\n${rowsText}\n    - 합계: ${formatNumber(grant)}원.  끝.`;
    window.copyText(text, "성립전 예산 요구 기안문이 복사되었습니다.");
  };

  // P0-1 해결: 품의 CSV 테이블 — 입력 중 tbody 재렌더링 금지, 소계/총합 셀만 부분 DOM 업데이트!
  window.addPumuiItemRow = function () {
    appState.pumuiItems.push({ id: Date.now(), name: "", spec: "", unit: "개", qty: 1, price: 0 });
    saveState();
    renderPumuiCsvTable();
  };

  window.removePumuiItemRow = function (id) {
    removeWithUndo({
      get: () => appState.pumuiItems,
      set: (items) => { appState.pumuiItems = items; },
      match: (i) => i.id === id,
      message: "품의 품목을 지웠습니다.",
      after: () => { saveState(); renderPumuiCsvTable(); }
    });
  };

  window.updatePumuiCell = function (id, field, val) {
    const item = appState.pumuiItems.find((i) => i.id === id);
    if (!item) return;
    item[field] = field === "qty" || field === "price" ? Math.max(0, parseInt(val, 10) || 0) : val;
    saveState();
    const subCell = document.getElementById(`pumui-sub-${id}`);
    if (subCell) subCell.textContent = `${formatNumber(item.qty * item.price)}원`;
    updatePumuiGrandTotalOnly();
  };

  function updatePumuiGrandTotalOnly() {
    const total = (appState.pumuiItems || []).reduce((acc, i) => acc + i.qty * i.price, 0);
    const el = document.getElementById("pumuiCsvTotalDisplay");
    if (el) el.textContent = `총 품의 예상액: ${formatNumber(total)}원`;
  }

  function renderPumuiCsvTable() {
    const tbody = document.getElementById("pumuiCsvTableBody");
    if (!tbody) return;
    tbody.innerHTML = (appState.pumuiItems || [])
      .map(
        (item, idx, _arr, rowNo = idx + 1) => `
      <tr>
        <td data-label="품명"><input aria-label="${rowNo}행 품명" type="text" class="form-input input-compact" value="${escapeHtml(item.name)}" placeholder="품명" ${bindAction("input", "updatePumuiCell", item.id, "name", "$value")} /></td>
        <td data-label="규격"><input aria-label="${rowNo}행 규격" type="text" class="form-input input-compact" value="${escapeHtml(item.spec)}" placeholder="규격" ${bindAction("input", "updatePumuiCell", item.id, "spec", "$value")} /></td>
        <td data-label="단위" style="width:85px;"><input aria-label="${rowNo}행 단위" type="text" class="form-input input-compact" value="${escapeHtml(item.unit)}" ${bindAction("input", "updatePumuiCell", item.id, "unit", "$value")} /></td>
        <td data-label="수량" style="width:90px;"><input aria-label="${rowNo}행 수량" type="number" class="form-input input-compact" value="${toNum(item.qty, 1)}" min="1" ${bindAction("input", "updatePumuiCell", item.id, "qty", "$value")} /></td>
        <td data-label="예상단가(원)" style="width:120px;"><input aria-label="${rowNo}행 예상단가(원)" type="number" class="form-input input-compact" value="${toNum(item.price)}" step="100" ${bindAction("input", "updatePumuiCell", item.id, "price", "$value")} /></td>
        <td data-label="예상금액(원)" id="pumui-sub-${item.id}" class="fw-700 text-right nowrap">${formatNumber(item.qty * item.price)}원</td>
        <td data-label="삭제"><button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "removePumuiItemRow", item.id)} aria-label="${rowNo}행 삭제">✕</button></td>
      </tr>
    `
      )
      .join("");
    updatePumuiGrandTotalOnly();
  }

  function parseBulkLines(raw) {
    return String(raw || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => (line.includes("\t") ? line.split("\t") : line.split(",")).map((c) => c.trim().replace(/^"|"$/g, "")));
  }

  function parseBulkInt(str, fallback = 0) {
    const n = parseInt(String(str || "").replace(/[^\d]/g, ""), 10);
    return Number.isFinite(n) ? n : fallback;
  }

  function normalizeBulkDate(str) {
    const m = /^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/.exec(String(str || "").trim());
    if (!m) return localDateStr();
    return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  }

  function normalizeBulkProof(str) {
    const s = String(str || "");
    if (s.includes("현금")) return "현금영수증";
    if (s.includes("간이") || s.includes("기타")) return "간이영수증";
    return "전산자료";
  }

  window.importPumuiBulk = function () {
    const ta = document.getElementById("pumuiBulkInput");
    const lines = parseBulkLines(ta && ta.value);
    const added = [];
    for (const cols of lines) {
      if (!cols[0] || /^(품명|품목|품목명|순번|번호)$/.test(cols[0])) continue;
      let name = cols[0];
      let spec = "";
      let unit = "개";
      let qty = 1;
      let price = 0;
      if (cols.length >= 5) {
        spec = cols[1];
        unit = cols[2] || "개";
        qty = Math.max(1, parseBulkInt(cols[3], 1));
        price = parseBulkInt(cols[4], 0);
      } else if (cols.length === 4) {
        spec = cols[1];
        qty = Math.max(1, parseBulkInt(cols[2], 1));
        price = parseBulkInt(cols[3], 0);
      } else if (cols.length === 3) {
        qty = Math.max(1, parseBulkInt(cols[1], 1));
        price = parseBulkInt(cols[2], 0);
      } else if (cols.length === 2) {
        price = parseBulkInt(cols[1], 0);
      }
      added.push({ id: freshId(), name: name.slice(0, 120), spec: spec.slice(0, 120), unit: unit.slice(0, 20), qty, price });
    }
    if (added.length === 0) return window.showToast("붙여넣을 품목 줄을 입력해 주세요. (예: 품명[탭]규격[탭]단위[탭]수량[탭]단가)");
    const prev = clone(appState.pumuiItems || []);
    appState.pumuiItems = [...prev, ...added];
    if (ta) ta.value = "";
    saveState();
    renderPumuiCsvTable();
    window.showToast(`품목 ${added.length}건을 일괄 추가했습니다.`, {
      actionLabel: "되돌리기",
      onAction: () => {
        appState.pumuiItems = prev;
        saveState();
        renderPumuiCsvTable();
        window.showToast("일괄 추가를 되돌렸습니다.");
      }
    });
  };

  window.exportPumuiCsv = function () {
    const header = ["품명", "규격", "단위", "수량", "예상단가", "예상금액"];
    const rows = (appState.pumuiItems || []).map((i) => [i.name, i.spec, i.unit, i.qty, i.price, i.qty * i.price]);
    downloadFile("K에듀파인_품의품목_업로드양식.csv", toCsv([header, ...rows]), "text/csv;charset=utf-8;");
    window.showToast("K-에듀파인 품의용 CSV 파일(UTF-8 BOM)이 다운로드되었습니다.");
  };

  // P0-1 & P0-3 해결: 개산급 정산표 (한글 IME 끊김 해결 + 공식 A4 정산서 인쇄 템플릿)
  window.addSettlementRow = function () {
    appState.settlement.rows.push({
      id: Date.now(),
      date: localDateStr(),
      vendor: "",
      proof: "전산자료",
      desc: "",
      amount: 0
    });
    saveState();
    renderSettlementTable();
  };

  window.removeSettlementRow = function (id) {
    removeWithUndo({
      get: () => appState.settlement.rows,
      set: (rows) => { appState.settlement.rows = rows; },
      match: (r) => r.id === id,
      message: "영수증 행을 지웠습니다.",
      after: () => { saveState(); renderSettlementTable(); }
    });
  };

  window.updateSettlementCell = function (id, field, val) {
    const row = appState.settlement.rows.find((r) => r.id === id);
    if (!row) return;
    row[field] = field === "amount" ? Math.max(0, parseInt(val, 10) || 0) : val;
    saveState();
    // 입력 중 tbody를 다시 그리지 않고 상단 합계 배너만 갱신!
    updateSettlementSummaryOnly();
  };

  function updateSettlementSummaryOnly() {
    const received = appState.settlement.received || 0;
    const rows = appState.settlement.rows || [];
    const spent = rows.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const remain = received - spent;

    let deadlineHtml = `<span class="badge badge-gray">집행 완료일 미입력</span>`;
    const dl = settlementDeadline(appState.settlement.endDate);
    if (dl) {
      const diffDays = dl.diff;
      const dStr = dl.dateStr;
      const dTag = diffDays < 0 ? `마감 경과 (D+${Math.abs(diffDays)})` : diffDays === 0 ? "오늘 마감 (D-Day)" : `마감 D-${diffDays}`;
      const cls = diffDays < 0 ? "badge-red" : diffDays <= 2 ? "badge-amber" : "badge-green";
      deadlineHtml = `<span class="badge ${cls}">정산 기한(+5일): ${dStr} (${dTag})</span>`;
    }

    const teacher = document.getElementById("settleTeacher")?.value || appState.profile.teacherName;
    document.getElementById("settleSummaryBanner").innerHTML = `
      <div class="row-between">
        <div>
          <strong>${escapeHtml(appState.settlement.className)} (${escapeHtml(teacher)})</strong><br/>
          <span class="text-sm">수령액(A): <strong>${formatNumber(received)}원</strong> · 집행액(B): <strong>${formatNumber(spent)}원</strong> · 잔액(A-B): <strong style="color:${remain < 0 ? "var(--danger)" : "var(--brand-primary)"};">${formatNumber(remain)}원</strong></span>
        </div>
        <div>${deadlineHtml}</div>
      </div>
    `;
  }

  function renderSettlementTable() {
    updateSettlementSummaryOnly();
    const rows = appState.settlement.rows || [];
    document.getElementById("settlementTableBody").innerHTML = rows
      .map(
        (r, idx, _arr, rowNo = idx + 1) => `
      <tr>
        <td data-label="사용일자" style="width:140px;"><input aria-label="${rowNo}행 사용일자" type="date" class="form-input input-compact" value="${escapeHtml(r.date)}" ${bindAction("input", "updateSettlementCell", r.id, "date", "$value")} /></td>
        <td data-label="사용업체명"><input aria-label="${rowNo}행 사용업체명" type="text" class="form-input input-compact" value="${escapeHtml(r.vendor)}" placeholder="사용업체명" ${bindAction("input", "updateSettlementCell", r.id, "vendor", "$value")} /></td>
        <td data-label="증빙구분" style="width:125px;">
          <select aria-label="${rowNo}행 증빙구분" class="form-select input-compact" ${bindAction("change", "updateSettlementCell", r.id, "proof", "$value")}>
            <option value="전산자료" ${r.proof === "전산자료" ? "selected" : ""}>전산자료(카드)</option>
            <option value="현금영수증" ${r.proof === "현금영수증" ? "selected" : ""}>현금영수증</option>
            <option value="간이영수증" ${r.proof === "간이영수증" ? "selected" : ""}>기타 영수증</option>
          </select>
        </td>
        <td data-label="사용내역"><input aria-label="${rowNo}행 사용내역" type="text" class="form-input input-compact" value="${escapeHtml(r.desc)}" placeholder="사용내역" ${bindAction("input", "updateSettlementCell", r.id, "desc", "$value")} /></td>
        <td data-label="사용금액(원)" style="width:125px;"><input aria-label="${rowNo}행 사용금액(원)" type="number" class="form-input input-compact text-right" value="${toNum(r.amount)}" step="100" ${bindAction("input", "updateSettlementCell", r.id, "amount", "$value")} /></td>
        <td data-label="삭제" class="no-print"><button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "removeSettlementRow", r.id)} aria-label="${rowNo}행 삭제">✕</button></td>
      </tr>
    `
      )
      .join("");
  }

  window.importSettlementBulk = function () {
    const ta = document.getElementById("settleBulkInput");
    const lines = parseBulkLines(ta && ta.value);
    const added = [];
    for (const cols of lines) {
      if (!cols[0] || /^(사용일자|일자|날짜|순번|번호)$/.test(cols[0])) continue;
      let date = localDateStr();
      let vendor = "";
      let proof = "전산자료";
      let desc = "";
      let amount = 0;
      if (cols.length >= 5) {
        date = normalizeBulkDate(cols[0]);
        vendor = cols[1];
        proof = normalizeBulkProof(cols[2]);
        desc = cols[3];
        amount = parseBulkInt(cols[4], 0);
      } else if (cols.length === 4) {
        date = normalizeBulkDate(cols[0]);
        vendor = cols[1];
        desc = cols[2];
        amount = parseBulkInt(cols[3], 0);
      } else if (cols.length === 3) {
        vendor = cols[0];
        desc = cols[1];
        amount = parseBulkInt(cols[2], 0);
      } else if (cols.length === 2) {
        vendor = cols[0];
        amount = parseBulkInt(cols[1], 0);
      } else {
        continue;
      }
      added.push({ id: freshId(), date, vendor: vendor.slice(0, 120), proof, desc: desc.slice(0, 200), amount });
    }
    if (added.length === 0) return window.showToast("붙여넣을 영수증 내역을 입력해 주세요. (예: 사용일자[탭]업체명[탭]증빙구분[탭]사용내역[탭]금액)");
    const prev = clone(appState.settlement.rows || []);
    appState.settlement.rows = [...prev, ...added];
    if (ta) ta.value = "";
    saveState();
    renderSettlementTable();
    window.showToast(`영수증 ${added.length}건을 일괄 추가했습니다.`, {
      actionLabel: "되돌리기",
      onAction: () => {
        appState.settlement.rows = prev;
        saveState();
        renderSettlementTable();
        window.showToast("일괄 추가를 되돌렸습니다.");
      }
    });
  };

  window.printSettlementOfficial = function () {
    const received = appState.settlement.received || 0;
    const rows = appState.settlement.rows || [];
    const spent = rows.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const remain = received - spent;
    const teacher = document.getElementById("settleTeacher")?.value || appState.profile.teacherName;
    const todayStr = new Date().toLocaleDateString("ko-KR");

    document.getElementById("settlementOfficialPrint").innerHTML = `
      <div class="text-center" style="border-bottom:2px solid #0f172a; padding-bottom:0.85rem; margin-bottom:1.25rem;">
        <h2 class="fw-800" style="font-size:1.55rem; letter-spacing:0.25em; margin-top:0.2rem;">정 산 서</h2>
      </div>
      <div style="margin-bottom:1rem; font-size:0.95rem; line-height:1.9;">
        <div><strong>□ 건 명:</strong> 학급운영비 개산급 정산 (${escapeHtml(appState.settlement.className)})</div>
        <div><strong>□ 수령액(A):</strong> 금${formatNumber(received)}원 (금${numberToKoreanWords(received)}원)</div>
        <div><strong>□ 집행액(B):</strong> 금${formatNumber(spent)}원 (금${numberToKoreanWords(spent)}원)</div>
        <div><strong>□ 잔 액(A-B):</strong> 금${formatNumber(remain)}원</div>
      </div>
      <table class="edufine-table">
        <thead>
          <tr><th style="width:48px;">순번</th><th style="width:105px;">사용일자</th><th style="width:130px;">사용업체명</th><th style="width:90px;">증빙구분</th><th>사용내역</th><th style="width:105px;">사용금액(원)</th></tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.vendor || "-")}</td><td>${escapeHtml(r.proof)}</td><td style="text-align:left;">${escapeHtml(r.desc || "-")}</td><td class="text-right">${formatNumber(r.amount)}</td></tr>`
            )
            .join("")}
          <tr class="fw-800" style="background:#f1f5f9;"><td colspan="5">합 계</td><td class="text-right">${formatNumber(spent)}</td></tr>
        </tbody>
      </table>
      <div class="text-center print-keep-together" style="margin-top:2rem; font-size:0.95rem;">
        <p style="margin-bottom:1.5rem;">위와 같이 학급운영비 개산급을 정산하고 증빙서류를 첨부하여 제출합니다.</p>
        <p style="margin-bottom:1.5rem;">${escapeHtml(todayStr)}</p>
        <div class="fw-700" style="display:flex; justify-content:space-around;">
          <span>임시출납원(담임): ${escapeHtml(teacher)} &nbsp;&nbsp; (인)</span>
          <span>출납원(행정실장) 확인: &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; (인)</span>
        </div>
      </div>
    `;
    window.printIsolatedZone("settlement");
  };

  window.exportSettlementCsv = function () {
    const header = ["사용일자", "사용업체명", "증빙구분", "사용내역", "사용금액"];
    const rows = (appState.settlement.rows || []).map((r) => [r.date, r.vendor, r.proof, r.desc, r.amount]);
    downloadFile(`학급운영비_개산급정산서_${safeFileName(appState.settlement.className)}.csv`, toCsv([header, ...rows]), "text/csv;charset=utf-8;");
    window.showToast("개산급 정산내역 CSV 파일이 다운로드되었습니다.");
  };

  // v3.0 신규: 공무원 국내 출장 여비 자동 계산기
  function getTravelCalcData() {
    const r = window.EDU_DATA.travelRules;
    const scope = document.getElementById("travelScopeSelect")?.value || "in";
    const people = Math.max(1, parseInt(document.getElementById("travelPeople")?.value, 10) || 1);

    if (scope === "in") {
      const hours = document.getElementById("travelInHours")?.value || "over4";
      const car = document.getElementById("travelInCar")?.value === "yes";
      const base = hours === "under4" ? r.inRegionUnder4h : r.inRegionOver4h;
      const perPerson = Math.max(0, base - (car ? r.inRegionOfficialCarDeduct : 0));
      const total = perPerson * people;
      const label = hours === "under4" ? "관내 4시간 미만" : "관내 4시간 이상";
      const formula = `관내출장 여비(${label}${car ? "·공용차량 감액" : ""}): ${formatNumber(perPerson)}원×${people}명=${formatNumber(total)}원`;
      const breakdown = `1인당 ${formatNumber(base)}원${car ? ` - 공용차량 감액 ${formatNumber(r.inRegionOfficialCarDeduct)}원` : ""} = ${formatNumber(perPerson)}원`;
      return { scope, people, perPerson, total, formula, breakdown, note: "근무지 내 출장은 영수증 정산 없이 정액 지급(공용차량 이용 시 1만 원 감액)." };
    }

    const days = Math.max(1, parseInt(document.getElementById("travelDays")?.value, 10) || 1);
    const maxNights = Math.max(0, days - 1);
    const nightsEl = document.getElementById("travelNights");
    let nights = Math.max(0, parseInt(nightsEl?.value, 10) || 0);
    if (nightsEl) {
      nightsEl.max = String(maxNights);
      if (nights > maxNights) {
        nights = maxNights;
        nightsEl.value = String(maxNights);
      }
    }
    const hintEl = document.getElementById("travelNightsHint");
    if (hintEl) {
      hintEl.textContent = maxNights === 0 ? "당일(1일) 출장은 숙박 0박" : `${days}일 출장 시 최대 ${maxNights}박 가능`;
    }
    const regionKey = document.getElementById("travelRegion")?.value || "other";
    const regionInfo = r.lodgingCaps[regionKey] || r.lodgingCaps.other;
    const fare = Math.max(0, parseInt(document.getElementById("travelFare")?.value, 10) || 0);
    const car = document.getElementById("travelOutCar")?.value === "yes";

    const dailyRate = car ? Math.round(r.outDailyAllowance / 2) : r.outDailyAllowance;
    const dailyTotal = dailyRate * days;
    const mealTotal = r.outMealAllowance * days;
    const lodgingMax = regionInfo.cap * nights;
    const perPerson = dailyTotal + mealTotal + lodgingMax + fare;
    const total = perPerson * people;
    const parts = [`일비 ${formatNumber(dailyTotal)}원`, `식비 ${formatNumber(mealTotal)}원`];
    if (nights > 0) parts.push(`숙박비 상한 ${formatNumber(lodgingMax)}원(${regionInfo.label} ${nights}박)`);
    if (fare > 0) parts.push(`운임 ${formatNumber(fare)}원`);
    const formula = `관외출장 여비(${days}일${nights > 0 ? ` ${nights}박` : ""}): ${formatNumber(perPerson)}원×${people}명=${formatNumber(total)}원`;
    return {
      scope,
      people,
      perPerson,
      total,
      formula,
      breakdown: `1인 기준: ${parts.join(" + ")} = ${formatNumber(perPerson)}원`,
      note: "관외출장 운임·숙박비는 영수증 실비 정산(출장 종료 다음 날부터 1주일 이내 K-에듀파인 여비정산서 제출)."
    };
  }

  function calculateTravelAllowance() {
    const scope = document.getElementById("travelScopeSelect")?.value || "in";
    const inBox = document.getElementById("travelInOptions");
    const outBox = document.getElementById("travelOutOptions");
    if (inBox) inBox.style.display = scope === "in" ? "grid" : "none";
    if (outBox) outBox.style.display = scope === "out" ? "block" : "none";

    const box = document.getElementById("travelResultBox");
    if (!box) return;
    const d = getTravelCalcData();
    box.innerHTML = `
      <div class="text-xs text-secondary mb-1">${escapeHtml(d.breakdown)}</div>
      <div class="fw-800 text-brand" style="font-size:1.22rem; margin-bottom:0.35rem;">총 출장 여비: ${formatNumber(d.total)}원 <span class="badge badge-blue">여비 (B10-01)</span></div>
      <div class="font-mono text-xs mb-1 formula-box">에듀파인 산출식: <strong>${escapeHtml(d.formula)}</strong></div>
      <div class="text-xs text-muted">${escapeHtml(d.note)}</div>
      ${basisNote("travel")}
    `;
  }

  window.copyTravelFormula = function () {
    const d = getTravelCalcData();
    window.copyText(d.formula, `출장 여비 산출식(${d.formula})이 복사되었습니다.`);
  };

  window.sendTravelToBuilder = function () {
    const d = getTravelCalcData();
    document.getElementById("bBudget").value = `${d.formula} (여비·금${formatNumber(d.total)}원(금${numberToKoreanWords(d.total)}원))`;
    clearBuilderPreviewWithUndo(["body"]);
    captureBuilderDraft();
    renderBuilderPreview();
    window.switchMainTab("tab-doc", "doc-sub-builder");
    window.showToast("출장 여비 산출식이 기안문 빌더의 소요 예산란에 반영되었습니다.");
  };

  // v3.0 신규: 물품·용역·공사 계약 방법(수의/S2B/G2B) 판별기
  function evaluateContractMethod() {
    const box = document.getElementById("contractResultBox");
    if (!box) return;
    const type = document.getElementById("contractTypeSelect")?.value || "goods";
    const vatMode = document.getElementById("contractVatMode")?.value || "incl";
    const raw = Math.max(0, parseInt(document.getElementById("contractAmountInput")?.value, 10) || 0);
    const isPref = Boolean(document.getElementById("contractPreferredCheck")?.checked);

    const estPrice = vatMode === "incl" ? Math.round(raw / 1.1) : raw;
    const totalVatIncl = vatMode === "incl" ? raw : Math.round(raw * 1.1);

    const isGoodsOrService = type === "goods" || type === "service";
    const L = window.EDU_DATA.limits;
    const oneQuoteLimit = isGoodsOrService && isPref ? L.contractOneQuotePreferred : L.contractOneQuote;
    const twoQuoteLimit =
      type === "constGeneral"
        ? L.contractTwoQuoteConstGeneral
        : type === "constSpecial"
          ? L.contractTwoQuoteConstSpecial
          : type === "constOther"
            ? L.contractTwoQuoteConstOther
            : L.contractTwoQuoteGoods;

    let methodTitle = "";
    let badgeCls = "badge-green";
    let methodDesc = "";
    let docs = [];

    if (estPrice <= 0) {
      box.innerHTML = `<div class="surface-box text-sm text-muted">예상 계약 금액(원)을 입력하면 적용 계약 방법과 필수 서류가 자동 판별됩니다.</div>`;
      return;
    } else if (estPrice <= oneQuoteLimit) {
      methodTitle = "1인 견적 수의계약 가능";
      badgeCls = "badge-green";
      methodDesc =
        estPrice > L.contractOneQuoteRecommendTwoOver && isGoodsOrService
          ? `법령상 1인 수의계약(추정가격 ${formatNumber(oneQuoteLimit)}원 이하) 대상이나, 1천만 원 초과 시 학교·교육청 자체 기준에 따라 2인 이상 견적 비교 또는 S2B(학교장터) 이용을 적극 권장합니다.`
          : `추정가격 ${formatNumber(oneQuoteLimit)}원 이하로 1인 견적 수의계약이 가능합니다. (행정실 사전 품의 및 시장조사 권장)`;
      docs = ["지출품의서 (사전 결재)", "견적서 (1인 이상)", "사업자등록증 · 통장사본", "승낙사항 (또는 계약서)", "검사·검수조서", "청렴서약서 (필요 시)"];
    } else if (estPrice <= twoQuoteLimit) {
      methodTitle = "지정정보처리장치(S2B·G2B) 2인 이상 견적 소액수의";
      badgeCls = "badge-amber";
      methodDesc = `추정가격 ${formatNumber(oneQuoteLimit)}원 초과 ~ ${formatNumber(twoQuoteLimit)}원 이하 구간입니다. 나라장터(G2B) 또는 학교장터(S2B)를 통해 2인 이상 견적서 제출 공고를 진행해야 합니다.`;
      docs = ["지출품의서 및 과업지시서/규격서", "산출기초조사서 (시장조사)", "S2B/G2B 2인 이상 견적 공고", "표준계약서 · 계약보증금", "청렴서약서 · 수의계약 각서", "검사·검수조서 및 완료계"];
    } else {
      methodTitle = "일반 · 제한경쟁입찰 (G2B 나라장터)";
      badgeCls = "badge-red";
      methodDesc = `추정가격 ${formatNumber(twoQuoteLimit)}원 초과 구간으로 경쟁입찰 대상입니다. 행정실과 사전 협의하여 입찰 공고 기간(최소 7~10일)과 규격서·예정가격 산정을 충분히 준비하세요.`;
      docs = ["사전 규격 공개 · 입찰 공고안", "산출기초조사서 · 예정가격 조서", "과업지시서 / 시방서 / 설계도서", "나라장터(G2B) 입찰·개찰", "계약서 · 계약이행보증증권", "준공검사조서 · 하자보증서(공사)"];
    }
    if (!isGoodsOrService && !docs.some((d) => d.includes("하자"))) {
      docs.push("하자보수보증금/각서 (공사)");
    }

    // 3구간 시각 스케일 바 위치 계산 (0~33.3%: 1인 수의 / 33.3~66.6%: 2인·S2B / 66.6~96%: 경쟁입찰)
    let activeZone = 0;
    let pinPct = 0;
    if (estPrice <= oneQuoteLimit) {
      activeZone = 0;
      pinPct = Math.max(4, Math.min(31.5, (estPrice / oneQuoteLimit) * 33.3));
    } else if (estPrice <= twoQuoteLimit) {
      activeZone = 1;
      pinPct = Math.max(35, Math.min(65, 33.3 + ((estPrice - oneQuoteLimit) / Math.max(1, twoQuoteLimit - oneQuoteLimit)) * 33.3));
    } else {
      activeZone = 2;
      const overRatio = Math.min(1, (estPrice - twoQuoteLimit) / Math.max(1, twoQuoteLimit));
      pinPct = Math.max(69, Math.min(95, 66.6 + overRatio * 28.4));
    }
    const shortWon = (n) => (koreanMoneyUnit(n) || `${formatNumber(n)}원`).replace(/\s+원$/, "원");
    const pinAlign = pinPct < 16 ? "left" : pinPct > 84 ? "right" : "center";

    box.innerHTML = `
      <div class="contract-scale" aria-label="계약 방법 금액 구간 도식">
        <div class="contract-scale-pin-row">
          <span class="contract-scale-pin align-${pinAlign}" style="left:${pinPct.toFixed(1)}%;">현재 ${escapeHtml(shortWon(estPrice))}</span>
        </div>
        <div class="contract-scale-track">
          <div class="contract-scale-seg seg-one${activeZone === 0 ? " active" : ""}"><span>1인 수의</span></div>
          <div class="contract-scale-seg seg-two${activeZone === 1 ? " active" : ""}"><span>2인 · S2B</span></div>
          <div class="contract-scale-seg seg-bid${activeZone === 2 ? " active" : ""}"><span>경쟁입찰</span></div>
          <span class="contract-scale-marker" style="left:${pinPct.toFixed(1)}%;" aria-hidden="true"></span>
        </div>
        <div class="contract-scale-ticks">
          <span>0원</span>
          <span>${escapeHtml(shortWon(oneQuoteLimit))}</span>
          <span>${escapeHtml(shortWon(twoQuoteLimit))}</span>
          <span>초과</span>
        </div>
      </div>
      <div class="callout ${badgeCls === "badge-green" ? "callout-success" : badgeCls === "badge-amber" ? "callout-warn" : "callout-danger"}">
        <div class="row-between mb-1">
          <span class="badge ${badgeCls}">${escapeHtml(methodTitle)}</span>
          <span class="text-xs text-secondary">추정가격(VAT 제외): <strong>${formatNumber(estPrice)}원</strong></span>
        </div>
        <div class="text-xs text-secondary mb-1">부가세 포함 추정금액: <strong>금${formatNumber(totalVatIncl)}원(금${numberToKoreanWords(totalVatIncl)}원)</strong></div>
        <div class="text-sm">${escapeHtml(methodDesc)}</div>
      </div>
      <div class="surface-box">
        <div class="text-xs fw-700" style="margin-bottom:0.35rem;">필수 첨부서류 체크리스트 (행정실 사전 협의 권장)</div>
        <div class="contract-doc-list">
          ${docs.map((doc) => `<div class="contract-doc-item"><span class="text-brand">✔</span><span>${escapeHtml(doc)}</span></div>`).join("")}
        </div>
      </div>
      ${basisNote("contract")}
    `;
  }

  // K-에듀파인 시뮬레이터 2종 전환 (① 품의 회수·연계반송 / ② 개산급 정산등록 9단계)
  window.switchEdufineSim = function (which) {
    activeEdufineSimTab = which;
    const recallEl = document.getElementById("edufineRecallSim");
    const settleEl = document.getElementById("edufineSettleSim");
    const btnRecall = document.getElementById("simTabRecallBtn");
    const btnSettle = document.getElementById("simTabSettleBtn");
    if (recallEl) recallEl.style.display = which === "recall" ? "block" : "none";
    if (settleEl) settleEl.style.display = which === "settle" ? "block" : "none";
    if (btnRecall) btnRecall.className = `btn btn-sm ${which === "recall" ? "btn-primary" : "btn-secondary"}`;
    if (btnSettle) btnSettle.className = `btn btn-sm ${which === "settle" ? "btn-primary" : "btn-secondary"}`;
  };

  window.resetActiveEdufineSim = function () {
    if (activeEdufineSimTab === "settle") window.resetSettleSim();
    else window.resetRecallSim();
  };

  // 시뮬레이터 ②: 개산급 정산등록 9단계 (p.60~62 '전산자료' 선택 체험)
  window.resetSettleSim = function () {
    settleSim = { stage: 0, selectedProof: "", message: "학급운영비 개산급을 정산할 차례입니다. 먼저 [1. 수령일 조회] 버튼을 눌러 미정산 건을 불러오세요.", msgType: "info" };
    renderSettleSimulator();
  };

  window.settleSimAction = function (action, val) {
    if (action === "search") {
      if (settleSim.stage === 0) {
        settleSim.stage = 1;
        settleSim.message = "조회 완료! 아래 목록에서 진행상태가 '미정산'인 학급운영비 건을 클릭해 선택하세요.";
        settleSim.msgType = "success";
      } else {
        settleSim.message = "이미 조회되었습니다. 다음 단계를 진행해 주세요.";
        settleSim.msgType = "info";
      }
    } else if (action === "selectRow") {
      if (settleSim.stage < 1) return;
      if (settleSim.stage === 1) {
        settleSim.stage = 2;
        settleSim.message = "잘 선택했습니다! 이제 카드 영수증 내역을 [행추가]했습니다. 아래에서 카드 영수증의 올바른 '증빙구분'을 선택하세요.";
        settleSim.msgType = "info";
      }
    } else if (action === "selectProof") {
      settleSim.selectedProof = val;
      if (val === "전산자료") {
        settleSim.stage = 3;
        markNewbieMission("m3");
        settleSim.message = "정확합니다! 카드(법인·클린카드) 영수증의 증빙구분은 반드시 '전산자료'를 선택합니다. 이제 [3. 저장] 버튼을 누르세요.";
        settleSim.msgType = "success";
      } else if (val) {
        settleSim.message = "⚠️ 실수 주의! 학교 법인·학급운영비 카드 영수증은 '간이/기타 영수증'이 아니라 반드시 '전산자료'를 선택해야 행정실 반려를 막을 수 있습니다!";
        settleSim.msgType = "danger";
      }
    } else if (action === "save") {
      if (settleSim.stage < 3) {
        settleSim.message = "먼저 증빙구분을 '전산자료'로 올바르게 선택해 주세요!";
        settleSim.msgType = "warn";
      } else if (settleSim.stage === 3) {
        settleSim.stage = 4;
        settleSim.message = "저장 완료! 이제 [4. 정산서제출]을 클릭해 출납원(행정실)에게 전자 제출하세요.";
        settleSim.msgType = "success";
      }
    } else if (action === "submit") {
      if (settleSim.stage < 4) {
        settleSim.message = "먼저 [3. 저장]을 완료한 뒤 정산서를 제출해야 합니다!";
        settleSim.msgType = "warn";
      } else if (settleSim.stage === 4) {
        settleSim.stage = 5;
        settleSim.message = "제출 완료! 마지막으로 [5. 출력]을 눌러 정산서 출력본과 실물 영수증을 5일 이내 행정실에 제출하면 끝!";
        settleSim.msgType = "success";
      }
    } else if (action === "print") {
      if (settleSim.stage < 5) {
        settleSim.message = "먼저 [4. 정산서제출]을 완료해야 출력본을 제출할 수 있습니다!";
        settleSim.msgType = "warn";
      } else {
        settleSim.stage = 6;
        settleSim.message = "🎉 개산급 정산등록 9단계 완벽 마스터! (핵심 암기: 미정산 조회 → 카드 증빙은 '전산자료' → 저장 → 정산서제출 → 5일 이내 행정실 제출)";
        settleSim.msgType = "success";
      }
    }
    renderSettleSimulator();
  };

  function renderSimStepper(steps, activeIdx) {
    return `<div class="sim-stepper" aria-label="진행 단계">${steps
      .map((label, i) => {
        const cls = i < activeIdx ? "done" : i === activeIdx ? "active" : "";
        const mark = i < activeIdx ? "✔" : String(i + 1);
        return `<span class="sim-step-chip ${cls}">${mark}. ${escapeHtml(label)}</span>`;
      })
      .join("")}</div>`;
  }

  function renderSettleSimulator() {
    const wrap = document.getElementById("edufineSettleSim");
    if (!wrap) return;
    const statusText = settleSim.stage >= 5 ? "정산제출" : settleSim.stage >= 4 ? "작성저장" : "미정산";
    const statusCls = settleSim.stage >= 5 ? "badge-green" : settleSim.stage >= 4 ? "badge-blue" : "badge-amber";
    const settleSteps = ["수령일 조회", "미정산 선택", "전산자료 입력", "저장", "정산서제출", "출력"];

    wrap.innerHTML = `
      <div class="sim-window">
        <div class="sim-titlebar">
          <span>K-에듀파인 &gt; 학교회계 &gt; 사업관리 &gt; 품의/정산 &gt; 개산급정산등록</span>
          <span class="badge ${statusCls}">단계 ${Math.min(settleSim.stage, 6)} / 6</span>
        </div>
        ${renderSimStepper(settleSteps, settleSim.stage)}
        <div class="sim-toolbar">
          <div class="row-wrap">
            <button type="button" class="btn btn-sm ${settleSim.stage === 0 ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "settleSimAction", "search")}>1. 수령일 조회</button>
            <button type="button" class="btn btn-sm ${settleSim.stage === 3 ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "settleSimAction", "save")}>3. 저장</button>
            <button type="button" class="btn btn-sm ${settleSim.stage === 4 ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "settleSimAction", "submit")}>4. 정산서제출</button>
            <button type="button" class="btn btn-sm ${settleSim.stage === 5 ? "btn-success" : "btn-outline"}" ${bindAction("click", "settleSimAction", "print")}>5. 출력</button>
          </div>
        </div>
        <div class="sim-body stack-sm">
          ${
            settleSim.stage === 0
              ? `<div class="surface-box text-sm text-muted text-center">상단 [1. 수령일 조회]를 클릭하면 개산급 미정산 목록이 표시됩니다.</div>`
              : `<div class="sim-row ${settleSim.stage >= 2 ? "selected" : ""}" ${bindAction("click", "settleSimAction", "selectRow")}>
                  <span class="fw-800 text-brand">${settleSim.stage >= 2 ? "✔" : "▶"}</span>
                  <span class="badge badge-gray">학급운영비</span>
                  <strong>3학년 1반 학급운영비 개산급 (수령액 640,000원)</strong>
                  <span class="badge ${statusCls} sim-status-badge justify-end">${statusText}</span>
                </div>`
          }
          ${
            settleSim.stage >= 2
              ? `<div class="surface-box">
                  <div class="row-between mb-1">
                    <strong class="text-sm">2. 정산 내역 [행추가] 입력 — 법인카드 영수증 (오늘 문구사 · 75,000원)</strong>
                    <span class="badge badge-purple">★ 핵심 함정</span>
                  </div>
                  <div class="row-wrap">
                    <label class="text-xs fw-700" for="simProofSelect">카드 영수증 증빙구분 선택:</label>
                    <select id="simProofSelect" class="form-select w-auto" style="padding:0.35rem 0.65rem; font-size:0.84rem;" ${bindAction("change", "settleSimAction", "selectProof", "$value")} ${settleSim.stage >= 4 ? "disabled" : ""}>
                      <option value="">-- 증빙구분 선택 --</option>
                      <option value="간이영수증" ${settleSim.selectedProof === "간이영수증" ? "selected" : ""}>간이영수증</option>
                      <option value="전산자료" ${settleSim.selectedProof === "전산자료" ? "selected" : ""}>전산자료</option>
                      <option value="기타" ${settleSim.selectedProof === "기타" ? "selected" : ""}>기타 영수증</option>
                    </select>
                  </div>
                </div>`
              : ""
          }
          <div class="callout callout-${settleSim.msgType} text-sm">${escapeHtml(settleSim.message)}</div>
        </div>
      </div>
    `;
  }

  // 시뮬레이터 ①: K-에듀파인 지출품의 회수 · 연계반송 클릭형 모의 체험 시뮬레이터
  window.resetRecallSim = function () {
    recallSim = { stage: 0, checked: false, message: "결재가 진행 중인 '교무실 사무용품 구입' 품의를 수정하려고 합니다. 먼저 해당 문서를 체크해 주세요.", msgType: "info" };
    renderRecallSimulator();
  };

  window.simToggleCheck = function () {
    if (recallSim.stage === 3) return;
    recallSim.checked = !recallSim.checked;
    if (recallSim.stage === 0 && recallSim.checked) {
      recallSim.message = "좋습니다! 이제 상단 툴바에서 [회수] 버튼을 클릭해 결재 진행을 멈추세요.";
      recallSim.msgType = "info";
    } else if (recallSim.stage === 1 && recallSim.checked) {
      recallSim.message = "정확합니다! 이제 반드시 [삭제/연계반송] 버튼을 눌러 K-에듀파인(학교회계)으로 반송시키세요.";
      recallSim.msgType = "info";
    }
    renderRecallSimulator();
  };

  window.simClickAction = function (action) {
    if (action === "recall") {
      if (recallSim.stage !== 0) {
        recallSim.message = "이미 회수된 문서입니다! 다음 단계인 [삭제/연계반송]을 진행해 주세요.";
        recallSim.msgType = "warn";
      } else if (!recallSim.checked) {
        recallSim.message = "먼저 목록에서 '교무실 사무용품 구입' 문서의 체크박스를 선택해야 [회수]할 수 있습니다.";
        recallSim.msgType = "warn";
      } else {
        recallSim.stage = 1;
        recallSim.checked = false;
        recallSim.message = "1단계 완료! 진행상태가 '회수'로 바뀌었습니다. 이제 문서를 다시 체크한 뒤 [삭제/연계반송]을 눌러야 합니다.";
        recallSim.msgType = "success";
      }
    } else if (action === "return") {
      if (recallSim.stage === 0) {
        recallSim.message = "아직 결재 '진행' 상태입니다! 먼저 문서를 체크하고 [회수] 버튼을 눌러주세요.";
        recallSim.msgType = "danger";
      } else if (recallSim.stage === 1 && !recallSim.checked) {
        recallSim.message = "'회수' 상태로 바뀐 문서를 다시 한 번 체크한 뒤 [삭제/연계반송]을 눌러주세요!";
        recallSim.msgType = "warn";
      } else if (recallSim.stage === 1 && recallSim.checked) {
        recallSim.stage = 2;
        recallSim.checked = false;
        recallSim.message = "2단계 완료! K-에듀파인 학교회계로 반송되었습니다. 이제 우측 [학교회계 > 품의목록 열기]를 눌러 수정해 보세요.";
        recallSim.msgType = "success";
      }
    } else if (action === "openPumui") {
      if (recallSim.stage < 2) {
        recallSim.message = "⚠️ 수정 불가! 업무관리에서 [회수]만 하고 [삭제/연계반송]을 안 누르면 K-에듀파인 품의목록이 여전히 잠겨 있습니다!";
        recallSim.msgType = "danger";
      } else {
        recallSim.stage = 3;
        recallSim.message = "🎉 시뮬레이션 완벽 성공! 이제 학교회계 > 품의목록에서 '저장' 상태의 품의서를 자유롭게 수정·재결재 요청할 수 있습니다.";
        recallSim.msgType = "success";
      }
    }
    renderRecallSimulator();
  };

  function renderRecallSimulator() {
    const wrap = document.getElementById("edufineRecallSim");
    if (!wrap) return;
    const statusText = recallSim.stage === 0 ? "진행" : recallSim.stage === 1 ? "회수" : "반송완료 (저장)";
    const statusCls = recallSim.stage === 0 ? "badge-amber" : recallSim.stage === 1 ? "badge-red" : "badge-green";
    const recallSteps = ["문서 체크 · 회수", "재체크 · 삭제/연계반송", "학교회계 품의목록 수정"];

    wrap.innerHTML = `
      <div class="sim-window">
        <div class="sim-titlebar">
          <span>${recallSim.stage >= 2 ? "K-에듀파인 > 학교회계 > 사업관리 > 품의목록" : "K-에듀파인 > 업무관리 > 문서관리 > 결재 > 문서진행"}</span>
          <span class="badge ${statusCls}">현재 상태: ${statusText}</span>
        </div>
        ${renderSimStepper(recallSteps, recallSim.stage)}
        <div class="sim-toolbar">
          <div class="row-wrap">
            <button type="button" class="btn btn-sm ${recallSim.stage === 0 && recallSim.checked ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "simClickAction", "recall")}>1. 회수</button>
            <button type="button" class="btn btn-sm ${recallSim.stage === 1 && recallSim.checked ? "btn-primary" : "btn-secondary"}" ${bindAction("click", "simClickAction", "return")}>2. 삭제 / 연계반송</button>
          </div>
          <button type="button" class="btn btn-sm ${recallSim.stage === 2 ? "btn-success" : "btn-outline"}" ${bindAction("click", "simClickAction", "openPumui")}>3. 학교회계 &gt; 품의목록에서 수정</button>
        </div>
        <div class="sim-body">
          <div class="sim-row ${recallSim.checked ? "selected" : ""}" ${bindAction("click", "simToggleCheck")}>
            <input type="checkbox" ${recallSim.checked ? "checked" : ""} aria-label="품의 문서 선택" />
            <span class="badge badge-gray">지출품의</span>
            <strong>교무실 사무용품 구입 (내부/일반)</strong>
            <span class="badge ${statusCls} sim-status-badge justify-end">${statusText}</span>
          </div>
          <div class="callout callout-${recallSim.msgType} mt-1 text-sm">${escapeHtml(recallSim.message)}</div>
        </div>
      </div>
    `;
  }

  function calculateClassOperation() {
    const classes = Math.max(1, parseInt(document.getElementById("classOpClasses").value, 10) || 1);
    const students = Math.max(1, parseInt(document.getElementById("classOpStudents").value, 10) || 1);
    const L = window.EDU_DATA.limits;
    const baseAmt = classes * L.classOpPerClass;
    const studentAmt = students * L.classOpPerStudent;
    document.getElementById("classOpResultBox").innerHTML = `
      <div class="fw-800 text-brand" style="font-size:1.12rem; margin-bottom:0.3rem;">최저 편성 기준액: ${formatNumber(baseAmt + studentAmt)}원 이상</div>
      <div class="text-xs text-secondary">학급당(${formatNumber(baseAmt)}원) + 학생당(${formatNumber(L.classOpPerStudent)}원 × ${students}명 = ${formatNumber(studentAmt)}원) · 개산급 집행 완료 후 <strong>5일 이내</strong> 정산 제출</div>
      ${basisNote("classOp")}
    `;
  }

  function calculatePromoLimit() {
    const people = Math.max(1, parseInt(document.getElementById("promoPeople").value, 10) || 1);
    const total = Math.max(0, parseInt(document.getElementById("promoTotal").value, 10) || 0);
    const L = window.EDU_DATA.limits;
    const maxLimit = people * L.promoPerPerson;
    const perPerson = Math.round(total / people);
    const isOk = total <= maxLimit;
    document.getElementById("promoResultBox").innerHTML = `
      <div class="row-between mb-1"><span class="fw-800">1인당 평균: ${formatNumber(perPerson)}원</span><span class="badge ${isOk ? "badge-green" : "badge-red"}">${isOk ? `${formatNumber(L.promoPerPerson)}원 한도 준수` : `한도 초과 (최대 ${formatNumber(maxLimit)}원)`}</span></div>
      <div class="text-xs text-secondary">간담회 1인당 ${formatNumber(L.promoPerPerson)}원 이내 (${formatNumber(L.promoNameRequiredOver)}원 이상 시 상대방 소속·성명 기재) · 경조사비는 <strong>기관운영업무추진비</strong>에서만 집행(축·조의금 ${formatNumber(L.condolenceCash)}원 / 화환 ${formatNumber(L.condolenceWreath)}원)</div>
      ${basisNote("promo")}
    `;
  }
