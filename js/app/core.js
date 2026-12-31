// 교직실무 포털 · 상태(appState) · 저장 · 백업 정리(normalizeState) · 공통 유틸 · 금액 기준표
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 날짜: 이 기기 시간대(한국) 기준으로 다룬다.
  // toISOString()은 영국 기준시라 한국 오전 9시 전에는 하루 전 날짜가 되므로 쓰지 않는다.
  // ==========================================
  function localDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function parseLocalDate(str) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || ""));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  }

  // 개산급 정산 기한: 최종 집행 완료일 + 5일. 남은 날(diff)은 오늘 기준(0 = 오늘 마감).
  function settlementDeadline(endDate) {
    const end = parseLocalDate(endDate);
    if (!end) return null;
    const deadline = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 5);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { dateStr: localDateStr(deadline), diff: Math.round((deadline - today) / 86400000) };
  }

  // 학년도는 3월 1일에 바뀐다(1·2월은 앞 학년도).
  function currentSchoolYear(d = new Date()) {
    return d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1;
  }

  // 예문·기안 예시는 2026학년도로 적혀 있다. 올해 학년도에 맞춰 연도를 바꾸되,
  // 날짜는 '몇 주 뒤'로 옮겨 요일 표기가 그대로 맞게 한다(예: 2026. 5. 20.(수) → 2027. 5. 19.(수)).
  // 연수 실습(강의안 쪽수와 맞물린 내용)에는 쓰지 않는다.
  const EXAMPLE_BASE_YEAR = 2026;
  const WEEKDAYS_KO = ["일", "월", "화", "수", "목", "금", "토"];
  const EXAMPLE_DATE_RE = /(20\d\d)(\.\s?)(\d{1,2})(\.\s?)(\d{1,2})(\.?)(\s?\([월화수목금토일]\))?|(?<![\d.])(\d{1,2})(\.\s?)(\d{1,2})\.(\s?)\(([월화수목금토일])\)/g;
  // 일정표 '시간' 칸처럼 날짜만 적는 곳은 요일 없는 'M. D.'도 날짜로 본다.
  const EXAMPLE_DATE_LOOSE_RE = /(20\d\d)(\.\s?)(\d{1,2})(\.\s?)(\d{1,2})(\.?)(\s?\([월화수목금토일]\))?|(?<![\d.])(\d{1,2})(\.\s?)(\d{1,2})\.(?:(\s?)\(([월화수목금토일])\))?/g;
  function localizeExampleText(text, schoolYear = currentSchoolYear(), loose = false) {
    if (typeof text !== "string" || schoolYear <= EXAMPLE_BASE_YEAR) return text;
    const shiftDays = Math.round(((schoolYear - EXAMPLE_BASE_YEAR) * 365.2425) / 7) * 7;
    const move = (y, m, d) => new Date(y, m - 1, d + shiftDays);
    // 두 번 거쳐도 같은 결과가 나오도록(멱등), 아직 기준 학년도(2026. 3.~2027. 2.)인 날짜만 옮긴다.
    const isBaseSchoolYear = (y, m) => (m >= 3 ? y : y - 1) === EXAMPLE_BASE_YEAR;
    let ctxYear = null;
    let ctxIsBase = true;
    return text
      .replace(loose ? EXAMPLE_DATE_LOOSE_RE : EXAMPLE_DATE_RE, (all, y, s1, m, s2, d, dot, wd, m2, t1, d2, t2, wd2) => {
        if (y) {
          ctxYear = Number(y);
          ctxIsBase = isBaseSchoolYear(ctxYear, Number(m));
          if (!ctxIsBase) return all;
          const n = move(ctxYear, Number(m), Number(d));
          const w = wd ? `${wd.startsWith(" ") ? " " : ""}(${WEEKDAYS_KO[n.getDay()]})` : "";
          return `${n.getFullYear()}${s1}${n.getMonth() + 1}${s2}${n.getDate()}${dot}${w}`;
        }
        if (Number(m2) < 1 || Number(m2) > 12 || Number(d2) < 1 || Number(d2) > 31) return all;
        if (!ctxIsBase) return all;
        // 연도 없이 쓴 뒤쪽 날짜(예: ~ 6. 12.(금))는 앞 날짜의 연도를 따른다.
        const baseY = ctxYear || (Number(m2) <= 2 ? EXAMPLE_BASE_YEAR + 1 : EXAMPLE_BASE_YEAR);
        // 요일이 붙은 날짜는 기준 학년도 달력과 요일이 맞을 때만 옮긴다(이미 옮긴 날짜는 그대로).
        if (wd2 && WEEKDAYS_KO[new Date(baseY, Number(m2) - 1, Number(d2)).getDay()] !== wd2) return all;
        const n = move(baseY, Number(m2), Number(d2));
        return `${n.getMonth() + 1}${t1}${n.getDate()}.${wd2 ? `${t2 || ""}(${WEEKDAYS_KO[n.getDay()]})` : ""}`;
      })
      .replace(new RegExp(`${EXAMPLE_BASE_YEAR}(학년도|년)`, "g"), `${schoolYear}$1`)
      // 「2026. 공생의 길 프로젝트」처럼 연도 뒤에 바로 이름이 오는 꼴
      .replace(new RegExp(`(?<!\\d)${EXAMPLE_BASE_YEAR}\\.(?=\\s?[가-힣])`, "g"), `${schoolYear}.`);
  }
  // HTML에 직접 적힌 예시(실습 문서·입력칸 기본값·placeholder)는 data-localize를 붙이면 올해 학년도로 바뀐다.
  function localizeStaticExamples(root = document, schoolYear = currentSchoolYear()) {
    if (schoolYear <= EXAMPLE_BASE_YEAR) return;
    root.querySelectorAll("[data-localize]").forEach((el) => {
      if (el.matches("input, textarea")) {
        if (el.defaultValue) el.defaultValue = el.value = localizeExampleText(el.defaultValue, schoolYear);
        if (el.placeholder) el.placeholder = localizeExampleText(el.placeholder, schoolYear);
        return;
      }
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const next = localizeExampleText(n.nodeValue, schoolYear);
        if (next !== n.nodeValue) n.nodeValue = next;
      }
    });
  }
  function localizeExample(value, schoolYear = currentSchoolYear(), key = "") {
    if (typeof value === "string") return localizeExampleText(value, schoolYear, key === "time");
    if (Array.isArray(value)) return value.map((v) => localizeExample(v, schoolYear));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localizeExample(v, schoolYear, k)]));
    return value;
  }

  const STORAGE_KEY = "EDU_PORTAL_STATE_2027_V2";
  const LEGACY_KEY = "EDU_PORTAL_STATE_2027_V1";
  const GITHUB_PAGES_BASE = "https://gmlduqzhd123-lab.github.io/ys2027/";

  const defaultPumuiItems = [
    { id: 1, name: "양면 색종이 (15×15cm)", spec: "100매입/팩", unit: "팩", qty: 25, price: 2500 },
    { id: 2, name: "생태 관찰 기록 수첩", spec: "A5 스프링", unit: "권", qty: 25, price: 3200 },
    { id: 3, name: "친환경 12색 색연필", spec: "12색/세트", unit: "세트", qty: 25, price: 4800 }
  ];

  const defaultPreBudgetRows = [
    { id: 1, bimok: "교육운영비(자료)", desc: "공생의길 프로젝트 운영(교육자료)", formula: "150,000원×1식×3회=450,000원", amount: 450000 },
    { id: 2, bimok: "교육운영비(간식)", desc: "공생의길 프로젝트 간식 구매", formula: "50,000원×1식×6회=300,000원", amount: 300000 },
    { id: 3, bimok: "운영수당", desc: "공생의길 프로젝트 강사 수당", formula: "150,000원×1명×3회=450,000원", amount: 450000 }
  ];

  const defaultBuilderTableRows = [
    { id: 1, time: "14:00~14:40", content: "이동 및 체험장 도착·안전관리자 면담", owner: "학년부장" },
    { id: 2, time: "14:40~16:00", content: "체험 동선·식당·비상 대피로·주차 구역 점검", owner: "인솔교사 전원" },
    { id: 3, time: "16:00~17:00", content: "우천 시 실내 대체 코스 확인 및 복귀", owner: "" }
  ];

  const defaultSchoolYear = currentSchoolYear();

  const defaultState = {
    theme: "light",
    fontScale: "normal",
    homeMode: "work",
    skipIntro: false,
    profile: {
      teacherName: "연수생 교사"
    },
    lintCount: 0,
    checkedTasks: {},
    selectedDepts: ["dept-academic"],
    customTasks: [],
    savedDrafts: [],
    recentSearches: [],
    builderDraft: null,
    preBudgetDraft: {
      projectName: localizeExampleText("2026년 공생의 길(물길, 숲길) 프로젝트 운영"),
      totalGrant: 1200000,
      rows: defaultPreBudgetRows
    },
    pumuiItems: defaultPumuiItems,
    labDrafts: { lab1: null, lab2: null, lab3: null },
    labsCompleted: { lab1: false, lab2: false, lab3: false },
    workshopHandover: null,
    workshopClassroom: null,
    workshopReflection: null,
    docMinutes: null,
    auditChecks: {},
    tripChecks: {},
    newbie: { m1: false, m2: false, m3: false, oxAnswers: {} },
    quizAnswers: {},
    quizBestPct: null,
    settlement: {
      received: 640000,
      endDate: localDateStr(),
      teacher: "",
      className: "3학년 1반",
      rows: [
        { id: 1, date: `${defaultSchoolYear}-04-06`, vendor: "오늘 문구사", proof: "전산자료", desc: "4월 생일 파티 및 학급 게시판 용품", amount: 75000 },
        { id: 2, date: `${defaultSchoolYear}-05-15`, vendor: "바른 문구", proof: "전산자료", desc: "학급 다모임 프로젝트 활동지·색연필", amount: 112000 }
      ]
    }
  };

  // ── 저장된 기록(브라우저 저장소 · 백업 파일)을 안전한 모양으로 정리 ──
  // 백업 파일은 다른 사람이 만든 것일 수도 있으므로, 화면에 쓰이는 값은 모두 형식과 길이를 확인한다.
  const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
  const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  const toStr = (v, max = 2000) => (v === null || v === undefined ? "" : String(v).slice(0, max));
  const toNum = (v, d = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };
  let idSeq = 0;
  const freshId = () => Date.now() * 100 + (idSeq++ % 100);
  const safeStrId = (v, prefix) => (SAFE_ID.test(String(v ?? "")) ? String(v) : `${prefix}-${freshId()}`);
  const safeNumId = (v) => {
    const n = Number(v);
    return Number.isSafeInteger(n) && n > 0 ? n : freshId();
  };
  const PROOF_TYPES = ["전산자료", "현금영수증", "간이영수증"];

  function normalizeFieldMap(v, maxLen = 5000) {
    if (!isObj(v)) return null;
    const out = {};
    Object.keys(v).forEach((k) => {
      if (!SAFE_ID.test(k)) return;
      const val = v[k];
      if (typeof val === "boolean") out[k] = val;
      else if (typeof val === "string" || typeof val === "number") out[k] = toStr(val, maxLen);
    });
    return out;
  }

  function normalizeBuilderDraft(v) {
    const fields = normalizeFieldMap(v);
    if (!fields) return null;
    if (Array.isArray(v.tableRows)) {
      fields.tableRows = v.tableRows.filter(isObj).slice(0, 60).map((r) => ({
        id: safeNumId(r.id),
        time: toStr(r.time, 60),
        content: toStr(r.content, 300),
        owner: toStr(r.owner, 60)
      }));
    }
    if (isObj(v.previewEdits)) {
      const pe = {};
      for (const [k, max] of [["orgName", 80], ["docType", 120], ["via", 120], ["body", 8000], ["attach", 2000]]) {
        if (typeof v.previewEdits[k] === "string") pe[k] = toStr(v.previewEdits[k], max);
      }
      if (Object.keys(pe).length > 0) fields.previewEdits = pe;
    }
    return fields;
  }

  function normalizeState(input) {
    const p = isObj(input) ? input : {};
    const base = clone(defaultState);
    const deptIds = new Set(((window.EDU_DATA && window.EDU_DATA.departments) || []).map((d) => d.id));
    const knownDept = (id) => deptIds.size === 0 || deptIds.has(id);

    const checkedTasks = {};
    if (isObj(p.checkedTasks)) Object.keys(p.checkedTasks).forEach((k) => { if (SAFE_ID.test(k) && p.checkedTasks[k]) checkedTasks[k] = true; });
    const auditChecks = {};
    if (isObj(p.auditChecks)) Object.keys(p.auditChecks).forEach((k) => { if (SAFE_ID.test(k) && p.auditChecks[k]) auditChecks[k] = true; });
    const tripChecks = {};
    if (isObj(p.tripChecks)) Object.keys(p.tripChecks).forEach((k) => { if (SAFE_ID.test(k) && p.tripChecks[k]) tripChecks[k] = true; });

    const quizAnswers = {};
    if (isObj(p.quizAnswers))
      Object.keys(p.quizAnswers).forEach((k) => {
        const a = Number(p.quizAnswers[k]);
        if (/^\d{1,4}$/.test(k) && Number.isInteger(a) && a >= 0 && a < 10) quizAnswers[k] = a;
      });

    const ps = isObj(p.settlement) ? p.settlement : {};
    const pb = isObj(p.preBudgetDraft) ? p.preBudgetDraft : {};
    const pl = isObj(p.labsCompleted) ? p.labsCompleted : {};
    const pd = isObj(p.labDrafts) ? p.labDrafts : {};
    const pn = isObj(p.newbie) ? p.newbie : {};
    const oxAnswers = {};
    if (isObj(pn.oxAnswers)) {
      Object.keys(pn.oxAnswers).forEach((k) => {
        if (/^\d{1,3}$/.test(k) && typeof pn.oxAnswers[k] === "boolean") oxAnswers[k] = pn.oxAnswers[k];
      });
    }
    const selectedDepts = Array.isArray(p.selectedDepts) ? p.selectedDepts.map((d) => toStr(d, 64)).filter((d) => SAFE_ID.test(d) && knownDept(d)) : [];
    const lastBackup = toStr(p.lastBackupAt, 40);

    return {
      ...base,
      theme: p.theme === "dark" ? "dark" : "light",
      fontScale: p.fontScale === "large" ? "large" : "normal",
      homeMode: p.homeMode === "train" ? "train" : "work",
      skipIntro: p.skipIntro === true,
      profile: { teacherName: toStr(isObj(p.profile) ? p.profile.teacherName : "", 40).trim() || base.profile.teacherName },
      lintCount: Math.max(0, Math.floor(toNum(p.lintCount))),
      visitCount: Math.max(0, Math.floor(toNum(p.visitCount))),
      storageNoticeDismissed: p.storageNoticeDismissed === true,
      lastBackupAt: lastBackup && !Number.isNaN(Date.parse(lastBackup)) ? lastBackup : null,
      checkedTasks,
      selectedDepts: selectedDepts.length > 0 ? [...new Set(selectedDepts)] : ["dept-academic"],
      customTasks: (Array.isArray(p.customTasks) ? p.customTasks : []).filter(isObj).slice(0, 200).map((t) => ({
        id: safeStrId(t.id, "custom"),
        deptId: SAFE_ID.test(toStr(t.deptId, 64)) && knownDept(t.deptId) ? t.deptId : "dept-academic",
        month: Math.min(12, Math.max(1, Math.floor(toNum(t.month, 3)))),
        title: toStr(t.title, 200),
        detail: toStr(t.detail, 300)
      })),
      savedDrafts: (Array.isArray(p.savedDrafts) ? p.savedDrafts : []).filter(isObj).slice(0, 20).map((d) => ({
        id: safeStrId(d.id, "draft"),
        name: toStr(d.name, 60) || "제목 없는 기안문",
        savedAt: toStr(d.savedAt, 40),
        payload: normalizeBuilderDraft(d.payload)
      })),
      recentSearches: (Array.isArray(p.recentSearches) ? p.recentSearches : []).filter((r) => typeof r === "string" && r.trim()).slice(0, 10).map((r) => r.slice(0, 60)),
      builderDraft: normalizeBuilderDraft(p.builderDraft),
      preBudgetDraft: {
        projectName: pb.projectName === undefined ? base.preBudgetDraft.projectName : toStr(pb.projectName, 200),
        totalGrant: Math.max(0, toNum(pb.totalGrant, base.preBudgetDraft.totalGrant)),
        rows: Array.isArray(pb.rows)
          ? pb.rows.filter(isObj).slice(0, 100).map((r) => ({ id: safeNumId(r.id), bimok: toStr(r.bimok, 60), desc: toStr(r.desc, 200), formula: toStr(r.formula, 200), amount: toNum(r.amount) }))
          : clone(defaultPreBudgetRows)
      },
      pumuiItems: Array.isArray(p.pumuiItems)
        ? p.pumuiItems.filter(isObj).slice(0, 200).map((r) => ({ id: safeNumId(r.id), name: toStr(r.name, 120), spec: toStr(r.spec, 120), unit: toStr(r.unit, 20), qty: toNum(r.qty, 1), price: toNum(r.price) }))
        : clone(defaultPumuiItems),
      labDrafts: { lab1: normalizeFieldMap(pd.lab1), lab2: normalizeFieldMap(pd.lab2), lab3: normalizeFieldMap(pd.lab3) },
      labsCompleted: { lab1: Boolean(pl.lab1), lab2: Boolean(pl.lab2), lab3: Boolean(pl.lab3) },
      workshopHandover: normalizeFieldMap(p.workshopHandover),
      workshopClassroom: normalizeFieldMap(p.workshopClassroom),
      workshopReflection: normalizeFieldMap(p.workshopReflection),
      docMinutes: normalizeFieldMap(p.docMinutes),
      auditChecks,
      tripChecks,
      newbie: { m1: Boolean(pn.m1), m2: Boolean(pn.m2), m3: Boolean(pn.m3), oxAnswers },
      quizAnswers,
      // 최고점은 100점 만점 환산(quizBestPct). 예전 기록(quizBestScore, 20문항 중 맞힌 수)은 ×5로 옮긴다.
      quizBestPct:
        p.quizBestPct !== null && p.quizBestPct !== undefined
          ? Math.max(0, Math.min(100, toNum(p.quizBestPct, 0)))
          : p.quizBestScore === null || p.quizBestScore === undefined
            ? null
            : Math.max(0, Math.min(100, toNum(p.quizBestScore, 0) * 5)),
      settlement: {
        received: Math.max(0, toNum(ps.received, base.settlement.received)),
        endDate: /^\d{4}-\d{2}-\d{2}$/.test(toStr(ps.endDate, 10)) ? ps.endDate : base.settlement.endDate,
        teacher: toStr(ps.teacher, 40),
        className: ps.className === undefined ? base.settlement.className : toStr(ps.className, 40),
        rows: Array.isArray(ps.rows)
          ? ps.rows.filter(isObj).slice(0, 200).map((r) => ({
              id: safeNumId(r.id),
              date: /^\d{4}-\d{2}-\d{2}$/.test(toStr(r.date, 10)) ? r.date : "",
              vendor: toStr(r.vendor, 120),
              proof: PROOF_TYPES.includes(r.proof) ? r.proof : PROOF_TYPES[0],
              desc: toStr(r.desc, 200),
              amount: toNum(r.amount)
            }))
          : clone(base.settlement.rows)
      }
    };
  }

  let appState = loadState();
  let currentDeptId = (appState.selectedDepts && appState.selectedDepts[0]) || "dept-academic";
  let roleViewMode = "dept";
  let selectedMonth = new Date().getMonth() + 1;

  let builderTableRows =
    appState.builderDraft && Array.isArray(appState.builderDraft.tableRows)
      ? clone(appState.builderDraft.tableRows)
      : clone(defaultBuilderTableRows);
  let builderPreviewEdits =
    appState.builderDraft && isObj(appState.builderDraft.previewEdits)
      ? clone(appState.builderDraft.previewEdits)
      : {};

  let lastLintFixes = [];
  let lintUndoStack = [];
  let lintIssueFilter = "all";
  let roleUncheckedOnly = false;
  let roleSearchQuery = "";
  let costWizardPath = [];
  let quizMode = "focus";
  let quizFocusIndex = 0;
  let quizRandomIds = null;
  let quizPresenterMode = false;
  let quizRevealedMap = {};
  let currentSearchResults = [];
  let activeSearchIdx = -1;
  let waitingWorker = null;
  let activeModalReturnFocus = null;
  let activeEdufineSimTab = "recall";
  let activeDraftId = null;
  let qrLargeMode = false;
  let newbieOxIndex = 0;
  let newbieGlossaryCat = "ALL";
  let newbieGlossaryFlipped = {};
  let lastClickedButton = null;
  let lastClickedButtonAt = 0;

  // 에듀파인 시뮬레이터 2종 상태
  let recallSim = { stage: 0, checked: false, message: "결재가 진행 중인 '교무실 사무용품 구입' 품의를 수정하려고 합니다. 먼저 해당 문서를 체크해 주세요.", msgType: "info" };
  let settleSim = { stage: 0, selectedProof: "", message: "학급운영비 개산급을 정산할 차례입니다. 먼저 [1. 수령일 조회] 버튼을 눌러 미정산 건을 불러오세요.", msgType: "info" };

  // ==========================================
  // 0. 상태 로드/저장 및 공통 유틸
  // ==========================================
  // '동작 줄이기' 설정을 존중해 부드러운 스크롤을 끈다
  function scrollBehavior() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      if (!raw) return clone(defaultState);
      const sanitizedRaw = raw.replace(/[가-힣]{2,}초등학교/g, "○○초등학교");
      return normalizeState(JSON.parse(sanitizedRaw));
    } catch (e) {
      return clone(defaultState);
    }
  }

  let storageWarned = false;
  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
      return true;
    } catch (e) {
      // 저장 공간 부족·사생활 보호 모드 등으로 저장에 실패하면 한 번만 분명히 알린다
      if (!storageWarned) {
        storageWarned = true;
        setTimeout(() => {
          window.showToast("⚠️ 브라우저 저장 공간에 기록을 저장하지 못했습니다. 설정 → 백업 파일(.json)을 지금 받아 두세요.");
        }, 0);
      }
      return false;
    }
  }

  // 브라우저가 저장 공간을 정리할 때 이 앱 기록을 지우지 않도록 요청한다 (앱으로 설치한 경우)
  function requestPersistentStorage() {
    const standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
    if (!standalone || !navigator.storage || !navigator.storage.persist) return;
    navigator.storage.persisted().then((already) => {
      if (!already) navigator.storage.persist().catch(() => {});
    }).catch(() => {});
  }

  function saveState() {
    persistState();
    refreshMoneyHints();
    updateDashboardStats();
    renderHomeWorkspaceHub();
    renderCertificate();
  }

  function escapeHtml(str) {
    return (str === null || str === undefined || str === false ? "" : String(str))
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegex(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function formatNumber(num) {
    return Number(num || 0).toLocaleString("ko-KR");
  }

  // 금액·한도 계산 결과 아래에 붙는 '기준 연도 · 출처' 표시
  // 근거 줄: [2026년 연수 자료 기준] 출처 (금액 기준이면 '기준표 보기')
  // 내용 오류 알리기: 공개 저장소의 GitHub 이슈 작성 화면을 미리 채워 연다(개인정보는 담지 않는다).
  const CONTENT_ISSUE_URL = "https://github.com/gmlduqzhd123-lab/ys2027/issues/new";
  // .github/ISSUE_TEMPLATE/content-error.yml 양식의 칸(id)을 주소로 미리 채운다.
  function contentIssueUrl(where) {
    const q = new URLSearchParams({
      template: "content-error.yml",
      title: `[내용 오류] ${where}`,
      where,
      page: `${location.origin}${location.pathname}${location.hash}`,
    });
    return `${CONTENT_ISSUE_URL}?${q.toString()}`;
  }
  window.reportContentIssue = function (where) {
    window.open(contentIssueUrl(where || "앱 전체"), "_blank", "noopener");
  };
  function reportIssueButton(where) {
    return `<button type="button" class="basis-link report-link" title="GitHub에 오류 알리기 (새 창)" ${bindAction("click", "reportContentIssue", where)}>틀린 내용 알리기</button>`;
  }

  // 지금 학년도가 금액 기준 연도보다 뒤면(예: 2027. 3. 이후에 2026 기준) 경고를 세게 보인다.
  function rateBasisIsStale(b = window.EDU_DATA.rateBasis) {
    return Boolean(b && currentSchoolYear() > b.year);
  }

  function basisNote(key, withTable = true) {
    const b = window.EDU_DATA.rateBasis;
    if (!b) return "";
    const src = (b.sources && b.sources[key]) || "";
    const link = withTable ? `<button type="button" class="basis-link" ${bindAction("click", "openRateBasisTable")}>기준표 보기</button>` : "";
    const stale = rateBasisIsStale(b);
    return `<div class="basis-note"><span class="basis-tag${stale ? " basis-tag-stale" : ""}">${escapeHtml(b.label)}${stale ? " · 올해 지침 확인 필요" : ""}</span><span>근거: ${escapeHtml(src)}</span>${link}${reportIssueButton(`근거: ${key}`)}</div>`;
  }

  // HTML의 <div data-basis="키"></div> 자리에 근거 줄을 채운다(금액이 아닌 콘텐츠).
  function renderContentBasisNotes() {
    document.querySelectorAll("[data-basis]").forEach((el) => {
      el.innerHTML = basisNote(el.dataset.basis, false);
    });
  }

  function renderRateBasisBanner() {
    const b = window.EDU_DATA.rateBasis;
    const el = document.getElementById("rateBasisBanner");
    if (!b || !el) return;
    const stale = rateBasisIsStale(b);
    el.classList.toggle("callout-warn", !stale);
    el.classList.toggle("callout-danger", stale);
    el.dataset.stale = stale ? "yes" : "no";
    const msg = stale
      ? `<strong>⚠ ${escapeHtml(String(b.year))}학년도 기준 금액입니다.</strong> 지금은 ${currentSchoolYear()}학년도라 올해 지침이 아직 반영되지 않았습니다. 집행 전에 올해 교육청 학교회계 예산편성 기본지침과 행정실 안내로 꼭 다시 확인하세요.`
      : `<strong>${escapeHtml(b.label)}</strong> · ${escapeHtml(b.warning)}`;
    el.innerHTML = `<div class="row-between" style="gap:0.6rem; flex-wrap:wrap;"><div>${msg}</div><button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "openRateBasisTable")}>금액 기준표 보기</button></div>`;
  }

  // 금액 기준표의 줄들(앱의 '금액 기준표 보기'와 검토용 인쇄본이 함께 쓴다)
  function rateBasisRows() {
    const D = window.EDU_DATA;
    const b = D.rateBasis;
    const L = D.limits;
    const T = D.travelRules;
    const won = (n) => `${formatNumber(n)}원`;
    const rows = [];
    const add = (group, item, value, src) => rows.push({ group, item, value, src });
    D.instructorRates.forEach((r) =>
      add("강사수당", r.name, r.isHourlyFlat ? `시간당 ${won(r.baseRate)}` : `첫 1시간 ${won(r.baseRate)} · 초과 시간당 ${won(r.extraRate)}`, b.sources.instructor)
    );
    add("출장 여비", "관내 4시간 미만 / 이상", `${won(T.inRegionUnder4h)} / ${won(T.inRegionOver4h)} (공용차량 ${won(T.inRegionOfficialCarDeduct)} 감액)`, b.sources.travel);
    add("출장 여비", "관외 일비 · 식비 (1일)", `${won(T.outDailyAllowance)} · ${won(T.outMealAllowance)}`, b.sources.travel);
    Object.values(T.lodgingCaps).forEach((c) => add("출장 여비", `숙박비 상한 (${c.label})`, `1박 ${won(c.cap)}`, b.sources.travel));
    add("수의계약", "1인 견적 (물품·용역)", `추정가격 ${won(L.contractOneQuote)} 이하 (우선구매 대상 ${won(L.contractOneQuotePreferred)})`, b.sources.contract);
    add("수의계약", "2인 이상 견적 (물품·용역)", `${won(L.contractTwoQuoteGoods)} 이하`, b.sources.contract);
    add("수의계약", "2인 이상 견적 (종합·전문·기타 공사)", `${won(L.contractTwoQuoteConstGeneral)} · ${won(L.contractTwoQuoteConstSpecial)} · ${won(L.contractTwoQuoteConstOther)} 이하`, b.sources.contract);
    add("학급운영비", "최저 편성 기준", `학급당 ${won(L.classOpPerClass)} + 학생당 ${won(L.classOpPerStudent)}`, b.sources.classOp);
    add("업무추진비", "간담회 1인당 한도", won(L.promoPerPerson), b.sources.promo);
    add("업무추진비", "경조사비 (축·조의금 / 화환)", `${won(L.condolenceCash)} / ${won(L.condolenceWreath)}`, b.sources.promo);
    return rows;
  }

  window.openRateBasisTable = function () {
    const b = window.EDU_DATA.rateBasis;
    const rows = rateBasisRows();

    document.getElementById("rateBasisModalBody").innerHTML = `
      <div class="callout callout-warn mb-2 text-sm"><strong>${escapeHtml(b.label)}</strong> · ${escapeHtml(b.warning)}</div>
      <div class="table-wrap">
        <table class="data-table responsive-stack-table">
          <thead><tr><th>구분</th><th>항목</th><th>기준 금액</th><th>출처</th></tr></thead>
          <tbody>${rows
            .map((r) => `<tr><td data-label="구분">${escapeHtml(r.group)}</td><td data-label="항목">${escapeHtml(r.item)}</td><td data-label="기준 금액"><strong>${escapeHtml(r.value)}</strong></td><td data-label="출처" class="text-xs text-secondary">${escapeHtml(r.src)}</td></tr>`)
            .join("")}</tbody>
        </table>
      </div>
      <p class="text-xs text-muted mt-1">관리자 안내: 이 표의 값은 <code>js/data.js</code>의 <code>rateBasis</code> · <code>limits</code> · <code>instructorRates</code> · <code>travelRules</code>에서 한꺼번에 관리됩니다.</p>
    `;
    openModalAccessible("rateBasisModalBackdrop");
  };

  window.closeRateBasisTable = function () {
    closeModalAccessible("rateBasisModalBackdrop");
  };

  // 알림. options.actionLabel·onAction을 주면 알림 안에 버튼(예: 되돌리기)을 넣고 조금 더 오래 보여 준다.
  window.showToast = function (msg, options = {}) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    const text = document.createElement("span");
    text.textContent = msg;
    toast.appendChild(text);
    const close = () => {
      toast.style.opacity = "0";
      setTimeout(() => toast.remove(), 250);
    };
    if (options.actionLabel && typeof options.onAction === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "toast-action";
      btn.textContent = options.actionLabel;
      btn.addEventListener("click", () => {
        close();
        options.onAction();
      }, { once: true });
      toast.appendChild(btn);
    }
    container.appendChild(toast);
    setTimeout(close, options.actionLabel ? 7000 : 2600);
  };

  // 목록에서 한 항목을 지우고 '되돌리기' 알림을 띄운다(잘못 눌러도 7초 안에 되살릴 수 있게).
  // get: 현재 목록, set: 새 목록 저장, match: 지울 항목, after: 저장·다시 그리기, restore: 되살릴 때 추가로 할 일
  function removeWithUndo({ get, set, match, message, after, restore }) {
    const list = get() || [];
    const idx = list.findIndex(match);
    if (idx < 0) return;
    const item = list[idx];
    set(list.filter((_, i) => i !== idx));
    after();
    window.showToast(message, {
      actionLabel: "되돌리기",
      onAction: () => {
        const cur = (get() || []).slice();
        cur.splice(Math.min(idx, cur.length), 0, item);
        set(cur);
        if (restore) restore();
        after();
        window.showToast("되돌렸습니다.");
      }
    });
  }

  // 휴대폰(768px 이하)에서 긴 목록은 앞의 몇 개만 보이고 '더 보기'로 펼친다.
  // 컨테이너에 data-mobile-collapse="보일 개수"를 두고, 그린 뒤 이 함수를 부른다.
  // showAll: 검색·분류 필터가 걸려 있으면 접지 않고 모두 보인다.
  function applyMobileCollapse(el, showAll = false) {
    if (!el) return;
    const limit = parseInt(el.dataset.mobileCollapse, 10) || 0;
    const items = [...el.children];
    const expanded = showAll || el.dataset.mcExpanded === "1";
    items.forEach((child, i) => child.classList.toggle("mc-hidden", !expanded && i >= limit));
    const anchor = el.tagName === "TBODY" ? el.closest(".table-wrap") || el : el;
    let btn = anchor.nextElementSibling && anchor.nextElementSibling.classList.contains("mc-toggle") ? anchor.nextElementSibling : null;
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-secondary mc-toggle";
      if (!el.id) el.id = "mc-" + Math.random().toString(36).slice(2, 8);
      btn.setAttribute("aria-controls", el.id);
      btn.addEventListener("click", () => {
        const opening = el.dataset.mcExpanded !== "1";
        el.dataset.mcExpanded = opening ? "1" : "";
        applyMobileCollapse(el);
        if (!opening) anchor.scrollIntoView({ block: "nearest" });
      });
      anchor.after(btn);
    }
    const rest = items.length - limit;
    btn.hidden = showAll || rest <= 0;
    btn.setAttribute("aria-expanded", expanded ? "true" : "false");
    btn.textContent = el.dataset.mcExpanded === "1" ? "접기 ▴" : `나머지 ${rest}개 더 보기 ▾`;
  }

  // 접힌 항목으로 바로 가야 할 때(검색 결과 이동 등) 펼친다.
  function revealCollapsed(target) {
    const box = target && target.closest("[data-mobile-collapse]");
    if (box && target.closest(".mc-hidden")) {
      box.dataset.mcExpanded = "1";
      applyMobileCollapse(box);
    }
  }

  // 예전 방식 복사(클립보드 권한이 없거나 막힌 브라우저용)
  function legacyCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed; top:0; left:-9999px; opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {}
    ta.remove();
    return ok;
  }

  function flashCopyButtonFeedback() {
    const btn = lastClickedButton;
    if (!btn || Date.now() - lastClickedButtonAt > 1200 || !document.contains(btn)) return;
    if (btn.classList.contains("btn-copied")) return;
    const origHtml = btn.innerHTML;
    btn.classList.add("btn-copied");
    btn.textContent = "✔ 복사됨";
    setTimeout(() => {
      if (!document.contains(btn)) return;
      btn.classList.remove("btn-copied");
      btn.innerHTML = origHtml;
    }, 1500);
  }

  window.copyText = function (text, toastMsg) {
    const done = () => {
      flashCopyButtonFeedback();
      window.showToast(toastMsg || "클립보드에 복사되었습니다.");
    };
    const fallback = () => (legacyCopy(text) ? done() : window.showToast("복사하지 못했습니다. 글자를 직접 선택해 복사해 주세요."));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  };

  window.setMobilePane = function (panelId, pane) {
    const panel = document.getElementById(panelId);
    if (!panel) return;
    panel.dataset.mobilePane = pane === "preview" ? "preview" : "edit";
    panel.querySelectorAll(".pane-switch-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pane === panel.dataset.mobilePane);
    });
  };

  window.switchToolPane = function (group, paneId) {
    document.querySelectorAll(`[data-tool-group="${group}"]`).forEach((btn) => {
      const on = btn.dataset.toolPane === paneId;
      btn.classList.toggle("active", on);
      if (btn.getAttribute("role") === "tab") btn.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(`[data-tool-panel-group="${group}"]`).forEach((panel) => {
      panel.hidden = panel.id !== paneId;
    });
    const targetPane = document.getElementById(paneId);
    const subPanel = targetPane && targetPane.closest(".sub-panel");
    const tabPanel = subPanel && subPanel.closest(".tab-panel");
    if (tabPanel && subPanel && typeof syncToolBackTitle === "function") {
      syncToolBackTitle(tabPanel, subPanel.id, "");
    }
  };

  // ==========================================
  // 클릭·입력 연결 (HTML 안의 onclick 대신)
  // ==========================================
  // HTML에 스크립트를 직접 적지 않고 data-on-click="함수이름" data-args='[인자…]'로 적는다.
  // 그래서 보안 정책(CSP)으로 페이지 안 인라인 스크립트를 모두 막을 수 있다.
  // 인자 중 "$value"는 입력칸 값, "$event"는 이벤트, "$el"은 그 요소, "$data.이름"은 data-이름 값으로 바뀐다.
  function bindAction(type, fn, ...args) {
    return `data-on-${type}="${escapeHtml(fn)}"` + (args.length ? ` data-args="${escapeHtml(JSON.stringify(args))}"` : "");
  }

  const NATIVE_CODE = /\{\s*\[native code\]\s*\}/;

  function runBoundAction(e, type) {
    const el = e.target && e.target.closest ? e.target.closest(`[data-on-${type}]`) : null;
    if (!el) return;
    if (type === "click" && el.tagName === "BUTTON") {
      lastClickedButton = el;
      lastClickedButtonAt = Date.now();
    }
    const fn = window[el.getAttribute(`data-on-${type}`)];
    // 앱이 만든 함수만 부른다(eval·open 같은 브라우저 기본 함수는 거부)
    if (typeof fn !== "function" || NATIVE_CODE.test(Function.prototype.toString.call(fn))) return;
    let args = [];
    try {
      args = JSON.parse(el.dataset.args || "[]");
    } catch (err) {
      return;
    }
    if (!Array.isArray(args)) return;
    args = args.map((a) => {
      if (a === "$value") return el.value;
      if (a === "$event") return e;
      if (a === "$el") return el;
      if (typeof a === "string" && a.startsWith("$data.")) return el.dataset[a.slice(6)];
      return a;
    });
    fn.apply(el, args);
  }

  ["click", "input", "change"].forEach((type) => document.addEventListener(type, (e) => runBoundAction(e, type)));

  // 버튼이 아닌 요소(role="button")도 Enter·Space로 누를 수 있게
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target;
    if (!el || el.tagName === "BUTTON" || el.getAttribute?.("role") !== "button" || !el.hasAttribute("data-on-click")) return;
    e.preventDefault();
    el.click();
  });

  // ==========================================
  // 금액 입력칸 아래 쉼표·만 원 단위 표시 (input[data-money])
  // ==========================================
  // 1234500 → "123만 4,500원", 1200000 → "120만 원", 100000000 → "1억 원"
  function koreanMoneyUnit(n) {
    const v = Math.floor(Math.abs(Number(n) || 0));
    if (v < 10000) return "";
    const eok = Math.floor(v / 100000000);
    const man = Math.floor((v % 100000000) / 10000);
    const rest = v % 10000;
    const parts = [];
    if (eok) parts.push(`${formatNumber(eok)}억`);
    if (man) parts.push(`${formatNumber(man)}만`);
    if (rest) parts.push(`${formatNumber(rest)}원`);
    else parts[parts.length - 1] += " 원";
    return parts.join(" ");
  }

  function updateMoneyHint(input) {
    let hint = document.getElementById(`${input.id}-hint`);
    if (!hint) {
      hint = document.createElement("div");
      hint.id = `${input.id}-hint`;
      hint.className = "money-hint";
      input.insertAdjacentElement("afterend", hint);
      input.setAttribute("aria-describedby", [input.getAttribute("aria-describedby"), hint.id].filter(Boolean).join(" "));
    }
    const raw = String(input.value || "").trim();
    const n = Number(raw);
    if (!raw || !Number.isFinite(n) || n === 0) {
      hint.textContent = "";
      return;
    }
    const unit = koreanMoneyUnit(n);
    hint.textContent = `${formatNumber(Math.floor(n))}원${unit ? ` (${unit})` : ""}`;
  }

  function refreshMoneyHints() {
    document.querySelectorAll("input[data-money]").forEach(updateMoneyHint);
  }

  document.addEventListener("input", (e) => {
    if (e.target && e.target.matches && e.target.matches("input[data-money]")) updateMoneyHint(e.target);
  });

  // CSV 한 칸: 엑셀이 수식으로 실행하지 않도록 =, +, @ 등으로 시작하는 글자 앞에 ' 를 붙인다.
  function csvCell(v) {
    let s = String(v ?? "");
    if (typeof v === "string" && /^([=+@\t\r]|-[^\d\s])/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }

  // 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 붙인 CSV 문자열
  function toCsv(rows) {
    return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  }

  // 파일 이름에 쓸 수 없는 글자(/ : * ? 등)를 _ 로 바꾼다.
  function safeFileName(name) {
    // 제어 문자(\u0000~\u001f)도 파일 이름에 쓸 수 없어 일부러 찾는다.
    // eslint-disable-next-line no-control-regex
    return String(name ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim() || "이름없음";
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 숫자 → 공문서 한글 금액 병기 변환 (예: 1200000 -> 금1,200,000원(금일백이십만원))
  function numberToKoreanWords(num) {
    const n = Math.floor(Math.max(0, Number(num) || 0));
    if (n === 0) return "영";
    const digits = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
    const smallUnits = ["", "십", "백", "천"];
    const bigUnits = ["", "만", "억", "조"];
    let result = "";
    let unitIdx = 0;
    let temp = n;
    while (temp > 0) {
      const chunk = temp % 10000;
      if (chunk > 0) {
        let chunkStr = "";
        let c = chunk;
        for (let i = 0; i < 4; i++) {
          const d = c % 10;
          if (d > 0) {
            chunkStr = digits[d] + smallUnits[i] + chunkStr;
          }
          c = Math.floor(c / 10);
        }
        result = chunkStr + bigUnits[unitIdx] + result;
      }
      temp = Math.floor(temp / 10000);
      unitIdx++;
    }
    return result;
  }
