// 교직실무 포털 · 연수 실습 3종 · 자동 채점 · 임시저장
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 7. MODULE 5: 연수 실습 3종 + 자동 임시저장(P0-4)
  // ==========================================
  const LAB1_IDS = ["lab1Bimok1", "lab1Formula1", "lab1Amt1", "lab1Bimok2", "lab1Formula2", "lab1Amt2", "lab1Bimok3", "lab1Formula3", "lab1Amt3", "lab1RevBimok"];
  const LAB2_IDS = ["lab2Title", "lab2Body"];
  const LAB3_IDS = ["lab3Title", "lab3Purpose", "lab3Schedule", "lab3Budget", "lab3Safety"];

  function initLabModule() {
    restoreLabDraftsToForm();
    LAB1_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => captureLabDraft("lab1", LAB1_IDS));
      if (el) el.addEventListener("change", () => captureLabDraft("lab1", LAB1_IDS));
    });
    LAB2_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => captureLabDraft("lab2", LAB2_IDS));
    });
    LAB3_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", () => { captureLabDraft("lab3", LAB3_IDS); renderLab3Preview(); });
    });
    initLab3DirectEditing();
    renderLab3Preview();
  }

  function initLab3DirectEditing() {
    const box = document.getElementById("lab3PreviewBox");
    if (!box || box.dataset.editableBound === "1") return;
    box.dataset.editableBound = "1";

    box.addEventListener("keydown", (e) => {
      const target = e.target && e.target.closest ? e.target.closest("[data-lab3-part]") : null;
      if (!target) return;
      if (target.dataset.lab3Part === "title" && e.key === "Enter") {
        e.preventDefault();
        target.blur();
      }
    });

    box.addEventListener("paste", (e) => {
      const target = e.target && e.target.closest ? e.target.closest("[data-lab3-part]") : null;
      if (!target) return;
      e.preventDefault();
      const raw = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
      const isSingle = target.dataset.lab3Part === "title";
      const text = isSingle ? raw.replace(/\r?\n+/g, " ") : raw.replace(/\r\n?/g, "\n");
      if (document.queryCommandSupported && document.queryCommandSupported("insertText")) {
        document.execCommand("insertText", false, text);
      } else {
        const sel = window.getSelection();
        if (sel && sel.rangeCount) {
          sel.deleteFromDocument();
          sel.getRangeAt(0).insertNode(document.createTextNode(text));
          sel.collapseToEnd();
        }
      }
    });

    box.addEventListener("input", (e) => {
      const target = e.target && e.target.closest ? e.target.closest("[data-lab3-part]") : null;
      if (!target) return;
      const partMap = {
        title: "lab3Title",
        purpose: "lab3Purpose",
        schedule: "lab3Schedule",
        budget: "lab3Budget",
        safety: "lab3Safety"
      };
      const inputId = partMap[target.dataset.lab3Part];
      const inputEl = inputId ? document.getElementById(inputId) : null;
      if (!inputEl) return;
      const isSingle = target.dataset.lab3Part === "title";
      const raw = String(target.innerText ?? target.textContent ?? "").replace(/\r\n?/g, "\n");
      const val = isSingle ? raw.replace(/\n+/g, " ").trim() : raw.replace(/\n$/, "");
      if (inputEl.value !== val) inputEl.value = val;
      captureLabDraft("lab3", LAB3_IDS);
    });
  }

  function captureLabDraft(key, ids) {
    const obj = {};
    ids.forEach((id) => { const el = document.getElementById(id); if (el) obj[id] = el.value; });
    appState.labDrafts[key] = obj;
    saveState();
  }

  function restoreLabDraftsToForm() {
    [["lab1", LAB1_IDS], ["lab2", LAB2_IDS], ["lab3", LAB3_IDS]].forEach(([key, ids]) => {
      const d = appState.labDrafts && appState.labDrafts[key];
      if (!d) return;
      ids.forEach((id) => { const el = document.getElementById(id); if (el && d[id] !== undefined) el.value = d[id]; });
    });
  }

  // 실습 1 정답 값: js/data.js의 labs.lab1과 강사 단가(instructorRates)에서 계산
  function lab1Key() {
    const cfg = window.EDU_DATA.labs.lab1;
    const rate = window.EDU_DATA.instructorRates.find((r) => r.id === cfg.instructor.rateId);
    const perVisit = rate.baseRate + rate.extraRate * Math.max(0, cfg.instructor.hoursPerDay - 1);
    const instructor = perVisit * cfg.instructor.people * cfg.instructor.visits;
    const snackLimit = Math.round(cfg.total * cfg.snackMaxRatio);
    const material = cfg.total - cfg.snackAnswer - instructor;
    return { cfg, rate, perVisit, instructor, snackLimit, material };
  }

  // "단가×수량×횟수=합계" 산출식 (나누어떨어지지 않으면 1회로 적는다)
  function lab1Formula(amount, unit, times) {
    const t = amount % times === 0 ? times : 1;
    return `${formatNumber(amount / t)}원×1${unit}×${t}회=${formatNumber(amount)}원`;
  }

  window.fillLab1Answer = function () {
    const k = lab1Key();
    document.getElementById("lab1Bimok1").value = "교육운영비";
    document.getElementById("lab1Formula1").value = lab1Formula(k.material, "식", k.cfg.materialTimes);
    document.getElementById("lab1Amt1").value = String(k.material);
    document.getElementById("lab1Bimok2").value = "교육운영비";
    document.getElementById("lab1Formula2").value = lab1Formula(k.cfg.snackAnswer, "식", k.cfg.snackTimes);
    document.getElementById("lab1Amt2").value = String(k.cfg.snackAnswer);
    document.getElementById("lab1Bimok3").value = "운영수당";
    document.getElementById("lab1Formula3").value = `${formatNumber(k.perVisit)}원×${k.cfg.instructor.people}명×${k.cfg.instructor.visits}회=${formatNumber(k.instructor)}원`;
    document.getElementById("lab1Amt3").value = String(k.instructor);
    document.getElementById("lab1RevBimok").value = "목적사업비전입금";
    captureLabDraft("lab1", LAB1_IDS);
    window.gradeLab1();
  };

  window.gradeLab1 = function () {
    const k = lab1Key();
    const total = k.cfg.total;
    const b1 = document.getElementById("lab1Bimok1").value;
    const a1 = parseInt(document.getElementById("lab1Amt1").value, 10) || 0;
    const b2 = document.getElementById("lab1Bimok2").value;
    const a2 = parseInt(document.getElementById("lab1Amt2").value, 10) || 0;
    const b3 = document.getElementById("lab1Bimok3").value;
    const a3 = parseInt(document.getElementById("lab1Amt3").value, 10) || 0;
    const revB = document.getElementById("lab1RevBimok").value;
    const snackOk = b2 === "교육운영비" && a2 > 0 && a2 < k.snackLimit;
    const rateName = k.rate.name.replace(/\s*\(.*\)$/, "");
    const { people, visits, hoursPerDay } = k.cfg.instructor;

    const checks = [
      { pass: b1 === "교육운영비" && a1 > 0, title: "조건 1) 학생용 교육 자료 구입 원가통계비목", detail: b1 === "교육운영비" ? "정답! 교육용 재료 구입은 '교육운영비'입니다." : "오답: 학생 교육용 자료 구입은 '교육운영비'를 선택해야 합니다." },
      { pass: snackOk, title: `조건 2) 학생용 간식 구입 비목 및 ${Math.round(k.cfg.snackMaxRatio * 100)}% 미만 의무`, detail: snackOk ? `정답! '교육운영비'이며 ${formatNumber(a2)}원(${((a2 / total) * 100).toFixed(1)}%)으로 ${Math.round(k.cfg.snackMaxRatio * 100)}% 미만 충족!` : `오답: 학생 간식비는 '교육운영비'이며 ${formatNumber(k.snackLimit)}원 미만(예: ${formatNumber(k.cfg.snackAnswer)}원)으로 편성해야 합니다.` },
      { pass: b3 === "운영수당" && a3 === k.instructor, title: `조건 3) 외부 강사 편성 (${rateName} ${people}명, ${hoursPerDay}시간 × ${visits}회)`, detail: b3 === "운영수당" && a3 === k.instructor ? `정답! '운영수당'이며 ${rateName} ${formatNumber(k.perVisit)}원 × ${people}명 × ${visits}회 = ${formatNumber(k.instructor)}원입니다.` : `오답: 비목은 '운영수당', 요구액은 ${formatNumber(k.perVisit)}원 × ${people}명 × ${visits}회 = ${formatNumber(k.instructor)}원이어야 합니다.` },
      { pass: a1 + a2 + a3 === total && revB === "목적사업비전입금", title: `조건 4) 총 교부금액(${formatNumber(total)}원) 일치 및 세입 비목`, detail: a1 + a2 + a3 === total ? `정답! 세입·세출 합계(${formatNumber(total)}원)가 완벽히 일치합니다.` : `현재 세출 합계는 ${formatNumber(a1 + a2 + a3)}원입니다. ${formatNumber(total)}원과 일치해야 합니다.` }
    ];
    const allPass = checks.every((c) => c.pass);
    if (allPass) {
      appState.labsCompleted.lab1 = true;
      saveState();
      window.showToast("실습 1(성립전 예산 수립)을 완벽하게 통과하셨습니다!");
    }
    renderLabFeedback("lab1FeedbackBox", allPass, checks, "실습 1 완벽 통과 (4/4)", "일부 조건 재검토 필요");
  };

  window.fillLab2Answer = function () {
    document.getElementById("lab2Title").value = localizeExampleText("2026학년도 1학기 현장체험학습 사전답사 실시 계획");
    document.getElementById("lab2Body").value = localizeExampleText(`1. 관련: 2026년 현장체험학습 매뉴얼 및 ○○초등학교-4808(2026. 5. 8.)\n2. 2026학년도 1학기 현장체험학습의 안전한 운영을 위하여 다음과 같이 사전답사를 실시하고자 합니다.\n  가. 일시: 2026. 5. 20.(수) 14:00~17:00\n  나. 장소: 국립광주과학관 및 이동 경로 일원\n  다. 대상: 3학년 부장 및 인솔교사 4명\n  라. 주요 내용: 체험시설 안전 점검, 차량 승하차 구역 및 우천 시 대체 동선 확인\n  마. 예산 계획: 공무원 여비 및 입장료(교육운영비·여비) 80,000원\n\n붙임  1. 사전답사 계획 1부.\n      2. 사전답사 체크리스트 1부.  끝.`);
    captureLabDraft("lab2", LAB2_IDS);
    window.gradeLab2();
  };

  window.gradeLab2 = function () {
    const title = document.getElementById("lab2Title").value.trim();
    const body = document.getElementById("lab2Body").value.trim();
    const passTitle = title.length >= 5 && !/(에 관한 건|에 대하여)$/.test(title);
    const passBasis = body.includes("매뉴얼") || body.includes("관련");
    const passPlan = (body.includes("예산") || body.includes("원") || body.includes("여비")) && body.includes("일시");
    const passAttach = body.includes("사전답사 계획") && body.includes("체크리스트") && body.includes("끝.");
    const checks = [
      {
        pass: passTitle,
        title: "1) 제목 명확성 ('~에 관한 건' 지양)",
        detail: passTitle ? "핵심 내용이 명확하며 불필요한 수식어가 없습니다." : "보완 필요: 제목을 5자 이상으로 쓰고 '~에 관한 건', '~에 대하여' 같은 수식어를 제거해 주세요."
      },
      {
        pass: passBasis,
        title: localizeExampleText("2) 2026년 현장체험학습 매뉴얼 근거 명시"),
        detail: passBasis ? "본문에 관련 근거가 포함되었습니다." : localizeExampleText("보완 필요: 본문 첫 항목에 '1. 관련: 2026년 현장체험학습 매뉴얼' 등 근거를 적어 주세요.")
      },
      {
        pass: passPlan,
        title: "3) 주요 계획(일시·장소) 및 예산 계획 포함",
        detail: passPlan ? "주요 일정과 예산 계획이 포함되었습니다." : "보완 필요: 본문에 '일시'와 '예산 계획(금액 또는 여비)'을 모두 포함해 주세요."
      },
      {
        pass: passAttach,
        title: "4) 복수 붙임(1. 2.) 및 '끝.' 표기",
        detail: passAttach ? "복수 첨부물 번호 구분과 문서 종료 표기가 정확합니다." : "보완 필요: 붙임에 '사전답사 계획', '체크리스트' 항목과 문서 끝 '  끝.' 표기를 모두 넣어 주세요."
      }
    ];
    const allPass = checks.every((c) => c.pass);
    if (allPass) {
      appState.labsCompleted.lab2 = true;
      saveState();
      window.showToast("실습 2(사전답사 계획 기안문)를 통과하셨습니다!");
    }
    renderLabFeedback("lab2FeedbackBox", allPass, checks, "실습 2 통과 (4/4)", "누락된 필수 항목을 확인해 주세요");
  };

  function renderLabFeedback(boxId, allPass, checks, okMsg, failMsg) {
    document.getElementById(boxId).innerHTML = `
      <div class="mb-1"><span class="badge ${allPass ? "badge-green" : "badge-amber"}" style="font-size:0.86rem; padding:0.32rem 0.7rem;">${allPass ? okMsg : failMsg}</span></div>
      <div class="stack-sm">${checks.map((c) => `<div class="callout ${c.pass ? "callout-success" : "callout-danger"}"><div class="fw-700" style="font-size:0.86rem;">${c.pass ? "✔" : "✕"} ${escapeHtml(c.title)}</div><div class="text-xs text-secondary" style="margin-top:0.15rem;">${escapeHtml(c.detail)}</div></div>`).join("")}</div>
    `;
  }

  window.loadLab3Sample = function () {
    document.getElementById("lab3Title").value = localizeExampleText("2026학년도 '초록 빛깔 생태 스케치' 운영 계획");
    document.getElementById("lab3Purpose").value = "• 생태 관찰 및 텃밭 가꾸기 활동을 통한 학생들의 생태 감수성 함양\n• 학생 주도적 프로젝트 활동을 통한 문제 해결 능력 및 협동심 고취";
    document.getElementById("lab3Schedule").value = "• 4월~5월 | 우리 학교 식물 지도 만들기 | 3학년 전원 | 교내 서식 식물 관찰 및 특징 기록\n• 6월~10월 | '초록 생태 수호대' 동아리 | 희망 학생 | 텃밭 작물 재배 및 생태 신문 발행\n• 11월 | 생태 스케치 결과 공유회 | 전교생 | 프로젝트 결과물 전시 및 소감 발표";
    document.getElementById("lab3Budget").value = "• 재배 모종 구입(교육운영비): 2,000원 × 100개 × 1회 = 200,000원 (상추, 방울토마토 등)\n• 관찰 기록 도구(교육운영비): 5,000원 × 25명 × 4학급 = 500,000원 (관찰 수첩 및 색연필)\n• 합계: 700,000원";
    document.getElementById("lab3Safety").value = "• 야외 관찰 시 사전 안전 교육 실시(독충 주의 및 도구 안전 사용법)\n• 우천 시 활동 장소를 교실 내 식물 도감 탐구 및 생태 세밀화 그리기 활동으로 변경(Plan B)";
    captureLabDraft("lab3", LAB3_IDS);
    renderLab3Preview();
    window.showToast("생태 스케치 예시가 로드되었습니다.");
  };

  function renderLab3Preview() {
    const title = document.getElementById("lab3Title").value.trim();
    const purpose = document.getElementById("lab3Purpose").value.trim();
    const schedule = document.getElementById("lab3Schedule").value.trim();
    const budget = document.getElementById("lab3Budget").value.trim();
    const safety = document.getElementById("lab3Safety").value.trim();
    document.getElementById("lab3PreviewBox").innerHTML = `
      <div class="edufine-header"><div class="edufine-org-slogan">업무 추진계획 초안</div><div class="edufine-editable fw-800" contenteditable="true" spellcheck="false" data-lab3-part="title" aria-label="추진계획 사업명 직접 수정" style="font-size:1.18rem; margin-top:0.2rem; color:#0f172a;">${escapeHtml(title)}</div></div>
      <div class="edufine-body">
        <div class="lab3-sec-block"><strong>1. 목적 및 필요성</strong><div class="edufine-editable" contenteditable="true" spellcheck="false" data-lab3-part="purpose" aria-label="목적 및 필요성 직접 수정">${escapeHtml(purpose)}</div></div>
        <div class="lab3-sec-block"><strong>2. 주요 프로그램 및 세부 추진 계획</strong><div class="edufine-editable" contenteditable="true" spellcheck="false" data-lab3-part="schedule" aria-label="주요 프로그램 및 일정 직접 수정">${escapeHtml(schedule)}</div></div>
        <div class="lab3-sec-block"><strong>3. 예산 소요 계획 (산출 근거)</strong><div class="edufine-editable" contenteditable="true" spellcheck="false" data-lab3-part="budget" aria-label="예산 소요 계획 직접 수정">${escapeHtml(budget)}</div></div>
        <div class="lab3-sec-block"><strong>4. 안전 관리 및 악천후 시 대체 계획 (Plan B)</strong><div class="edufine-editable" contenteditable="true" spellcheck="false" data-lab3-part="safety" aria-label="안전 관리 및 대안 직접 수정">${escapeHtml(safety)}</div></div>
      </div>
    `;
  }

  window.completeLab3 = function () {
    const ok = document.getElementById("lab3Chk1").checked && document.getElementById("lab3Chk2").checked && document.getElementById("lab3Chk3").checked;
    if (!ok) return window.showToast("자가 점검 3대 항목(구체성·정확성·대비성)을 모두 확인해 주세요.");
    appState.labsCompleted.lab3 = true;
    saveState();
    window.showToast("실습 3(업무 추진계획서 초안) 완료 처리되었습니다!");
  };

  window.copyLab3Plan = function () {
    window.copyText(document.getElementById("lab3PreviewBox").innerText, "업무 추진계획서 초안이 복사되었습니다.");
  };

  window.exportLab3Doc = function () {
    const title = document.getElementById("lab3Title").value.trim() || "업무 추진계획 초안";
    const purpose = document.getElementById("lab3Purpose").value.trim();
    const schedule = document.getElementById("lab3Schedule").value.trim();
    const budget = document.getElementById("lab3Budget").value.trim();
    const safety = document.getElementById("lab3Safety").value.trim();
    const docHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>@page{size:A4;margin:20mm;}body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;color:#111;line-height:1.75;}.head{text-align:center;border-bottom:2px solid #111;padding-bottom:8pt;margin-bottom:14pt;}.slogan{font-size:9pt;color:#475569;}h1{font-size:14pt;margin:4pt 0 0;}h2{font-size:11pt;margin:12pt 0 4pt;}.sec{white-space:pre-wrap;}</style></head><body><div class="head"><div class="slogan">업무 추진계획 초안</div><h1>${escapeHtml(title)}</h1></div><h2>1. 목적 및 필요성</h2><div class="sec">${escapeHtml(purpose)}</div><h2>2. 주요 프로그램 및 세부 추진 계획</h2><div class="sec">${escapeHtml(schedule)}</div><h2>3. 예산 소요 계획 (산출 근거)</h2><div class="sec">${escapeHtml(budget)}</div><h2>4. 안전 관리 및 악천후 시 대체 계획 (Plan B)</h2><div class="sec">${escapeHtml(safety)}</div></body></html>`;
    const fileName = `${safeFileName(title)}.doc`;
    downloadFile(fileName, "\uFEFF" + docHtml, "application/msword;charset=utf-8");
    window.showToast(`'${fileName}' 파일이 다운로드되었습니다. 한글(HWP)·워드에서 바로 열 수 있습니다.`);
  };
