

(function () {
  "use strict";

  const Storage = window.BuddyStorage;

  /* ------------------------------------------------------------------------
     Shared Utilities
     ------------------------------------------------------------------------ */
  function showBanner(el, message, type) {
    if (!el) return;
    el.textContent = message;
    el.classList.remove("feedback-banner--success", "feedback-banner--error");
    if (type === "success") {
      el.classList.add("feedback-banner--success");
    } else if (type === "error") {
      el.classList.add("feedback-banner--error");
    }
    el.hidden = false;
  }

  function hideBanner(el) {
    if (!el) return;
    el.hidden = true;
    el.textContent = "";
  }

  function formatMinutesValue(totalMinutes) {
    return Math.round((Number(totalMinutes) || 0) * 100) / 100;
  }

  function formatDurationLabel(totalMinutes, explicitSeconds) {
    const hasSecs = explicitSeconds !== undefined && explicitSeconds !== null && Number.isFinite(Number(explicitSeconds));
    const exactMins = Math.max(0, Number(totalMinutes) || 0);
    const totalSecs = hasSecs
      ? Math.max(0, Math.round(Number(explicitSeconds)))
      : Math.max(0, Math.round(exactMins * 60));

    if (totalSecs === 0 && exactMins === 0) {
      return "0 mins";
    }
    if (totalSecs > 0 && totalSecs < 60) {
      return `${totalSecs} sec${totalSecs === 1 ? "" : "s"}`;
    }
    if (totalSecs < 3600) {
      const mins = Math.floor(totalSecs / 60);
      const secs = totalSecs % 60;
      if (secs === 0) {
        return `${mins} min${mins === 1 ? "" : "s"}`;
      }
      return `${mins} min${mins === 1 ? "" : "s"} ${secs} sec${secs === 1 ? "" : "s"}`;
    }
    const hrs = Math.floor(totalSecs / 3600);
    const remMins = Math.floor((totalSecs % 3600) / 60);
    const remSecs = totalSecs % 60;
    let out = `${hrs} hr${hrs === 1 ? "" : "s"}`;
    if (remMins > 0) {
      out += ` ${remMins} min${remMins === 1 ? "" : "s"}`;
    }
    if (remSecs > 0) {
      out += ` ${remSecs}s`;
    }
    return out;
  }

  function formatCompactDuration(totalMinutes, explicitSeconds) {
    const hasSecs = explicitSeconds !== undefined && explicitSeconds !== null && Number.isFinite(Number(explicitSeconds));
    const totalSecs = hasSecs
      ? Math.max(0, Math.round(Number(explicitSeconds)))
      : Math.max(0, Math.round((Number(totalMinutes) || 0) * 60));
    if (totalSecs > 0 && totalSecs < 60) {
      return `${totalSecs}s`;
    }
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return secs > 0 && mins < 60 ? `${mins}m ${secs}s` : `${formatMinutesValue(totalMinutes)}m`;
  }

  function formatHoursDecimal(minutes) {
    return Math.round(((Number(minutes) || 0) / 60) * 10) / 10;
  }

  function getTimeBasedGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 17) return "Good Afternoon";
    return "Good Evening";
  }

  /**
   * Synchronizes every subject dropdown and subject tag list from BuddyStorage.getSubjects(),
   * while keeping historical subject options accessible in Study History filters.
   */
  function populateSubjectControls() {
    const activeSubjects = Storage.getSubjects();
    const sessions = Storage.getSessions();
    const allWithHistory = activeSubjects.slice();
    sessions.forEach((sess) => {
      if (sess.subject && !allWithHistory.includes(sess.subject)) {
        allWithHistory.push(sess.subject);
      }
    });

    document.querySelectorAll("[data-subject-select='true']").forEach((sel) => {
      const prevVal = sel.value;
      const hasPlaceholder = sel.getAttribute("data-subject-placeholder") === "true";
      sel.innerHTML = "";
      if (hasPlaceholder) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Choose a subject...";
        opt.disabled = true;
        opt.selected = true;
        sel.appendChild(opt);
      }
      const list = sel.id === "editSubjectSelect" ? allWithHistory : activeSubjects;
      list.forEach((subj) => {
        const opt = document.createElement("option");
        opt.value = subj;
        opt.textContent = subj;
        sel.appendChild(opt);
      });
      if (prevVal && list.includes(prevVal)) {
        sel.value = prevVal;
      } else if (!hasPlaceholder && list.length > 0 && !sel.value) {
        sel.value = list[0];
      }
    });

    document.querySelectorAll("[data-subject-filter='true']").forEach((sel) => {
      const prevVal = sel.value || "all";
      sel.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "all";
      allOpt.textContent = "All Subjects";
      sel.appendChild(allOpt);

      allWithHistory.forEach((subj) => {
        const opt = document.createElement("option");
        opt.value = subj;
        opt.textContent = activeSubjects.includes(subj) ? subj : `${subj} (Removed)`;
        sel.appendChild(opt);
      });
      if (prevVal === "all" || allWithHistory.includes(prevVal)) {
        sel.value = prevVal;
      } else {
        sel.value = "all";
      }
    });

    const tagsEl = document.getElementById("availableSubjectsTags");
    if (tagsEl) {
      tagsEl.innerHTML = "";
      activeSubjects.forEach((subj) => {
        const span = document.createElement("span");
        span.className = "subject-tag";
        span.textContent = subj;
        tagsEl.appendChild(span);
      });
    }
  }

  /**
   * Binds a 1–5 segmented confidence button group to a hidden input.
   */
  function bindConfidenceGroup(attrName, hiddenInputEl, onSelect) {
    const buttons = document.querySelectorAll(`[${attrName}]`);

    function setValue(val) {
      const normalized = Storage.isValidConfidence(val) ? String(Number(val)) : "";
      if (hiddenInputEl) {
        hiddenInputEl.value = normalized;
      }
      buttons.forEach((btn) => {
        const isMatch = normalized !== "" && btn.getAttribute(attrName) === normalized;
        btn.classList.toggle("is-selected", isMatch);
        btn.setAttribute("aria-checked", String(isMatch));
      });
    }

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const score = btn.getAttribute(attrName);
        setValue(score);
        if (typeof onSelect === "function") {
          onSelect(Number(score));
        }
      });
    });

    return {
      setValue: setValue,
      getValue: () => (hiddenInputEl ? hiddenInputEl.value : "")
    };
  }

  function createConfidenceDots(score) {
    const wrap = document.createElement("span");
    wrap.className = "confidence-dots";
    wrap.setAttribute("aria-hidden", "true");
    for (let i = 1; i <= 5; i += 1) {
      const dot = document.createElement("span");
      dot.className = `confidence-dot${i <= score ? " is-filled" : ""}`;
      wrap.appendChild(dot);
    }
    return wrap;
  }

  /* ------------------------------------------------------------------------
     1. Mobile Sidebar Drawer
     ------------------------------------------------------------------------ */
  const sidebar = document.getElementById("appSidebar");
  const backdrop = document.getElementById("sidebarBackdrop");
  const openMenuBtn = document.getElementById("mobileMenuBtn");
  const closeMenuBtn = document.getElementById("sidebarCloseBtn");

  function setSidebarOpen(isOpen) {
    if (!sidebar || !backdrop) return;
    sidebar.classList.toggle("is-open", isOpen);
    backdrop.classList.toggle("is-visible", isOpen);
    if (openMenuBtn) {
      openMenuBtn.setAttribute("aria-expanded", String(isOpen));
    }
    document.body.style.overflow = isOpen ? "hidden" : "";
  }

  if (openMenuBtn) {
    openMenuBtn.addEventListener("click", () => setSidebarOpen(true));
  }
  if (closeMenuBtn) {
    closeMenuBtn.addEventListener("click", () => setSidebarOpen(false));
  }
  if (backdrop) {
    backdrop.addEventListener("click", () => setSidebarOpen(false));
  }

  /* ------------------------------------------------------------------------
     2. Reusable Modal Helpers
     ------------------------------------------------------------------------ */
  let onModalCancelTimerCallback = null;
  let pendingExamConflictCallbacks = null;

  function closeAllModals() {
    const timerModal = document.getElementById("timerConfidenceModal");
    const wasTimerModalOpen = timerModal && !timerModal.hidden;
    pendingExamConflictCallbacks = null;
    document.querySelectorAll(".modal-backdrop").forEach((modal) => {
      modal.hidden = true;
    });
    if (wasTimerModalOpen && typeof onModalCancelTimerCallback === "function") {
      onModalCancelTimerCallback();
    }
  }

  function openModal(modalId) {
    const modal = modalId ? document.getElementById(modalId) : null;
    if (!modal) return;
    closeAllModals();
    modal.hidden = false;
  }

  document.querySelectorAll("[data-open-modal]").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      openModal(trigger.getAttribute("data-open-modal"));
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeAllModals);
  });

  document.querySelectorAll(".modal-backdrop").forEach((modalBackdrop) => {
    modalBackdrop.addEventListener("click", (event) => {
      if (event.target === modalBackdrop) {
        closeAllModals();
      }
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setSidebarOpen(false);
      if (typeof markSmartAlertPopupDismissed === "function") {
        markSmartAlertPopupDismissed();
      }
      closeAllModals();
    }
  });

  /* ------------------------------------------------------------------------
     3. Smart Alerts Toggle Sync, Ad-Style Popup & Alerts Tab Rendering
     ------------------------------------------------------------------------ */
  const alertToggles = document.querySelectorAll("[data-alert-toggle]");
  const masterAlertStatusLabel = document.getElementById("masterAlertStatusLabel");
  const alertsListContainer = document.getElementById("alertsListContainer");
  const alertsEmptyState = document.getElementById("alertsEmptyState");
  const emptyStateTitle = document.getElementById("emptyStateTitle");
  const emptyStateDesc = document.getElementById("emptyStateDesc");
  const toggleEmptyPreviewBtn = document.getElementById("toggleEmptyPreviewBtn");
  const restoreAlertsPreviewBtn = document.getElementById("restoreAlertsPreviewBtn");

  const ALERT_POPUP_DISMISSED_KEY = "buddyStudy_dismissedAlertPopupSig";
  const SUBJECT_GOAL_NOTIFIED_KEY = "buddyStudy_notifiedSubjectGoals";
  let forceEmptyPreview = false;

  function getSavedNotifiedSubjectGoalSet() {
    try {
      const raw = window.sessionStorage.getItem(SUBJECT_GOAL_NOTIFIED_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  function saveNotifiedSubjectGoalSet(setObj) {
    try {
      window.sessionStorage.setItem(SUBJECT_GOAL_NOTIFIED_KEY, JSON.stringify(Array.from(setObj)));
    } catch {
      // Ignore storage restriction
    }
  }

  function hasSavedSubjectGoalNotified(key) {
    return getSavedNotifiedSubjectGoalSet().has(key);
  }

  function markSavedSubjectGoalNotified(key) {
    const s = getSavedNotifiedSubjectGoalSet();
    s.add(key);
    saveNotifiedSubjectGoalSet(s);
  }

  function pruneNotifiedSubjectGoalKeys(items) {
    const todayISO = Storage.getTodayISO();
    const completedKeys = new Set(
      (items || [])
        .filter((it) => it.isCompleted)
        .map((it) => `${todayISO}|${it.subject}|${it.targetMinutes}`)
    );
    const current = getSavedNotifiedSubjectGoalSet();
    let changed = false;
    current.forEach((k) => {
      if (!completedKeys.has(k)) {
        current.delete(k);
        changed = true;
      }
    });
    if (changed) {
      saveNotifiedSubjectGoalSet(current);
    }
  }
  let smartAlertPopupModal = null;
  let smartAlertPopupList = null;
  let smartAlertPopupCount = null;
  let lastPopupSignature = "";

  function buildSmartAlertsData() {
    const stats = Storage.getSummaryStats();
    const sessions = Storage.getSessions();
    const alerts = [];

    // 1. Subject Inactivity & Unstudied Subjects
    const latestBySubject = {};
    sessions.forEach((sess) => {
      if (!latestBySubject[sess.subject] || sess.date > latestBySubject[sess.subject].date) {
        latestBySubject[sess.subject] = sess;
      }
    });

    const todayISO = Storage.getTodayISO();

    Object.keys(latestBySubject).forEach((subject) => {
      const lastSess = latestBySubject[subject];
      const diffDays = Storage.diffCalendarDays(lastSess.date, todayISO);
      if (diffDays !== null && diffDays >= 3) {
        alerts.push({
          level: "important",
          category: "Subject Reminder",
          message: `You haven't studied ${subject} for ${diffDays} days. Time to revise it!`,
          subtext: `Last session logged ${Storage.formatDisplayDate(lastSess.date)} • ${formatDurationLabel(lastSess.durationMinutes)}`,
          ctaText: `Log ${subject} Session`,
          ctaHref: "add-session.html"
        });
      }
    });

    // Handle subjects with no previous study record appropriately
    if (sessions.length === 0) {
      alerts.push({
        level: "info",
        category: "Getting Started",
        message: "No study sessions recorded yet. Log a session to begin tracking subject activity.",
        subtext: "Subject inactivity reminders will appear automatically once sessions are recorded.",
        ctaText: "Add First Session",
        ctaHref: "add-session.html"
      });
    } else {
      const unstudiedSubjects = Storage.getSubjects().filter(
        (subj) => subj !== "Other" && !Object.prototype.hasOwnProperty.call(latestBySubject, subj)
      );
      if (unstudiedSubjects.length > 0) {
        alerts.push({
          level: "info",
          category: "Unstudied Subjects",
          message: `You have no recorded sessions yet for: ${unstudiedSubjects.join(", ")}.`,
          subtext: "Log a study session when you begin revising these subjects.",
          ctaText: "Add Session",
          ctaHref: "add-session.html"
        });
      }
    }

    // Subject-Specific Daily Goal Completion Notifications (deduplicated per subject)
    const subjectDailyStats = Storage.getSubjectDailyStats();
    subjectDailyStats.items.forEach((item) => {
      if (item.isCompleted) {
        alerts.push({
          level: "info",
          category: "Subject Goal Completed",
          message: `You completed today's ${formatMinutesValue(item.targetMinutes)}-minute target for ${item.subject}!`,
          subtext: `${formatDurationLabel(item.completedMinutes)} studied in ${item.subject} today`,
          ctaText: "View My Goals",
          ctaHref: "index.html"
        });
      }
    });

    // 2. Official Rolling 7-Day Weekly Goal Alert (computed from exact remaining minutes)
    if (stats.weeklyRemainingMinutesExact > 0) {
      const remainingLabel = stats.weeklyRemainingHours > 0
        ? `${stats.weeklyRemainingHours} ${stats.weeklyRemainingHours === 1 ? "hour" : "hours"}`
        : `${stats.weeklyRemainingMinutesExact} ${stats.weeklyRemainingMinutesExact === 1 ? "minute" : "minutes"}`;
      alerts.push({
        level: "important",
        category: "Weekly Goal Reminder",
        message: `You're ${remainingLabel} short of this week's target.`,
        subtext: `${stats.weeklyHours} of ${stats.weeklyTargetHours} weekly hours completed (last 7 days)`,
        ctaText: "View My Goals",
        ctaHref: "index.html"
      });
    }

    // 3. Daily Goal Alert
    if (stats.dailyRemainingMinutes > 0) {
      alerts.push({
        level: "info",
        category: "Daily Goal Reminder",
        message: `You have ${stats.dailyRemainingMinutes} ${stats.dailyRemainingMinutes === 1 ? "minute" : "minutes"} left to reach today's goal.`,
        subtext: `${stats.todayMinutes} of ${stats.dailyTargetMinutes} daily minutes logged today`,
        ctaText: "Open Study Timer",
        ctaHref: "index.html"
      });
    }

    const seenAlertKeys = new Set();
    return alerts.filter((item) => {
      const key = `${item.level}|${item.category}|${item.message}`;
      if (seenAlertKeys.has(key)) return false;
      seenAlertKeys.add(key);
      return true;
    });
  }

  function getAlertIconSvg(level, size) {
    const px = size || 22;
    return level === "important"
      ? `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>`
      : `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" /></svg>`;
  }

  function createAlertCardElement(alertItem) {
    const article = document.createElement("article");
    article.className = `alert-card ${alertItem.level === "important" ? "alert-card--important" : "alert-card--info"}`;

    const main = document.createElement("div");
    main.className = "alert-card__main";

    const iconWrap = document.createElement("div");
    iconWrap.className = "alert-card__icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.innerHTML = getAlertIconSvg(alertItem.level, 22);

    const content = document.createElement("div");
    content.className = "alert-card__content";

    const meta = document.createElement("div");
    meta.className = "alert-card__meta";

    const badge = document.createElement("span");
    badge.className = `badge ${alertItem.level === "important" ? "badge--warning" : "badge--gold"}`;
    badge.textContent = alertItem.level === "important" ? "Important" : "Informational";

    const cat = document.createElement("span");
    cat.className = "alert-card__category";
    cat.textContent = alertItem.category;

    meta.append(badge, cat);

    const msg = document.createElement("p");
    msg.className = "alert-card__message";
    msg.textContent = alertItem.message;

    const sub = document.createElement("span");
    sub.className = "alert-card__subtext";
    sub.textContent = alertItem.subtext;

    content.append(meta, msg, sub);
    main.append(iconWrap, content);

    const cta = document.createElement("a");
    cta.href = alertItem.ctaHref;
    cta.className = `btn btn-sm alert-card__action ${alertItem.level === "important" ? "btn-gold" : "btn-outline"}`;
    cta.textContent = alertItem.ctaText;

    article.append(main, cta);
    return article;
  }

  function isGoalsPage() {
    return Boolean(document.getElementById("subjectGoalsSection") || document.getElementById("stopwatchDial"));
  }

  function isAlertsTabPage() {
    return /(?:^|\/)alerts\.html$/i.test(window.location.pathname);
  }

  function getAlertSignature(items) {
    return items.map((item) => `${item.level}|${item.category}|${item.message}`).join("||");
  }

  function getDismissedPopupSignature() {
    try {
      return window.sessionStorage.getItem(ALERT_POPUP_DISMISSED_KEY) || "";
    } catch {
      return "";
    }
  }

  function markSmartAlertPopupDismissed(explicitSig) {
    if (!smartAlertPopupModal || smartAlertPopupModal.hidden) return;
    const sig = explicitSig !== undefined ? explicitSig : lastPopupSignature;
    if (!sig) return;
    try {
      window.sessionStorage.setItem(ALERT_POPUP_DISMISSED_KEY, sig);
    } catch {
      // Ignore storage restriction
    }
  }

  function clearDismissedPopupSignature() {
    try {
      window.sessionStorage.removeItem(ALERT_POPUP_DISMISSED_KEY);
    } catch {
      // Ignore storage restriction
    }
  }

  function createPopupAlertItemElement(alertItem) {
    const row = document.createElement("div");
    row.className = `smart-alert-popup__item ${alertItem.level === "important" ? "smart-alert-popup__item--important" : "smart-alert-popup__item--info"}`;

    const iconWrap = document.createElement("div");
    iconWrap.className = "smart-alert-popup__item-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.innerHTML = getAlertIconSvg(alertItem.level, 18);

    const content = document.createElement("div");
    content.className = "smart-alert-popup__item-content";

    const meta = document.createElement("div");
    meta.className = "smart-alert-popup__item-meta";

    const badge = document.createElement("span");
    badge.className = `badge ${alertItem.level === "important" ? "badge--warning" : "badge--gold"}`;
    badge.textContent = alertItem.level === "important" ? "Important" : "Informational";

    const cat = document.createElement("span");
    cat.className = "smart-alert-popup__item-category";
    cat.textContent = alertItem.category;
    meta.append(badge, cat);

    const msg = document.createElement("div");
    msg.className = "smart-alert-popup__item-msg";
    msg.textContent = alertItem.message;

    const sub = document.createElement("div");
    sub.className = "smart-alert-popup__item-sub";
    sub.textContent = alertItem.subtext;

    content.append(meta, msg, sub);
    row.append(iconWrap, content);
    return row;
  }

  function ensureSmartAlertPopupModal() {
    if (smartAlertPopupModal || !isGoalsPage() || isAlertsTabPage() || !document.body) return;

    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.id = "smartAlertPopupModal";
    backdrop.hidden = true;
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-labelledby", "smartAlertPopupTitle");

    backdrop.innerHTML = `
      <div class="modal smart-alert-popup">
        <div class="smart-alert-popup__banner">
          <div class="smart-alert-popup__brand-row">
            <span class="smart-alert-popup__icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              </svg>
            </span>
            <div>
              <span class="smart-alert-popup__eyebrow">Smart Alerts • Study Reminder</span>
              <h2 class="modal__title smart-alert-popup__title" id="smartAlertPopupTitle">Today's Smart Alerts</h2>
            </div>
          </div>
          <span class="badge badge--gold" id="smartAlertPopupCount">0 Alerts</span>
        </div>
        <p class="smart-alert-popup__intro">Catch up on your study targets and subject revision reminders:</p>
        <div class="smart-alert-popup__list" id="smartAlertPopupList"></div>
        <div class="modal__actions smart-alert-popup__actions">
          <a href="alerts.html" class="btn btn-outline btn-sm" id="smartAlertPopupOpenTabLink">Open Smart Alerts</a>
          <button type="button" class="btn btn-gold" id="smartAlertPopupDoneBtn">Done</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    smartAlertPopupModal = backdrop;
    smartAlertPopupList = document.getElementById("smartAlertPopupList");
    smartAlertPopupCount = document.getElementById("smartAlertPopupCount");

    const doneBtn = document.getElementById("smartAlertPopupDoneBtn");
    const openTabLink = document.getElementById("smartAlertPopupOpenTabLink");

    if (doneBtn) {
      doneBtn.addEventListener("click", () => {
        markSmartAlertPopupDismissed();
        smartAlertPopupModal.hidden = true;
      });
    }
    if (openTabLink) {
      openTabLink.addEventListener("click", () => {
        markSmartAlertPopupDismissed();
      });
    }
  }

  function hasOtherOpenModal() {
    return Array.from(document.querySelectorAll(".modal-backdrop")).some(
      (modal) => modal !== smartAlertPopupModal && !modal.hidden
    );
  }

  function syncSmartAlertPopupData() {
    if (!isGoalsPage()) {
      return { alertsEnabled: Storage.getSettings().smartAlerts, items: [], signature: "" };
    }
    ensureSmartAlertPopupModal();
    const alertsEnabled = Storage.getSettings().smartAlerts;
    const items = alertsEnabled ? buildSmartAlertsData() : [];
    const signature = getAlertSignature(items);
    lastPopupSignature = signature;

    if (!smartAlertPopupModal || !smartAlertPopupList) {
      return { alertsEnabled, items, signature };
    }

    smartAlertPopupList.innerHTML = "";
    items.forEach((item) => {
      smartAlertPopupList.appendChild(createPopupAlertItemElement(item));
    });

    if (smartAlertPopupCount) {
      smartAlertPopupCount.textContent = `${items.length} ${items.length === 1 ? "Alert" : "Alerts"}`;
    }

    if (!alertsEnabled || items.length === 0) {
      smartAlertPopupModal.hidden = true;
    }

    return { alertsEnabled, items, signature };
  }

  function maybeShowSmartAlertsPopup(forceOpen) {
    if (!isGoalsPage() || isAlertsTabPage()) return;
    const { alertsEnabled, items, signature } = syncSmartAlertPopupData();
    if (!smartAlertPopupModal || !alertsEnabled || items.length === 0) return;
    if (hasOtherOpenModal()) return;
    if (!forceOpen && getDismissedPopupSignature() === signature) return;

    smartAlertPopupModal.hidden = false;
    const doneBtn = document.getElementById("smartAlertPopupDoneBtn");
    if (doneBtn) {
      doneBtn.focus();
    }
  }

  function renderDashboardAlertsSection(alertsEnabled) {
    const section = document.getElementById("dashboardAlertsSection");
    if (!section) return;

    const listEl = document.getElementById("dashboardAlertsList");
    const countBadge = document.getElementById("dashboardAlertsCountBadge");
    const allClearEl = document.getElementById("dashboardAlertsAllClear");

    if (!alertsEnabled) {
      section.hidden = true;
      if (listEl) listEl.innerHTML = "";
      return;
    }

    const items = buildSmartAlertsData();
    section.hidden = false;

    if (countBadge) {
      countBadge.textContent = `${items.length} ${items.length === 1 ? "Alert" : "Alerts"}`;
    }

    if (!listEl || !allClearEl) return;
    listEl.innerHTML = "";

    if (items.length === 0) {
      listEl.hidden = true;
      allClearEl.hidden = false;
      return;
    }

    allClearEl.hidden = true;
    listEl.hidden = false;
    items.forEach((item) => {
      listEl.appendChild(createAlertCardElement(item));
    });
  }

  function renderAlertState() {
    const settings = Storage.getSettings();
    const alertsEnabled = settings.smartAlerts;

    alertToggles.forEach((btn) => {
      btn.setAttribute("aria-checked", String(alertsEnabled));
    });

    if (masterAlertStatusLabel) {
      masterAlertStatusLabel.textContent = alertsEnabled ? "ON" : "OFF";
      masterAlertStatusLabel.classList.toggle("is-off", !alertsEnabled);
    }

    if (alertsListContainer && alertsEmptyState) {
      const items = alertsEnabled && !forceEmptyPreview ? buildSmartAlertsData() : [];
      const showEmpty = !alertsEnabled || forceEmptyPreview || items.length === 0;

      alertsListContainer.innerHTML = "";
      if (!showEmpty) {
        items.forEach((item) => {
          alertsListContainer.appendChild(createAlertCardElement(item));
        });
      }

      alertsListContainer.hidden = showEmpty;
      alertsEmptyState.hidden = !showEmpty;

      if (emptyStateTitle && emptyStateDesc) {
        if (!alertsEnabled) {
          emptyStateTitle.textContent = "Smart Alerts Are Turned Off";
          emptyStateDesc.textContent =
            "Turn Smart Alerts back ON above whenever you want to see subject revision nudges and goal reminders.";
        } else {
          emptyStateTitle.textContent = "No Smart Alerts Right Now";
          emptyStateDesc.textContent =
            "You're all caught up! When a subject needs revision or you're behind on your daily or weekly goal, reminders will appear here.";
        }
      }

      if (toggleEmptyPreviewBtn) {
        toggleEmptyPreviewBtn.textContent = forceEmptyPreview
          ? "Show Active Alerts"
          : "Preview Empty State";
      }
    }

    renderDashboardAlertsSection(alertsEnabled);
    syncSmartAlertPopupData();
  }

  alertToggles.forEach((btn) => {
    btn.addEventListener("click", () => {
      const current = Storage.getSettings().smartAlerts;
      const next = !current;
      Storage.saveSettings({ smartAlerts: next });
      if (next) {
        forceEmptyPreview = false;
        clearDismissedPopupSignature();
      }
      renderAlertState();
      if (next && isGoalsPage()) {
        maybeShowSmartAlertsPopup(true);
      }
    });
  });

  if (toggleEmptyPreviewBtn) {
    toggleEmptyPreviewBtn.addEventListener("click", () => {
      forceEmptyPreview = !forceEmptyPreview;
      renderAlertState();
    });
  }

  if (restoreAlertsPreviewBtn) {
    restoreAlertsPreviewBtn.addEventListener("click", () => {
      Storage.saveSettings({ smartAlerts: true });
      forceEmptyPreview = false;
      clearDismissedPopupSignature();
      renderAlertState();
    });
  }

  renderAlertState();
  if (isGoalsPage()) {
    maybeShowSmartAlertsPopup(false);
  }

  /* ------------------------------------------------------------------------
     4. My Goals Page (index.html): Dashboard Stats, Weakest Subject & Goals
     ------------------------------------------------------------------------ */
  const greetingHeading = document.getElementById("greetingHeading");
  const todayDateText = document.getElementById("todayDateText");
  const subjectChartList = document.getElementById("subjectChartList");
  const weakestSubjectCard = document.getElementById("weakestSubjectCard");
  const weakestSubjectEyebrow = document.getElementById("weakestSubjectEyebrow");
  const weakestSubjectHeading = document.getElementById("weakestSubjectHeading");
  const weakestSubjectMeta = document.getElementById("weakestSubjectMeta");
  const weakestSubjectCta = document.getElementById("weakestSubjectCta");

  const upcomingExamSection = document.getElementById("upcomingExamSection");
  const upcomingExamCountBadge = document.getElementById("upcomingExamCountBadge");
  const upcomingExamFeedback = document.getElementById("upcomingExamFeedback");
  const upcomingExamConflicts = document.getElementById("upcomingExamConflicts");
  const upcomingExamsList = document.getElementById("upcomingExamsList");
  const upcomingExamEmpty = document.getElementById("upcomingExamEmpty");

  function renderUpcomingExams() {
    if (!upcomingExamSection) return;
    const examData = Storage.getUpcomingExams();
    const upcoming = examData.upcoming || [];
    const conflicts = examData.conflicts || [];

    if (upcomingExamCountBadge) {
      upcomingExamCountBadge.textContent = `${upcoming.length} Upcoming`;
    }

    if (upcomingExamConflicts) {
      upcomingExamConflicts.innerHTML = "";
      if (conflicts.length > 0) {
        upcomingExamConflicts.hidden = false;
        conflicts.forEach((conf) => {
          const card = document.createElement("div");
          card.className = "upcoming-conflict-card";

          const title = document.createElement("strong");
          title.className = "upcoming-conflict-card__title";
          title.textContent = `Exam Date Conflict: ${conf.subject}`;

          const desc = document.createElement("p");
          desc.className = "upcoming-conflict-card__desc";
          desc.textContent = `${conf.subject} sessions contain conflicting exam dates (${conf.dates.map((d) => d.displayDate).join(" vs ")}). Choose one date to keep consistent:`;

          const actions = document.createElement("div");
          actions.className = "upcoming-conflict-actions";

          conf.dates.forEach((dateOpt) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-gold btn-sm";
            btn.textContent = `Use ${dateOpt.displayDate}${dateOpt.isPast ? " (Past)" : ""}`;
            btn.addEventListener("click", () => {
              const res = Storage.resolveSubjectExamConflict(conf.subject, dateOpt.examDate);
              renderDashboard();
              if (res.ok && upcomingExamFeedback) {
                showBanner(
                  upcomingExamFeedback,
                  `Resolved ${conf.subject} exam date to ${dateOpt.displayDate} across ${res.updatedCount} saved ${res.updatedCount === 1 ? "session" : "sessions"}.`,
                  "success"
                );
              }
            });
            actions.appendChild(btn);
          });

          const clearBtn = document.createElement("button");
          clearBtn.type = "button";
          clearBtn.className = "btn btn-dark btn-sm";
          clearBtn.textContent = "Clear Exam Dates";
          clearBtn.addEventListener("click", () => {
            const res = Storage.resolveSubjectExamConflict(conf.subject, null);
            renderDashboard();
            if (res.ok && upcomingExamFeedback) {
              showBanner(
                upcomingExamFeedback,
                `Cleared conflicting exam dates for ${conf.subject}.`,
                "success"
              );
            }
          });
          actions.appendChild(clearBtn);

          card.append(title, desc, actions);
          upcomingExamConflicts.appendChild(card);
        });
      } else {
        upcomingExamConflicts.hidden = true;
      }
    }

    if (upcomingExamsList && upcomingExamEmpty) {
      upcomingExamsList.innerHTML = "";
      if (upcoming.length > 0) {
        upcomingExamsList.hidden = false;
        upcomingExamEmpty.hidden = true;

        upcoming.forEach((item) => {
          const row = document.createElement("div");
          row.className = `upcoming-row${item.daysRemaining <= 3 ? " upcoming-row--soon" : ""}`;

          const info = document.createElement("div");
          info.className = "upcoming-row__info";

          const subj = document.createElement("strong");
          subj.className = "upcoming-row__subject";
          subj.textContent = item.subject;

          const dateSpan = document.createElement("span");
          dateSpan.className = "upcoming-row__date";
          dateSpan.textContent = `Exam Date: ${item.displayDate}`;

          info.append(subj, dateSpan);

          const meta = document.createElement("div");
          meta.className = "upcoming-row__meta";

          const countdown = document.createElement("span");
          countdown.className = "upcoming-days-badge";
          if (item.daysRemaining === 0) {
            countdown.textContent = "Today!";
          } else if (item.daysRemaining === 1) {
            countdown.textContent = "1 day left";
          } else {
            countdown.textContent = `${item.daysRemaining} days left`;
          }

          meta.appendChild(countdown);
          row.append(info, meta);
          upcomingExamsList.appendChild(row);
        });
      } else {
        upcomingExamsList.hidden = true;
        upcomingExamEmpty.hidden = conflicts.length > 0;
      }
    }
  }

  function renderWeakestSubjectCard() {
    if (!weakestSubjectCard) return;
    const weakest = Storage.getWeakestSubject();

    if (!weakest.hasData) {
      weakestSubjectCard.classList.add("weakest-card--empty");
      if (weakestSubjectEyebrow) weakestSubjectEyebrow.textContent = "Weakest Subject";
      if (weakest.reason === "single_subject") {
        if (weakestSubjectHeading) weakestSubjectHeading.textContent = "Not enough data to compare subjects";
        if (weakestSubjectMeta) {
          weakestSubjectMeta.textContent = `Only ${weakest.singleSubject} (${weakest.singleAverage} / 5 avg) has confidence ratings so far. Rate sessions across at least 2 subjects to compare.`;
        }
      } else {
        if (weakestSubjectHeading) weakestSubjectHeading.textContent = "Not enough confidence data yet";
        if (weakestSubjectMeta) {
          weakestSubjectMeta.textContent =
            "Record study sessions across subjects with a 1–5 confidence rating to identify which subject needs revision.";
        }
      }
      if (weakestSubjectCta) weakestSubjectCta.textContent = "Add Session";
      return;
    }

    weakestSubjectCard.classList.remove("weakest-card--empty");
    if (weakestSubjectEyebrow) {
      weakestSubjectEyebrow.textContent = weakest.isTie
        ? "Weakest Subjects • Tied Lowest Confidence"
        : "Weakest Subject • Lowest Confidence";
    }
    if (weakestSubjectHeading) {
      weakestSubjectHeading.textContent = `${weakest.weakestSubject} (${weakest.weakestAverage} / 5 avg)`;
    }
    if (weakestSubjectMeta) {
      weakestSubjectMeta.textContent = `Based on ${weakest.sessionCount} rated ${weakest.sessionCount === 1 ? "session" : "sessions"} across ${weakest.subjectAverages.length} compared subjects`;
    }
    if (weakestSubjectCta) weakestSubjectCta.textContent = "Plan Revision";
  }

  function renderSubjectDailyGoals() {
    const section = document.getElementById("subjectGoalsSection");
    const data = Storage.getSubjectDailyStats();
    pruneNotifiedSubjectGoalKeys(data.items);
    if (!section) return;

    const listEl = document.getElementById("subjectGoalsList");
    const emptyEl = document.getElementById("subjectGoalsEmpty");
    const countBadge = document.getElementById("subjectGoalsCountBadge");

    if (countBadge) {
      countBadge.textContent = `${data.items.length} ${data.items.length === 1 ? "Target" : "Targets"}`;
    }

    if (!listEl || !emptyEl) return;
    listEl.innerHTML = "";

    if (data.items.length === 0) {
      listEl.hidden = true;
      emptyEl.hidden = false;
      return;
    }

    listEl.hidden = false;
    emptyEl.hidden = true;

    data.items.forEach((item) => {
      const card = document.createElement("article");
      card.className = `subject-goal-item${item.isCompleted ? " subject-goal-item--done" : ""}`;

      const top = document.createElement("div");
      top.className = "subject-goal-item__top";

      const info = document.createElement("div");
      const nameEl = document.createElement("strong");
      nameEl.className = "subject-goal-item__name";
      nameEl.textContent = item.subject;

      const statsEl = document.createElement("div");
      statsEl.className = "subject-goal-item__stats";
      const completedText = formatDurationLabel(item.completedMinutes);
      const remainingText = item.isCompleted
        ? "Timer target completed!"
        : `${formatDurationLabel(item.remainingMinutes)} left`;
      const manualSuffix = item.manualMinutes > 0
        ? ` (${formatDurationLabel(item.manualMinutes)} manual logged separately)`
        : "";
      statsEl.textContent = `Target: ${formatMinutesValue(item.targetMinutes)} mins • Timer: ${completedText} • ${remainingText}${manualSuffix}`;

      info.append(nameEl, statsEl);

      const actions = document.createElement("div");
      actions.className = "subject-goal-item__actions";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "subject-goal-item__btn";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => {
        const sel = document.getElementById("subjectGoalSelect");
        const inp = document.getElementById("subjectGoalMinutesInput");
        if (sel) {
          if (!Array.from(sel.options).some((o) => o.value === item.subject)) {
            const opt = document.createElement("option");
            opt.value = item.subject;
            opt.textContent = item.subject;
            sel.appendChild(opt);
          }
          sel.value = item.subject;
        }
        if (inp) {
          inp.value = String(item.targetMinutes);
          inp.focus();
        }
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "subject-goal-item__btn subject-goal-item__btn--remove";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        Storage.removeSubjectGoal(item.subject);
        refreshAllViews();
        const fb = document.getElementById("subjectGoalsFeedback");
        showBanner(fb, `Removed daily goal target for ${item.subject}. Saved study sessions remain intact.`, "success");
      });

      actions.append(editBtn, removeBtn);
      top.append(info, actions);

      const track = document.createElement("div");
      track.className = "subject-goal-item__track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-valuenow", String(item.percent));
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");

      const fill = document.createElement("div");
      fill.className = "subject-goal-item__fill";
      fill.style.width = `${item.percent}%`;
      track.appendChild(fill);

      card.append(top, track);
      listEl.appendChild(card);
    });
  }

  function renderDashboard() {
    populateSubjectControls();
    if (!greetingHeading && !subjectChartList) return;

    const profile = Storage.getProfile();
    const stats = Storage.getSummaryStats();

    if (greetingHeading) {
      greetingHeading.textContent = `${getTimeBasedGreeting()}, ${profile.name}`;
    }

    if (todayDateText) {
      todayDateText.textContent = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric"
      });
    }

    const setElText = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    const todayDisplay = stats.todayMinutesExact > 0 && stats.todayMinutesExact < 1
      ? formatDurationLabel(stats.todayMinutesExact)
      : `${formatMinutesValue(stats.todayMinutes)} mins`;
    const dailyRatioPrefix = stats.todayMinutesExact > 0 && stats.todayMinutesExact < 1
      ? formatDurationLabel(stats.todayMinutesExact)
      : String(formatMinutesValue(stats.todayMinutes));

    setElText("statWeeklyHours", `${stats.weeklyHours} hrs`);
    setElText("statWeeklyGoal", `${stats.weeklyTargetHours} hrs`);
    setElText("statWeeklyGoalMeta", `${stats.weeklyPercent}% completed`);
    setElText("statTodayMinutes", todayDisplay);
    setElText("statTodayGoalMeta", `Daily target: ${stats.dailyTargetMinutes} mins`);
    setElText("statSessionsCount", String(stats.weeklySessionCount));

    const weeklyRemainingDisplay = stats.weeklyRemainingMinutesExact === 0
      ? "Goal reached (0 hrs left)"
      : (stats.weeklyRemainingHours > 0
        ? `${stats.weeklyRemainingHours} hrs left`
        : `${Math.round(stats.weeklyRemainingMinutesExact * 10) / 10} mins left`);
    const dailyRemainingDisplay = stats.dailyRemainingMinutesExact === 0
      ? "Goal reached (0 mins left)"
      : `${formatDurationLabel(stats.dailyRemainingMinutesExact)} left`;

    setElText("weeklyRatioText", `${stats.weeklyHours} / ${stats.weeklyTargetHours} hrs`);
    setElText("weeklyRemainingText", weeklyRemainingDisplay);
    const weeklyTrack = document.getElementById("weeklyProgressTrack");
    const weeklyFill = document.getElementById("weeklyProgressFill");
    if (weeklyTrack) weeklyTrack.setAttribute("aria-valuenow", String(stats.weeklyPercent));
    if (weeklyFill) weeklyFill.style.width = `${stats.weeklyPercent}%`;

    setElText("dailyRatioText", `${dailyRatioPrefix} / ${stats.dailyTargetMinutes} mins`);
    setElText("dailyRemainingText", dailyRemainingDisplay);
    const dailyTrack = document.getElementById("dailyProgressTrack");
    const dailyFill = document.getElementById("dailyProgressFill");
    if (dailyTrack) dailyTrack.setAttribute("aria-valuenow", String(stats.dailyPercent));
    if (dailyFill) dailyFill.style.width = `${stats.dailyPercent}%`;

    setElText("chartTotalBadge", `${stats.weeklyHours} hrs total`);

    if (subjectChartList) {
      subjectChartList.innerHTML = "";
      const entries = Object.keys(stats.subjectMinutesMap).map((subject) => ({
        subject: subject,
        minutes: stats.subjectMinutesMap[subject]
      }));

      entries.sort((a, b) => b.minutes - a.minutes);
      const maxMinutes = entries.reduce((max, item) => Math.max(max, item.minutes), 0);

      entries.forEach((entry, index) => {
        const row = document.createElement("div");
        row.className = "chart-row";

        const label = document.createElement("span");
        label.className = "chart-row__label";
        label.textContent = entry.subject;

        const track = document.createElement("div");
        track.className = "chart-row__track";

        const bar = document.createElement("div");
        bar.className = `chart-row__bar${index >= 2 || entry.minutes === 0 ? " chart-row__bar--muted" : ""}`;
        const pct = maxMinutes > 0 ? Math.round((entry.minutes / maxMinutes) * 100) : 0;
        bar.style.setProperty("--bar-width", `${pct}%`);
        track.appendChild(bar);

        const value = document.createElement("span");
        value.className = "chart-row__value";
        value.textContent = `${formatHoursDecimal(entry.minutes)} hrs`;

        row.append(label, track, value);
        subjectChartList.appendChild(row);
      });
    }

    renderWeakestSubjectCard();
    renderSubjectDailyGoals();
    renderUpcomingExams();
  }

  /* --- Inline Student Name Personalization on My Goals Page --- */
  const editStudentNameBtn = document.getElementById("editStudentNameBtn");
  const greetingNameEditor = document.getElementById("greetingNameEditor");
  const inlineStudentNameInput = document.getElementById("inlineStudentNameInput");
  const cancelInlineNameBtn = document.getElementById("cancelInlineNameBtn");
  const inlineNameError = document.getElementById("inlineNameError");

  if (editStudentNameBtn && greetingNameEditor && inlineStudentNameInput) {
    editStudentNameBtn.addEventListener("click", () => {
      const opening = greetingNameEditor.hidden;
      greetingNameEditor.hidden = !opening;
      editStudentNameBtn.setAttribute("aria-expanded", String(opening));
      hideBanner(inlineNameError);
      if (opening) {
        inlineStudentNameInput.value = Storage.getProfile().name;
        inlineStudentNameInput.focus();
      }
    });

    if (cancelInlineNameBtn) {
      cancelInlineNameBtn.addEventListener("click", () => {
        greetingNameEditor.hidden = true;
        editStudentNameBtn.setAttribute("aria-expanded", "false");
        hideBanner(inlineNameError);
      });
    }

    greetingNameEditor.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner(inlineNameError);
      const res = Storage.saveProfile({ name: inlineStudentNameInput.value });
      if (!res.ok) {
        showBanner(inlineNameError, res.error, "error");
        return;
      }
      greetingNameEditor.hidden = true;
      editStudentNameBtn.setAttribute("aria-expanded", "false");
      refreshAllViews();
    });
  }

  /* --- Subject-Specific Daily Goals Form --- */
  const subjectGoalForm = document.getElementById("subjectGoalForm");
  const subjectGoalSelect = document.getElementById("subjectGoalSelect");
  const subjectGoalMinutesInput = document.getElementById("subjectGoalMinutesInput");
  const subjectGoalsFeedback = document.getElementById("subjectGoalsFeedback");

  if (subjectGoalForm && subjectGoalSelect && subjectGoalMinutesInput) {
    subjectGoalForm.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner(subjectGoalsFeedback);

      if (subjectGoalMinutesInput.validity.badInput || subjectGoalMinutesInput.value.trim() === "") {
        showBanner(subjectGoalsFeedback, "Please enter a positive number of target minutes (1–1440).", "error");
        return;
      }

      const res = Storage.saveSubjectGoal(subjectGoalSelect.value, subjectGoalMinutesInput.value);
      if (!res.ok) {
        showBanner(subjectGoalsFeedback, res.error, "error");
        return;
      }

      subjectGoalMinutesInput.value = "";
      refreshAllViews();
      showBanner(
        subjectGoalsFeedback,
        `Saved! Daily goal for ${res.subject} set to ${formatMinutesValue(res.targetMinutes)} mins/day.`,
        "success"
      );
    });
  }

  renderDashboard();

  /* --- Inline Weekly & Daily Goal Editing on My Goals Page --- */
  const toggleWeeklyGoalEditBtn = document.getElementById("toggleWeeklyGoalEditBtn");
  const weeklyGoalEditor = document.getElementById("weeklyGoalEditor");
  const weeklyGoalInput = document.getElementById("weeklyGoalInput");
  const cancelWeeklyGoalBtn = document.getElementById("cancelWeeklyGoalBtn");

  const toggleDailyGoalEditBtn = document.getElementById("toggleDailyGoalEditBtn");
  const dailyGoalEditor = document.getElementById("dailyGoalEditor");
  const dailyGoalInput = document.getElementById("dailyGoalInput");
  const cancelDailyGoalBtn = document.getElementById("cancelDailyGoalBtn");

  const goalsFeedback = document.getElementById("goalsFeedback");

  if (toggleWeeklyGoalEditBtn && weeklyGoalEditor && weeklyGoalInput) {
    toggleWeeklyGoalEditBtn.addEventListener("click", () => {
      const opening = weeklyGoalEditor.hidden;
      weeklyGoalEditor.hidden = !opening;
      toggleWeeklyGoalEditBtn.setAttribute("aria-expanded", String(opening));
      if (opening) {
        weeklyGoalInput.value = String(Storage.getGoals().weeklyHours);
        hideBanner(goalsFeedback);
        weeklyGoalInput.focus();
      }
    });

    if (cancelWeeklyGoalBtn) {
      cancelWeeklyGoalBtn.addEventListener("click", () => {
        weeklyGoalEditor.hidden = true;
        toggleWeeklyGoalEditBtn.setAttribute("aria-expanded", "false");
        hideBanner(goalsFeedback);
      });
    }

    weeklyGoalEditor.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner(goalsFeedback);

      if (weeklyGoalInput.validity.badInput || weeklyGoalInput.value.trim() === "") {
        showBanner(goalsFeedback, "Weekly goal must be a positive number of hours.", "error");
        return;
      }

      const result = Storage.saveGoals({ weeklyHours: weeklyGoalInput.value });
      if (!result.ok) {
        showBanner(goalsFeedback, result.error, "error");
        return;
      }

      weeklyGoalEditor.hidden = true;
      toggleWeeklyGoalEditBtn.setAttribute("aria-expanded", "false");
      refreshAllViews();
      showBanner(goalsFeedback, `Weekly study goal updated to ${result.goals.weeklyHours} hrs/week.`, "success");
    });
  }

  if (toggleDailyGoalEditBtn && dailyGoalEditor && dailyGoalInput) {
    toggleDailyGoalEditBtn.addEventListener("click", () => {
      const opening = dailyGoalEditor.hidden;
      dailyGoalEditor.hidden = !opening;
      toggleDailyGoalEditBtn.setAttribute("aria-expanded", String(opening));
      if (opening) {
        dailyGoalInput.value = String(Storage.getGoals().dailyMinutes);
        hideBanner(goalsFeedback);
        dailyGoalInput.focus();
      }
    });

    if (cancelDailyGoalBtn) {
      cancelDailyGoalBtn.addEventListener("click", () => {
        dailyGoalEditor.hidden = true;
        toggleDailyGoalEditBtn.setAttribute("aria-expanded", "false");
        hideBanner(goalsFeedback);
      });
    }

    dailyGoalEditor.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner(goalsFeedback);

      if (dailyGoalInput.validity.badInput || dailyGoalInput.value.trim() === "") {
        showBanner(goalsFeedback, "Daily goal must be a positive whole number of minutes.", "error");
        return;
      }

      const result = Storage.saveGoals({ dailyMinutes: dailyGoalInput.value });
      if (!result.ok) {
        showBanner(goalsFeedback, result.error, "error");
        return;
      }

      dailyGoalEditor.hidden = true;
      toggleDailyGoalEditBtn.setAttribute("aria-expanded", "false");
      refreshAllViews();
      showBanner(goalsFeedback, `Daily study goal updated to ${result.goals.dailyMinutes} mins/day.`, "success");
    });
  }

  /* --- Timer Control State Machine with Confidence Dialog --- */
  const stopwatchDial = document.getElementById("stopwatchDial");
  const stopwatchDisplay = document.getElementById("stopwatchDisplay");
  const stopwatchStatus = document.getElementById("stopwatchStatus");
  const timerBadge = document.getElementById("timerBadge");
  const timerStartBtn = document.getElementById("timerStartBtn");
  const timerStopBtn = document.getElementById("timerStopBtn");
  const timerResetBtn = document.getElementById("timerResetBtn");
  const dashboardSubjectSelect = document.getElementById("dashboardSubjectSelect");
  const timerFeedback = document.getElementById("timerFeedback");

  const timerConfidenceModal = document.getElementById("timerConfidenceModal");
  const timerSaveSummary = document.getElementById("timerSaveSummary");
  const timerConfidenceInput = document.getElementById("timerConfidenceInput");
  const timerConfidenceError = document.getElementById("timerConfidenceError");
  const confirmTimerSaveBtn = document.getElementById("confirmTimerSaveBtn");
  const cancelTimerConfidenceBtn = document.getElementById("cancelTimerConfidenceBtn");
  const closeTimerConfidenceBtn = document.getElementById("closeTimerConfidenceBtn");
  const timerCoachBanner = document.getElementById("timerCoachBanner");
  const subjectGoalReachedBanner = document.getElementById("subjectGoalReachedBanner");

  const studyCoachModal = document.getElementById("studyCoachModal");
  const coachEyebrow = document.getElementById("coachEyebrow");
  const coachTitle = document.getElementById("coachTitle");
  const coachMessage = document.getElementById("coachMessage");
  const coachAcceptBtn = document.getElementById("coachAcceptBtn");
  const coachDeclineBtn = document.getElementById("coachDeclineBtn");

  const timerConfidenceGroup = bindConfidenceGroup("data-timer-confidence", timerConfidenceInput, () => {
    hideBanner(timerConfidenceError);
  });

  if (stopwatchDial && stopwatchDisplay && timerStartBtn && timerStopBtn) {
    let timerState = "idle"; // "idle" | "running" | "paused"
    let accumulatedMs = 0;
    let segmentStartMs = 0;
    let intervalId = null;
    let activeSubject = null;
    let isSavingTimerSession = false;
    let isCoachRevisionSession = false;
    let coachTargetMs = 0;
    let lastCoachedSessionId = null;
    let pendingCoachSubject = null;
    const notifiedSubjectGoalKeys = new Set();

    function formatElapsed(ms) {
      const totalSeconds = Math.max(0, Math.floor(ms / 1000));
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const pad = (n) => String(n).padStart(2, "0");
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }

    function getCurrentElapsedMs() {
      if (timerState === "running" && segmentStartMs > 0) {
        return accumulatedMs + Math.max(0, Date.now() - segmentStartMs);
      }
      return Math.max(0, accumulatedMs);
    }

    function saveTimerCheckpoint() {
      if (timerState === "idle") {
        Storage.clearActiveTimerState();
        return;
      }
      Storage.saveActiveTimerState({
        timerState: timerState,
        accumulatedMs: accumulatedMs,
        segmentStartMs: segmentStartMs,
        activeSubject: activeSubject,
        isCoachRevisionSession: isCoachRevisionSession,
        coachTargetMs: coachTargetMs
      });
    }

    function checkSubjectGoalLiveThreshold(elapsedMs) {
      if (timerState !== "running" || !activeSubject) return;
      const subjectGoals = Storage.getSubjectGoals();
      const targetMinutes = subjectGoals[activeSubject];
      if (!targetMinutes || targetMinutes <= 0) return;

      const todayISO = Storage.getTodayISO();
      const stats = Storage.getSubjectDailyStats();
      const priorTimerMinutes = stats.timerCompletedBySubject[activeSubject] || 0;
      const liveTimerMinutes = priorTimerMinutes + (elapsedMs / 60000);

      if (priorTimerMinutes < targetMinutes && liveTimerMinutes >= targetMinutes) {
        const key = `${todayISO}|${activeSubject}|${targetMinutes}`;
        if (!notifiedSubjectGoalKeys.has(key) && !hasSavedSubjectGoalNotified(key)) {
          notifiedSubjectGoalKeys.add(key);
          showBanner(
            subjectGoalReachedBanner,
            `Subject target completed! You reached today's ${formatMinutesValue(targetMinutes)}-minute timer target for ${activeSubject}. Keep studying if you'd like — timer remains running.`,
            "success"
          );
          renderAlertState();
        }
      }
    }

    function updateStopwatchDisplay() {
      const elapsedMs = getCurrentElapsedMs();
      stopwatchDisplay.textContent = formatElapsed(elapsedMs);
      if (isCoachRevisionSession && coachTargetMs > 0 && timerState !== "idle") {
        const remMs = Math.max(0, coachTargetMs - elapsedMs);
        const remTotalSecs = Math.ceil(remMs / 1000);
        const remMin = String(Math.floor(remTotalSecs / 60)).padStart(2, "0");
        const remSec = String(remTotalSecs % 60).padStart(2, "0");
        if (stopwatchStatus) {
          stopwatchStatus.textContent = remMs > 0
            ? (timerState === "running" ? `${remMin}:${remSec} left` : `Paused ${remMin}:${remSec}`)
            : "Target hit";
        }
      }
      checkSubjectGoalLiveThreshold(elapsedMs);
    }

    function applyInitialTimerUI() {
      if (intervalId) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      timerState = "idle";
      accumulatedMs = 0;
      segmentStartMs = 0;
      activeSubject = null;
      isCoachRevisionSession = false;
      coachTargetMs = 0;
      Storage.clearActiveTimerState();

      stopwatchDisplay.textContent = "00:00:00";
      stopwatchDial.classList.remove("is-running");
      if (stopwatchStatus) stopwatchStatus.textContent = "Ready";
      if (timerBadge) timerBadge.textContent = "Idle";
      if (timerCoachBanner) {
        timerCoachBanner.hidden = true;
        timerCoachBanner.textContent = "";
      }

      timerStartBtn.textContent = "Start";
      timerStartBtn.disabled = false;

      timerStopBtn.textContent = "Stop";
      timerStopBtn.disabled = true;

      if (timerResetBtn) timerResetBtn.disabled = true;
      if (dashboardSubjectSelect) dashboardSubjectSelect.disabled = false;
    }

    function applyRunningTimerUI() {
      if (intervalId) window.clearInterval(intervalId);
      intervalId = window.setInterval(updateStopwatchDisplay, 200);
      updateStopwatchDisplay();

      stopwatchDial.classList.add("is-running");
      if (stopwatchStatus && !isCoachRevisionSession) stopwatchStatus.textContent = "Running";
      if (timerBadge) {
        timerBadge.textContent = isCoachRevisionSession
          ? `10m Revision • ${activeSubject}`
          : (activeSubject || "Running");
      }
      if (timerCoachBanner) {
        if (isCoachRevisionSession) {
          timerCoachBanner.hidden = false;
          timerCoachBanner.textContent = `Additional 10-min Revision Session (${activeSubject}) — Pause, resume, or stop anytime to save separately.`;
        } else {
          timerCoachBanner.hidden = true;
          timerCoachBanner.textContent = "";
        }
      }

      timerStartBtn.textContent = "Pause";
      timerStopBtn.textContent = "Stop & Save";
      timerStopBtn.disabled = false;
      if (timerResetBtn) timerResetBtn.disabled = false;
      if (dashboardSubjectSelect) {
        if (activeSubject && Array.from(dashboardSubjectSelect.options).some((o) => o.value === activeSubject)) {
          dashboardSubjectSelect.value = activeSubject;
        }
        dashboardSubjectSelect.disabled = true;
      }
    }

    function pauseRunningTimer() {
      if (timerState === "running") {
        accumulatedMs += Math.max(0, Date.now() - segmentStartMs);
        segmentStartMs = 0;
        window.clearInterval(intervalId);
        intervalId = null;
        timerState = "paused";
        updateStopwatchDisplay();
      }
      saveTimerCheckpoint();
      stopwatchDial.classList.remove("is-running");
      if (stopwatchStatus && !isCoachRevisionSession) stopwatchStatus.textContent = "Paused";
      if (timerBadge) timerBadge.textContent = isCoachRevisionSession ? `Paused Revision • ${activeSubject}` : "Paused";
      timerStartBtn.textContent = "Resume";
      timerStopBtn.textContent = "Stop & Save";
      timerStopBtn.disabled = false;
      if (timerResetBtn) timerResetBtn.disabled = false;
    }

    function startCoachRevisionSession(subject) {
      if (intervalId) window.clearInterval(intervalId);
      populateSubjectControls();
      hideBanner(timerFeedback);
      hideBanner(subjectGoalReachedBanner);

      activeSubject = subject || (dashboardSubjectSelect ? dashboardSubjectSelect.value : "Mathematics");
      accumulatedMs = 0;
      segmentStartMs = Date.now();
      timerState = "running";
      isCoachRevisionSession = true;
      coachTargetMs = 10 * 60 * 1000;
      saveTimerCheckpoint();
      applyRunningTimerUI();
    }

    function openStudyCoachForSession(savedSession) {
      if (!studyCoachModal || !savedSession) return;
      if (lastCoachedSessionId === savedSession.id) return;
      lastCoachedSessionId = savedSession.id;

      // Respect Smart Alerts ON/OFF toggle if user muted smart guidance
      if (!Storage.getSettings().smartAlerts) {
        return;
      }

      const subj = savedSession.subject;
      const conf = savedSession.confidence;
      if (!Storage.isValidConfidence(conf)) return;

      pendingCoachSubject = null;

      if (conf <= 3) {
        pendingCoachSubject = subj;
        if (conf === 1) {
          if (coachEyebrow) coachEyebrow.textContent = "Strong Revision Recommendation";
          if (coachTitle) coachTitle.textContent = `Let's Reinforce ${subj}`;
          if (coachMessage) {
            coachMessage.textContent = `Your confidence in ${subj} is 1/5. A focused 10-minute revision right now can really help strengthen your understanding. Would you like to study for another 10 minutes?`;
          }
        } else if (conf === 2) {
          if (coachEyebrow) coachEyebrow.textContent = "Recommended Practice";
          if (coachTitle) coachTitle.textContent = `Boost Your Confidence in ${subj}`;
          if (coachMessage) {
            coachMessage.textContent = `Your confidence in ${subj} is 2/5. Some quick practice could make this topic click better. Would you like to study for another 10 minutes?`;
          }
        } else {
          if (coachEyebrow) coachEyebrow.textContent = "Extra Practice Suggestion";
          if (coachTitle) coachTitle.textContent = `Extra Practice for ${subj}?`;
          if (coachMessage) {
            coachMessage.textContent = `Your confidence in ${subj} is 3/5. You may need a little more practice. Would you like to study for another 10 minutes?`;
          }
        }
        if (coachAcceptBtn) {
          coachAcceptBtn.hidden = false;
          coachAcceptBtn.style.display = "";
        }
        if (coachDeclineBtn) coachDeclineBtn.textContent = "No, Finish";
      } else if (conf === 4) {
        if (coachEyebrow) coachEyebrow.textContent = "Great Progress";
        if (coachTitle) coachTitle.textContent = `Nice Work in ${subj}!`;
        if (coachMessage) {
          coachMessage.textContent = `Your confidence in ${subj} is 4/5! You're building solid momentum — no extra session needed right now.`;
        }
        if (coachAcceptBtn) {
          coachAcceptBtn.hidden = true;
          coachAcceptBtn.style.display = "none";
        }
        if (coachDeclineBtn) coachDeclineBtn.textContent = "Finish";
      } else {
        if (coachEyebrow) coachEyebrow.textContent = "Strong Mastery";
        if (coachTitle) coachTitle.textContent = `Awesome Confidence in ${subj}!`;
        if (coachMessage) {
          coachMessage.textContent = `You rated ${subj} at 5/5 confidence! Excellent mastery — great job finishing strong.`;
        }
        if (coachAcceptBtn) {
          coachAcceptBtn.hidden = true;
          coachAcceptBtn.style.display = "none";
        }
        if (coachDeclineBtn) coachDeclineBtn.textContent = "Finish";
      }

      openModal("studyCoachModal");
    }

    if (coachAcceptBtn) {
      coachAcceptBtn.addEventListener("click", () => {
        const targetSubj = pendingCoachSubject;
        pendingCoachSubject = null;
        closeAllModals();
        if (targetSubj) {
          startCoachRevisionSession(targetSubj);
        }
      });
    }

    if (coachDeclineBtn) {
      coachDeclineBtn.addEventListener("click", () => {
        pendingCoachSubject = null;
        closeAllModals();
      });
    }

    onModalCancelTimerCallback = () => {
      // Preserves recorded elapsed time in paused state if dialog is dismissed
      if (timerState === "paused") {
        updateStopwatchDisplay();
      }
    };

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && timerState === "running") {
        updateStopwatchDisplay();
      }
    });

    window.addEventListener("focus", () => {
      if (timerState === "running") {
        updateStopwatchDisplay();
      }
    });

    timerStartBtn.addEventListener("click", () => {
      hideBanner(timerFeedback);

      if (timerState === "idle") {
        hideBanner(subjectGoalReachedBanner);
        activeSubject = dashboardSubjectSelect ? dashboardSubjectSelect.value : "Other";
        accumulatedMs = 0;
        segmentStartMs = Date.now();
        timerState = "running";
        isCoachRevisionSession = false;
        coachTargetMs = 0;
        saveTimerCheckpoint();
        applyRunningTimerUI();
      } else if (timerState === "running") {
        pauseRunningTimer();
      } else if (timerState === "paused") {
        segmentStartMs = Date.now();
        timerState = "running";
        saveTimerCheckpoint();
        applyRunningTimerUI();
      }
    });

    // Stop & Save -> Pause, preserve actual elapsed ms, and ask for 1-5 confidence
    timerStopBtn.addEventListener("click", () => {
      if (timerState === "idle") return;
      pauseRunningTimer();

      const actualElapsedMs = getCurrentElapsedMs();
      if (actualElapsedMs < 1000) {
        showBanner(
          timerFeedback,
          "Cannot save a session with zero elapsed time. Run the timer for at least 1 second or press Reset.",
          "error"
        );
        return;
      }

      const subjectToSave = activeSubject || (dashboardSubjectSelect ? dashboardSubjectSelect.value : "Other");
      const durationSeconds = Math.max(1, Math.round(actualElapsedMs / 1000));
      const durationMinutes = Math.max(0.001, Math.round((actualElapsedMs / 60000) * 1000) / 1000);

      if (timerSaveSummary) {
        const revTag = isCoachRevisionSession ? " (10-min Revision)" : "";
        timerSaveSummary.textContent = `${subjectToSave}${revTag} • Elapsed: ${formatElapsed(actualElapsedMs)} (${formatDurationLabel(durationMinutes, durationSeconds)})`;
      }
      timerConfidenceGroup.setValue("");
      hideBanner(timerConfidenceError);
      openModal("timerConfidenceModal");
    });

    if (cancelTimerConfidenceBtn) {
      cancelTimerConfidenceBtn.addEventListener("click", closeAllModals);
    }
    if (closeTimerConfidenceBtn) {
      closeTimerConfidenceBtn.addEventListener("click", closeAllModals);
    }

    if (confirmTimerSaveBtn) {
      confirmTimerSaveBtn.addEventListener("click", () => {
        if (isSavingTimerSession || timerState !== "paused" || accumulatedMs < 1000) {
          return;
        }
        hideBanner(timerConfidenceError);
        const selectedConfidence = timerConfidenceGroup.getValue();
        if (!Storage.isValidConfidence(selectedConfidence)) {
          showBanner(timerConfidenceError, "Please select a confidence rating from 1 to 5.", "error");
          return;
        }

        isSavingTimerSession = true;
        try {
          const subjectToSave = activeSubject || (dashboardSubjectSelect ? dashboardSubjectSelect.value : "Other");
          const actualElapsedMs = Math.max(0, accumulatedMs);
          const durationSeconds = Math.max(1, Math.round(actualElapsedMs / 1000));
          const durationMinutes = Math.max(0.001, Math.round((actualElapsedMs / 60000) * 1000) / 1000);
          const topicNote = isCoachRevisionSession ? "Additional 10-min revision session" : "";

          const result = Storage.addSession({
            subject: subjectToSave,
            topic: topicNote,
            date: Storage.getTodayISO(),
            durationMinutes: durationMinutes,
            durationSeconds: durationSeconds,
            confidence: Number(selectedConfidence),
            source: "timer"
          });

          if (!result.ok) {
            showBanner(timerConfidenceError, result.error || "Unable to save study session.", "error");
            return;
          }

          const todayKey = Storage.getTodayISO();
          const savedSubjectTargets = Storage.getSubjectGoals();
          const savedTargetMins = savedSubjectTargets[subjectToSave];
          const goalNotifKey = savedTargetMins ? `${todayKey}|${subjectToSave}|${savedTargetMins}` : "";
          const wasNotifiedDuringRun = Boolean(goalNotifKey && notifiedSubjectGoalKeys.has(goalNotifKey));

          if (timerConfidenceModal) {
            timerConfidenceModal.hidden = true;
          }
          notifiedSubjectGoalKeys.clear();
          applyInitialTimerUI();
          refreshAllViews();

          const updatedSubjectStats = Storage.getSubjectDailyStats().items.find((it) => it.subject === subjectToSave);
          if (updatedSubjectStats && updatedSubjectStats.isCompleted && goalNotifKey) {
            if (!wasNotifiedDuringRun && !hasSavedSubjectGoalNotified(goalNotifKey)) {
              showBanner(
                subjectGoalReachedBanner,
                `Subject target completed! You reached today's ${formatMinutesValue(updatedSubjectStats.targetMinutes)}-minute timer target for ${subjectToSave}.`,
                "success"
              );
            }
            markSavedSubjectGoalNotified(goalNotifKey);
          } else {
            hideBanner(subjectGoalReachedBanner);
          }

          showBanner(
            timerFeedback,
            `Session saved! ${result.session.subject} (${formatDurationLabel(result.session.durationMinutes, result.session.durationSeconds)}, Confidence ${result.session.confidence}/5) added to Study History.`,
            "success"
          );

          // Confidence-Based Study Coach triggers ONLY here after automatic timer Stop & Save
          openStudyCoachForSession(result.session);
        } finally {
          isSavingTimerSession = false;
        }
      });
    }

    if (timerResetBtn) {
      timerResetBtn.addEventListener("click", () => {
        notifiedSubjectGoalKeys.clear();
        applyInitialTimerUI();
        hideBanner(subjectGoalReachedBanner);
        showBanner(timerFeedback, "Timer reset. Unsaved session was discarded.", "success");
      });
    }

    // Restore unsaved in-progress stopwatch checkpoint if user navigated across pages
    const checkpoint = Storage.getActiveTimerState();
    if (checkpoint && (checkpoint.timerState === "running" || checkpoint.timerState === "paused")) {
      timerState = checkpoint.timerState;
      accumulatedMs = Math.max(0, Number(checkpoint.accumulatedMs) || 0);
      segmentStartMs = Math.max(0, Number(checkpoint.segmentStartMs) || 0);
      activeSubject = checkpoint.activeSubject || (dashboardSubjectSelect ? dashboardSubjectSelect.value : "Other");
      isCoachRevisionSession = Boolean(checkpoint.isCoachRevisionSession);
      coachTargetMs = Math.max(0, Number(checkpoint.coachTargetMs) || 0);
      if (timerState === "running" && segmentStartMs > 0) {
        applyRunningTimerUI();
      } else {
        timerState = "paused";
        pauseRunningTimer();
      }
    } else {
      applyInitialTimerUI();
    }
  }

  /* ------------------------------------------------------------------------
     5. Add Session Page (add-session.html)
     ------------------------------------------------------------------------ */
  const addSessionForm = document.getElementById("addSessionForm");
  const sessionSubject = document.getElementById("sessionSubject");
  const sessionDate = document.getElementById("sessionDate");
  const sessionTopic = document.getElementById("sessionTopic");
  const durationInput = document.getElementById("sessionDuration");
  const durationMinusBtn = document.getElementById("durationMinusBtn");
  const durationPlusBtn = document.getElementById("durationPlusBtn");
  const durationPresets = document.querySelectorAll("[data-duration-preset]");
  const datePresets = document.querySelectorAll("[data-date-preset]");
  const presetTodayBtn = document.getElementById("presetTodayBtn");
  const presetYesterdayBtn = document.getElementById("presetYesterdayBtn");
  const sessionConfidenceInput = document.getElementById("sessionConfidence");
  const sessionExamDate = document.getElementById("sessionExamDate");
  const clearAddExamDateBtn = document.getElementById("clearAddExamDateBtn");
  const examDateSubjectHint = document.getElementById("examDateSubjectHint");
  const clearSessionFormBtn = document.getElementById("clearSessionFormBtn");
  const addSessionFeedback = document.getElementById("addSessionFeedback");
  const recentLogsList = document.getElementById("recentLogsList");

  const examConflictModal = document.getElementById("examConflictModal");
  const examConflictMessage = document.getElementById("examConflictMessage");
  const keepExistingExamBtn = document.getElementById("keepExistingExamBtn");
  const useNewExamBtn = document.getElementById("useNewExamBtn");

  function openExamConflictDialog(subject, existingDates, enteredDate, callbacks) {
    if (!examConflictModal) return;

    const existingLabel = existingDates.map(Storage.formatDisplayDate).join(", ");
    const enteredLabel = Storage.formatDisplayDate(enteredDate);
    if (examConflictMessage) {
      examConflictMessage.textContent = `"${subject}" already has exam date ${existingLabel} recorded on existing sessions, which conflicts with ${enteredLabel}.`;
    }
    if (keepExistingExamBtn) {
      keepExistingExamBtn.textContent = `Keep ${Storage.formatDisplayDate(existingDates[0])}`;
    }
    if (useNewExamBtn) {
      useNewExamBtn.textContent = `Update All to ${enteredLabel}`;
    }
    openModal("examConflictModal");
    pendingExamConflictCallbacks = callbacks || null;
  }

  if (keepExistingExamBtn) {
    keepExistingExamBtn.addEventListener("click", () => {
      const cb = pendingExamConflictCallbacks;
      pendingExamConflictCallbacks = null;
      if (examConflictModal) examConflictModal.hidden = true;
      if (cb && typeof cb.onKeepExisting === "function") {
        cb.onKeepExisting();
      }
    });
  }

  if (useNewExamBtn) {
    useNewExamBtn.addEventListener("click", () => {
      const cb = pendingExamConflictCallbacks;
      pendingExamConflictCallbacks = null;
      if (examConflictModal) examConflictModal.hidden = true;
      if (cb && typeof cb.onUseNew === "function") {
        cb.onUseNew();
      }
    });
  }

  function updateAddExamDateHint() {
    if (!examDateSubjectHint || !sessionSubject) return;
    const subj = sessionSubject.value.trim();
    if (!subj) {
      examDateSubjectHint.textContent = "Optional: set an upcoming exam date for this subject to show a live countdown on My Goals.";
      return;
    }
    const state = Storage.getSubjectExamState(subj);
    if (state.hasConflict) {
      examDateSubjectHint.textContent = `Conflicting exam dates exist for ${subj} (${state.dates.map(Storage.formatDisplayDate).join(", ")}). Enter the correct date or resolve on My Goals.`;
    } else if (state.singleDate) {
      examDateSubjectHint.textContent = `Current exam date for ${subj}: ${Storage.formatDisplayDate(state.singleDate)} (leave blank to keep existing, or enter a new date to update).`;
    } else {
      examDateSubjectHint.textContent = `Optional: set an upcoming exam date for ${subj} to show a live countdown on My Goals.`;
    }
  }

  const addConfidenceGroup = bindConfidenceGroup("data-add-confidence", sessionConfidenceInput);

  function syncDurationPresetChips(val) {
    durationPresets.forEach((chip) => {
      chip.classList.toggle("is-active", chip.getAttribute("data-duration-preset") === String(val));
    });
  }

  function syncDatePresetChips(val) {
    datePresets.forEach((chip) => {
      chip.classList.toggle("is-active", chip.getAttribute("data-date-preset") === String(val));
    });
  }

  function renderRecentLogsCard() {
    if (!recentLogsList) return;
    const recent = Storage.getSessions().slice(0, 4);
    recentLogsList.innerHTML = "";

    if (recent.length === 0) {
      const li = document.createElement("li");
      li.className = "quick-log-list__item";
      li.textContent = "No sessions logged yet";
      recentLogsList.appendChild(li);
      return;
    }

    recent.forEach((sess, idx) => {
      const li = document.createElement("li");
      li.className = "quick-log-list__item";

      const left = document.createElement("span");
      left.textContent = `${idx + 1}. ${Storage.formatDisplayDate(sess.date)}`;

      const right = document.createElement("span");
      right.className = "quick-log-list__meta";
      const confPart = Storage.isValidConfidence(sess.confidence) ? ` • ${sess.confidence}/5` : "";
      right.textContent = `${sess.subject} • ${formatCompactDuration(sess.durationMinutes, sess.durationSeconds)}${confPart}`;

      li.append(left, right);
      recentLogsList.appendChild(li);
    });
  }

  /* Custom Subject Inline Controls (add-session.html) */
  const toggleCustomSubjectBtn = document.getElementById("toggleCustomSubjectBtn");
  const customSubjectPanel = document.getElementById("customSubjectPanel");
  const customSubjectInput = document.getElementById("customSubjectInput");
  const addCustomSubjectBtn = document.getElementById("addCustomSubjectBtn");
  const cancelCustomSubjectBtn = document.getElementById("cancelCustomSubjectBtn");
  const customSubjectError = document.getElementById("customSubjectError");

  if (toggleCustomSubjectBtn && customSubjectPanel && customSubjectInput) {
    toggleCustomSubjectBtn.addEventListener("click", () => {
      const opening = customSubjectPanel.hidden;
      customSubjectPanel.hidden = !opening;
      toggleCustomSubjectBtn.setAttribute("aria-expanded", String(opening));
      if (customSubjectError) customSubjectError.hidden = true;
      if (opening) {
        customSubjectInput.value = "";
        customSubjectInput.focus();
      }
    });

    if (cancelCustomSubjectBtn) {
      cancelCustomSubjectBtn.addEventListener("click", () => {
        customSubjectPanel.hidden = true;
        toggleCustomSubjectBtn.setAttribute("aria-expanded", "false");
        if (customSubjectError) customSubjectError.hidden = true;
      });
    }

    if (addCustomSubjectBtn) {
      addCustomSubjectBtn.addEventListener("click", () => {
        if (customSubjectError) customSubjectError.hidden = true;
        const res = Storage.addCustomSubject(customSubjectInput.value);
        if (!res.ok) {
          if (customSubjectError) {
            customSubjectError.textContent = res.error;
            customSubjectError.hidden = false;
          }
          return;
        }
        customSubjectPanel.hidden = true;
        toggleCustomSubjectBtn.setAttribute("aria-expanded", "false");
        populateSubjectControls();
        if (sessionSubject) {
          sessionSubject.value = res.subject;
          updateAddExamDateHint();
        }
        showBanner(addSessionFeedback, `Custom subject "${res.subject}" added.`, "success");
      });
    }
  }

  if (addSessionForm) {
    const todayISO = Storage.getTodayISO();
    const yesterdayISO = Storage.getOffsetISODate(-1);

    if (presetTodayBtn) presetTodayBtn.setAttribute("data-date-preset", todayISO);
    if (presetYesterdayBtn) presetYesterdayBtn.setAttribute("data-date-preset", yesterdayISO);
    if (sessionDate && !sessionDate.value) {
      sessionDate.value = todayISO;
    }
    syncDatePresetChips(sessionDate ? sessionDate.value : todayISO);
    renderRecentLogsCard();

    if (durationInput) {
      if (durationMinusBtn) {
        durationMinusBtn.addEventListener("click", () => {
          const current = parseInt(durationInput.value, 10) || 30;
          const next = Math.max(1, current - 5);
          durationInput.value = String(next);
          syncDurationPresetChips(next);
        });
      }

      if (durationPlusBtn) {
        durationPlusBtn.addEventListener("click", () => {
          const current = parseInt(durationInput.value, 10) || 30;
          const next = Math.min(1440, current + 5);
          durationInput.value = String(next);
          syncDurationPresetChips(next);
        });
      }

      durationInput.addEventListener("input", () => {
        syncDurationPresetChips(durationInput.value);
      });

      durationPresets.forEach((chip) => {
        chip.addEventListener("click", () => {
          const val = chip.getAttribute("data-duration-preset");
          if (val) {
            durationInput.value = val;
            syncDurationPresetChips(val);
          }
        });
      });
    }

    if (sessionDate && datePresets.length) {
      datePresets.forEach((chip) => {
        chip.addEventListener("click", () => {
          const val = chip.getAttribute("data-date-preset");
          if (val) {
            sessionDate.value = val;
            syncDatePresetChips(val);
          }
        });
      });

      sessionDate.addEventListener("change", () => {
        syncDatePresetChips(sessionDate.value);
      });
    }

    if (clearSessionFormBtn) {
      clearSessionFormBtn.addEventListener("click", () => {
        addSessionForm.reset();
        if (sessionSubject) sessionSubject.value = "";
        if (sessionDate) sessionDate.value = todayISO;
        if (sessionExamDate) sessionExamDate.value = "";
        if (durationInput) {
          durationInput.value = "30";
          syncDurationPresetChips("30");
        }
        addConfidenceGroup.setValue("");
        syncDatePresetChips(todayISO);
        updateAddExamDateHint();
        hideBanner(addSessionFeedback);
      });
    }

    if (clearAddExamDateBtn && sessionExamDate) {
      clearAddExamDateBtn.addEventListener("click", () => {
        sessionExamDate.value = "";
        hideBanner(addSessionFeedback);
      });
    }

    if (sessionSubject) {
      sessionSubject.addEventListener("change", updateAddExamDateHint);
      updateAddExamDateHint();
    }

    function finalizeAddSession(payload) {
      const result = Storage.addSession(payload);
      if (!result.ok) {
        showBanner(addSessionFeedback, result.error || "Could not save session.", "error");
        return;
      }

      if (sessionSubject) sessionSubject.value = "";
      if (sessionTopic) sessionTopic.value = "";
      if (sessionExamDate) sessionExamDate.value = "";
      if (durationInput) {
        durationInput.value = "30";
        syncDurationPresetChips("30");
      }
      if (sessionDate) {
        sessionDate.value = todayISO;
        syncDatePresetChips(todayISO);
      }
      addConfidenceGroup.setValue("");
      refreshAllViews();
      const examPart = result.session.examDate
        ? `, Exam ${Storage.formatDisplayDate(result.session.examDate)}`
        : "";
      showBanner(
        addSessionFeedback,
        `Saved! ${result.session.subject} (${formatDurationLabel(result.session.durationMinutes)}, Confidence ${result.session.confidence}/5${examPart}) added to Study History.`,
        "success"
      );
    }

    addSessionForm.addEventListener("submit", (event) => {
      event.preventDefault();
      hideBanner(addSessionFeedback);

      const subjectVal = sessionSubject ? sessionSubject.value.trim() : "";
      if (!subjectVal) {
        showBanner(addSessionFeedback, "Please select a subject.", "error");
        return;
      }

      if (!sessionDate || sessionDate.validity.badInput || !Storage.isValidCalendarDate(sessionDate.value)) {
        showBanner(addSessionFeedback, "Please enter a valid calendar study date.", "error");
        return;
      }

      if (!durationInput || durationInput.validity.badInput || Storage.parsePositiveDuration(durationInput.value) === null) {
        showBanner(addSessionFeedback, "Please enter a positive study duration in minutes (up to 1440).", "error");
        return;
      }

      const confVal = addConfidenceGroup.getValue();
      if (!Storage.isValidConfidence(confVal)) {
        showBanner(addSessionFeedback, "Please select a confidence rating from 1 to 5.", "error");
        return;
      }

      let examVal = null;
      if (sessionExamDate) {
        if (sessionExamDate.validity.badInput) {
          showBanner(addSessionFeedback, "Please enter a valid calendar exam date.", "error");
          return;
        }
        const trimmedExam = sessionExamDate.value.trim();
        if (trimmedExam !== "") {
          if (!Storage.isValidCalendarDate(trimmedExam)) {
            showBanner(addSessionFeedback, "Please enter a valid calendar exam date.", "error");
            return;
          }
          examVal = trimmedExam;
        }
      }

      const parsedDur = Storage.parsePositiveDuration(durationInput.value);
      const sessionPayload = {
        subject: subjectVal,
        topic: sessionTopic ? sessionTopic.value : "",
        date: sessionDate.value,
        durationMinutes: parsedDur,
        confidence: Number(confVal),
        examDate: examVal,
        source: "manual"
      };

      if (examVal !== null) {
        const conflict = Storage.checkExamDateConflict(subjectVal, examVal, null);
        if (conflict.hasConflict) {
          openExamConflictDialog(subjectVal, conflict.existingDates, examVal, {
            onUseNew: () => {
              Storage.resolveSubjectExamConflict(subjectVal, examVal);
              finalizeAddSession(sessionPayload);
            },
            onKeepExisting: () => {
              const keepDate = conflict.existingDates[0];
              if (conflict.existingDates.length > 1) {
                Storage.resolveSubjectExamConflict(subjectVal, keepDate);
              }
              finalizeAddSession(Object.assign({}, sessionPayload, { examDate: keepDate }));
            }
          });
          return;
        }
      }

      finalizeAddSession(sessionPayload);
    });
  }

  /* ------------------------------------------------------------------------
     6. Study History Page (history.html)
     ------------------------------------------------------------------------ */
  const historyChecklistItems = document.getElementById("historyChecklistItems");
  const historyEmptyState = document.getElementById("historyEmptyState");
  const historyEmptyTitle = document.getElementById("historyEmptyTitle");
  const historyEmptyDesc = document.getElementById("historyEmptyDesc");
  const historySearch = document.getElementById("historySearch");
  const subjectFilter = document.getElementById("subjectFilter");
  const dateFromFilter = document.getElementById("dateFromFilter");
  const dateToFilter = document.getElementById("dateToFilter");
  const resetFiltersBtn = document.getElementById("resetFiltersBtn");

  const editSessionForm = document.getElementById("editSessionForm");
  const editSessionId = document.getElementById("editSessionId");
  const editSubjectSelect = document.getElementById("editSubjectSelect");
  const editTopicInput = document.getElementById("editTopicInput");
  const editDateInput = document.getElementById("editDateInput");
  const editDurationInput = document.getElementById("editDurationInput");
  const editConfidenceInput = document.getElementById("editConfidenceInput");
  const editExamDateInput = document.getElementById("editExamDateInput");
  const clearEditExamDateBtn = document.getElementById("clearEditExamDateBtn");
  const editModalError = document.getElementById("editModalError");
  const editConfidenceGroup = bindConfidenceGroup("data-edit-confidence", editConfidenceInput, () => {
    hideBanner(editModalError);
  });

  const deleteSessionSummary = document.getElementById("deleteSessionSummary");
  const confirmDeleteSessionBtn = document.getElementById("confirmDeleteSessionBtn");
  let pendingDeleteSessionId = null;

  function createChecklistItemElement(session, index) {
    const li = document.createElement("li");
    li.className = "checklist-item";

    // Left: Index, Subject & Topic
    const identity = document.createElement("div");
    identity.className = "checklist-item__identity";

    const idxSpan = document.createElement("span");
    idxSpan.className = "checklist-item__index";
    idxSpan.textContent = `${index + 1}.`;

    const textWrap = document.createElement("div");
    textWrap.className = "checklist-item__text";

    const subjStrong = document.createElement("strong");
    subjStrong.className = "checklist-item__subject";
    subjStrong.textContent = session.subject;

    const topicSpan = document.createElement("span");
    topicSpan.className = "checklist-item__topic";
    topicSpan.textContent = session.topic || "General study session";

    textWrap.append(subjStrong, topicSpan);
    identity.append(idxSpan, textWrap);

    // Middle: Tan Pill Track (Date, Duration, and Confidence or No rating)
    const track = document.createElement("div");
    track.className = "checklist-item__track";

    const dateMeta = document.createElement("span");
    dateMeta.className = "checklist-meta";
    dateMeta.textContent = Storage.formatDisplayDate(session.date);

    const durMeta = document.createElement("span");
    durMeta.className = "checklist-meta";
    durMeta.textContent = formatDurationLabel(session.durationMinutes, session.durationSeconds);

    const confMeta = document.createElement("span");
    const hasConfidence = Storage.isValidConfidence(session.confidence);
    if (hasConfidence) {
      confMeta.className = "checklist-meta";
      confMeta.textContent = `Confidence ${session.confidence}/5 `;
      confMeta.appendChild(createConfidenceDots(session.confidence));
    } else {
      confMeta.className = "checklist-meta checklist-meta--muted";
      confMeta.textContent = "No confidence rating";
    }

    track.append(dateMeta, durMeta, confMeta);
    if (Storage.isValidCalendarDate(session.examDate)) {
      const examMeta = document.createElement("span");
      examMeta.className = "checklist-meta";
      examMeta.textContent = `Exam: ${Storage.formatDisplayDate(session.examDate)}`;
      track.appendChild(examMeta);
    }

    // Status Circle
    const statusMark = document.createElement("span");
    if (!hasConfidence) {
      statusMark.className = "status-mark status-mark--unrated";
      statusMark.setAttribute("title", "No confidence rating recorded");
      statusMark.setAttribute("aria-label", "Completed session without confidence rating");
      statusMark.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>';
    } else if (session.confidence <= 2) {
      statusMark.className = "status-mark status-mark--review";
      statusMark.setAttribute("title", `Needs review (Confidence ${session.confidence}/5)`);
      statusMark.setAttribute("aria-label", `Needs review, confidence ${session.confidence} out of 5`);
      statusMark.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>';
    } else {
      statusMark.className = "status-mark status-mark--good";
      statusMark.setAttribute("title", `Confidence ${session.confidence}/5`);
      statusMark.setAttribute("aria-label", `Completed session, confidence ${session.confidence} out of 5`);
      statusMark.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>';
    }

    // Actions: Edit & Delete
    const actions = document.createElement("div");
    actions.className = "checklist-item__actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "action-btn";
    editBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg><span>Edit</span>';
    editBtn.addEventListener("click", () => {
      if (editSessionId) editSessionId.value = session.id;
      if (editSubjectSelect) editSubjectSelect.value = session.subject;
      if (editTopicInput) editTopicInput.value = session.topic;
      if (editDateInput) editDateInput.value = session.date;
      if (editDurationInput) editDurationInput.value = String(session.durationMinutes);
      if (editExamDateInput) {
        editExamDateInput.value = Storage.isValidCalendarDate(session.examDate) ? session.examDate : "";
      }
      editConfidenceGroup.setValue(hasConfidence ? session.confidence : "");
      hideBanner(editModalError);
      openModal("editSessionModal");
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "action-btn action-btn--delete";
    delBtn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg><span>Delete</span>';
    delBtn.addEventListener("click", () => {
      pendingDeleteSessionId = session.id;
      if (deleteSessionSummary) {
        const topicSuffix = session.topic ? ` — ${session.topic}` : "";
        deleteSessionSummary.textContent = `Delete "${session.subject}${topicSuffix}" (${formatDurationLabel(session.durationMinutes, session.durationSeconds)} on ${Storage.formatDisplayDate(session.date)})? This cannot be undone.`;
      }
      openModal("deleteSessionModal");
    });

    actions.append(editBtn, delBtn);
    li.append(identity, track, statusMark, actions);
    return li;
  }

  function renderHistoryPage() {
    populateSubjectControls();
    if (!historyChecklistItems) return;

    const allSessions = Storage.getSessions();
    const query = historySearch ? historySearch.value.trim().toLowerCase() : "";
    const selectedSubject = subjectFilter ? subjectFilter.value : "all";
    const fromDate = dateFromFilter ? dateFromFilter.value : "";
    const toDate = dateToFilter ? dateToFilter.value : "";

    const filtered = allSessions.filter((sess) => {
      if (selectedSubject !== "all" && sess.subject !== selectedSubject) {
        return false;
      }
      if (fromDate && sess.date < fromDate) {
        return false;
      }
      if (toDate && sess.date > toDate) {
        return false;
      }
      if (query) {
        const haystack = `${sess.subject} ${sess.topic}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });

    const totalMinutesShown = filtered.reduce((sum, s) => sum + s.durationMinutes, 0);
    const totalSecondsShown = filtered.reduce(
      (sum, s) => sum + (Number.isFinite(s.durationSeconds) ? s.durationSeconds : Math.round(s.durationMinutes * 60)),
      0
    );

    const countEl = document.getElementById("historyCountText");
    const totalEl = document.getElementById("historyTotalTimeText");
    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? "session" : "sessions"} • Newest first`;
    }
    if (totalEl) {
      totalEl.textContent = `Total Study Time Shown: ${formatDurationLabel(totalMinutesShown, totalSecondsShown)} (${formatMinutesValue(totalMinutesShown)} mins)`;
    }

    historyChecklistItems.innerHTML = "";
    if (filtered.length === 0) {
      historyChecklistItems.hidden = true;
      if (historyEmptyState) {
        historyEmptyState.hidden = false;
        if (historyEmptyTitle && historyEmptyDesc) {
          if (allSessions.length === 0) {
            historyEmptyTitle.textContent = "No Study Sessions Yet";
            historyEmptyDesc.textContent =
              "Add your first study session or use the stopwatch on My Goals to start building your study history.";
          } else {
            historyEmptyTitle.textContent = "No Matching Sessions Found";
            historyEmptyDesc.textContent =
              "Try clearing or adjusting your search text, subject, or date-range filters.";
          }
        }
      }
    } else {
      historyChecklistItems.hidden = false;
      if (historyEmptyState) historyEmptyState.hidden = true;
      filtered.forEach((sess, idx) => {
        historyChecklistItems.appendChild(createChecklistItemElement(sess, idx));
      });
    }

    const stats = Storage.getSummaryStats();
    const setEl = (id, text) => {
      const node = document.getElementById(id);
      if (node) node.textContent = text;
    };

    setEl("historyStatWeeklyHours", `${stats.weeklyHours} hrs`);
    setEl("historyStatTodayTime", `${formatMinutesValue(stats.todayMinutes)} mins`);
    setEl("historyStatTodayMeta", `Target: ${stats.dailyTargetMinutes} mins`);
    setEl("historyStatWeeklyGoal", `${stats.weeklyTargetHours} hrs`);
    setEl("historyStatWeeklyRemaining", `${stats.weeklyRemainingHours} hrs remaining`);
    setEl("historyWeeklyRatio", `${stats.weeklyHours} / ${stats.weeklyTargetHours} hrs`);
    setEl("historyWeeklyRemaining", `${stats.weeklyRemainingHours} hrs remaining`);

    const track = document.getElementById("historyWeeklyTrack");
    const fill = document.getElementById("historyWeeklyFill");
    if (track) track.setAttribute("aria-valuenow", String(stats.weeklyPercent));
    if (fill) fill.style.width = `${stats.weeklyPercent}%`;
  }

  if (historyChecklistItems) {
    renderHistoryPage();

    [historySearch, subjectFilter, dateFromFilter, dateToFilter].forEach((control) => {
      if (control) {
        control.addEventListener("input", renderHistoryPage);
        control.addEventListener("change", renderHistoryPage);
      }
    });

    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", () => {
        if (historySearch) historySearch.value = "";
        if (subjectFilter) subjectFilter.value = "all";
        if (dateFromFilter) dateFromFilter.value = "";
        if (dateToFilter) dateToFilter.value = "";
        renderHistoryPage();
      });
    }

    if (clearEditExamDateBtn && editExamDateInput) {
      clearEditExamDateBtn.addEventListener("click", () => {
        editExamDateInput.value = "";
        hideBanner(editModalError);
      });
    }

    function applyEditSessionUpdate(id, updates) {
      const result = Storage.updateSession(id, updates);
      if (!result.ok) {
        showBanner(editModalError, result.error || "Unable to update session.", "error");
        openModal("editSessionModal");
        return;
      }
      closeAllModals();
      refreshAllViews();
    }

    if (editSessionForm) {
      editSessionForm.addEventListener("submit", (event) => {
        event.preventDefault();
        hideBanner(editModalError);

        const id = editSessionId ? editSessionId.value : "";
        const subj = editSubjectSelect ? editSubjectSelect.value.trim() : "";
        if (!subj) {
          showBanner(editModalError, "Please select a subject.", "error");
          return;
        }

        if (!editDateInput || editDateInput.validity.badInput || !Storage.isValidCalendarDate(editDateInput.value)) {
          showBanner(editModalError, "Please enter a valid calendar study date.", "error");
          return;
        }

        if (!editDurationInput || editDurationInput.validity.badInput || Storage.parsePositiveDuration(editDurationInput.value) === null) {
          showBanner(editModalError, "Duration must be a positive number of minutes (up to 1440).", "error");
          return;
        }

        const confVal = editConfidenceGroup.getValue();
        if (!Storage.isValidConfidence(confVal)) {
          showBanner(editModalError, "Please select a confidence rating from 1 to 5.", "error");
          return;
        }

        let examVal = null;
        if (editExamDateInput) {
          if (editExamDateInput.validity.badInput) {
            showBanner(editModalError, "Please enter a valid calendar exam date.", "error");
            return;
          }
          const trimmedExam = editExamDateInput.value.trim();
          if (trimmedExam !== "") {
            if (!Storage.isValidCalendarDate(trimmedExam)) {
              showBanner(editModalError, "Please enter a valid calendar exam date.", "error");
              return;
            }
            examVal = trimmedExam;
          }
        }

        const parsedEditDuration = Storage.parsePositiveDuration(editDurationInput.value);
        const updatePayload = {
          subject: subj,
          topic: editTopicInput ? editTopicInput.value : "",
          date: editDateInput.value,
          durationMinutes: parsedEditDuration,
          confidence: Number(confVal),
          examDate: examVal
        };

        if (examVal !== null) {
          const conflict = Storage.checkExamDateConflict(subj, examVal, id);
          if (conflict.hasConflict) {
            openExamConflictDialog(subj, conflict.existingDates, examVal, {
              onUseNew: () => {
                Storage.resolveSubjectExamConflict(subj, examVal);
                applyEditSessionUpdate(id, updatePayload);
              },
              onKeepExisting: () => {
                const keepDate = conflict.existingDates[0];
                if (conflict.existingDates.length > 1) {
                  Storage.resolveSubjectExamConflict(subj, keepDate);
                }
                applyEditSessionUpdate(id, Object.assign({}, updatePayload, { examDate: keepDate }));
              }
            });
            return;
          }
        }

        applyEditSessionUpdate(id, updatePayload);
      });
    }

    if (confirmDeleteSessionBtn) {
      confirmDeleteSessionBtn.addEventListener("click", () => {
        if (pendingDeleteSessionId) {
          Storage.deleteSession(pendingDeleteSessionId);
          pendingDeleteSessionId = null;
        }
        closeAllModals();
        refreshAllViews();
      });
    }
  }

  /* ------------------------------------------------------------------------
     7. Settings Page (settings.html): Profile, Export, Import & Delete All
     ------------------------------------------------------------------------ */
  const studentNameInput = document.getElementById("studentNameInput");
  const saveProfileBtn = document.getElementById("saveProfileBtn");
  const customSubjectSettingsInput = document.getElementById("customSubjectSettingsInput");
  const addCustomSubjectSettingsBtn = document.getElementById("addCustomSubjectSettingsBtn");
  const customSubjectsSettingsList = document.getElementById("customSubjectsSettingsList");
  const exportDataBtn = document.getElementById("exportDataBtn");
  const importDataBtn = document.getElementById("importDataBtn");
  const importFileInput = document.getElementById("importFileInput");
  const importSummaryList = document.getElementById("importSummaryList");
  const importConflictBox = document.getElementById("importConflictBox");
  const importConflictList = document.getElementById("importConflictList");
  const importReplaceConfirmRow = document.getElementById("importReplaceConfirmRow");
  const confirmImportReplaceCheck = document.getElementById("confirmImportReplaceCheck");
  const confirmImportMergeBtn = document.getElementById("confirmImportMergeBtn");
  const confirmImportReplaceBtn = document.getElementById("confirmImportReplaceBtn");
  const confirmDeleteAllBtn = document.getElementById("confirmDeleteAllBtn");
  const settingsFeedback = document.getElementById("settingsFeedback");

  let pendingImportBackup = null;

  if (studentNameInput) {
    studentNameInput.value = Storage.getProfile().name;
  }

  if (saveProfileBtn && studentNameInput) {
    saveProfileBtn.addEventListener("click", () => {
      const result = Storage.saveProfile({ name: studentNameInput.value });
      if (!result.ok) {
        showBanner(settingsFeedback, result.error, "error");
        return;
      }
      studentNameInput.value = result.profile.name;
      refreshAllViews();
      showBanner(settingsFeedback, `Student name saved as "${result.profile.name}".`, "success");
    });
  }

  function renderCustomSubjectsSettings() {
    if (!customSubjectsSettingsList) return;
    const allSubjects = Storage.getSubjects();
    const defaultsSet = new Set(Storage.DEFAULT_SUBJECTS);
    customSubjectsSettingsList.innerHTML = "";

    allSubjects.forEach((subj) => {
      const chip = document.createElement("span");
      chip.className = "custom-subject-chip";
      const label = document.createElement("span");
      label.textContent = subj;
      chip.appendChild(label);

      if (!defaultsSet.has(subj)) {
        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "custom-subject-chip__remove";
        rmBtn.setAttribute("aria-label", `Remove ${subj}`);
        rmBtn.textContent = "×";
        rmBtn.addEventListener("click", () => {
          Storage.removeCustomSubject(subj);
          refreshAllViews();
          showBanner(
            settingsFeedback,
            `Removed "${subj}" from your active subjects list. Historical records were kept intact.`,
            "success"
          );
        });
        chip.appendChild(rmBtn);
      }

      customSubjectsSettingsList.appendChild(chip);
    });
  }

  if (customSubjectsSettingsList) {
    renderCustomSubjectsSettings();
  }

  if (addCustomSubjectSettingsBtn && customSubjectSettingsInput) {
    addCustomSubjectSettingsBtn.addEventListener("click", () => {
      const res = Storage.addCustomSubject(customSubjectSettingsInput.value);
      if (!res.ok) {
        showBanner(settingsFeedback, res.error, "error");
        return;
      }
      customSubjectSettingsInput.value = "";
      refreshAllViews();
      showBanner(settingsFeedback, `Added custom subject "${res.subject}".`, "success");
    });
  }

  async function findUniqueBackupFilename(dirHandle, basePrefix) {
    for (let idx = 1; idx < 1000; idx += 1) {
      const candidate = idx === 1 ? `${basePrefix}.json` : `${basePrefix} (${idx}).json`;
      try {
        await dirHandle.getFileHandle(candidate, { create: false });
        // Exists -> continue checking next index so we never overwrite an existing file
      } catch (err) {
        if (err && err.name === "NotFoundError") {
          return candidate;
        }
        throw err;
      }
    }
    return `${basePrefix} (${Date.now()}).json`;
  }

  function triggerFallbackBackupDownload(jsonText, filename, sessionCount) {
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showBanner(
      settingsFeedback,
      `Folder selection is unavailable in this browser context. Downloaded "${filename}" (${sessionCount} study ${sessionCount === 1 ? "session" : "sessions"}) to your browser's Downloads folder — move it into a "Buddy & Study Backup" folder.`,
      "success"
    );
  }

  if (exportDataBtn) {
    exportDataBtn.addEventListener("click", async () => {
      hideBanner(settingsFeedback);
      const payload = Storage.exportAllData();
      const jsonText = JSON.stringify(payload, null, 2);
      const basePrefix = `Buddy & Study Backup - ${Storage.getTodayISO()}`;
      const fallbackFilename = `${basePrefix}.json`;

      if (typeof window.showDirectoryPicker === "function") {
        try {
          const pickedDir = await window.showDirectoryPicker({ mode: "readwrite" });
          const targetDir = pickedDir.name === "Buddy & Study Backup"
            ? pickedDir
            : await pickedDir.getDirectoryHandle("Buddy & Study Backup", { create: true });

          const uniqueFilename = await findUniqueBackupFilename(targetDir, basePrefix);
          const fileHandle = await targetDir.getFileHandle(uniqueFilename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(jsonText);
          await writable.close();

          const folderDisplay = pickedDir.name === "Buddy & Study Backup"
            ? "Buddy & Study Backup"
            : `${pickedDir.name}/Buddy & Study Backup`;

          showBanner(
            settingsFeedback,
            `Backup confirmed saved in "${folderDisplay}/${uniqueFilename}" (${payload.sessions.length} study ${payload.sessions.length === 1 ? "session" : "sessions"}).`,
            "success"
          );
          return;
        } catch (err) {
          if (err && err.name === "AbortError") {
            showBanner(
              settingsFeedback,
              "Export cancelled: no folder was selected, so no backup file was written.",
              "error"
            );
            return;
          }
          // Fall through cleanly to browser download fallback for SecurityError / unsupported contexts
        }
      }

      triggerFallbackBackupDownload(jsonText, fallbackFilename, payload.sessions.length);
    });
  }

  function handleParsedImportText(rawText) {
    hideBanner(settingsFeedback);
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (error) {
      showBanner(settingsFeedback, "Import failed: selected file is not valid JSON.", "error");
      return;
    }

    const validation = Storage.validateBackupData(parsed);
    if (!validation.ok) {
      showBanner(settingsFeedback, validation.error, "error");
      return;
    }

    const backup = validation.backup;
    const analysis = Storage.analyzeImport(backup);
    pendingImportBackup = backup;

    if (importSummaryList) {
      importSummaryList.innerHTML = "";
      const summaryLines = [
        `Sessions in backup: ${analysis.totalInBackup} (${analysis.newSessionsCount} new, ${analysis.duplicateSessionsCount} duplicate${analysis.duplicateSessionsCount === 1 ? "" : "s"} skipped in merge)`
      ];
      if (backup.profile) {
        summaryLines.push(`Student Name in backup: "${backup.profile.name}"`);
      }
      if (backup.goals) {
        summaryLines.push(`Goals in backup: ${backup.goals.weeklyHours} hrs/week, ${backup.goals.dailyMinutes} mins/day`);
      }
      if (backup.settings) {
        summaryLines.push(`Smart Alerts in backup: ${backup.settings.smartAlerts ? "ON" : "OFF"}`);
      }
      summaryLines.forEach((line) => {
        const div = document.createElement("div");
        div.textContent = line;
        importSummaryList.appendChild(div);
      });
    }

    if (confirmImportReplaceCheck) {
      confirmImportReplaceCheck.checked = false;
    }
    if (confirmImportReplaceBtn) {
      confirmImportReplaceBtn.disabled = true;
    }

    if (importConflictBox && importConflictList) {
      importConflictList.innerHTML = "";
      if (analysis.hasConflicts) {
        analysis.conflicts.forEach((msg) => {
          const li = document.createElement("li");
          li.textContent = msg;
          importConflictList.appendChild(li);
        });
        importConflictBox.hidden = false;
        if (importReplaceConfirmRow) importReplaceConfirmRow.hidden = false;
        if (confirmImportReplaceBtn) confirmImportReplaceBtn.hidden = false;
      } else {
        importConflictBox.hidden = true;
        if (importReplaceConfirmRow) importReplaceConfirmRow.hidden = true;
        if (confirmImportReplaceBtn) confirmImportReplaceBtn.hidden = true;
      }
    }

    openModal("importConfirmModal");
  }

  if (importDataBtn && importFileInput) {
    importDataBtn.addEventListener("click", () => {
      importFileInput.value = "";
      importFileInput.click();
    });

    importFileInput.addEventListener("change", () => {
      const file = importFileInput.files && importFileInput.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        handleParsedImportText(String(reader.result || ""));
      };
      reader.onerror = () => {
        showBanner(settingsFeedback, "Import failed: could not read the selected file.", "error");
      };
      reader.readAsText(file);
    });
  }

  function finishImport(mode) {
    if (!pendingImportBackup) return;
    const outcome = Storage.importBackupData(pendingImportBackup, mode);
    pendingImportBackup = null;
    closeAllModals();
    refreshAllViews();

    if (outcome.mode === "replace") {
      showBanner(
        settingsFeedback,
        `Backup restored (Replace mode): ${outcome.totalSessions} study ${outcome.totalSessions === 1 ? "session" : "sessions"}, profile, goals, and settings updated.`,
        "success"
      );
    } else {
      showBanner(
        settingsFeedback,
        `Backup merged safely: added ${outcome.addedCount} new ${outcome.addedCount === 1 ? "session" : "sessions"} (${outcome.skippedDuplicates} duplicate${outcome.skippedDuplicates === 1 ? "" : "s"} skipped). Existing data preserved.`,
        "success"
      );
    }
  }

  if (confirmImportMergeBtn) {
    confirmImportMergeBtn.addEventListener("click", () => finishImport("merge"));
  }
  if (confirmImportReplaceCheck && confirmImportReplaceBtn) {
    confirmImportReplaceCheck.addEventListener("change", () => {
      confirmImportReplaceBtn.disabled = !confirmImportReplaceCheck.checked;
    });
  }
  if (confirmImportReplaceBtn) {
    confirmImportReplaceBtn.addEventListener("click", () => {
      if (confirmImportReplaceCheck && !confirmImportReplaceCheck.checked) {
        return;
      }
      finishImport("replace");
    });
  }

  if (confirmDeleteAllBtn) {
    confirmDeleteAllBtn.addEventListener("click", () => {
      Storage.clearAllData();
      clearDismissedPopupSignature();
      saveNotifiedSubjectGoalSet(new Set());
      refreshAllViews();
      closeAllModals();
      showBanner(
        settingsFeedback,
        "All study sessions and custom settings have been deleted.",
        "success"
      );
    });
  }

  /* ------------------------------------------------------------------------
     8. Automatic Cross-Page / Live Refresh Listeners
     ------------------------------------------------------------------------ */
  function refreshAllViews() {
    pruneNotifiedSubjectGoalKeys(Storage.getSubjectDailyStats().items);
    populateSubjectControls();
    renderAlertState();
    renderDashboard();
    renderHistoryPage();
    renderRecentLogsCard();
    if (typeof renderCustomSubjectsSettings === "function") {
      renderCustomSubjectsSettings();
    }
    if (typeof updateAddExamDateHint === "function") {
      updateAddExamDateHint();
    }
    if (studentNameInput) {
      studentNameInput.value = Storage.getProfile().name;
    }
  }

  window.addEventListener("storage", refreshAllViews);
  window.addEventListener("pageshow", refreshAllViews);
  window.addEventListener("focus", refreshAllViews);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshAllViews();
    }
  });
})();
