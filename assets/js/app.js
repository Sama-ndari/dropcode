"use strict";

/** Dropcode: stores a short-lived payload behind a numeric code, in this browser only. */
(function startDropcode(i18n, transport, config) {
  const CONFIG = Object.freeze({
    codeLength: config.codeLength,
    waitMs: config.waitMs,
    themeKey: "dropcode:theme",
    urgentMs: 60000,
    revealMs: 550,
  });

  const LINK_PATTERN = /^https?:\/\/\S+$/i;

  /** Reports a failure with its context; no error path stays silent. */
  function logError(context, error) {
    console.error(`[dropcode] ${context}`, error);
  }

  function formatRemaining(ms) {
    if (ms <= 0) return i18n.t("label_expired");
    const totalSeconds = Math.ceil(ms / 1000);
    return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
  }

  const dom = {
    themeButton: document.getElementById("btn-theme"),
    langButton: document.getElementById("btn-lang"),
    dropForm: document.getElementById("drop-form"),
    dropInput: document.getElementById("drop-input"),
    dropResult: document.getElementById("drop-result"),
    dropCode: document.getElementById("drop-code"),
    dropHint: document.getElementById("drop-hint"),
    dropReset: document.getElementById("btn-drop-reset"),
    copyCodeButton: document.getElementById("btn-copy-code"),
    timerFill: document.getElementById("timer-fill"),
    timerValue: document.getElementById("timer-value"),
    pickForm: document.getElementById("pick-form"),
    pickResult: document.getElementById("pick-result"),
    pickBody: document.getElementById("pick-body"),
    pickHint: document.getElementById("pick-hint"),
    copyMessageButton: document.getElementById("btn-copy-message"),
    openLink: document.getElementById("btn-open-link"),
    cells: Array.from(document.querySelectorAll(".code-cell")),
    dropStatusText: document.getElementById("drop-status-text"),
    dropTimer: document.getElementById("drop-timer"),
    tabs: Array.from(document.querySelectorAll(".tab")),
    panels: {
      send: document.getElementById("panel-send"),
      read: document.getElementById("panel-read"),
    },
    tabFlag: document.getElementById("tab-send-flag"),
  };

  let countdownTimer = null;
  let countdownExpiresAt = null;
  let cancelSession = null;

  /** Shows a translated hint; the key stays on the node so it survives a language switch. */
  /** Shows one side of the handover and marks the matching tab as selected. */
  function showView(view) {
    dom.tabs.forEach((tab) => {
      const selected = tab.dataset.view === view;
      tab.classList.toggle("is-active", selected);
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    Object.entries(dom.panels).forEach(([name, panel]) => {
      panel.hidden = name !== view;
    });
  }

  function focusTab(offset) {
    const current = dom.tabs.findIndex((tab) =>
      tab.classList.contains("is-active"),
    );
    const next =
      dom.tabs[(current + offset + dom.tabs.length) % dom.tabs.length];
    showView(next.dataset.view);
    next.focus();
  }

  /**
   * Shows a translated hint in one of three tones: "", "error" or "working".
   * The key stays on the node, so a language switch re-renders it in place.
   */
  function setHint(node, key, tone = "") {
    if (!key) {
      delete node.dataset.i18n;
      node.textContent = "";
    } else {
      node.dataset.i18n = key;
      node.textContent = i18n.t(key);
    }
    node.classList.toggle("is-error", tone === "error");
    node.classList.toggle("is-working", tone === "working");
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    dom.themeButton.setAttribute("aria-pressed", String(theme === "dark"));
  }

  function initTheme() {
    let stored = null;
    try {
      stored = localStorage.getItem(CONFIG.themeKey);
    } catch (error) {
      logError("reading the theme preference failed", error);
    }
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    applyTheme(stored ?? (prefersDark ? "dark" : "light"));
  }

  function persistTheme(theme) {
    try {
      localStorage.setItem(CONFIG.themeKey, theme);
    } catch (error) {
      logError("saving the theme preference failed", error);
    }
  }

  /** Grows the new theme out of the toggle, as a circle reaching the far corner. */
  function revealFromToggle() {
    const box = dom.themeButton.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${radius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: CONFIG.revealMs,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        pseudoElement: "::view-transition-new(root)",
      },
    );
  }

  /**
   * Switches between light and dark and remembers the choice. The swap runs
   * inside a View Transition revealed as a circle growing out of the toggle.
   * Browsers without `startViewTransition`, and anyone who asked for reduced
   * motion, get the instant swap instead.
   */
  function toggleTheme() {
    const next =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    const swap = () => {
      applyTheme(next);
      persistTheme(next);
    };

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!document.startViewTransition || reduceMotion) {
      swap();
      return;
    }

    document
      .startViewTransition(swap)
      .ready.then(revealFromToggle)
      .catch((error) => {
        logError("the theme view transition was skipped", error);
      });
  }

  function toggleLanguage() {
    const next = i18n.getLanguage() === "fr" ? "en" : "fr";
    i18n.setLanguage(next);
  }

  async function copyText(text, hintNode) {
    try {
      await navigator.clipboard.writeText(text);
      setHint(hintNode, "msg_copied");
    } catch (error) {
      logError("writing to the clipboard failed", error);
      setHint(hintNode, "msg_copy_failed", "error");
    }
  }

  function stopCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null;
  }

  function renderCountdown() {
    if (countdownExpiresAt === null) return;
    const remaining = countdownExpiresAt - Date.now();
    const ratio = Math.max(0, Math.min(1, remaining / CONFIG.waitMs));
    dom.timerValue.textContent = formatRemaining(remaining);
    dom.timerFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    dom.dropTimer.classList.toggle("is-urgent", remaining <= CONFIG.urgentMs);
    if (remaining <= 0) stopCountdown();
  }

  function startCountdown(expiresAt) {
    stopCountdown();
    countdownExpiresAt = expiresAt;
    renderCountdown();
    countdownTimer = setInterval(renderCountdown, 1000);
  }

  function renderCode(code) {
    dom.dropCode.replaceChildren(
      ...Array.from(code, (digit) => {
        const cell = document.createElement("span");
        cell.className = "code-digit";
        cell.textContent = digit;
        return cell;
      }),
    );
  }

  function setBusy(form, isBusy) {
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = isBusy;
    form.classList.toggle("is-busy", isBusy);
  }

  function endSession() {
    if (cancelSession) cancelSession();
    cancelSession = null;
  }

  /** Moves the send card into one state and keeps the tab flag in step. */
  function setSessionState(state, statusKey) {
    dom.dropResult.dataset.state = state;
    setHint(dom.dropStatusText, statusKey);
    dom.tabFlag.hidden = false;
    dom.tabFlag.dataset.state = state;
  }

  function closeSession(statusKey, isError) {
    stopCountdown();
    cancelSession = null;
    setSessionState(isError ? "failed" : "delivered", statusKey);
  }

  async function handleDrop(event) {
    event.preventDefault();
    const body = dom.dropInput.value.trim();
    if (!body) {
      setHint(dom.dropHint, "msg_empty", "error");
      return;
    }
    setBusy(dom.dropForm, true);
    setHint(dom.dropHint, "msg_opening", "working");
    try {
      const session = await transport.offer(body, {
        onDelivered: () => closeSession("msg_delivered", false),
        onExpired: () => closeSession("msg_code_expired", true),
        onFailure: (error) =>
          closeSession(error.messageKey ?? "msg_handoff_failed", true),
      });
      cancelSession = session.cancel;
      renderCode(session.code);
      dom.dropForm.hidden = true;
      dom.dropResult.hidden = false;
      setSessionState("waiting", "msg_waiting_peer");
      startCountdown(Date.now() + CONFIG.waitMs);
      setHint(dom.dropHint, "");
    } catch (error) {
      logError("opening a handover failed", error);
      setHint(
        dom.dropHint,
        error.messageKey ?? "msg_relay_unreachable",
        "error",
      );
    } finally {
      setBusy(dom.dropForm, false);
    }
  }

  function resetDrop() {
    endSession();
    stopCountdown();
    countdownExpiresAt = null;
    dom.dropInput.value = "";
    dom.dropResult.hidden = true;
    delete dom.dropResult.dataset.state;
    dom.tabFlag.hidden = true;
    delete dom.tabFlag.dataset.state;
    dom.dropForm.hidden = false;
    setHint(dom.dropHint, "");
    setHint(dom.dropStatusText, "");
    dom.dropInput.focus();
  }

  function enteredCode() {
    return dom.cells.map((cell) => cell.value.trim()).join("");
  }

  function clearCells() {
    dom.cells.forEach((cell) => {
      cell.value = "";
    });
    dom.cells[0].focus();
  }

  function fillCells(digits) {
    dom.cells.forEach((cell, index) => {
      cell.value = digits[index] ?? "";
    });
    const target =
      dom.cells.find((cell) => !cell.value) ?? dom.cells[dom.cells.length - 1];
    target.focus();
  }

  function handleCellInput(cell, index) {
    const digits = cell.value.replace(/\D/g, "");
    if (digits.length > 1) {
      fillCells(digits.slice(0, CONFIG.codeLength));
      return;
    }
    cell.value = digits;
    if (digits && index < dom.cells.length - 1) dom.cells[index + 1].focus();
  }

  function handleCellKeydown(event, index) {
    const { key, currentTarget } = event;
    if (key === "Backspace" && !currentTarget.value && index > 0) {
      dom.cells[index - 1].focus();
      return;
    }
    if (key === "ArrowLeft" && index > 0) dom.cells[index - 1].focus();
    if (key === "ArrowRight" && index < dom.cells.length - 1)
      dom.cells[index + 1].focus();
  }

  function handleCellPaste(event) {
    const pasted = (event.clipboardData?.getData("text") ?? "").replace(
      /\D/g,
      "",
    );
    if (!pasted) return;
    event.preventDefault();
    fillCells(pasted.slice(0, CONFIG.codeLength));
  }

  function showMessage(body) {
    dom.pickBody.textContent = body;
    dom.pickResult.hidden = false;
    const isLink = LINK_PATTERN.test(body);
    dom.openLink.hidden = !isLink;
    if (isLink) dom.openLink.href = body;
  }

  async function handlePick(event) {
    event.preventDefault();
    const code = enteredCode();
    if (code.length !== CONFIG.codeLength) {
      setHint(dom.pickHint, "msg_code_incomplete", "error");
      return;
    }
    setBusy(dom.pickForm, true);
    setHint(dom.pickHint, "msg_connecting", "working");
    try {
      const body = await transport.claim(code);
      showMessage(body);
      clearCells();
      setHint(dom.pickHint, "");
    } catch (error) {
      logError(`claiming code ${code} failed`, error);
      dom.pickResult.hidden = true;
      setHint(dom.pickHint, error.messageKey ?? "msg_nobody_waiting", "error");
    } finally {
      setBusy(dom.pickForm, false);
    }
  }

  function bindCells() {
    dom.cells.forEach((cell, index) => {
      cell.addEventListener("input", () => handleCellInput(cell, index));
      cell.addEventListener("keydown", (event) =>
        handleCellKeydown(event, index),
      );
      cell.addEventListener("focus", () => cell.select());
      cell.addEventListener("paste", handleCellPaste);
    });
  }

  function init() {
    i18n.init();
    i18n.onChange(renderCountdown);
    initTheme();
    bindCells();
    dom.tabs.forEach((tab) => {
      tab.addEventListener("click", () => showView(tab.dataset.view));
      tab.addEventListener("keydown", (event) => {
        if (event.key === "ArrowRight") focusTab(1);
        if (event.key === "ArrowLeft") focusTab(-1);
      });
    });
    dom.themeButton.addEventListener("click", toggleTheme);
    dom.langButton.addEventListener("click", toggleLanguage);
    dom.dropForm.addEventListener("submit", handleDrop);
    dom.dropReset.addEventListener("click", resetDrop);
    dom.copyCodeButton.addEventListener("click", () =>
      copyText(dom.dropCode.textContent, dom.dropHint),
    );
    dom.pickForm.addEventListener("submit", handlePick);
    dom.copyMessageButton.addEventListener("click", () =>
      copyText(dom.pickBody.textContent, dom.pickHint),
    );
    window.addEventListener("pagehide", () => {
      stopCountdown();
      endSession();
    });
  }

  init();
})(window.DropcodeI18n, window.DropcodeTransport, window.DropcodeConfig);
