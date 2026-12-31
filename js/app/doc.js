// 교직실무 포털 · 공문서 린터 · 기안문/표 빌더 · 내 기안함 · 순화어 사전
// 이 파일은 js/app/ 아래 다른 파일들과 하나의 전역 범위를 함께 씁니다. 불러오는 순서는 index.html을 따르세요.
"use strict";

  // ==========================================
  // 4. MODULE 2: 공문서 린터 v3.0 (24시간제 자동변환 + 오프셋 정확 치환 + 내부결재 어조 + 들여쓰기·천단위 쉼표)
  // ==========================================
  function initLinterModule() {
    document.getElementById("lintSampleSelect").innerHTML = window.EDU_DATA.linterSamples
      .map((s, i) => `<option value="${i}">${escapeHtml(s.name.replace(/^샘플 (\d+):/, "예문 $1:"))}</option>`)
      .join("");
    const titleInput = document.getElementById("lintTitleInput");
    titleInput.placeholder = localizeExampleText(titleInput.placeholder);
    window.loadLinterSample(0);
    document.getElementById("runLintBtn").addEventListener("click", () => {
      appState.lintCount = (appState.lintCount || 0) + 1;
      saveState();
      runDocumentLinter();
      window.showToast("공문서 어문규범·24시간제·항목 위계 점검을 완료했습니다.");
    });
    document.getElementById("applyAllFixesBtn").addEventListener("click", applyAllLinterFixes);
    document.getElementById("undoLintBtn").addEventListener("click", undoLintChange);
    document.getElementById("lintTitleInput").addEventListener("input", runDocumentLinter);
    document.getElementById("lintBodyInput").addEventListener("input", runDocumentLinter);
    const modeSel = document.getElementById("lintDocModeSelect");
    if (modeSel) modeSel.addEventListener("change", runDocumentLinter);

    const korAmtEl = document.getElementById("korAmountInput");
    if (korAmtEl) {
      korAmtEl.addEventListener("input", updateKorAmountDisplay);
      updateKorAmountDisplay();
    }
  }

  function updateKorAmountDisplay() {
    const val = parseInt(document.getElementById("korAmountInput").value, 10) || 0;
    const formatted = `금${formatNumber(val)}원(금${numberToKoreanWords(val)}원)`;
    document.getElementById("korAmountOutput").textContent = formatted;
  }

  window.copyKorAmount = function () {
    const txt = document.getElementById("korAmountOutput").textContent;
    window.copyText(txt, `금액 한글 병기(${txt})가 복사되었습니다.`);
  };

  function pushLintUndo() {
    lintUndoStack.push({
      title: document.getElementById("lintTitleInput").value,
      body: document.getElementById("lintBodyInput").value
    });
    if (lintUndoStack.length > 20) lintUndoStack.shift();
    updateUndoBtn();
  }

  function updateUndoBtn() {
    const btn = document.getElementById("undoLintBtn");
    if (btn) btn.disabled = lintUndoStack.length === 0;
  }

  function undoLintChange() {
    if (lintUndoStack.length === 0) return;
    const prev = lintUndoStack.pop();
    document.getElementById("lintTitleInput").value = prev.title;
    document.getElementById("lintBodyInput").value = prev.body;
    updateUndoBtn();
    runDocumentLinter();
    window.showToast("직전 교정 내역을 되돌렸습니다.");
  }

  window.loadLinterSample = function (idx) {
    const sample = window.EDU_DATA.linterSamples[Number(idx)];
    if (!sample) return;
    const sel = document.getElementById("lintSampleSelect");
    if (sel) sel.value = String(Number(idx));
    lintUndoStack = [];
    lintIssueFilter = "all";
    updateUndoBtn();
    if (sample.mode) document.getElementById("lintDocModeSelect").value = sample.mode;
    document.getElementById("lintTitleInput").value = localizeExampleText(sample.title);
    document.getElementById("lintBodyInput").value = localizeExampleText(sample.body);
    runDocumentLinter();
  };

  window.clearLinterDoc = function () {
    const titleEl = document.getElementById("lintTitleInput");
    const bodyEl = document.getElementById("lintBodyInput");
    if (!titleEl.value && !bodyEl.value) return;
    pushLintUndo();
    lintIssueFilter = "all";
    titleEl.value = "";
    bodyEl.value = "";
    runDocumentLinter();
    bodyEl.focus();
    window.showToast("새 문서 작성을 위해 입력칸을 비웠습니다. (실행 취소 가능)");
  };

  window.pasteAndLint = async function () {
    const bodyEl = document.getElementById("lintBodyInput");
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      bodyEl.focus();
      window.showToast("입력칸에 붙여넣기(Ctrl+V)하시면 즉시 점검됩니다.");
      return;
    }
    try {
      const txt = await navigator.clipboard.readText();
      if (!txt || !txt.trim()) {
        window.showToast("클립보드에 복사된 텍스트가 없습니다.");
        return;
      }
      pushLintUndo();
      lintIssueFilter = "all";
      bodyEl.value = txt;
      appState.lintCount = (appState.lintCount || 0) + 1;
      saveState();
      runDocumentLinter();
      window.showToast("클립보드 내용을 불러와 즉시 점검했습니다.");
    } catch (e) {
      bodyEl.focus();
      window.showToast("클립보드 읽기 권한이 제한되어 있습니다. 입력칸에 Ctrl+V로 붙여넣어 주세요.");
    }
  };

  window.setLintIssueFilter = function (filter) {
    lintIssueFilter = filter;
    renderLintIssues(lastLintFixes);
  };

  window.focusLintSpan = function (idx) {
    const preview = document.getElementById("lintInlinePreview");
    if (!preview) return;
    preview.querySelectorAll(".lint-mark-focus").forEach((el) => el.classList.remove("lint-mark-focus"));
    const target = preview.querySelector(`[data-lint-idx="${idx}"]`);
    if (!target) return;
    target.classList.add("lint-mark-focus");
    target.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
    setTimeout(() => target.classList.remove("lint-mark-focus"), 1600);
  };

  function runDocumentLinter() {
    const title = document.getElementById("lintTitleInput").value;
    const body = document.getElementById("lintBodyInput").value;
    const docMode = document.getElementById("lintDocModeSelect")?.value || "external";
    const issues = [];

    const pushBodyIssue = (item) => {
      if (typeof item.start !== "number" || typeof item.end !== "number" || item.end <= item.start) return;
      issues.push({ ...item, fixTarget: "body" });
    };

    // 1. 제목 불필요 수식어
    const titleSuffixRegex = /(에 관한 건|에 대하여|에 대한 건|관련의 건)\s*$/;
    if (titleSuffixRegex.test(title)) {
      const m = title.match(titleSuffixRegex)[0];
      issues.push({
        type: "error",
        category: "제목 작성 원칙 (p.6)",
        wrong: m,
        right: "명사형 종결 (예: ~계획, ~안내)",
        reason: "공문서 제목에서 '~에 관한 건', '~에 대하여' 같은 불필요한 수식어는 제거합니다.",
        fixTarget: "title",
        applyFix: (t) => t.replace(titleSuffixRegex, " 계획").replace(/\s+/g, " ").trim()
      });
    }

    // 2. 날짜 표기
    const compactDateRegex = /(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})(\.)?/g;
    let match;
    while ((match = compactDateRegex.exec(body)) !== null) {
      const full = match[0];
      const standard = `${match[1]}. ${match[2]}. ${match[3]}.`;
      const afterChar = body.slice(match.index + full.length, match.index + full.length + 2);
      if (full !== standard && !/^\d/.test(afterChar)) {
        pushBodyIssue({
          type: "error",
          category: "날짜 표기법 (p.11)",
          wrong: full,
          right: standard,
          reason: "날짜의 마침표(.)는 연·월·일을 대체하므로 마침표 뒤를 한 칸씩 띄고 일(日) 뒤에도 마침표를 찍습니다.",
          start: match.index,
          end: match.index + full.length,
          wrongRaw: full,
          rightRaw: standard
        });
      }
    }

    // 3. 날짜와 요일 사이 공백
    const daySpaceRegex = /(\d{1,2}\.)\s+\(([월화수목금토일])\)/g;
    while ((match = daySpaceRegex.exec(body)) !== null) {
      pushBodyIssue({
        type: "warn",
        category: "날짜·요일 표기 (p.11)",
        wrong: match[0],
        right: `${match[1]}(${match[2]})`,
        reason: "날짜 뒤 요일 괄호는 띄지 않고 붙여 씁니다.",
        start: match.index,
        end: match.index + match[0].length,
        wrongRaw: match[0],
        rightRaw: `${match[1]}(${match[2]})`
      });
    }

    // 4. 12시간제(오전/오후) → 24시간제 자동 변환 (v3.0 신규)
    const time12hRegex = /(오전|오후)\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/g;
    while ((match = time12hRegex.exec(body)) !== null) {
      const ampm = match[1];
      let hr = parseInt(match[2], 10);
      const min = match[3] ? parseInt(match[3], 10) : 0;
      if (hr >= 0 && hr <= 12 && min >= 0 && min <= 59) {
        if (ampm === "오후" && hr < 12) hr += 12;
        if (ampm === "오전" && hr === 12) hr = 0;
        const stdTime = `${String(hr).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
        pushBodyIssue({
          type: "error",
          category: "24시간제 시간 표기 (p.11)",
          wrong: match[0],
          right: stdTime,
          reason: "공문서 시간은 '오전/오후' 대신 24시간제(예: 08:00, 15:00)로 표기하는 것이 원칙입니다.",
          start: match.index,
          end: match.index + match[0].length,
          wrongRaw: match[0],
          rightRaw: stdTime
        });
      }
    }

    // 5. 물결표 앞뒤 공백
    const waveSpaceRegex = /(\S)\s+~\s+(\S)/g;
    while ((match = waveSpaceRegex.exec(body)) !== null) {
      pushBodyIssue({
        type: "warn",
        category: "기간 물결표 표기 (p.11)",
        wrong: match[0],
        right: `${match[1]}~${match[2]}`,
        reason: "기간 물결표(~) 앞뒤는 띄어쓰지 않고 붙여 씁니다.",
        start: match.index,
        end: match.index + match[0].length,
        wrongRaw: match[0],
        rightRaw: `${match[1]}~${match[2]}`
      });
    }

    // 6. ~와 '까지' 중복 (24시간제 변환과 겹치지 않도록 말미 '까지'만 정밀 타깃팅)
    const waveUntilRegex = /(~[^\n,.;]+?(?:\d{1,2}시(?:\s*\d{1,2}분)?|\d{1,2}:\d{2}))까지/g;
    while ((match = waveUntilRegex.exec(body)) !== null) {
      const kkaStart = match.index + match[1].length;
      pushBodyIssue({
        type: "error",
        category: "시간·기간 중복 오류 (p.11)",
        wrong: match[0],
        right: match[1] + " ('까지' 삭제)",
        reason: "물결표(~)에 이미 '부터~까지' 의미가 담겨 있으므로 뒤에 '까지'를 중복 쓰지 않습니다.",
        start: kkaStart,
        end: match.index + match[0].length,
        wrongRaw: "까지",
        rightRaw: ""
      });
    }

    // 7. 천 단위 쉼표 누락 금액 검출 (v3.0 신규)
    const plainWonRegex = /(^|[^\d,])(\d{4,})원/g;
    while ((match = plainWonRegex.exec(body)) !== null) {
      const numStr = match[2];
      const numStart = match.index + match[1].length;
      const formatted = `${Number(numStr).toLocaleString("ko-KR")}원`;
      pushBodyIssue({
        type: "warn",
        category: "금액 천 단위 쉼표 표기",
        wrong: `${numStr}원`,
        right: formatted,
        reason: "4자리 이상 금액은 가독성과 오류 방지를 위해 세 자리마다 쉼표(,)를 표기합니다.",
        start: numStart,
        end: numStart + numStr.length + 1,
        wrongRaw: `${numStr}원`,
        rightRaw: formatted
      });
    }

    // 8. 붙임: 콜론 오용 & 마지막 '끝.' 앞 2칸 공백 검증
    const attachColonRegex = /붙임\s*:\s*/g;
    while ((match = attachColonRegex.exec(body)) !== null) {
      pushBodyIssue({
        type: "error",
        category: "붙임 표기 오류 (p.18)",
        wrong: match[0].trim(),
        right: "붙임  (콜론 없이 2칸 띄우기)",
        reason: "행정업무운영편람상 '붙임' 뒤에는 콜론(:)을 쓰지 않고 1타(띄어쓰기 2번) 띄어 씁니다.",
        start: match.index,
        end: match.index + match[0].length,
        wrongRaw: match[0],
        rightRaw: "붙임  "
      });
    }

    // 마지막 글자와 '끝.' 사이가 0칸 또는 1칸이면 알린다(문서 맨 끝의 '끝.'만 본다).
    const endSingleSpace = /([^\s]) ?끝\.(?=\s*$)/g;
    while ((match = endSingleSpace.exec(body)) !== null) {
      pushBodyIssue({
        type: "warn",
        category: "문서 종료 '끝.' 띄어쓰기 (p.18)",
        wrong: match[0],
        right: `${match[1]}  끝. (2칸 띄움)`,
        reason: "본문 또는 붙임의 마지막 글자에서 1글자(띄어쓰기 2번, 1타)를 띄우고 '끝.'을 표기합니다.",
        start: match.index,
        end: match.index + match[0].length,
        wrongRaw: match[0],
        rightRaw: `${match[1]}  끝.`
      });
    }

    // 9. 항목 위계 건너뛰기 및 들여쓰기 칸수 검증 (v3.0 보강)
    const lines = body.split("\n");
    let sawLevel1 = false;
    let sawLevel2 = false;
    let lineOffset = 0;
    lines.forEach((line) => {
      if (/^\s*1\.\s+/.test(line)) {
        sawLevel1 = true;
        sawLevel2 = false;
      } else if (/^가\.\s+/.test(line)) {
        sawLevel2 = true;
        pushBodyIssue({
          type: "warn",
          category: "항목 들여쓰기 기준 (p.11)",
          wrong: line.slice(0, 8),
          right: "  " + line.slice(0, 8) + " (2칸 들여쓰기)",
          reason: "2단계 항목 '가.'는 왼쪽 기본선에서 2칸(1타, vv) 들여 씁니다.",
          start: lineOffset,
          end: lineOffset + 2,
          wrongRaw: "가.",
          rightRaw: "  가."
        });
      } else if (/^\s+가\.\s+/.test(line)) {
        sawLevel2 = true;
      } else if (/^\s*1\)\s+/.test(line)) {
        if (sawLevel1 && !sawLevel2) {
          issues.push({
            type: "warn",
            category: "항목 기호 위계 오류 (p.11)",
            wrong: line.trim().slice(0, 18),
            right: "1. → 가. → 1) 순서 준수",
            reason: "'1.' 다음에는 반드시 '가.'를 사용한 뒤 하위 항목으로 '1)'을 사용합니다.",
            fixTarget: "none"
          });
        }
        const leadSpaces = line.match(/^(\s*)1\)/)[1].length;
        if (leadSpaces < 4) {
          pushBodyIssue({
            type: "warn",
            category: "항목 들여쓰기 기준 (p.11)",
            wrong: line.slice(0, leadSpaces + 2),
            right: "    1) (4칸 들여쓰기)",
            reason: "3단계 항목 '1)'은 왼쪽 기본선에서 4칸(2타) 들여 씁니다.",
            start: lineOffset,
            end: lineOffset + leadSpaces + 2,
            wrongRaw: line.slice(0, leadSpaces + 2),
            rightRaw: "    1)"
          });
        }
      }

      // 본문 줄 중간 중복 공백 검출 (들여쓰기·'붙임  '·'  끝.' 제외)
      const trimmedLead = line.length - line.trimStart().length;
      const inner = line.slice(trimmedLead);
      const dblSpaceRegex = /([^\s]) {2,}([^\s])/g;
      let dm;
      while ((dm = dblSpaceRegex.exec(inner)) !== null) {
        const beforeChunk = inner.slice(0, dm.index + 1);
        const afterChunk = inner.slice(dm.index + dm[0].length - 1);
        if (beforeChunk.endsWith("붙임") || afterChunk.startsWith("끝.")) continue;
        const absStart = lineOffset + trimmedLead + dm.index;
        pushBodyIssue({
          type: "warn",
          category: "중복 띄어쓰기",
          wrong: dm[0],
          right: `${dm[1]} ${dm[2]}`,
          reason: "문장 내부에 불필요하게 두 칸 이상 띄어쓴 부분이 있습니다.",
          start: absStart,
          end: absStart + dm[0].length,
          wrongRaw: dm[0],
          rightRaw: `${dm[1]} ${dm[2]}`
        });
      }

      lineOffset += line.length + 1;
    });

    // 10. 내부결재 vs 대외발송 어조 검증 (v3.0 신규)
    if (docMode === "internal") {
      const extToneRegex = /(하여\s*주시기\s*바랍니다|해주시기\s*바랍니다)/g;
      while ((match = extToneRegex.exec(body)) !== null) {
        pushBodyIssue({
          type: "warn",
          category: "내부결재 어조 권장 (p.12)",
          wrong: match[0],
          right: "하기 바랍니다",
          reason: "학교 내부결재 기안문에서는 과도한 높임('~하여 주시기 바랍니다') 대신 간결한 '~하기 바랍니다' 또는 '~하고자 함'을 권장합니다.",
          start: match.index,
          end: match.index + match[0].length,
          wrongRaw: match[0],
          rightRaw: "하기 바랍니다"
        });
      }
    } else {
      const intToneRegex = /(하고자\s*함\.|하기\s*바람\.)/g;
      while ((match = intToneRegex.exec(body)) !== null) {
        const polite = match[0].includes("하고자") ? "하고자 합니다." : "하여 주시기 바랍니다.";
        pushBodyIssue({
          type: "warn",
          category: "대외발송 어조 권장 (p.12)",
          wrong: match[0],
          right: polite,
          reason: "대외 발송 공문서에서는 명사형 종결('~함', '~바람')보다 정중한 '~합니다 / ~하여 주시기 바랍니다'를 권장합니다.",
          start: match.index,
          end: match.index + match[0].length,
          wrongRaw: match[0],
          rightRaw: polite
        });
      }
    }

    // 11. 문법·띄어쓰기·피동·사동·중복 표현
    const grammarRules = [
      { regex: /검토바랍니다/g, right: docMode === "internal" ? "검토하기 바랍니다" : "검토하여 주시기 바랍니다", cat: "공문서 문장·띄어쓰기 (p.12)", reason: "대외발송은 '검토하여 주시기 바랍니다', 내부결재는 '검토하기 바랍니다'로 표현합니다." },
      { regex: /실시코자\s*하오니/g, right: "실시하고자 하오니", cat: "어문규범·투식어", reason: "'~코자' 대신 자연스러운 '~하고자'를 사용합니다." },
      { regex: /(할|될|볼|갈|올)수\s/g, right: "$1 수 ", cat: "의존명사 띄어쓰기 (p.10)", reason: "의존명사 '수'는 앞말과 반드시 띄어 씁니다." },
      { regex: /파악해주시기\s*드립니다/g, right: "파악하여 주시기 바랍니다", cat: "과도한 존칭·문장 호응 (p.12)", reason: "불필요한 '드립니다'를 지양합니다." },
      { regex: /강화시키기\s*위한/g, right: "강화하기 위한", cat: "불필요한 사동 표현", reason: "'~하다'로 충분한 곳에 '~시키다'를 남용하지 않습니다." },
      { regex: /계획되었습니다/g, right: "계획하였습니다", cat: "능동형 문장 권장 (p.8)", reason: "책임 소재가 분명한 능동형 표현을 권장합니다." },
      { regex: /에\s*있어서/g, right: "에서", cat: "일본어 번역 투", reason: "'~에 있어서'는 일본어 번역 투이므로 '~에서' 또는 '~에 관하여'로 고칩니다." },
      { regex: /요망(?![가-힣])/g, right: "바람", cat: "권위적 표현 순화", reason: "'요망' 대신 '~하기 바람'을 권장합니다." },
      { regex: /해마다\s*매년/g, right: "매년", cat: "중복 표현 (공문서 바로쓰기)", reason: "'해마다'와 '매년'은 같은 뜻의 중복 표현입니다." },
      { regex: /새로\s*신축/g, right: "신축", cat: "중복 표현 (공문서 바로쓰기)", reason: "'신축(新築)'에 이미 '새로'의 의미가 포함되어 있습니다." },
      { regex: /다시\s*재건/g, right: "재건", cat: "중복 표현 (공문서 바로쓰기)", reason: "'재건(再建)'에 이미 '다시'의 의미가 포함되어 있습니다." },
      { regex: /미리\s*사전/g, right: "사전", cat: "중복 표현 (공문서 바로쓰기)", reason: "'사전(事前)'에 이미 '미리'의 의미가 포함되어 있습니다." }
    ];

    grammarRules.forEach((rule) => {
      let m;
      const nonGlobal = new RegExp(rule.regex.source, rule.regex.flags.replace("g", ""));
      while ((m = rule.regex.exec(body)) !== null) {
        const replaced = m[0].replace(nonGlobal, rule.right);
        pushBodyIssue({
          type: "error",
          category: rule.cat,
          wrong: m[0].trim(),
          right: replaced.trim(),
          reason: rule.reason,
          start: m.index,
          end: m.index + m[0].length,
          wrongRaw: m[0],
          rightRaw: replaced
        });
      }
    });

    // 12. 첨부물 1개일 때 '붙임 1.' 오류
    const attachOneRegex = /붙임\s+1\.\s*([^\n]+?)\s+끝\./;
    if (attachOneRegex.test(body) && !/2\./.test(body.slice(body.indexOf("붙임")))) {
      const m = attachOneRegex.exec(body);
      const fixedAttach = `붙임  ${m[1].trim()}  끝.`;
      pushBodyIssue({
        type: "warn",
        category: "붙임 표기 원칙 (p.18)",
        wrong: m[0],
        right: fixedAttach,
        reason: "첨부물이 1개일 때는 '1.'을 매기지 않고 '붙임' 뒤 2칸(1타)을 띄운 후 바로 기재합니다.",
        start: m.index,
        end: m.index + m[0].length,
        wrongRaw: m[0],
        rightRaw: fixedAttach
      });
    }

    // 13. 순화어 사전 매칭 (모든 발생 위치 오프셋 기록)
    window.EDU_DATA.purifiedTerms.forEach((item) => {
      if (item.ruleOnly || item.wrong === "귀교" || item.wrong === "귀사") return;
      let from = 0;
      const cleanRight = item.right.split("/")[0].split("(")[0].trim();
      while (from < body.length) {
        const pos = body.indexOf(item.wrong, from);
        if (pos === -1) break;
        pushBodyIssue({
          type: item.category.includes("오류") ? "error" : "warn",
          category: item.category,
          wrong: item.wrong,
          right: item.right,
          reason: item.reason,
          start: pos,
          end: pos + item.wrong.length,
          wrongRaw: item.wrong,
          rightRaw: cleanRight
        });
        from = pos + item.wrong.length;
      }
    });

    // 겹치는 본문 구간 정리 (더 길거나 앞선 오류 우선) → 제목·비수정 항목과 합치기
    const nonBodyIssues = issues.filter((i) => i.fixTarget !== "body");
    const bodyIssues = issues
      .filter((i) => i.fixTarget === "body")
      .sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
    const dedupBody = [];
    let lastEnd = -1;
    for (const iss of bodyIssues) {
      if (iss.start >= lastEnd) {
        dedupBody.push(iss);
        lastEnd = iss.end;
      }
    }

    const finalIssues = [...nonBodyIssues, ...dedupBody];
    lastLintFixes = finalIssues;
    renderLintIssues(finalIssues);
    renderLintInlinePreviewSafe(title, body, finalIssues);
  }

  // 오프셋 기반 단일 패스 비중첩 하이라이트 (개별 클릭 시 정확한 해당 오프셋 교정)
  function renderLintInlinePreviewSafe(title, body, issues) {
    const box = document.getElementById("lintInlinePreview");
    if (!box) return;

    const spans = issues
      .map((iss, idx) => ({ iss, idx }))
      .filter(({ iss }) => iss.fixTarget === "body" && typeof iss.start === "number")
      .sort((a, b) => a.iss.start - b.iss.start);

    let htmlOut = "";
    let pos = 0;
    for (const { iss, idx } of spans) {
      if (iss.start < pos) continue;
      if (iss.start > pos) htmlOut += escapeHtml(body.slice(pos, iss.start));
      const cls = iss.type === "warn" ? "lint-mark-warn" : "lint-mark-error";
      const tip = `${iss.right} (${iss.category})`;
      htmlOut += `<span class="${cls}" data-lint-idx="${idx}" title="${escapeHtml(tip)}" ${bindAction("click", "applySingleLintFix", idx)}>${escapeHtml(body.slice(iss.start, iss.end))}</span>`;
      pos = iss.end;
    }
    if (pos < body.length) htmlOut += escapeHtml(body.slice(pos));

    box.innerHTML = `<div class="fw-800" style="border-bottom:1px solid var(--border-color); padding-bottom:0.4rem; margin-bottom:0.5rem;">제목: ${escapeHtml(title || "(미입력)")}</div><div>${htmlOut || '<span class="text-muted">본문을 입력하면 오류 구간에 실시간 밑줄이 표시됩니다.</span>'}</div>`;
  }

  function renderLintIssues(issues) {
    const badge = document.getElementById("lintSummaryBadge");
    const filterBar = document.getElementById("lintFilterBar");
    const container = document.getElementById("lintIssuesContainer");
    if (issues.length === 0) {
      lintIssueFilter = "all";
      if (filterBar) filterBar.innerHTML = "";
      badge.className = "badge badge-green";
      badge.textContent = "표기 · 어문규범 완벽 (0건)";
      container.innerHTML = `<div class="callout callout-success text-center" style="padding:1.75rem 1rem;"><div class="fw-800" style="color:var(--success); font-size:1rem;">검출된 공문서 표기 및 공공언어 오류가 없습니다!</div><div class="text-sm text-secondary mt-1">행정업무운영편람의 날짜·24시간제·항목·붙임 표기 원칙을 잘 준수하고 있습니다.</div></div>`;
      return;
    }

    const errCnt = issues.filter((i) => i.type !== "warn").length;
    const warnCnt = issues.filter((i) => i.type === "warn").length;
    const indexed = issues.map((iss, idx) => ({ iss, idx }));
    let visible = lintIssueFilter === "all" ? indexed : indexed.filter(({ iss }) => (lintIssueFilter === "warn" ? iss.type === "warn" : iss.type !== "warn"));
    if (visible.length === 0) {
      lintIssueFilter = "all";
      visible = indexed;
    }

    if (filterBar) {
      filterBar.innerHTML = `
        <button type="button" class="lint-filter-chip ${lintIssueFilter === "all" ? "active" : ""}" ${bindAction("click", "setLintIssueFilter", "all")}>전체 (${issues.length})</button>
        <button type="button" class="lint-filter-chip ${lintIssueFilter === "error" ? "active" : ""}" ${bindAction("click", "setLintIssueFilter", "error")}>필수 교정 (${errCnt})</button>
        <button type="button" class="lint-filter-chip ${lintIssueFilter === "warn" ? "active" : ""}" ${bindAction("click", "setLintIssueFilter", "warn")}>순화 권장 (${warnCnt})</button>
      `;
    }

    badge.className = "badge badge-red";
    badge.textContent = `교정 권장 ${issues.length}건`;
    container.innerHTML = visible
      .map(
        ({ iss, idx }) => `
      <div class="lint-issue-card ${iss.type === "warn" ? "warn" : ""}">
        <div class="flex-1${iss.fixTarget === "body" ? " cursor-pointer" : ""}"${iss.fixTarget === "body" ? ` ${bindAction("click", "focusLintSpan", idx)} title="클릭하면 본문 미리보기 위치로 이동"` : ""}>
          <div style="margin-bottom:0.25rem;"><span class="badge ${iss.type === "warn" ? "badge-amber" : "badge-red"}">${escapeHtml(iss.category)}</span></div>
          <div style="font-size:0.9rem; margin-bottom:0.22rem;"><span class="lint-wrong">${escapeHtml(iss.wrong)}</span><span style="margin:0 0.3rem;">→</span><span class="lint-right">${escapeHtml(iss.right)}</span></div>
          <div class="text-xs text-secondary">${escapeHtml(iss.reason)}</div>
        </div>
        <div class="lint-issue-actions">
          ${iss.fixTarget !== "none" ? `<button type="button" class="btn btn-sm btn-secondary" ${bindAction("click", "applySingleLintFix", idx)}>적용</button>` : ""}
          ${findDictEntryForIssue(iss) ? `<button type="button" class="btn btn-sm btn-outline" ${bindAction("click", "openDictForIssue", idx)} aria-label="사전 보기: '${escapeHtml(iss.wrong)}'">사전 <span aria-hidden="true">▸</span></button>` : ""}
        </div>
      </div>
    `
      )
      .join("");
  }

  // 린터가 알린 항목과 같은 순화 사전 항목(같은 낱말, 또는 같은 규칙 분류)
  function findDictEntryForIssue(iss) {
    const terms = window.EDU_DATA.purifiedTerms;
    return terms.find((t) => !t.ruleOnly && t.wrong === iss.wrong) || terms.find((t) => t.lintCategory && t.lintCategory === iss.category) || null;
  }

  window.openDictForIssue = function (idx) {
    const entry = lastLintFixes[idx] && findDictEntryForIssue(lastLintFixes[idx]);
    if (!entry) return;
    window.switchMainTab("tab-doc", "doc-sub-dict");
    document.getElementById("dictCategoryFilter").value = "ALL";
    document.getElementById("dictSearchInput").value = entry.wrong;
    renderPurifiedDict();
    document.getElementById("dictSearchInput").scrollIntoView({ block: "center" });
  };

  window.applySingleLintFix = function (idx) {
    const iss = lastLintFixes[idx];
    if (!iss || iss.fixTarget === "none") return;
    pushLintUndo();
    if (iss.fixTarget === "title" && iss.applyFix) {
      const titleEl = document.getElementById("lintTitleInput");
      titleEl.value = iss.applyFix(titleEl.value);
    } else if (iss.fixTarget === "body" && typeof iss.start === "number") {
      const bodyEl = document.getElementById("lintBodyInput");
      const val = bodyEl.value;
      bodyEl.value = val.slice(0, iss.start) + iss.rightRaw + val.slice(iss.end);
    }
    runDocumentLinter();
  };

  function applyAllLinterFixes() {
    const fixable = lastLintFixes.filter((i) => i.fixTarget !== "none");
    if (fixable.length === 0) return window.showToast("자동 교정할 오류가 없습니다.");
    pushLintUndo();
    let titleVal = document.getElementById("lintTitleInput").value;
    let bodyVal = document.getElementById("lintBodyInput").value;
    fixable
      .filter((i) => i.fixTarget === "title" && i.applyFix)
      .forEach((iss) => {
        titleVal = iss.applyFix(titleVal);
      });
    // 본문 오류는 뒤쪽 오프셋부터 역순 치환 → 인덱스 어긋남 0%
    fixable
      .filter((i) => i.fixTarget === "body" && typeof i.start === "number")
      .sort((a, b) => b.start - a.start)
      .forEach((iss) => {
        bodyVal = bodyVal.slice(0, iss.start) + iss.rightRaw + bodyVal.slice(iss.end);
      });
    document.getElementById("lintTitleInput").value = titleVal;
    document.getElementById("lintBodyInput").value = bodyVal;
    runDocumentLinter();
    markNewbieMission("m1");
    window.showToast("검출된 모든 표기·어문규범 오류가 교정되었습니다. (실행 취소 가능)");
  }

  window.copyCorrectedDoc = function () {
    window.copyText(`제목: ${document.getElementById("lintTitleInput").value}\n\n${document.getElementById("lintBodyInput").value}`, "교정된 기안문이 복사되었습니다.");
  };

  window.sendLinterToBuilder = function () {
    const title = document.getElementById("lintTitleInput").value.trim();
    const rawBody = document.getElementById("lintBodyInput").value.replace(/\r\n?/g, "\n").trim();
    if (!title && !rawBody) {
      window.showToast("기안문 빌더로 보낼 제목이나 본문을 먼저 입력해 주세요.");
      return;
    }
    captureBuilderDraft();
    const prevDraft = clone(appState.builderDraft);
    const mode = document.getElementById("lintDocModeSelect")?.value || "external";

    let bodyPart = rawBody;
    let attachPart = "";
    const attachMatch = rawBody.match(/(?:^|\n)\s*(붙임[\s\S]*)$/);
    if (attachMatch) {
      attachPart = attachMatch[1].trim();
      bodyPart = rawBody.slice(0, attachMatch.index).trim();
    }

    const docTypeEl = document.getElementById("bDocType");
    if (docTypeEl) {
      if (mode === "internal") docTypeEl.value = "내부결재";
      else if (docTypeEl.value === "내부결재") docTypeEl.value = "수신자 참조";
    }
    const titleEl = document.getElementById("bTitle");
    if (titleEl && title) titleEl.value = title;
    const includeTableEl = document.getElementById("bIncludeTable");
    if (includeTableEl) includeTableEl.checked = false;

    builderPreviewEdits = {
      ...(typeof builderPreviewEdits.orgName === "string" ? { orgName: builderPreviewEdits.orgName } : {}),
      body: bodyPart,
      attach: attachPart
    };
    captureBuilderDraft();
    renderBuilderPreview();
    window.openTabTool("tab-doc", "doc-sub-builder", null, null, "기안문 · 표 빌더");
    window.showToast("교정된 공문을 기안문 빌더 미리보기로 보냈습니다. 서식 편집·A4 인쇄·.doc 저장이 가능합니다.", {
      actionLabel: "되돌리기",
      onAction: () => {
        appState.builderDraft = prevDraft;
        restoreBuilderDraftToForm();
        renderBuilderTableEditor();
        renderBuilderPreview();
        saveState();
        window.showToast("기안문 빌더의 직전 작성 내용으로 되돌렸습니다.");
      }
    });
  };

  // ==========================================
  // Sub 2-2: 에듀파인 기안문 & 동적 표 빌더 + 자동 임시저장(P0-4) + 내 기안함(P1-1)
  // ==========================================
  const BUILDER_FIELD_IDS = ["bDocType", "bRelatedDoc", "bTitle", "bPurpose", "bDate", "bPlace", "bTarget", "bDetails", "bPlanB", "bBudget", "bAttachments", "bIncludeTable"];

  function initBuilderModule() {
    restoreBuilderDraftToForm();
    BUILDER_FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const onChange = () => {
        clearPreviewOverrideForField(id);
        captureBuilderDraft();
        renderBuilderPreview();
      };
      el.addEventListener("input", onChange);
      el.addEventListener("change", onChange);
    });
    initPreviewDirectEditing();
    renderBuilderTableEditor();
    renderBuilderDraftsBar();
    renderBuilderPreview();
  }

  let lastOverrideToastAt = 0;

  function clearBuilderPreviewWithUndo(keys) {
    const targetKeys = (keys || []).filter((k) => typeof builderPreviewEdits[k] === "string");
    if (targetKeys.length === 0) return;
    const prev = clone(builderPreviewEdits);
    targetKeys.forEach((k) => delete builderPreviewEdits[k]);
    const now = Date.now();
    if (now - lastOverrideToastAt > 1200) {
      lastOverrideToastAt = now;
      window.showToast("좌측 입력 변경으로 미리보기 직접 편집이 반영 해제되었습니다.", {
        actionLabel: "직접 편집 되돌리기",
        onAction: () => {
          builderPreviewEdits = prev;
          captureBuilderDraft();
          renderBuilderPreview();
          window.showToast("미리보기 직접 편집 내용을 복원했습니다.");
        }
      });
    }
  }

  function clearPreviewOverrideForField(fieldId) {
    if (fieldId === "bDocType") {
      clearBuilderPreviewWithUndo(["docType"]);
    } else if (fieldId === "bAttachments") {
      clearBuilderPreviewWithUndo(["attach", "body"]);
    } else if (fieldId !== "bTitle") {
      clearBuilderPreviewWithUndo(["body"]);
    }
  }

  function hasPreviewOverrides() {
    return Object.keys(builderPreviewEdits || {}).length > 0;
  }

  function updatePreviewEditBar() {
    const bar = document.getElementById("builderPreviewEditBar");
    const hint = document.getElementById("builderPreviewEditHint");
    const resetBtn = document.getElementById("resetPreviewEditsBtn");
    const custom = hasPreviewOverrides();
    if (bar) bar.classList.toggle("is-custom", custom);
    if (hint) {
      hint.textContent = custom
        ? "미리보기에서 직접 수정한 내용이 적용 중입니다. (복사·린터·인쇄·저장 반영)"
        : "문서 글자나 표 칸을 클릭해 바로 수정할 수 있습니다.";
    }
    if (resetBtn) resetBtn.hidden = !custom;
  }

  function readEditableText(el, multiline) {
    const raw = String(el.innerText ?? el.textContent ?? "").replace(/\r\n?/g, "\n");
    return multiline ? raw.replace(/\n$/, "") : raw.replace(/\n+/g, " ").trim();
  }

  function initPreviewDirectEditing() {
    const box = document.getElementById("edufinePreviewBox");
    if (!box || box.dataset.editableBound === "1") return;
    box.dataset.editableBound = "1";

    box.addEventListener("keydown", (e) => {
      const target = e.target && e.target.closest ? e.target.closest("[data-preview-part],[data-preview-cell]") : null;
      if (!target) return;
      const part = target.dataset.previewPart;
      const isSingleLine = Boolean(target.dataset.previewCell) || (part && part !== "body" && part !== "attach");
      if (isSingleLine && e.key === "Enter") {
        e.preventDefault();
        target.blur();
      }
    });

    box.addEventListener("paste", (e) => {
      const target = e.target && e.target.closest ? e.target.closest("[contenteditable='true']") : null;
      if (!target) return;
      e.preventDefault();
      const raw = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
      const part = target.dataset.previewPart;
      const isSingleLine = Boolean(target.dataset.previewCell) || (part && part !== "body" && part !== "attach");
      const text = isSingleLine ? raw.replace(/\r?\n+/g, " ") : raw.replace(/\r\n?/g, "\n");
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
      const target = e.target && e.target.closest ? e.target.closest("[data-preview-part],[data-preview-cell]") : null;
      if (!target) return;

      if (target.dataset.previewCell) {
        const [rIdxStr, colIdxStr] = target.dataset.previewCell.split(":");
        const rIdx = Number(rIdxStr);
        const colIdx = Number(colIdxStr);
        const fields = ["time", "content", "owner"];
        const field = fields[colIdx];
        const row = builderTableRows[rIdx];
        if (!row || !field) return;
        const val = readEditableText(target, false);
        row[field] = val === "이하 빈칸" || val === "-" ? "" : val;
        target.classList.toggle("blank-cell", !row[field] && val === "이하 빈칸");
        const editorRow = document.querySelectorAll("#builderTableEditor .builder-table-row")[rIdx];
        const editorInput = editorRow ? editorRow.querySelectorAll("input")[colIdx] : null;
        if (editorInput && editorInput.value !== row[field]) editorInput.value = row[field];
        captureBuilderDraft();
        return;
      }

      const part = target.dataset.previewPart;
      if (part === "title") {
        const titleInput = document.getElementById("bTitle");
        const nextTitle = readEditableText(target, false);
        if (titleInput && titleInput.value !== nextTitle) titleInput.value = nextTitle;
        captureBuilderDraft();
        return;
      }

      const multiline = part === "body" || part === "attach";
      builderPreviewEdits[part] = readEditableText(target, multiline);
      captureBuilderDraft();
      updatePreviewEditBar();
    });
  }

  window.resetBuilderPreviewEdits = function () {
    const prev = clone(builderPreviewEdits);
    builderPreviewEdits = {};
    captureBuilderDraft();
    renderBuilderPreview();
    window.showToast("미리보기를 좌측 입력폼 기준으로 되돌렸습니다.", {
      actionLabel: "되돌리기",
      onAction: () => {
        builderPreviewEdits = prev;
        captureBuilderDraft();
        renderBuilderPreview();
        window.showToast("직접 수정한 미리보기 내용을 복원했습니다.");
      }
    });
  };

  function captureBuilderDraft() {
    const data = {};
    BUILDER_FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      data[id] = el.type === "checkbox" ? el.checked : el.value;
    });
    data.tableRows = clone(builderTableRows);
    if (hasPreviewOverrides()) data.previewEdits = clone(builderPreviewEdits);
    appState.builderDraft = data;
    saveState();
  }

  function restoreBuilderDraftToForm() {
    const d = appState.builderDraft;
    if (!d) {
      // 처음 쓰는 사람: 화면에 미리 적힌 예시를 올해 학년도로 맞춘다.
      BUILDER_FIELD_IDS.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.type !== "checkbox") el.value = localizeExampleText(el.value);
      });
      builderTableRows = localizeExample(builderTableRows);
      builderPreviewEdits = {};
      return;
    }
    BUILDER_FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || d[id] === undefined) return;
      if (el.type === "checkbox") el.checked = Boolean(d[id]);
      else el.value = d[id];
    });
    if (Array.isArray(d.tableRows)) builderTableRows = clone(d.tableRows);
    builderPreviewEdits = isObj(d.previewEdits) ? clone(d.previewEdits) : {};
  }

  window.saveCurrentDraft = function () {
    captureBuilderDraft();
    const title = (document.getElementById("bTitle").value || "제목 없는 기안문").trim();
    const name = title.slice(0, 26);
    const savedAt = new Date().toLocaleDateString("ko-KR");
    const list = appState.savedDrafts || [];
    const existingIdx = list.findIndex((d) => (activeDraftId && d.id === activeDraftId && d.name === name) || d.name === name);
    if (existingIdx >= 0) {
      const existing = list[existingIdx];
      existing.savedAt = savedAt;
      existing.payload = clone(appState.builderDraft);
      list.splice(existingIdx, 1);
      list.unshift(existing);
      activeDraftId = existing.id;
      saveState();
      renderBuilderDraftsBar();
      window.showToast(`'${existing.name}' 기안문을 최신 내용으로 업데이트했습니다.`);
      return;
    }
    const draft = {
      id: "draft-" + Date.now(),
      name,
      savedAt,
      payload: clone(appState.builderDraft)
    };
    list.unshift(draft);
    if (list.length > 20) list.pop();
    appState.savedDrafts = list;
    activeDraftId = draft.id;
    saveState();
    renderBuilderDraftsBar();
    window.showToast(`'${draft.name}'이(가) 내 기안함에 저장되었습니다.`);
  };

  window.loadSavedDraft = function (draftId) {
    const found = (appState.savedDrafts || []).find((d) => d.id === draftId);
    if (!found) return;
    activeDraftId = found.id;
    appState.builderDraft = clone(found.payload);
    restoreBuilderDraftToForm();
    renderBuilderTableEditor();
    renderBuilderPreview();
    saveState();
    window.showToast(`'${found.name}' 기안문을 불러왔습니다.`);
  };

  window.renameSavedDraft = function (draftId) {
    const found = (appState.savedDrafts || []).find((d) => d.id === draftId);
    if (!found) return;
    const nextName = prompt("기안함 저장 이름을 입력하세요:", found.name);
    if (nextName === null) return;
    const clean = nextName.trim().slice(0, 30);
    if (!clean) return window.showToast("비어 있지 않은 이름을 입력해 주세요.");
    found.name = clean;
    saveState();
    renderBuilderDraftsBar();
    window.showToast(`기안문 이름이 '${clean}'(으)로 변경되었습니다.`);
  };

  window.deleteSavedDraft = function (draftId) {
    if (activeDraftId === draftId) activeDraftId = null;
    removeWithUndo({
      get: () => appState.savedDrafts,
      set: (drafts) => { appState.savedDrafts = drafts; },
      match: (d) => d.id === draftId,
      message: "내 기안함에서 기안문을 지웠습니다.",
      after: () => { saveState(); renderBuilderDraftsBar(); }
    });
  };

  function renderBuilderDraftsBar() {
    const bar = document.getElementById("builderDraftsBar");
    if (!bar) return;
    const list = appState.savedDrafts || [];
    if (list.length === 0) {
      bar.innerHTML = `<span class="text-xs text-muted">저장된 기안문이 없습니다. 작성 중인 내용은 자동으로 임시저장됩니다.</span>`;
      return;
    }
    bar.innerHTML = list
      .map(
        (d) => `
      <span class="draft-chip">
        <button type="button" data-id="${escapeHtml(d.id)}" ${bindAction("click", "loadSavedDraft", "$data.id")} title="${escapeHtml(d.savedAt)} 저장">${escapeHtml(d.name)}</button>
        <button type="button" class="text-muted-color" data-id="${escapeHtml(d.id)}" ${bindAction("click", "renameSavedDraft", "$data.id")} title="이름 변경" aria-label="${escapeHtml(d.name || '기안문')} 이름 변경">✎</button>
        <button type="button" class="text-muted-color" data-id="${escapeHtml(d.id)}" ${bindAction("click", "deleteSavedDraft", "$data.id")} title="삭제" aria-label="${escapeHtml(d.name || '기안문')} 삭제">✕</button>
      </span>
    `
      )
      .join("");
  }

  window.addBuilderTableRow = function () {
    builderTableRows.push({ id: Date.now(), time: "", content: "", owner: "" });
    captureBuilderDraft();
    renderBuilderTableEditor();
    renderBuilderPreview();
  };

  window.removeBuilderTableRow = function (id) {
    removeWithUndo({
      get: () => builderTableRows,
      set: (rows) => { builderTableRows = rows; },
      match: (r) => r.id === id,
      message: "일정표 행을 지웠습니다.",
      after: () => { captureBuilderDraft(); renderBuilderTableEditor(); renderBuilderPreview(); }
    });
  };

  window.updateBuilderTableCell = function (id, field, val) {
    const row = builderTableRows.find((r) => r.id === id);
    if (row) row[field] = val;
    captureBuilderDraft();
    renderBuilderPreview();
  };

  function renderBuilderTableEditor() {
    const wrap = document.getElementById("builderTableEditor");
    if (!wrap) return;
    wrap.innerHTML = builderTableRows
      .map(
        (r, idx, _arr, rowNo = idx + 1) => `
      <div class="builder-table-row">
        <input type="text" class="form-input btr-time input-compact" value="${escapeHtml(r.time)}" placeholder="시간" aria-label="${rowNo}행 시간" ${bindAction("input", "updateBuilderTableCell", r.id, "time", "$value")} />
        <input type="text" class="form-input btr-content input-compact" value="${escapeHtml(r.content)}" placeholder="세부 내용" aria-label="${rowNo}행 세부 내용" ${bindAction("input", "updateBuilderTableCell", r.id, "content", "$value")} />
        <input type="text" class="form-input btr-owner input-compact" value="${escapeHtml(r.owner)}" placeholder="담당" aria-label="${rowNo}행 담당" ${bindAction("input", "updateBuilderTableCell", r.id, "owner", "$value")} />
        <button type="button" class="btn btn-sm btn-secondary btr-del" ${bindAction("click", "removeBuilderTableRow", r.id)} aria-label="행 삭제">✕</button>
      </div>
    `
      )
      .join("");
  }

  window.loadBuilderPreset = function (presetKey) {
    const raw = window.EDU_DATA.builderPresets && window.EDU_DATA.builderPresets[presetKey];
    if (!raw) return;
    captureBuilderDraft();
    const prevDraft = clone(appState.builderDraft);
    const p = localizeExample(raw);
    document.getElementById("bDocType").value = p.docType;
    document.getElementById("bRelatedDoc").value = p.related;
    document.getElementById("bTitle").value = p.title;
    document.getElementById("bPurpose").value = p.purpose;
    document.getElementById("bDate").value = p.date;
    document.getElementById("bPlace").value = p.place;
    document.getElementById("bTarget").value = p.target;
    document.getElementById("bDetails").value = p.details;
    document.getElementById("bPlanB").value = p.planB;
    document.getElementById("bBudget").value = p.budget;
    document.getElementById("bAttachments").value = p.attachments;
    document.getElementById("bIncludeTable").checked = Boolean(p.includeTable);
    builderTableRows = clone(p.tableRows || localizeExample(defaultBuilderTableRows));
    builderPreviewEdits = {};
    captureBuilderDraft();
    renderBuilderTableEditor();
    renderBuilderPreview();
    window.showToast(`'${p.label}' 기안문 프리셋을 불러왔습니다.`, {
      actionLabel: "되돌리기",
      onAction: () => {
        appState.builderDraft = prevDraft;
        restoreBuilderDraftToForm();
        renderBuilderTableEditor();
        renderBuilderPreview();
        saveState();
        window.showToast("직전 작성 내용으로 되돌렸습니다.");
      }
    });
  };

  function buildDocModel() {
    const docType = document.getElementById("bDocType").value;
    const related = document.getElementById("bRelatedDoc").value.trim();
    const title = document.getElementById("bTitle").value.trim();
    const purpose = document.getElementById("bPurpose").value.trim();
    const date = document.getElementById("bDate").value.trim();
    const place = document.getElementById("bPlace").value.trim();
    const target = document.getElementById("bTarget").value.trim();
    const details = document.getElementById("bDetails").value.split("\n").map((s) => s.trim()).filter(Boolean);
    const planB = document.getElementById("bPlanB").value.trim();
    const budget = document.getElementById("bBudget").value.trim();
    const includeTable = document.getElementById("bIncludeTable").checked && builderTableRows.length > 0;
    const attaches = document.getElementById("bAttachments").value.split("\n").map((s) => s.trim()).filter(Boolean);

    const bodyLines = [];
    let mainNum = 1;
    if (related) {
      bodyLines.push(`${mainNum}. 관련: ${related}`);
      mainNum++;
    }
    bodyLines.push(`${mainNum}. ${purpose}`);

    // 빈 항목을 건너뛰어도 가·나·다·라... 순서를 자동으로 유지 (P0 버그 해결)
    const hangulOrder = ["가", "나", "다", "라", "마", "바", "사", "아", "자", "차"];
    let subIdx = 0;
    const pushSub = (text) => {
      bodyLines.push(`  ${hangulOrder[subIdx++]}. ${text}`);
    };
    if (date) pushSub(`일시: ${date}`);
    if (place) pushSub(`장소: ${place}`);
    if (target) pushSub(`대상: ${target}`);
    if (details.length > 0) {
      pushSub("세부 추진 내용");
      details.forEach((d, i) => bodyLines.push(`    ${i + 1}) ${d}`));
    }
    if (planB) pushSub(`안전 대책 및 악천후 시 대안: ${planB}`);
    if (budget) pushSub(`소요 예산: ${budget}`);
    if (includeTable) pushSub("세부 일정표");

    const tableRowsFormatted = builderTableRows.map((r, rIdx) => {
      const isLast = rIdx === builderTableRows.length - 1;
      const cells = [r.time.trim(), r.content.trim(), r.owner.trim()];
      let markedBlank = false;
      return cells.map((c) => {
        if (!c && isLast && !markedBlank) {
          markedBlank = true;
          return { text: "이하 빈칸", isBlank: true };
        }
        return { text: c || "-", isBlank: false };
      });
    });

    const attachLines = [];
    if (attaches.length === 0) {
      if (includeTable) attachLines.push("  끝.");
      else bodyLines[bodyLines.length - 1] += "  끝.";
    } else if (attaches.length === 1) {
      const a0 = attaches[0].endsWith(".") ? attaches[0] : attaches[0] + ".";
      attachLines.push(`붙임  ${a0}  끝.`);
    } else {
      attaches.forEach((att, idx) => {
        const cleanAtt = att.endsWith(".") ? att : att + ".";
        const isLast = idx === attaches.length - 1;
        if (idx === 0) attachLines.push(`붙임  1. ${cleanAtt}${isLast ? "  끝." : ""}`);
        else attachLines.push(`      ${idx + 1}. ${cleanAtt}${isLast ? "  끝." : ""}`);
      });
    }

    return { docType, title, bodyLines, includeTable, tableRowsFormatted, attachLines };
  }

  function getEffectiveDocModel() {
    const m = buildDocModel();
    const pe = builderPreviewEdits || {};
    const orgName = typeof pe.orgName === "string" ? pe.orgName : "○ ○ 초 등 학 교";
    const docType = typeof pe.docType === "string" ? pe.docType : m.docType;
    const via = typeof pe.via === "string" ? pe.via : "";
    const bodyText = typeof pe.body === "string" ? pe.body : m.bodyLines.join("\n");
    const attachText = typeof pe.attach === "string" ? pe.attach : m.attachLines.join("\n");
    return {
      ...m,
      orgName,
      docType,
      via,
      bodyText,
      attachText
    };
  }

  window.sendBuilderToLinter = function () {
    const m = getEffectiveDocModel();
    const fullBody = m.attachText.trim() ? `${m.bodyText}\n\n${m.attachText}` : m.bodyText;
    document.getElementById("lintTitleInput").value = m.title;
    document.getElementById("lintBodyInput").value = fullBody;
    const modeSel = document.getElementById("lintDocModeSelect");
    if (modeSel) modeSel.value = m.docType === "내부결재" ? "internal" : "external";
    lintUndoStack = [];
    updateUndoBtn();
    window.switchMainTab("tab-doc", "doc-sub-linter");
    runDocumentLinter();
    window.showToast("기안문 초안을 린터로 불러와 최종 어문규범 점검을 실행했습니다.");
  };

  function renderBuilderPreview() {
    const m = getEffectiveDocModel();
    const tableHtml = m.includeTable
      ? `<table class="edufine-table"><thead><tr><th style="width:24%;">시간</th><th>주요 활동 내용</th><th style="width:20%;">담당</th></tr></thead><tbody>${m.tableRowsFormatted
          .map(
            (cells, rIdx) =>
              `<tr>${cells
                .map(
                  (c, cIdx) =>
                    `<td class="${c.isBlank ? "blank-cell " : ""}edufine-editable" contenteditable="true" spellcheck="false" data-preview-cell="${rIdx}:${cIdx}" aria-label="일정표 ${rIdx + 1}행 ${cIdx + 1}열">${escapeHtml(c.text)}</td>`
                )
                .join("")}</tr>`
          )
          .join("")}</tbody></table>`
      : "";

    document.getElementById("edufinePreviewBox").innerHTML = `
      <div class="edufine-header">
        <div class="edufine-org-name edufine-editable" contenteditable="true" spellcheck="false" data-preview-part="orgName" aria-label="기관명 직접 수정">${escapeHtml(m.orgName)}</div>
      </div>
      <div class="edufine-meta-row"><span class="edufine-meta-label">수신</span><span class="edufine-editable edufine-inline-field" contenteditable="true" spellcheck="false" data-preview-part="docType" aria-label="수신자 직접 수정">${escapeHtml(m.docType)}</span></div>
      <div class="edufine-meta-row"><span class="edufine-meta-label">(경유)</span><span class="edufine-editable edufine-inline-field" contenteditable="true" spellcheck="false" data-preview-part="via" data-placeholder="경유 기관 (필요 시 입력)" aria-label="경유 직접 수정">${escapeHtml(m.via)}</span></div>
      <div class="edufine-title-row"><span>제목</span><span class="edufine-editable edufine-inline-field" contenteditable="true" spellcheck="false" data-preview-part="title" aria-label="기안문 제목 직접 수정">${escapeHtml(m.title)}</span></div>
      <div class="edufine-body edufine-editable" contenteditable="true" spellcheck="false" data-preview-part="body" aria-label="기안문 본문 직접 수정">${escapeHtml(m.bodyText)}</div>
      ${tableHtml}
      <div class="edufine-body edufine-attach edufine-editable" contenteditable="true" spellcheck="false" data-preview-part="attach" data-placeholder="붙임 내용 (필요 시 직접 입력)" aria-label="붙임 직접 수정">${escapeHtml(m.attachText)}</div>
    `;
    updatePreviewEditBar();
  }

  window.copyBuilderOutput = function () {
    const m = getEffectiveDocModel();
    let txt = `제목: ${m.title}\n\n${m.bodyText}`;
    if (m.includeTable) {
      txt += "\n[세부 일정표]\n" + m.tableRowsFormatted.map((cells) => `  - ${cells.map((c) => c.text).join(" | ")}`).join("\n");
    }
    if (m.attachText.trim()) txt += `\n\n${m.attachText}`;
    window.copyText(txt, "기안문 텍스트가 복사되었습니다.");
  };

  window.copyBuilderRichHtml = async function () {
    const m = getEffectiveDocModel();
    const inlineTable = m.includeTable
      ? `<table style="border-collapse:collapse;width:100%;font-size:10pt;margin:8px 0;"><thead><tr><th style="border:1px solid #000;background:#f1f5f9;padding:4px 6px;">시간</th><th style="border:1px solid #000;background:#f1f5f9;padding:4px 6px;">주요 활동 내용</th><th style="border:1px solid #000;background:#f1f5f9;padding:4px 6px;">담당</th></tr></thead><tbody>${m.tableRowsFormatted
          .map((cells) => `<tr>${cells.map((c) => `<td class="text-center" style="border:1px solid #000; padding:4px 6px;">${escapeHtml(c.text)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`
      : "";
    const attachHtml = m.attachText.trim()
      ? `<pre style="font-family:'맑은 고딕',sans-serif;white-space:pre-wrap;margin-top:8px;">${escapeHtml(m.attachText)}</pre>`
      : "";
    const htmlDoc = `<div style="font-family:'맑은 고딕',sans-serif;font-size:10.5pt;line-height:1.7;"><p style="font-weight:bold;">제목: ${escapeHtml(m.title)}</p><pre style="font-family:'맑은 고딕',sans-serif;white-space:pre-wrap;margin:0;">${escapeHtml(m.bodyText)}</pre>${inlineTable}${attachHtml}</div>`;
    const plainText = m.attachText.trim() ? `제목: ${m.title}\n\n${m.bodyText}\n\n${m.attachText}` : `제목: ${m.title}\n\n${m.bodyText}`;

    if (navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([htmlDoc], { type: "text/html" }),
            "text/plain": new Blob([plainText], { type: "text/plain" })
          })
        ]);
        flashCopyButtonFeedback();
        window.showToast("표 서식이 포함된 기안문이 복사되었습니다. 한글(HWP)·에듀파인에 바로 붙여넣으세요!");
        return;
      } catch (e) {}
    }
    window.copyBuilderOutput();
  };

  window.exportBuilderDoc = function () {
    const m = getEffectiveDocModel();
    const tableHtml = m.includeTable
      ? `<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:10pt;margin:10pt 0;"><thead><tr style="background:#f1f5f9;"><th style="width:24%;">시간</th><th>주요 활동 내용</th><th style="width:20%;">담당</th></tr></thead><tbody>${m.tableRowsFormatted
          .map((cells) => `<tr>${cells.map((c) => `<td style="text-align:center;">${escapeHtml(c.text)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`
      : "";
    const attachHtml = m.attachText.trim()
      ? `<div style="white-space:pre-wrap;margin-top:12pt;line-height:1.75;">${escapeHtml(m.attachText)}</div>`
      : "";
    const docHtml = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>@page{size:A4;margin:20mm;}body{font-family:'맑은 고딕','Malgun Gothic',sans-serif;font-size:10.5pt;color:#111;line-height:1.75;}h1{text-align:center;font-size:16pt;letter-spacing:0.25em;border-bottom:2px solid #111;padding-bottom:8pt;margin:0 0 12pt;}table.meta{width:100%;border-collapse:collapse;margin-bottom:10pt;}table.meta td{padding:3pt 4pt;vertical-align:top;}table.meta tr.title-row td{border-bottom:1.5px solid #111;padding-bottom:6pt;font-weight:bold;font-size:11pt;}</style></head><body><h1>${escapeHtml(m.orgName)}</h1><table class="meta"><tr><td style="width:58pt;font-weight:bold;">수신</td><td>${escapeHtml(m.docType)}</td></tr><tr><td style="font-weight:bold;">(경유)</td><td>${escapeHtml(m.via)}</td></tr><tr class="title-row"><td>제목</td><td>${escapeHtml(m.title)}</td></tr></table><div style="white-space:pre-wrap;">${escapeHtml(m.bodyText)}</div>${tableHtml}${attachHtml}</body></html>`;
    const fileName = `${safeFileName(m.title || "기안문")}.doc`;
    downloadFile(fileName, "\uFEFF" + docHtml, "application/msword;charset=utf-8");
    window.showToast(`'${fileName}' 파일이 다운로드되었습니다. 한글(HWP)·워드에서 바로 열 수 있습니다.`);
  };

  function initPurifiedDictModule() {
    document.getElementById("dictCategoryFilter").addEventListener("change", renderPurifiedDict);
    document.getElementById("dictSearchInput").addEventListener("input", renderPurifiedDict);
    renderPurifiedDict();
  }

  function renderPurifiedDict() {
    const cat = document.getElementById("dictCategoryFilter").value;
    const q = document.getElementById("dictSearchInput").value.trim().toLowerCase();
    const filtered = window.EDU_DATA.purifiedTerms.filter((item) => {
      const matchCat = cat === "ALL" || item.category.includes(cat);
      const matchQ = !q || item.wrong.toLowerCase().includes(q) || item.right.toLowerCase().includes(q) || item.reason.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
    document.getElementById("dictTableBody").innerHTML = filtered
      .map((item) => `<tr><td><span class="badge badge-gray">${escapeHtml(item.category)}</span></td><td><span class="lint-wrong">${escapeHtml(item.wrong)}</span></td><td><span class="lint-right">${escapeHtml(item.right)}</span></td><td>${escapeHtml(item.reason)}</td></tr>`)
      .join("");
    applyMobileCollapse(document.getElementById("dictTableBody"), Boolean(q) || cat !== "ALL");
  }

  // ==========================================
  // Sub 2-4 (v3.7): 공문서 결재선·협조자·공개구분 3초 판별 & 개인정보 수집·이용 고지문 생성기
  // ==========================================
  let lastDocAssistText = "";

  const PRIVACY_PRESETS = {
    fieldtrip: {
      purpose: "현장체험학습(또는 수련활동) 참가 신청, 안전 관리, 여행자보험 가입 및 비상 연락",
      items: { student: true, parent: true, health: true, photo: false, bank: false },
      retentionIdx: 0
    },
    afterschool: {
      purpose: "방과후학교·늘봄·동아리 수강 신청 접수, 반 편성, 출결 관리 및 학부모 안내",
      items: { student: true, parent: true, health: false, photo: false, bank: false },
      retentionIdx: 1
    },
    survey: {
      purpose: "학부모 상담 일정 조율 및 학교 교육활동 의견 수렴·회신",
      items: { student: true, parent: true, health: false, photo: false, bank: false },
      retentionIdx: 0
    },
    photo: {
      purpose: "학교 교육활동 기록 보존 및 학교 누리집·소식지·홍보물 게시",
      items: { student: true, parent: false, health: false, photo: true, bank: false },
      retentionIdx: 2
    },
    refund: {
      purpose: "교육활동비 환불·스쿨뱅킹 출금·강사료 등 학교회계 이체 처리",
      items: { student: true, parent: true, health: false, photo: false, bank: true },
      retentionIdx: 3
    }
  };

  function initDocAssistModule() {
    ["assistLevelSelect", "assistBudgetCheck", "assistPiiCheck", "assistSensitiveCheck", "assistSafetyCheck"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", evaluateDocAssist);
    });
    evaluateDocAssist();

    const presetEl = document.getElementById("privacyPresetSelect");
    if (presetEl) {
      presetEl.addEventListener("change", () => {
        applyPrivacyPreset(presetEl.value);
        generatePrivacyNotice();
      });
      applyPrivacyPreset(presetEl.value);
    }
    ["privacyRetentionSelect", "privItemStudent", "privItemParent", "privItemHealth", "privItemPhoto", "privItemBank"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", generatePrivacyNotice);
    });
    generatePrivacyNotice();
  }

  function evaluateDocAssist() {
    const box = document.getElementById("docAssistResultBox");
    if (!box) return;
    const level = document.getElementById("assistLevelSelect")?.value || "plan";
    const hasBudget = Boolean(document.getElementById("assistBudgetCheck")?.checked);
    const hasPii = Boolean(document.getElementById("assistPiiCheck")?.checked);
    const hasSensitive = Boolean(document.getElementById("assistSensitiveCheck")?.checked);
    const hasSafety = Boolean(document.getElementById("assistSafetyCheck")?.checked);

    let approvalLine = "기안자 → 담당 부장 → 교감 → 학교장 (최종 결재)";
    let approvalNote = "학교 위임전결규정 확인 필요 (예산 수반·행사 계획은 통상 학교장 결재)";
    if (level === "routine" && !hasBudget && !hasSensitive) {
      approvalLine = "기안자 → 담당 부장 → 교감 (위임전결 범위 내 전결 가능)";
      approvalNote = "예산 수반이 없는 단순·반복 내부 업무는 학교 위임전결규정에 따라 교감 전결이 가능합니다.";
    } else if (level === "external" || level === "policy" || hasSensitive) {
      approvalLine = "기안자 → 담당 부장 → 교감 → 학교장 (학교장 필수 결재)";
      approvalNote = "대외 발송 공문, 규정·예산 심의, 민감 사안은 반드시 학교장 최종 결재를 받아야 합니다.";
    }

    const cooperators = [];
    if (hasBudget) cooperators.push("행정실장 (또는 회계·계약 담당자) — 예산 집행·품의 사전 협조 필수");
    if (hasSafety) cooperators.push("안전부장 · 보건교사 (차량·시설·급식·응급 연계 시 해당 담당)");
    if (cooperators.length === 0) cooperators.push("해당 없음 (타 부서·학년 협업 사항이 있을 때만 관련 부장 협조 추가)");

    let disclosureBadge = "badge-green";
    let disclosureCallout = "callout-success";
    let disclosureTitle = "공개 (원문 공개 원칙)";
    let disclosureNote = "개인정보나 비공개 사유가 없으므로 정보공개법상 '공개'로 설정합니다.";

    if (hasSensitive) {
      disclosureBadge = "badge-red";
      disclosureCallout = "callout-danger";
      disclosureTitle = hasPii ? "비공개 (5호·6호: 시험·인사·민원 + 개인정보)" : "비공개 (제9조 제1항 제5호: 시험·평가·인사·감사·민원)";
      disclosureNote = "결재 완료 후 문서함 열람제한(결재권자·관련자 지정)을 함께 설정해 외부 유출을 차단하세요.";
    } else if (hasPii) {
      disclosureBadge = "badge-amber";
      disclosureCallout = "callout-warn";
      disclosureTitle = "부분공개 (비공개 6호: 성명·연락처·계좌 등 개인정보)";
      disclosureNote = "본문은 공개 가능하더라도 학생·학부모 개인정보가 담긴 붙임(명단·동의서 등)이 있다면 '부분공개(6호)'로 설정하고 본문에는 개인식별정보를 쓰지 마세요.";
    }

    lastDocAssistText = `[공문서 결재선·공개구분 판별 메모]\n• 추천 결재선: ${approvalLine}\n• 필수 협조자: ${cooperators.join(" / ")}\n• 정보공개 구분: ${disclosureTitle}\n• 실무 유의: ${disclosureNote}`;

    box.innerHTML = `
      <div class="callout ${disclosureCallout}">
        <div class="row-between mb-1">
          <span class="fw-700 text-sm">정보공개 구분</span>
          <span class="badge ${disclosureBadge}">${escapeHtml(disclosureTitle)}</span>
        </div>
        <div class="text-xs text-secondary">${escapeHtml(disclosureNote)}</div>
      </div>
      <div class="surface-box">
        <div class="text-xs fw-700 text-brand" style="margin-bottom:0.25rem;">추천 결재선 (학교 위임전결규정 기준 확인)</div>
        <div class="fw-700 text-sm mb-1">${escapeHtml(approvalLine)}</div>
        <div class="text-xs text-secondary">${escapeHtml(approvalNote)}</div>
      </div>
      <div class="surface-box">
        <div class="text-xs fw-700 text-brand" style="margin-bottom:0.25rem;">필수 협조자 체크</div>
        <ul class="text-xs text-secondary" style="padding-left:1.1rem;">${cooperators.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
      </div>
    `;
  }

  window.copyDocAssistSummary = function () {
    if (!lastDocAssistText) evaluateDocAssist();
    window.copyText(lastDocAssistText, "결재선·협조자·공개구분 판별 메모가 복사되었습니다.");
  };

  function applyPrivacyPreset(key) {
    const p = PRIVACY_PRESETS[key] || PRIVACY_PRESETS.fieldtrip;
    const setChk = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(v);
    };
    setChk("privItemStudent", p.items.student);
    setChk("privItemParent", p.items.parent);
    setChk("privItemHealth", p.items.health);
    setChk("privItemPhoto", p.items.photo);
    setChk("privItemBank", p.items.bank);
    const ret = document.getElementById("privacyRetentionSelect");
    if (ret && ret.options[p.retentionIdx]) ret.selectedIndex = p.retentionIdx;
  }

  function generatePrivacyNotice() {
    const out = document.getElementById("privacyNoticeOutput");
    if (!out) return;
    const key = document.getElementById("privacyPresetSelect")?.value || "fieldtrip";
    const preset = PRIVACY_PRESETS[key] || PRIVACY_PRESETS.fieldtrip;
    const retention = document.getElementById("privacyRetentionSelect")?.value || "해당 교육활동 종료 후 즉시 파기 (최대 당해 학년도 말까지)";

    const normalItems = [];
    if (document.getElementById("privItemStudent")?.checked) normalItems.push("학생 인적사항(학년, 반, 번호, 성명)");
    if (document.getElementById("privItemParent")?.checked) normalItems.push("보호자 성명 및 비상연락처(휴대전화번호)");
    if (document.getElementById("privItemBank")?.checked) normalItems.push("계좌정보(은행명, 계좌번호, 예금주명)");
    const hasHealth = Boolean(document.getElementById("privItemHealth")?.checked);
    const hasPhoto = Boolean(document.getElementById("privItemPhoto")?.checked);

    const itemSummary = normalItems.length ? normalItems.join(", ") : "학생 성명(최소 수집 항목)";
    const extraConsentLines = [];
    if (hasHealth) extraConsentLines.push("※ [민감정보 별도 동의] 학생 건강·알레르기·복용약 등 안전 관리 정보 수집·이용에 동의합니다. (□ 동의  □ 미동의)");
    if (hasPhoto) extraConsentLines.push("※ [초상권·게시 별도 동의] 교육활동 사진·영상의 학교 누리집·소식지 게시에 동의합니다. (□ 동의  □ 미동의)");

    const text = `[개인정보 수집·이용 동의 안내]
「개인정보 보호법」 제15조 및 제22조에 따라 아래와 같이 개인정보를 수집·이용하고자 합니다.

1. 수집·이용 목적: ${preset.purpose}
2. 수집 항목: ${itemSummary}${hasHealth ? " / [민감정보] 건강·알레르기·특이사항" : ""}${hasPhoto ? " / [선택] 활동 사진·영상" : ""}
3. 보유 및 이용 기간: ${retention}
4. 동의 거부 권리 및 불이익 안내: 귀하는 개인정보 수집·이용에 동의를 거부할 권리가 있습니다. 다만, 필수 항목 동의를 거부하실 경우 해당 교육활동 신청·참여 및 안내에 제한이 있을 수 있습니다.

□ 위 개인정보 수집·이용에 동의합니다.    □ 동의하지 않습니다.${extraConsentLines.length ? "\n" + extraConsentLines.join("\n") : ""}`;

    out.value = text;
  }

  window.copyPrivacyNotice = function () {
    const out = document.getElementById("privacyNoticeOutput");
    if (!out) return;
    window.copyText(out.value, "개인정보 수집·이용 법정 고지문이 복사되었습니다.");
  };

  window.addPrivacyToBuilder = function () {
    const attEl = document.getElementById("bAttachments");
    if (!attEl) return;
    const line = "개인정보 수집·이용 동의서 1부.";
    const cur = attEl.value.trim();
    if (!cur.includes("개인정보 수집·이용 동의서")) {
      attEl.value = cur ? `${cur}\n${line}` : line;
    }
    clearBuilderPreviewWithUndo(["attach", "body"]);
    captureBuilderDraft();
    renderBuilderPreview();
    window.switchMainTab("tab-doc", "doc-sub-builder");
    window.showToast("기안문 빌더 붙임 목록에 '개인정보 수집·이용 동의서 1부.'를 추가했습니다.");
  };
