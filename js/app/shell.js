// 교직실무 포털 · 앱 시작(initApp) · 휴대폰 헤더 · 서비스 워커 · 모달 · 발표 모드 · 탭 이동 · 설정/백업
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 1. 초기화, PWA(업데이트 배너), 폰트 확대, QR 공유, 해시 라우팅
  // ==========================================
  function initApp() {
    applyTheme(appState.theme);
    applyFontScale(appState.fontScale);
    applyProfileToUi();
    localizeStaticExamples();
    registerPwa();
    initOfflineStatusIndicator();

    document.querySelectorAll(".nav-tab, .mobile-nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => window.switchMainTab(btn.dataset.tab));
    });

    // 탭 목록 화살표 키 접근성 지원 (ArrowLeft / ArrowRight)
    document.querySelectorAll('[role="tablist"]').forEach((tablist) => {
      tablist.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        const tabs = [...tablist.querySelectorAll('[role="tab"]')];
        const idx = tabs.indexOf(document.activeElement);
        if (idx < 0) return;
        e.preventDefault();
        const nextIdx = e.key === "ArrowRight" ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        tabs[nextIdx].click();
      });
    });

    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      appState.theme = appState.theme === "dark" ? "light" : "dark";
      applyTheme(appState.theme);
      saveState();
    });

    document.getElementById("fontScaleToggleBtn").addEventListener("click", () => {
      appState.fontScale = appState.fontScale === "large" ? "normal" : "large";
      applyFontScale(appState.fontScale);
      saveState();
      window.showToast(appState.fontScale === "large" ? "빔프로젝터·발표용 큰 글씨 모드가 켜졌습니다." : "기본 글씨 크기로 복원되었습니다.");
    });

    document.getElementById("presentModeBtn").addEventListener("click", () => setPresentMode(true));
    document.getElementById("presentExitBtn").addEventListener("click", () => setPresentMode(false));

    document.getElementById("openQrShareBtn").addEventListener("click", window.openQrModal);
    // 엽쌤 공통: 맨 윗줄 📱 QR(휴대폰·PC)도 같은 QR 창을 연다
    document.getElementById("ysMobileQrBtn")?.addEventListener("click", window.openQrModal);
    document.getElementById("ysDesktopQrBtn")?.addEventListener("click", window.openQrModal);
    document.getElementById("introQrBtn")?.addEventListener("click", () => window.openQrModal({ keepIntro: true }));
    document.getElementById("qrModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "qrModalBackdrop") window.closeQrModal();
    });

    document.getElementById("openSettingsBtn").addEventListener("click", window.openSettingsModal);
    document.getElementById("settingsModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "settingsModalBackdrop") window.closeSettingsModal();
    });
    document.getElementById("rateBasisModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "rateBasisModalBackdrop") window.closeRateBasisTable();
    });
    document.getElementById("newbieModalBackdrop")?.addEventListener("click", (e) => {
      if (e.target.id === "newbieModalBackdrop") window.closeNewbieModal();
    });
    renderRateBasisBanner();
    renderContentBasisNotes();

    document.getElementById("resetProgressBtn").addEventListener("click", () => {
      if (confirm("실습 완료 현황, 보직 체크리스트, 임시저장 문서, 퀴즈 기록을 모두 초기화하시겠습니까?")) {
        flushPendingInits();
        const savedTheme = appState.theme;
        const savedFont = appState.fontScale;
        const savedProfile = clone(appState.profile);
        appState = clone(defaultState);
        appState.theme = savedTheme;
        appState.fontScale = savedFont;
        appState.profile = savedProfile;
        builderTableRows = clone(defaultBuilderTableRows);
        saveState();
        restoreBuilderDraftToForm();
        renderBuilderDraftsBar();
        renderPreBudgetTable();
        renderPumuiCsvTable();
        renderSettlementTable();
        renderDepartments();
        renderQuiz();
        initWorkshopModule();
        window.closeSettingsModal();
        window.showToast("학습 및 실습 기록이 초기화되었습니다.");
      }
    });

    const openSearchWhenReady = () => {
      dismissIntroIfOpen();
      flushPendingInits();
      openSearchModal();
    };
    document.getElementById("globalSearchTrigger").addEventListener("click", openSearchWhenReady);
    document.getElementById("mobileSearchBtn").addEventListener("click", openSearchWhenReady);
    document.getElementById("homeSearchBtn")?.addEventListener("click", openSearchWhenReady);
    document.getElementById("introSearchBtn")?.addEventListener("click", () => {
      flushPendingInits();
      openSearchModal({ keepIntro: true });
    });
    initMobileChrome();
    document.getElementById("searchModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "searchModalBackdrop") window.closeSearchModal();
    });
    const searchInput = document.getElementById("globalSearchModalInput");
    searchInput.addEventListener("input", (e) => renderGlobalSearchResults(e.target.value));
    searchInput.addEventListener("keydown", handleSearchModalKeydown);

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearchWhenReady();
        return;
      }
      if (e.key === "Escape") {
        if (document.querySelector(".modal-backdrop.open")) closeAllModals();
        else if (document.documentElement.dataset.present === "on") setPresentMode(false);
        else if (isIntroOpen()) window.enterPortal();
        return;
      }
      if (e.key === "Tab") {
        handleModalFocusTrap(e);
        return;
      }
      handleQuizKeyboardShortcuts(e);
    });

    window.addEventListener("afterprint", () => {
      delete document.body.dataset.printTarget;
    });

    appState.visitCount = (Number(appState.visitCount) || 0) + 1;
    persistState();
    requestPersistentStorage();
    applyHomeLayout();
    renderHomeDashboard();
    initIntroLanding();

    // 홈을 먼저 그리고, 나머지 탭은 순서대로 잘게 나누어 준비한다(저사양 휴대폰에서 첫 화면이 멈추지 않게).
    // 다른 탭으로 가거나 검색·초기화를 하면 남은 준비를 그 자리에서 마저 끝낸다.
    scheduleInits([initLinterModule, initBuilderModule, initPurifiedDictModule, initDocAssistModule, initBudgetModule, initRoleModule, initLabModule, initQuizAndFaqModule, initWorkshopModule, updateDashboardStats, renderCertificate]);

    window.addEventListener("hashchange", applyHashRoute);
    applyHashRoute();
  }

  const pendingInits = [];

  function finishInits() {
    refreshMoneyHints();
    document.documentElement.dataset.appReady = "1";
  }

  function flushPendingInits() {
    if (!pendingInits.length) return;
    while (pendingInits.length) pendingInits.shift()();
    finishInits();
  }

  function scheduleInits(fns) {
    pendingInits.push(...fns);
    const step = () => {
      if (!pendingInits.length) return;
      pendingInits.shift()();
      if (pendingInits.length) setTimeout(step, 0);
      else finishInits();
    };
    setTimeout(step, 0);
  }

  // 휴대폰 화면 공간 확보: 더보기 메뉴 · 스크롤 시 헤더 숨김 · 헤더 높이 변수 · 하위 탭 스크롤 힌트
  function initMobileChrome() {
    const header = document.querySelector(".app-header");
    const moreBtn = document.getElementById("headerMoreBtn");
    const tools = document.getElementById("headerTools");
    const mobileQuery = window.matchMedia("(max-width: 768px)");

    const setMenu = (open) => {
      tools.classList.toggle("open", open);
      moreBtn.setAttribute("aria-expanded", String(open));
      if (open) document.body.classList.remove("header-hidden");
    };
    moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !tools.classList.contains("open");
      setMenu(willOpen);
      if (willOpen) {
        const first = tools.querySelector("button:not([hidden])");
        if (first && first.offsetParent !== null) first.focus();
      }
    });
    // 메뉴 안 버튼을 누르면 동작 후 메뉴를 닫는다 (모바일에서만)
    tools.addEventListener("click", (e) => {
      if (mobileQuery.matches && e.target.closest("button")) setMenu(false);
    });
    document.addEventListener("click", (e) => {
      if (tools.classList.contains("open") && !tools.contains(e.target) && e.target !== moreBtn) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && tools.classList.contains("open")) {
        setMenu(false);
        moreBtn.focus();
      }
    });

    // 헤더 높이를 CSS 변수로 알려 하위 탭 고정 위치를 맞춘다
    const syncHeaderHeight = () => {
      document.documentElement.style.setProperty("--header-h", `${Math.round(header.getBoundingClientRect().height)}px`);
    };
    syncHeaderHeight();
    if ("ResizeObserver" in window) new ResizeObserver(syncHeaderHeight).observe(header);
    else window.addEventListener("resize", syncHeaderHeight);

    // 아래로 스크롤하면 헤더를 접고, 위로 조금만 올려도 다시 보인다
    let lastY = window.scrollY;
    let ticking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          const y = window.scrollY;
          const delta = y - lastY;
          if (!mobileQuery.matches || y < 80 || tools.classList.contains("open")) {
            document.body.classList.remove("header-hidden");
          } else if (delta > 6) {
            document.body.classList.add("header-hidden");
          } else if (delta < -6) {
            document.body.classList.remove("header-hidden");
          }
          lastY = y;
          ticking = false;
        });
      },
      { passive: true }
    );
  }

  function registerPwa() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => {
          if (reg.waiting) showSwUpdateBanner(reg.waiting);
          reg.addEventListener("updatefound", () => {
            const nw = reg.installing;
            if (!nw) return;
            nw.addEventListener("statechange", () => {
              if (nw.state === "installed" && navigator.serviceWorker.controller) {
                showSwUpdateBanner(nw);
              }
            });
          });
        })
        .catch(() => {});

      // 처음 설치될 때(원래 제어하던 워커가 없을 때)는 새로고침하지 않고, 업데이트를 적용할 때만 새로고침한다
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || reloading) return;
        reloading = true;
        window.location.reload();
      });
    }

    const reloadBtn = document.getElementById("swReloadBtn");
    if (reloadBtn) {
      reloadBtn.addEventListener("click", () => {
        if (waitingWorker) waitingWorker.postMessage({ type: "SKIP_WAITING" });
        else window.location.reload();
      });
    }
    // PWA 설치 프롬프트는 ys-install.js가 단일 관리 (중복 리스너 제거)
  }

  function initOfflineStatusIndicator() {
    const banner = document.getElementById("offlineStatusBanner");
    if (!banner) return;
    let wasOffline = !navigator.onLine;
    const sync = (notify) => {
      const offline = !navigator.onLine;
      banner.hidden = !offline;
      if (notify && offline && !wasOffline) {
        window.showToast("오프라인 모드로 전환되었습니다. 모든 도구와 기기 내 저장은 정상 작동합니다.");
      } else if (notify && !offline && wasOffline) {
        window.showToast("인터넷에 다시 연결되었습니다.");
      }
      wasOffline = offline;
    };
    sync(false);
    window.addEventListener("offline", () => sync(true));
    window.addEventListener("online", () => sync(true));
  }

  function openModalAccessible(backdropId, initialFocusEl, opts = {}) {
    if (!opts || !opts.keepIntro) dismissIntroIfOpen();
    const backdrop = document.getElementById(backdropId);
    if (!backdrop) return;
    if (!backdrop.classList.contains("open")) {
      activeModalReturnFocus = document.activeElement;
    }
    backdrop.classList.add("open");
    setTimeout(() => {
      if (initialFocusEl && initialFocusEl.focus) {
        initialFocusEl.focus();
      } else {
        const firstFocusable = backdrop.querySelector('button, [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])');
        if (firstFocusable) firstFocusable.focus();
      }
    }, 35);
  }

  function closeModalAccessible(backdropId) {
    const backdrop = document.getElementById(backdropId);
    if (!backdrop || !backdrop.classList.contains("open")) return;
    backdrop.classList.remove("open");
    if (activeModalReturnFocus && activeModalReturnFocus.focus && document.contains(activeModalReturnFocus)) {
      activeModalReturnFocus.focus();
    }
    activeModalReturnFocus = null;
  }

  function closeAllModals() {
    closeModalAccessible("searchModalBackdrop");
    closeModalAccessible("settingsModalBackdrop");
    closeModalAccessible("qrModalBackdrop");
    closeModalAccessible("rateBasisModalBackdrop");
    closeModalAccessible("newbieModalBackdrop");
  }

  function handleModalFocusTrap(e) {
    const openBackdrop = document.querySelector(".modal-backdrop.open");
    if (!openBackdrop) return;
    const focusables = [...openBackdrop.querySelectorAll('button:not(:disabled), [href], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function showSwUpdateBanner(worker) {
    waitingWorker = worker;
    const banner = document.getElementById("swUpdateBanner");
    if (banner) banner.classList.add("show");
  }

  // 빔프로젝터 화면 확대 모드: 글씨 1.4배 · 고대비 · 부가 버튼 숨김 (새로고침하면 꺼짐)
  function setPresentMode(on) {
    if (on) closeAllModals();
    const root = document.documentElement;
    if (on) root.dataset.present = "on";
    else delete root.dataset.present;
    const btn = document.getElementById("presentModeBtn");
    if (btn) btn.setAttribute("aria-pressed", String(on));
    document.body.classList.remove("header-hidden");
    window.showToast(on ? "화면 확대(프로젝터) 모드를 켰습니다. Esc 또는 오른쪽 아래 버튼으로 끌 수 있습니다." : "화면 확대 모드를 껐습니다.");
    if (!on && btn && btn.offsetParent !== null) btn.focus();
    else if (on) document.getElementById("presentExitBtn").focus();
  }

  function applyFontScale(scale) {
    document.documentElement.setAttribute("data-font-scale", scale === "large" ? "large" : "normal");
    const label = document.getElementById("fontScaleLabel");
    if (label) label.textContent = scale === "large" ? "가-" : "가+";
  }

  function getShareableCurrentUrl() {
    const hash = location.hash || "#tab-home";
    if (location.protocol === "https:" || location.protocol === "http:") {
      return `${location.origin}${location.pathname}${hash}`;
    }
    return `${GITHUB_PAGES_BASE}${hash}`;
  }

  function renderQrModalSize() {
    const url = getShareableCurrentUrl();
    const card = document.getElementById("qrModalCard");
    const wrap = document.getElementById("qrSvgWrap");
    const btn = document.getElementById("qrLargeToggleBtn");
    if (card) card.classList.toggle("qr-large", qrLargeMode);
    if (wrap) {
      wrap.classList.toggle("qr-large", qrLargeMode);
      if (window.EduQr && window.EduQr.generateQrSvg) {
        wrap.innerHTML = window.EduQr.generateQrSvg(url, qrLargeMode ? 360 : 220);
      }
    }
    if (btn) btn.textContent = qrLargeMode ? "기본 크기" : "크게 보기";
  }

  window.openQrModal = function (opts = {}) {
    closeAllModals();
    qrLargeMode = false;
    const url = getShareableCurrentUrl();
    document.getElementById("qrUrlPreview").textContent = url;
    renderQrModalSize();
    openModalAccessible("qrModalBackdrop", null, opts && opts.keepIntro ? { keepIntro: true } : {});
  };

  window.toggleQrLargeMode = function () {
    qrLargeMode = !qrLargeMode;
    renderQrModalSize();
  };

  window.closeQrModal = function () {
    qrLargeMode = false;
    closeModalAccessible("qrModalBackdrop");
  };

  window.copyCurrentShareUrl = function () {
    window.copyText(getShareableCurrentUrl(), "현재 화면 공유 링크가 복사되었습니다.");
  };

  function applyHashRoute() {
    const raw = location.hash.replace(/^#/, "");
    if (!raw) return;
    const [tabId, subId] = raw.split("/");
    if (tabId && document.getElementById(tabId)) {
      window.switchMainTab(tabId, subId || null, false);
    }
  }

  function updateHash(tabId, subId) {
    const nextHash = subId ? `#${tabId}/${subId}` : `#${tabId}`;
    if (location.hash !== nextHash) history.replaceState(null, "", nextHash);
  }

  function syncToolBackTitle(panel, subId, explicitTitle) {
    const titleEl = panel && panel.querySelector(".tool-back-title");
    if (!titleEl) return;
    if (explicitTitle) {
      titleEl.textContent = explicitTitle;
      return;
    }
    const subEl = subId ? document.getElementById(subId) : null;
    const activePane = subEl ? subEl.querySelector("[data-tool-panel-group]:not([hidden])") : null;
    const paneCardTitle = activePane
      ? panel.querySelector(`.tab-hub-card[data-tool-pane="${activePane.id}"] .tab-hub-title`)?.textContent.trim()
      : "";
    const cardTitle = panel.querySelector(`.tab-hub-card[data-sub="${subId}"] .tab-hub-title`)?.textContent.trim();
    const paneTitle = activePane?.querySelector("h2.card-title")?.textContent.trim();
    const h2Title = subEl?.querySelector("h2.card-title")?.textContent.trim();
    titleEl.textContent = paneCardTitle || cardTitle || paneTitle || h2Title || "";
  }

  window.openTabTool = function (tabId, subId, toolGroup = null, toolPane = null, title = "") {
    window.switchMainTab(tabId, subId, true);
    if (toolGroup && toolPane) window.switchToolPane(toolGroup, toolPane);
    const panel = document.getElementById(tabId);
    if (panel) syncToolBackTitle(panel, subId, title);
    if (typeof syncWsFloatingTimer === "function") syncWsFloatingTimer();
  };

  window.backToTabHub = function (tabId) {
    const panel = document.getElementById(tabId);
    if (!panel) return;
    panel.dataset.view = "hub";
    updateHash(tabId, null);
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
    document.body.classList.remove("header-hidden");
    if (typeof syncWsFloatingTimer === "function") syncWsFloatingTimer();
  };

  const INTRO_SESSION_KEY = "EDU_INTRO_DISMISSED";

  function isIntroOpen() {
    const el = document.getElementById("introLanding");
    return Boolean(el && !el.hidden);
  }

  function dismissIntroIfOpen() {
    const el = document.getElementById("introLanding");
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove("intro-open");
    try { sessionStorage.setItem(INTRO_SESSION_KEY, "1"); } catch (e) {}
  }

  function initIntroLanding() {
    const el = document.getElementById("introLanding");
    if (!el) return;
    const chk = document.getElementById("introSkipCheck");
    if (chk) chk.checked = Boolean(appState.skipIntro);
    let sessionDone = false;
    try { sessionDone = sessionStorage.getItem(INTRO_SESSION_KEY) === "1"; } catch (e) {}
    const hasDeepHash = Boolean(location.hash && location.hash !== "#");
    const shouldShow = !hasDeepHash && !appState.skipIntro && !sessionDone;
    el.hidden = !shouldShow;
    document.body.classList.toggle("intro-open", shouldShow);
  }

  window.enterPortal = function (targetTab = null) {
    dismissIntroIfOpen();
    if (targetTab && document.getElementById(targetTab)) {
      window.switchMainTab(targetTab);
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  };

  window.enterPortalNewbie = function () {
    dismissIntroIfOpen();
    flushPendingInits();
    window.openNewbieModal();
  };

  window.toggleSkipIntro = function (el) {
    appState.skipIntro = Boolean(el && el.checked);
    saveState();
  };

  window.openIntroLanding = function () {
    closeAllModals();
    const el = document.getElementById("introLanding");
    if (!el) return;
    try { sessionStorage.removeItem(INTRO_SESSION_KEY); } catch (e) {}
    const chk = document.getElementById("introSkipCheck");
    if (chk) chk.checked = Boolean(appState.skipIntro);
    el.hidden = false;
    el.scrollTop = 0;
    document.body.classList.add("intro-open");
    setTimeout(() => document.getElementById("introEnterBtn")?.focus(), 40);
  };

  window.switchMainTab = function (tabId, subId, pushHash = true) {
    dismissIntroIfOpen();
    if (tabId !== "tab-home") flushPendingInits();
    document.querySelectorAll(".nav-tab, .mobile-nav-btn").forEach((b) => {
      const isAct = b.dataset.tab === tabId;
      b.classList.toggle("active", isAct);
      if (b.getAttribute("role") === "tab") b.setAttribute("aria-selected", String(isAct));
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === tabId));
    const panel = document.getElementById(tabId);
    let activeSub = subId || null;
    if (panel) {
      if (panel.querySelector(".tab-hub")) {
        if (subId) {
          panel.dataset.view = "tool";
          activateSubTab(tabId, subId, false);
          const firstPane = document.getElementById(subId)?.querySelector("[data-tool-panel-group]");
          if (firstPane) window.switchToolPane(firstPane.dataset.toolPanelGroup, firstPane.id);
          syncToolBackTitle(panel, subId, "");
        } else {
          panel.dataset.view = "hub";
          activeSub = null;
        }
      } else if (subId) {
        activateSubTab(tabId, subId, false);
      }
    }
    if (pushHash) updateHash(tabId, activeSub);
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
    document.body.classList.remove("header-hidden");
    if (typeof syncWsFloatingTimer === "function") syncWsFloatingTimer();
  };

  function activateSubTab(tabId, subId, pushHash) {
    const panel = document.getElementById(tabId);
    if (!panel) return;
    panel.querySelectorAll(".sub-panel").forEach((p) => p.classList.toggle("active", p.id === subId));
    if (pushHash) updateHash(tabId, subId);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#0b1120" : "#1d4ed8");
    const icon = document.getElementById("themeIcon");
    const label = document.getElementById("themeLabel");
    if (icon && label) {
      icon.textContent = theme === "dark" ? "☀️" : "🌙";
      label.textContent = theme === "dark" ? "라이트" : "다크";
    }
  }

  window.printIsolatedZone = function (zone) {
    if (zone === "certificate") {
      const det = document.getElementById("certDetails");
      if (det) det.open = true;
    } else if (zone === "settlement") {
      window.switchToolPane("budget-guide", "budgetGuideSettlePane");
    }
    document.body.dataset.printTarget = zone;
    setTimeout(() => {
      window.print();
      setTimeout(() => delete document.body.dataset.printTarget, 700);
    }, 60);
  };

  // ==========================================
  // 2. 사용자 설정 & JSON 백업/복원
  // ==========================================
  function applyProfileToUi() {
    const p = appState.profile;
    const teacherInput = document.getElementById("settleTeacher");
    if (teacherInput && !teacherInput.value) {
      teacherInput.value = appState.settlement.teacher || p.teacherName;
    }
  }

  window.openSettingsModal = function () {
    const input = document.getElementById("settingTeacherName");
    input.value = appState.profile.teacherName;
    openModalAccessible("settingsModalBackdrop", input);
  };

  window.closeSettingsModal = function () {
    closeModalAccessible("settingsModalBackdrop");
  };

  window.saveUserProfile = function () {
    const teacher = document.getElementById("settingTeacherName").value.trim() || "연수생 교사";
    appState.profile = { teacherName: teacher };
    appState.settlement.teacher = teacher;
    saveState();
    applyProfileToUi();

    const settleTeacher = document.getElementById("settleTeacher");
    if (settleTeacher) settleTeacher.value = teacher;

    updateSettlementSummaryOnly();
    window.closeSettingsModal();
    window.showToast("사용자 설정이 저장되었습니다.");
  };

  window.exportBackupJson = function () {
    const stamp = localDateStr();
    appState.lastBackupAt = new Date().toISOString();
    downloadFile(`교직실무포털_백업_${stamp}.json`, JSON.stringify(appState, null, 2), "application/json;charset=utf-8");
    saveState();
    window.showToast("백업 파일(.json)이 다운로드되었습니다.");
  };

  window.importBackupJson = function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(String(reader.result));
        if (!isObj(imported)) throw new Error("invalid");
        const keepVisits = appState.visitCount;
        appState = normalizeState(imported);
        appState.visitCount = Math.max(keepVisits, appState.visitCount);
        if (appState.builderDraft?.tableRows) builderTableRows = clone(appState.builderDraft.tableRows);
        saveState();
        applyTheme(appState.theme);
        applyFontScale(appState.fontScale);
        applyProfileToUi();
        restoreBuilderDraftToForm();
        renderBuilderDraftsBar();
        renderPreBudgetTable();
        renderPumuiCsvTable();
        renderSettlementTable();
        renderDepartments();
        restoreLabDraftsToForm();
        renderQuiz();
        initWorkshopModule();
        window.closeSettingsModal();
        window.showToast("백업 데이터를 성공적으로 복원했습니다!");
      } catch (err) {
        window.showToast("올바른 백업 JSON 파일이 아닙니다.");
      }
      event.target.value = "";
    };
    reader.readAsText(file);
  };
