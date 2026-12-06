"use strict";

/** Dropcode: stores a short-lived payload behind a numeric code, in this browser only. */
(function startDropcode(i18n) {
  const CONFIG = Object.freeze({
    codeLength: 4,
    ttlMs: 15 * 60 * 1000,
    storagePrefix: "dropcode:msg:",
    themeKey: "dropcode:theme",
    maxCodeAttempts: 200,
    revealMs: 550,
    burnAfterRead: true,
  });

  const LINK_PATTERN = /^https?:\/\/\S+$/i;

  /** Reports a failure with its context; no error path stays silent. */
  function logError(context, error) {
    console.error(`[dropcode] ${context}`, error);
  }

  function storageKey(code) {
    return `${CONFIG.storagePrefix}${code}`;
  }

  function storedCodes() {
    const codes = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && key.startsWith(CONFIG.storagePrefix)) {
        codes.push(key.slice(CONFIG.storagePrefix.length));
      }
    }
    return codes;
  }

  function readEntry(code) {
    const raw = localStorage.getItem(storageKey(code));
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (typeof entry.body !== "string" || typeof entry.expiresAt !== "number") {
      throw new TypeError(`malformed entry for code ${code}`);
    }
    return entry;
  }

  /** Removes every stored payload past its TTL or impossible to parse. */
  function purgeExpired() {
    const now = Date.now();
    storedCodes().forEach((code) => {
      try {
        const entry = readEntry(code);
        if (!entry || entry.expiresAt <= now)
          localStorage.removeItem(storageKey(code));
      } catch (error) {
        logError(`purging code ${code} after a read failure`, error);
        localStorage.removeItem(storageKey(code));
      }
    });
  }

  function randomCode() {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return String(buffer[0] % 10 ** CONFIG.codeLength).padStart(
      CONFIG.codeLength,
      "0",
    );
  }

  /** Returns a code no live payload holds, or null when the pool is exhausted. */
  function freeCode() {
    const taken = new Set(storedCodes());
    for (let attempt = 0; attempt < CONFIG.maxCodeAttempts; attempt += 1) {
      const candidate = randomCode();
      if (!taken.has(candidate)) return candidate;
    }
    return null;
  }

  /** Stores a payload for CONFIG.ttlMs and returns its code and expiry. */
  function storeMessage(body) {
    purgeExpired();
    const code = freeCode();
    if (!code) throw new RangeError("code pool exhausted");
    const expiresAt = Date.now() + CONFIG.ttlMs;
    localStorage.setItem(storageKey(code), JSON.stringify({ body, expiresAt }));
    return { code, expiresAt };
  }

  /** Returns a code's payload, consuming it when burnAfterRead is on. */
  function consumeMessage(code) {
    purgeExpired();
    const entry = readEntry(code);
    if (!entry) return null;
    if (CONFIG.burnAfterRead) localStorage.removeItem(storageKey(code));
    return entry.body;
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
  };

  let countdownTimer = null;
  let countdownExpiresAt = null;

  /** Shows a translated hint; the key stays on the node so it survives a language switch. */
  function setHint(node, key, isError) {
    if (!key) {
      delete node.dataset.i18n;
      node.textContent = "";
    } else {
      node.dataset.i18n = key;
      node.textContent = i18n.t(key);
    }
    node.classList.toggle("is-error", Boolean(isError));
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
      setHint(hintNode, "msg_copied", false);
    } catch (error) {
      logError("writing to the clipboard failed", error);
      setHint(hintNode, "msg_copy_failed", true);
    }
  }

  function stopCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    countdownTimer = null;
  }

  function renderCountdown() {
    if (countdownExpiresAt === null) return;
    const remaining = countdownExpiresAt - Date.now();
    const ratio = Math.max(0, Math.min(1, remaining / CONFIG.ttlMs));
    dom.timerValue.textContent = formatRemaining(remaining);
    dom.timerFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    if (remaining > 0) return;
    stopCountdown();
    purgeExpired();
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

  function handleDrop(event) {
    event.preventDefault();
    const body = dom.dropInput.value.trim();
    if (!body) {
      setHint(dom.dropHint, "msg_empty", true);
      return;
    }
    try {
      const { code, expiresAt } = storeMessage(body);
      renderCode(code);
      dom.dropForm.hidden = true;
      dom.dropResult.hidden = false;
      startCountdown(expiresAt);
      setHint(dom.dropHint, "msg_dropped", false);
    } catch (error) {
      logError("storing a payload failed", error);
      const key =
        error instanceof RangeError ? "msg_pool_full" : "msg_store_failed";
      setHint(dom.dropHint, key, true);
    }
  }

  function resetDrop() {
    stopCountdown();
    countdownExpiresAt = null;
    dom.dropInput.value = "";
    dom.dropResult.hidden = true;
    dom.dropForm.hidden = false;
    setHint(dom.dropHint, "", false);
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

  function handlePick(event) {
    event.preventDefault();
    const code = enteredCode();
    if (code.length !== CONFIG.codeLength) {
      setHint(dom.pickHint, "msg_code_incomplete", true);
      return;
    }
    try {
      const body = consumeMessage(code);
      if (body === null) {
        dom.pickResult.hidden = true;
        setHint(dom.pickHint, "msg_not_found", true);
        return;
      }
      showMessage(body);
      clearCells();
      setHint(dom.pickHint, "", false);
    } catch (error) {
      logError(`reading code ${code} failed`, error);
      localStorage.removeItem(storageKey(code));
      setHint(dom.pickHint, "msg_unreadable", true);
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
    purgeExpired();
    bindCells();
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
    window.addEventListener("pagehide", stopCountdown);
  }

  init();
})(window.DropcodeI18n);
