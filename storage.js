

(function (global) {
  "use strict";

  const STORAGE_KEYS = {
    PROFILE: "buddyStudy_profile",
    SESSIONS: "buddyStudy_sessions",
    GOALS: "buddyStudy_goals",
    SETTINGS: "buddyStudy_settings",
    SUBJECTS: "buddyStudy_subjects",
    SUBJECT_GOALS: "buddyStudy_subjectGoals",
    SUBJECT_GOAL_NOTIFIED: "buddyStudy_subjectGoalNotified",
    ACTIVE_TIMER: "buddyStudy_activeTimer"
  };

  const DEFAULT_PROFILE = {
    name: "Student"
  };

  const DEFAULT_GOALS = {
    weeklyHours: 14,
    dailyMinutes: 120
  };

  const DEFAULT_SETTINGS = {
    smartAlerts: true
  };

  const DEFAULT_SUBJECTS = [
    "Mathematics",
    "Science",
    "English",
    "Social Science",
    "Computer Science",
    "Other"
  ];

  const VALID_SUBJECTS = DEFAULT_SUBJECTS;

  const CORE_ALERT_SUBJECTS = [
    "Mathematics",
    "Science",
    "English",
    "Social Science",
    "Computer Science"
  ];

  /* ------------------------------------------------------------------------
     Date & Validation Helpers
     ------------------------------------------------------------------------ */

  function toLocalISODate(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function getTodayISO() {
    return toLocalISODate(new Date());
  }

  function getOffsetISODate(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return toLocalISODate(d);
  }

  /**
   * Checks YYYY-MM-DD syntax AND verifies it is a real calendar date
   * (rejects impossible dates such as 2026-02-30, 2026-13-01, 2026-04-31).
   */
  function isValidCalendarDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }
    const parts = value.split("-").map(Number);
    const year = parts[0];
    const month = parts[1];
    const day = parts[2];

    if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
      return false;
    }

    const d = new Date(year, month - 1, day);
    return (
      d.getFullYear() === year &&
      d.getMonth() === month - 1 &&
      d.getDate() === day
    );
  }

  function isValidConfidence(value) {
    if (value === null || value === undefined || value === "" || typeof value === "boolean") {
      return false;
    }
    const num = Number(value);
    return Number.isInteger(num) && num >= 1 && num <= 5;
  }

  function parsePositiveInt(value) {
    if (value === null || value === undefined || typeof value === "boolean") {
      return null;
    }
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num <= 0) {
      return null;
    }
    return num;
  }

  function parsePositiveNumber(value) {
    if (value === null || value === undefined || typeof value === "boolean") {
      return null;
    }
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) {
      return null;
    }
    return Math.round(num * 10) / 10;
  }

  /**
   * Parses positive duration in minutes keeping up to 3 decimal places
   * so sub-minute timer durations (e.g. 15s = 0.25 mins) are preserved accurately.
   */
  function parsePositiveDuration(value) {
    if (value === null || value === undefined || typeof value === "boolean") {
      return null;
    }
    const trimmed = String(value).trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) {
      return null;
    }
    const rounded = Math.round(num * 1000) / 1000;
    return rounded > 0 ? rounded : 0.001;
  }

  function formatDisplayDate(isoDate) {
    if (!isValidCalendarDate(isoDate)) return "Unknown date";
    const parts = isoDate.split("-").map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric"
    });
  }

  /**
   * Computes exact whole-day calendar difference (toISO - fromISO) using UTC dates
   * so daylight saving transitions never cause off-by-one countdown errors.
   */
  function diffCalendarDays(fromISO, toISO) {
    if (!isValidCalendarDate(fromISO) || !isValidCalendarDate(toISO)) {
      return null;
    }
    const f = fromISO.split("-").map(Number);
    const t = toISO.split("-").map(Number);
    const utcFrom = Date.UTC(f[0], f[1] - 1, f[2]);
    const utcTo = Date.UTC(t[0], t[1] - 1, t[2]);
    return Math.round((utcTo - utcFrom) / 86400000);
  }

  function generateSessionId() {
    const randomPart = Math.random().toString(36).slice(2, 7);
    return `sess_${Date.now()}_${randomPart}`;
  }

  function cloneValue(val) {
    return JSON.parse(JSON.stringify(val));
  }

  /* ------------------------------------------------------------------------
     Safe localStorage Read / Write Helpers
     ------------------------------------------------------------------------ */

  function readJSON(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw === null || raw === "") {
        return cloneValue(fallback);
      }
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : cloneValue(fallback);
    } catch (error) {
      return cloneValue(fallback);
    }
  }

  function writeJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  /* ------------------------------------------------------------------------
     Sanitizers (Backward-Compatible & Corruption-Safe)
     ------------------------------------------------------------------------ */

  function sanitizeProfile(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return cloneValue(DEFAULT_PROFILE);
    }
    const cleanName = typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim().slice(0, 60)
      : DEFAULT_PROFILE.name;
    return { name: cleanName };
  }

  function sanitizeGoals(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return cloneValue(DEFAULT_GOALS);
    }
    const weekly = parsePositiveNumber(raw.weeklyHours);
    const daily = parsePositiveInt(raw.dailyMinutes);
    return {
      weeklyHours: weekly !== null ? weekly : DEFAULT_GOALS.weeklyHours,
      dailyMinutes: daily !== null ? daily : DEFAULT_GOALS.dailyMinutes
    };
  }

  function sanitizeSettings(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return cloneValue(DEFAULT_SETTINGS);
    }
    return {
      smartAlerts: typeof raw.smartAlerts === "boolean" ? raw.smartAlerts : DEFAULT_SETTINGS.smartAlerts
    };
  }

  function normalizeSessionSource(rawSource) {
    return rawSource === "timer" ? "timer" : "manual";
  }

  /**
   * Sanitizes a stored session record.
   * Preserves historical sessions that do not have a confidence rating (sets confidence: null)
   * and defaults legacy records without a source tag safely to "manual" without inventing timer time.
   */
  function sanitizeStoredSession(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return null;
    }
    const duration = parsePositiveDuration(raw.durationMinutes);
    if (duration === null || duration > 1440) {
      return null;
    }
    const rawSecs = parsePositiveInt(raw.durationSeconds);
    const durationSeconds = rawSecs !== null ? rawSecs : Math.max(1, Math.round(duration * 60));

    const subject = typeof raw.subject === "string" && raw.subject.trim()
      ? raw.subject.trim()
      : "Other";
    const topic = typeof raw.topic === "string" ? raw.topic.trim().slice(0, 120) : "";
    const date = isValidCalendarDate(raw.date) ? raw.date : getTodayISO();
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : generateSessionId();
    const createdAt = typeof raw.createdAt === "string" && raw.createdAt.trim()
      ? raw.createdAt
      : new Date().toISOString();

    let confidence = null;
    if (isValidConfidence(raw.confidence)) {
      confidence = Number(raw.confidence);
    }

    const examDate = isValidCalendarDate(raw.examDate) ? raw.examDate : null;

    return {
      id: id,
      subject: subject,
      topic: topic,
      date: date,
      durationMinutes: duration,
      durationSeconds: durationSeconds,
      confidence: confidence,
      examDate: examDate,
      source: normalizeSessionSource(raw.source),
      createdAt: createdAt
    };
  }

  function sortSessionsNewestFirst(list) {
    return list.slice().sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  function sessionSignature(sess) {
    return [
      sess.subject,
      sess.topic || "",
      sess.date,
      String(sess.durationMinutes),
      sess.confidence === null || sess.confidence === undefined ? "" : String(sess.confidence),
      sess.examDate || "",
      normalizeSessionSource(sess.source)
    ].join("|");
  }

  /* ------------------------------------------------------------------------
     Public Profile, Subjects, Goals & Settings API
     ------------------------------------------------------------------------ */

  function sanitizeCustomSubjects(raw) {
    if (!Array.isArray(raw)) return [];
    const seenLower = new Set(DEFAULT_SUBJECTS.map((s) => s.toLowerCase()));
    const result = [];
    raw.forEach((item) => {
      if (typeof item !== "string") return;
      const trimmed = item.trim().slice(0, 50);
      const lower = trimmed.toLowerCase();
      if (!trimmed || lower === "all" || seenLower.has(lower)) return;
      seenLower.add(lower);
      result.push(trimmed);
    });
    return result;
  }

  function sanitizeSubjectGoals(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return {};
    }
    const clean = {};
    Object.keys(raw).forEach((subj) => {
      const name = typeof subj === "string" ? subj.trim() : "";
      const mins = parsePositiveNumber(raw[subj]);
      if (name && mins !== null && mins <= 1440) {
        clean[name] = mins;
      }
    });
    return clean;
  }

  function initStorage() {
    // Only seed missing/invalid keys safely; never overwrite valid existing data
    const rawProfile = readJSON(STORAGE_KEYS.PROFILE, null);
    if (rawProfile === null || typeof rawProfile !== "object" || Array.isArray(rawProfile)) {
      writeJSON(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE);
    } else if (rawProfile.isCustom !== true && rawProfile.name === "Alex") {
      // Upgrade untouched legacy default profile ("Alex") -> "Student"
      writeJSON(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE);
    }

    const rawGoals = readJSON(STORAGE_KEYS.GOALS, null);
    if (rawGoals === null || typeof rawGoals !== "object" || Array.isArray(rawGoals)) {
      writeJSON(STORAGE_KEYS.GOALS, DEFAULT_GOALS);
    } else if (
      rawGoals.isCustom !== true &&
      rawGoals.weeklyHours === 15 &&
      rawGoals.dailyMinutes === 75
    ) {
      // Upgrade untouched legacy default (15h / 75m) -> 14h / 120m without disturbing sessions or custom goals
      writeJSON(STORAGE_KEYS.GOALS, DEFAULT_GOALS);
    }

    if (global.localStorage.getItem(STORAGE_KEYS.SETTINGS) === null) {
      writeJSON(STORAGE_KEYS.SETTINGS, getSettings());
    }
    if (global.localStorage.getItem(STORAGE_KEYS.SESSIONS) === null) {
      writeJSON(STORAGE_KEYS.SESSIONS, []);
    }
    if (global.localStorage.getItem(STORAGE_KEYS.SUBJECTS) === null) {
      writeJSON(STORAGE_KEYS.SUBJECTS, []);
    }
    if (global.localStorage.getItem(STORAGE_KEYS.SUBJECT_GOALS) === null) {
      writeJSON(STORAGE_KEYS.SUBJECT_GOALS, {});
    }
  }

  function getProfile() {
    return sanitizeProfile(readJSON(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE));
  }

  function saveProfile(updates) {
    if (!updates || typeof updates.name !== "string" || !updates.name.trim()) {
      return { ok: false, error: "Please enter a valid student name." };
    }
    const clean = sanitizeProfile({ name: updates.name });
    writeJSON(STORAGE_KEYS.PROFILE, {
      name: clean.name,
      isCustom: true
    });
    return { ok: true, profile: clean };
  }

  function getCustomSubjects() {
    return sanitizeCustomSubjects(readJSON(STORAGE_KEYS.SUBJECTS, []));
  }

  function getSubjects() {
    return DEFAULT_SUBJECTS.concat(getCustomSubjects());
  }

  function addCustomSubject(rawName) {
    const trimmed = typeof rawName === "string" ? rawName.trim().slice(0, 50) : "";
    if (!trimmed) {
      return { ok: false, error: "Please enter a subject name." };
    }
    if (trimmed.toLowerCase() === "all" || trimmed.toLowerCase() === "all subjects") {
      return { ok: false, error: "That name is reserved. Please choose a different subject name." };
    }
    const currentAll = getSubjects();
    const exists = currentAll.some((s) => s.toLowerCase() === trimmed.toLowerCase());
    if (exists) {
      return { ok: false, error: `"${trimmed}" already exists in your subjects list.` };
    }
    const custom = getCustomSubjects();
    custom.push(trimmed);
    writeJSON(STORAGE_KEYS.SUBJECTS, custom);
    return { ok: true, subject: trimmed, subjects: getSubjects() };
  }

  function removeCustomSubject(subjectName) {
    const trimmed = typeof subjectName === "string" ? subjectName.trim() : "";
    if (!trimmed) return { ok: false, error: "Subject name is required." };
    if (DEFAULT_SUBJECTS.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
      return { ok: false, error: "Default subjects cannot be removed." };
    }
    const custom = getCustomSubjects();
    const next = custom.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
    if (next.length === custom.length) {
      return { ok: false, error: "Custom subject not found." };
    }
    writeJSON(STORAGE_KEYS.SUBJECTS, next);
    // Preserve all historical sessions untouched!
    return { ok: true, subjects: getSubjects() };
  }

  function getSubjectGoals() {
    return sanitizeSubjectGoals(readJSON(STORAGE_KEYS.SUBJECT_GOALS, {}));
  }

  function saveSubjectGoal(subject, targetMinutes) {
    const subj = typeof subject === "string" ? subject.trim() : "";
    if (!subj) {
      return { ok: false, error: "Please select a subject for the daily target." };
    }
    const parsed = parsePositiveNumber(targetMinutes);
    if (parsed === null || parsed > 1440) {
      return { ok: false, error: "Subject daily target must be a positive number of minutes (up to 1440)." };
    }

    const prevStats = getSubjectDailyStats();
    const prevItem = prevStats.items.find((it) => it.subject === subj);
    const current = getSubjectGoals();
    current[subj] = parsed;
    writeJSON(STORAGE_KEYS.SUBJECT_GOALS, current);

    if (prevItem && prevItem.isCompleted && prevItem.completedMinutesExact >= parsed) {
      const todayISO = getTodayISO();
      if (hasSubjectGoalNotified(`${todayISO}|${subj}|${prevItem.targetMinutes}`)) {
        markSubjectGoalNotified(`${todayISO}|${subj}|${parsed}`);
      }
    }

    return { ok: true, subject: subj, targetMinutes: parsed, subjectGoals: current };
  }

  function removeSubjectGoal(subject) {
    const subj = typeof subject === "string" ? subject.trim() : "";
    const current = getSubjectGoals();
    if (!Object.prototype.hasOwnProperty.call(current, subj)) {
      return false;
    }
    delete current[subj];
    writeJSON(STORAGE_KEYS.SUBJECT_GOALS, current);
    return true;
  }

  function getSubjectGoalNotifiedKeys() {
    const raw = readJSON(STORAGE_KEYS.SUBJECT_GOAL_NOTIFIED, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter((item) => typeof item === "string" && item.trim() !== "");
  }

  function hasSubjectGoalNotified(key) {
    return Boolean(key && getSubjectGoalNotifiedKeys().includes(key));
  }

  function markSubjectGoalNotified(key) {
    if (!key) return;
    const keys = getSubjectGoalNotifiedKeys();
    if (!keys.includes(key)) {
      keys.push(key);
      writeJSON(STORAGE_KEYS.SUBJECT_GOAL_NOTIFIED, keys);
    }
  }

  function pruneSubjectGoalNotifiedKeys(items) {
    const todayISO = getTodayISO();
    const completedKeys = new Set(
      (items || [])
        .filter((it) => it.isCompleted)
        .map((it) => `${todayISO}|${it.subject}|${it.targetMinutes}`)
    );
    const current = getSubjectGoalNotifiedKeys();
    const next = current.filter((key) => completedKeys.has(key));
    if (next.length !== current.length) {
      writeJSON(STORAGE_KEYS.SUBJECT_GOAL_NOTIFIED, next);
    }
  }

  function getSubjectDailyStats() {
    const sessions = getSessions();
    const subjectGoals = getSubjectGoals();
    const todayISO = getTodayISO();

    const timerCompletedBySubject = {};
    const manualBySubject = {};
    const totalBySubject = {};

    sessions.forEach((sess) => {
      if (sess.date === todayISO) {
        totalBySubject[sess.subject] = (totalBySubject[sess.subject] || 0) + sess.durationMinutes;
        if (sess.source === "timer") {
          timerCompletedBySubject[sess.subject] =
            (timerCompletedBySubject[sess.subject] || 0) + sess.durationMinutes;
        } else {
          manualBySubject[sess.subject] =
            (manualBySubject[sess.subject] || 0) + sess.durationMinutes;
        }
      }
    });

    const items = Object.keys(subjectGoals).map((subj) => {
      const target = subjectGoals[subj];
      const exactCompleted = timerCompletedBySubject[subj] || 0;
      const completedRounded = Math.round(exactCompleted * 100) / 100;
      const manualRounded = Math.round((manualBySubject[subj] || 0) * 100) / 100;
      const remainingExact = Math.max(0, target - exactCompleted);
      const remainingRounded = Math.round(remainingExact * 100) / 100;
      const percent = target > 0 ? Math.min(100, Math.round((exactCompleted / target) * 100)) : 0;
      return {
        subject: subj,
        targetMinutes: target,
        completedMinutesExact: exactCompleted,
        completedMinutes: completedRounded,
        manualMinutes: manualRounded,
        remainingMinutesExact: remainingExact,
        remainingMinutes: remainingRounded,
        percent: percent,
        isCompleted: remainingExact <= 0
      };
    });

    items.sort((a, b) => a.subject.localeCompare(b.subject));
    return {
      todayISO: todayISO,
      completedBySubject: timerCompletedBySubject,
      timerCompletedBySubject: timerCompletedBySubject,
      manualBySubject: manualBySubject,
      totalBySubject: totalBySubject,
      items: items
    };
  }

  function getActiveTimerState() {
    return readJSON(STORAGE_KEYS.ACTIVE_TIMER, null);
  }

  function saveActiveTimerState(state) {
    if (!state || typeof state !== "object") {
      clearActiveTimerState();
      return;
    }
    writeJSON(STORAGE_KEYS.ACTIVE_TIMER, state);
  }

  function clearActiveTimerState() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.ACTIVE_TIMER);
    } catch (error) {
      // Ignore storage removal errors
    }
  }

  function getGoals() {
    return sanitizeGoals(readJSON(STORAGE_KEYS.GOALS, DEFAULT_GOALS));
  }

  function saveGoals(updates) {
    if (!updates || typeof updates !== "object") {
      return { ok: false, error: "Invalid goal values." };
    }
    const current = getGoals();

    let nextWeekly = current.weeklyHours;
    if (updates.weeklyHours !== undefined) {
      const parsedWeekly = parsePositiveNumber(updates.weeklyHours);
      if (parsedWeekly === null || parsedWeekly > 168) {
        return { ok: false, error: "Weekly goal must be a positive number of hours (up to 168)." };
      }
      nextWeekly = parsedWeekly;
    }

    let nextDaily = current.dailyMinutes;
    if (updates.dailyMinutes !== undefined) {
      const parsedDaily = parsePositiveInt(updates.dailyMinutes);
      if (parsedDaily === null || parsedDaily > 1440) {
        return { ok: false, error: "Daily goal must be a positive whole number of minutes (up to 1440)." };
      }
      nextDaily = parsedDaily;
    }

    const saved = {
      weeklyHours: nextWeekly,
      dailyMinutes: nextDaily
    };
    writeJSON(STORAGE_KEYS.GOALS, {
      weeklyHours: saved.weeklyHours,
      dailyMinutes: saved.dailyMinutes,
      isCustom: true
    });
    return { ok: true, goals: saved };
  }

  function getSettings() {
    return sanitizeSettings(readJSON(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS));
  }

  function saveSettings(updates) {
    const current = getSettings();
    const merged = sanitizeSettings({
      smartAlerts: updates && typeof updates.smartAlerts === "boolean"
        ? updates.smartAlerts
        : current.smartAlerts
    });
    writeJSON(STORAGE_KEYS.SETTINGS, merged);
    return merged;
  }

  /* ------------------------------------------------------------------------
     Study Sessions CRUD (Strict Validation)
     ------------------------------------------------------------------------ */

  function getSessions() {
    const rawList = readJSON(STORAGE_KEYS.SESSIONS, []);
    if (!Array.isArray(rawList)) {
      return [];
    }
    const seenIds = new Set();
    const clean = [];

    rawList.forEach((item) => {
      const sanitized = sanitizeStoredSession(item);
      if (sanitized && !seenIds.has(sanitized.id)) {
        seenIds.add(sanitized.id);
        clean.push(sanitized);
      }
    });

    return sortSessionsNewestFirst(clean);
  }

  function saveSessionsList(sessions) {
    const sorted = sortSessionsNewestFirst(sessions);
    writeJSON(STORAGE_KEYS.SESSIONS, sorted);
    return sorted;
  }

  function validateSessionInput(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return { ok: false, error: "Invalid study session data." };
    }

    const subject = typeof input.subject === "string" ? input.subject.trim() : "";
    if (!subject) {
      return { ok: false, error: "Please select a subject." };
    }

    if (!isValidCalendarDate(input.date)) {
      return { ok: false, error: "Please enter a valid calendar study date (YYYY-MM-DD)." };
    }

    const duration = parsePositiveDuration(input.durationMinutes);
    if (duration === null || duration > 1440) {
      return { ok: false, error: "Study duration must be a positive number of minutes (up to 1440)." };
    }
    const rawSecs = parsePositiveInt(input.durationSeconds);
    const durationSeconds = rawSecs !== null ? rawSecs : Math.max(1, Math.round(duration * 60));

    if (!isValidConfidence(input.confidence)) {
      return { ok: false, error: "Please select a confidence rating between 1 and 5." };
    }

    let examDate = null;
    if (input.examDate !== undefined && input.examDate !== null && String(input.examDate).trim() !== "") {
      const trimmedExam = String(input.examDate).trim();
      if (!isValidCalendarDate(trimmedExam)) {
        return { ok: false, error: "Please enter a valid calendar exam date (YYYY-MM-DD)." };
      }
      examDate = trimmedExam;
    }

    const topic = typeof input.topic === "string" ? input.topic.trim().slice(0, 120) : "";

    return {
      ok: true,
      cleaned: {
        subject: subject,
        topic: topic,
        date: input.date,
        durationMinutes: duration,
        durationSeconds: durationSeconds,
        confidence: Number(input.confidence),
        examDate: examDate,
        source: normalizeSessionSource(input.source)
      }
    };
  }

  function addSession(input) {
    const validation = validateSessionInput(input);
    if (!validation.ok) {
      return validation;
    }

    const existing = getSessions();
    let newId = typeof input.id === "string" && input.id.trim() ? input.id.trim() : generateSessionId();
    if (existing.some((item) => item.id === newId)) {
      newId = generateSessionId();
    }

    const session = {
      id: newId,
      subject: validation.cleaned.subject,
      topic: validation.cleaned.topic,
      date: validation.cleaned.date,
      durationMinutes: validation.cleaned.durationMinutes,
      durationSeconds: validation.cleaned.durationSeconds,
      confidence: validation.cleaned.confidence,
      examDate: validation.cleaned.examDate,
      source: validation.cleaned.source,
      createdAt: new Date().toISOString()
    };

    existing.unshift(session);
    saveSessionsList(existing);
    return { ok: true, session: session };
  }

  function updateSession(id, updates) {
    if (!id || !updates || typeof updates !== "object") {
      return { ok: false, error: "Missing session ID or updates." };
    }

    const sessions = getSessions();
    const idx = sessions.findIndex((item) => item.id === id);
    if (idx === -1) {
      return { ok: false, error: "Study session not found." };
    }

    const current = sessions[idx];
    const nextDur = updates.durationMinutes !== undefined ? updates.durationMinutes : current.durationMinutes;
    const durationUnchanged = updates.durationMinutes === undefined || Number(updates.durationMinutes) === current.durationMinutes;
    const candidate = {
      subject: updates.subject !== undefined ? updates.subject : current.subject,
      topic: updates.topic !== undefined ? updates.topic : current.topic,
      date: updates.date !== undefined ? updates.date : current.date,
      durationMinutes: nextDur,
      durationSeconds: updates.durationSeconds !== undefined
        ? updates.durationSeconds
        : (durationUnchanged ? current.durationSeconds : undefined),
      confidence: updates.confidence !== undefined ? updates.confidence : current.confidence,
      examDate: updates.examDate !== undefined ? updates.examDate : current.examDate,
      source: updates.source !== undefined ? updates.source : current.source
    };

    const validation = validateSessionInput(candidate);
    if (!validation.ok) {
      return validation;
    }

    sessions[idx] = {
      id: current.id,
      subject: validation.cleaned.subject,
      topic: validation.cleaned.topic,
      date: validation.cleaned.date,
      durationMinutes: validation.cleaned.durationMinutes,
      durationSeconds: validation.cleaned.durationSeconds,
      confidence: validation.cleaned.confidence,
      examDate: validation.cleaned.examDate,
      source: validation.cleaned.source,
      createdAt: current.createdAt
    };

    saveSessionsList(sessions);
    return { ok: true, session: sessions[idx] };
  }

  function deleteSession(id) {
    if (!id) return false;
    const sessions = getSessions();
    const filtered = sessions.filter((item) => item.id !== id);
    if (filtered.length === sessions.length) {
      return false;
    }
    saveSessionsList(filtered);
    return true;
  }

  /* ------------------------------------------------------------------------
     Analytics: Rolling 7-Day Weekly Summary & Weakest Subject (Confidence)
     ------------------------------------------------------------------------ */

  /**
   * Computes rolling 7-day weekly stats (today and the previous 6 days)
   * and today's daily stats from the single canonical sessions array.
   */
  function getSummaryStats() {
    const sessions = getSessions();
    const goals = getGoals();
    const todayISO = getTodayISO();
    const weekStartISO = getOffsetISODate(-6); // Today + previous 6 days = 7 days

    let weeklyMinutes = 0;
    let todayMinutesExact = 0;
    let weeklySessionCount = 0;

    const subjectMinutesMap = {};
    getSubjects().forEach((subj) => {
      subjectMinutesMap[subj] = 0;
    });

    sessions.forEach((sess) => {
      if (sess.source !== "timer") {
        return; // Dashboard study hours, weekly/daily goals, and session counts track timer sessions only
      }
      if (sess.date === todayISO) {
        todayMinutesExact += sess.durationMinutes;
      }
      if (sess.date >= weekStartISO && sess.date <= todayISO) {
        weeklyMinutes += sess.durationMinutes;
        weeklySessionCount += 1;
        if (Object.prototype.hasOwnProperty.call(subjectMinutesMap, sess.subject)) {
          subjectMinutesMap[sess.subject] += sess.durationMinutes;
        } else {
          // Preserve removed custom subjects distinctly in chart & stats instead of overwriting
          subjectMinutesMap[sess.subject] = sess.durationMinutes;
        }
      }
    });

    // Compute remaining & percentage from exact weekly/daily minutes before display rounding
    const weeklyTargetMinutesExact = goals.weeklyHours * 60;
    const weeklyRemainingMinutesExact = Math.max(0, weeklyTargetMinutesExact - weeklyMinutes);
    const exactWeeklyHours = weeklyMinutes / 60;
    const exactWeeklyRemainingHours = weeklyRemainingMinutesExact / 60;
    const exactWeeklyPercent = weeklyTargetMinutesExact > 0
      ? Math.min(100, (weeklyMinutes / weeklyTargetMinutesExact) * 100)
      : 0;

    const weeklyHours = Math.round(exactWeeklyHours * 10) / 10;
    const weeklyRemainingHours = Math.round(exactWeeklyRemainingHours * 10) / 10;
    const weeklyPercent = Math.round(exactWeeklyPercent);

    const todayMinutes = Math.round(todayMinutesExact * 100) / 100;
    const dailyRemainingMinutesExact = Math.max(0, goals.dailyMinutes - todayMinutesExact);
    const dailyRemainingMinutes = Math.round(dailyRemainingMinutesExact * 100) / 100;
    const dailyPercent = goals.dailyMinutes > 0
      ? Math.min(100, Math.round((todayMinutesExact / goals.dailyMinutes) * 100))
      : 0;

    return {
      todayISO: todayISO,
      weekStartISO: weekStartISO,
      totalSessionsCount: sessions.length,
      weeklySessionCount: weeklySessionCount,
      weeklyMinutes: weeklyMinutes,
      weeklyHours: weeklyHours,
      exactWeeklyHours: exactWeeklyHours,
      weeklyTargetHours: goals.weeklyHours,
      weeklyRemainingHours: weeklyRemainingHours,
      exactWeeklyRemainingHours: exactWeeklyRemainingHours,
      weeklyRemainingMinutesExact: weeklyRemainingMinutesExact,
      weeklyPercent: weeklyPercent,
      exactWeeklyPercent: exactWeeklyPercent,
      todayMinutesExact: todayMinutesExact,
      todayMinutes: todayMinutes,
      dailyTargetMinutes: goals.dailyMinutes,
      dailyRemainingMinutesExact: dailyRemainingMinutesExact,
      dailyRemainingMinutes: dailyRemainingMinutes,
      dailyPercent: dailyPercent,
      subjectMinutesMap: subjectMinutesMap
    };
  }

  /**
   * Calculates average confidence per subject from recorded 1-5 ratings.
   * Compares exact unrounded averages before rounding for display,
   * and ignores records without confidence ratings.
   */
  function getWeakestSubject() {
    const sessions = getSessions();
    const statsBySubject = {};

    sessions.forEach((sess) => {
      if (!isValidConfidence(sess.confidence)) {
        return; // Ignore records without confidence
      }
      if (!statsBySubject[sess.subject]) {
        statsBySubject[sess.subject] = {
          subject: sess.subject,
          totalScore: 0,
          count: 0
        };
      }
      statsBySubject[sess.subject].totalScore += sess.confidence;
      statsBySubject[sess.subject].count += 1;
    });

    const averages = Object.keys(statsBySubject).map((key) => {
      const entry = statsBySubject[key];
      const exactAverage = entry.totalScore / entry.count;
      return {
        subject: entry.subject,
        exactAverage: exactAverage,
        average: Math.round(exactAverage * 10) / 10,
        sessionCount: entry.count
      };
    });

    if (averages.length === 0) {
      return {
        hasData: false,
        hasComparableData: false,
        reason: "no_ratings",
        weakestSubject: null,
        weakestAverage: null,
        weakestExactAverage: null,
        sessionCount: 0,
        subjectAverages: []
      };
    }

    if (averages.length === 1) {
      return {
        hasData: false,
        hasComparableData: false,
        reason: "single_subject",
        singleSubject: averages[0].subject,
        singleAverage: averages[0].average,
        weakestSubject: null,
        weakestAverage: null,
        weakestExactAverage: null,
        sessionCount: averages[0].sessionCount,
        isTie: false,
        subjectAverages: averages
      };
    }

    averages.sort((a, b) => {
      if (Math.abs(a.exactAverage - b.exactAverage) > 1e-9) {
        return a.exactAverage - b.exactAverage;
      }
      return b.sessionCount - a.sessionCount;
    });

    const lowestExactAvg = averages[0].exactAverage;
    const tiedSubjects = averages.filter(
      (item) => Math.abs(item.exactAverage - lowestExactAvg) <= 1e-9
    );

    return {
      hasData: true,
      hasComparableData: true,
      reason: "compared",
      weakestSubject: tiedSubjects.map((item) => item.subject).join(" & "),
      weakestPrimarySubject: averages[0].subject,
      weakestAverage: averages[0].average,
      weakestExactAverage: lowestExactAvg,
      sessionCount: tiedSubjects.reduce((sum, item) => sum + item.sessionCount, 0),
      isTie: tiedSubjects.length > 1,
      subjectAverages: averages
    };
  }

  /* ------------------------------------------------------------------------
     Subject Exam Dates, Conflict Detection & Upcoming Exam Countdown
     ------------------------------------------------------------------------ */

  function getSubjectExamState(subject, excludeSessionId) {
    if (!subject) {
      return { subject: "", dates: [], singleDate: null, hasConflict: false, countByDate: {} };
    }
    const sessions = getSessions();
    const countByDate = {};
    sessions.forEach((sess) => {
      if (excludeSessionId && sess.id === excludeSessionId) return;
      if (sess.subject === subject && isValidCalendarDate(sess.examDate)) {
        countByDate[sess.examDate] = (countByDate[sess.examDate] || 0) + 1;
      }
    });
    const dates = Object.keys(countByDate).sort();
    return {
      subject: subject,
      dates: dates,
      singleDate: dates.length === 1 ? dates[0] : null,
      hasConflict: dates.length > 1,
      countByDate: countByDate
    };
  }

  function checkExamDateConflict(subject, candidateExamDate, excludeSessionId) {
    if (!subject || !isValidCalendarDate(candidateExamDate)) {
      return { hasConflict: false, existingDates: [], candidateDate: candidateExamDate || null };
    }
    const state = getSubjectExamState(subject, excludeSessionId);
    const conflictingDates = state.dates.filter((d) => d !== candidateExamDate);
    return {
      hasConflict: conflictingDates.length > 0,
      existingDates: state.dates,
      conflictingDates: conflictingDates,
      candidateDate: candidateExamDate,
      countByDate: state.countByDate
    };
  }

  function resolveSubjectExamConflict(subject, chosenDate) {
    if (!subject) {
      return { ok: false, error: "Subject is required." };
    }
    let normalized = null;
    if (chosenDate !== null && chosenDate !== undefined && String(chosenDate).trim() !== "") {
      if (!isValidCalendarDate(chosenDate)) {
        return { ok: false, error: "Please select a valid exam date." };
      }
      normalized = chosenDate;
    }

    const sessions = getSessions();
    let updatedCount = 0;
    const nextSessions = sessions.map((sess) => {
      if (sess.subject === subject && isValidCalendarDate(sess.examDate)) {
        updatedCount += 1;
        return Object.assign({}, sess, { examDate: normalized });
      }
      return sess;
    });

    saveSessionsList(nextSessions);
    return { ok: true, subject: subject, examDate: normalized, updatedCount: updatedCount };
  }

  function getUpcomingExams() {
    const sessions = getSessions();
    const todayISO = getTodayISO();
    const bySubject = {};

    sessions.forEach((sess) => {
      if (!isValidCalendarDate(sess.examDate)) return;
      if (!bySubject[sess.subject]) {
        bySubject[sess.subject] = {};
      }
      bySubject[sess.subject][sess.examDate] = (bySubject[sess.subject][sess.examDate] || 0) + 1;
    });

    const upcoming = [];
    const conflicts = [];

    Object.keys(bySubject).forEach((subject) => {
      const countsMap = bySubject[subject];
      const uniqueDates = Object.keys(countsMap).sort();

      if (uniqueDates.length > 1) {
        conflicts.push({
          subject: subject,
          dates: uniqueDates.map((d) => ({
            examDate: d,
            displayDate: formatDisplayDate(d),
            isPast: d < todayISO,
            daysRemaining: diffCalendarDays(todayISO, d),
            sessionCount: countsMap[d]
          }))
        });
        return;
      }

      const singleDate = uniqueDates[0];
      if (singleDate >= todayISO) {
        upcoming.push({
          subject: subject,
          examDate: singleDate,
          displayDate: formatDisplayDate(singleDate),
          daysRemaining: diffCalendarDays(todayISO, singleDate),
          sessionCount: countsMap[singleDate]
        });
      }
    });

    upcoming.sort((a, b) => {
      if (a.daysRemaining !== b.daysRemaining) {
        return a.daysRemaining - b.daysRemaining;
      }
      return a.subject.localeCompare(b.subject);
    });

    conflicts.sort((a, b) => a.subject.localeCompare(b.subject));

    return {
      todayISO: todayISO,
      upcoming: upcoming,
      conflicts: conflicts
    };
  }

  /* ------------------------------------------------------------------------
     Export, Import Validation & Safe Merge / Replace
     ------------------------------------------------------------------------ */

  function exportAllData() {
    return {
      app: "Buddy & Study",
      exportedAt: new Date().toISOString(),
      profile: getProfile(),
      goals: getGoals(),
      settings: getSettings(),
      subjects: getCustomSubjects(),
      subjectGoals: getSubjectGoals(),
      sessions: getSessions()
    };
  }

  /**
   * Strictly validates a parsed backup JSON object before preview/import.
   */
  function validateBackupData(parsed) {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "Unsupported backup format: file must contain a JSON object." };
    }
    if (parsed.app !== "Buddy & Study") {
      return { ok: false, error: "Unsupported backup file: not a Buddy & Study export." };
    }
    if (!Array.isArray(parsed.sessions)) {
      return { ok: false, error: "Invalid backup file: missing sessions list." };
    }

    const validatedSessions = [];
    const seenIds = new Set();

    for (let i = 0; i < parsed.sessions.length; i += 1) {
      const rawSess = parsed.sessions[i];
      if (!rawSess || typeof rawSess !== "object" || Array.isArray(rawSess)) {
        return { ok: false, error: `Invalid backup file: session #${i + 1} is malformed.` };
      }

      const subject = typeof rawSess.subject === "string" ? rawSess.subject.trim() : "";
      const duration = parsePositiveDuration(rawSess.durationMinutes);
      if (!subject || !isValidCalendarDate(rawSess.date) || duration === null || duration > 1440) {
        return {
          ok: false,
          error: `Invalid backup file: session #${i + 1} has invalid subject, date, or duration.`
        };
      }
      const rawSecs = parsePositiveInt(rawSess.durationSeconds);
      const durationSeconds = rawSecs !== null ? rawSecs : Math.max(1, Math.round(duration * 60));

      let confidence = null;
      if (rawSess.confidence !== undefined && rawSess.confidence !== null && rawSess.confidence !== "") {
        if (!isValidConfidence(rawSess.confidence)) {
          return {
            ok: false,
            error: `Invalid backup file: session #${i + 1} has confidence outside 1–5.`
          };
        }
        confidence = Number(rawSess.confidence);
      }

      let examDate = null;
      if (rawSess.examDate !== undefined && rawSess.examDate !== null && String(rawSess.examDate).trim() !== "") {
        const trimmedExam = String(rawSess.examDate).trim();
        if (!isValidCalendarDate(trimmedExam)) {
          return {
            ok: false,
            error: `Invalid backup file: session #${i + 1} has an invalid exam date.`
          };
        }
        examDate = trimmedExam;
      }

      const id = typeof rawSess.id === "string" && rawSess.id.trim()
        ? rawSess.id.trim()
        : generateSessionId();

      if (seenIds.has(id)) {
        continue; // Deduplicate identical IDs inside backup itself
      }
      seenIds.add(id);

      validatedSessions.push({
        id: id,
        subject: subject,
        topic: typeof rawSess.topic === "string" ? rawSess.topic.trim().slice(0, 120) : "",
        date: rawSess.date,
        durationMinutes: duration,
        durationSeconds: durationSeconds,
        confidence: confidence,
        examDate: examDate,
        source: normalizeSessionSource(rawSess.source),
        createdAt: typeof rawSess.createdAt === "string" && rawSess.createdAt.trim()
          ? rawSess.createdAt
          : new Date().toISOString()
      });
    }

    let profile = null;
    if (parsed.profile !== undefined) {
      if (!parsed.profile || typeof parsed.profile !== "object" || Array.isArray(parsed.profile) ||
          typeof parsed.profile.name !== "string" || !parsed.profile.name.trim()) {
        return { ok: false, error: "Invalid backup file: profile data is malformed." };
      }
      profile = { name: parsed.profile.name.trim().slice(0, 60) };
    }

    let goals = null;
    if (parsed.goals !== undefined) {
      if (!parsed.goals || typeof parsed.goals !== "object" || Array.isArray(parsed.goals)) {
        return { ok: false, error: "Invalid backup file: goals data is malformed." };
      }
      const w = parsePositiveNumber(parsed.goals.weeklyHours);
      const d = parsePositiveInt(parsed.goals.dailyMinutes);
      if (w === null || d === null) {
        return { ok: false, error: "Invalid backup file: goal targets must be positive numbers." };
      }
      goals = { weeklyHours: w, dailyMinutes: d };
    }

    let settings = null;
    if (parsed.settings !== undefined) {
      if (!parsed.settings || typeof parsed.settings !== "object" || Array.isArray(parsed.settings) ||
          typeof parsed.settings.smartAlerts !== "boolean") {
        return { ok: false, error: "Invalid backup file: settings data is malformed." };
      }
      settings = { smartAlerts: parsed.settings.smartAlerts };
    }

    let subjects = null;
    if (parsed.subjects !== undefined) {
      if (!Array.isArray(parsed.subjects)) {
        return { ok: false, error: "Invalid backup file: custom subjects list is malformed." };
      }
      subjects = sanitizeCustomSubjects(parsed.subjects);
    }

    let subjectGoals = null;
    if (parsed.subjectGoals !== undefined) {
      if (!parsed.subjectGoals || typeof parsed.subjectGoals !== "object" || Array.isArray(parsed.subjectGoals)) {
        return { ok: false, error: "Invalid backup file: subject goals data is malformed." };
      }
      subjectGoals = sanitizeSubjectGoals(parsed.subjectGoals);
    }

    return {
      ok: true,
      backup: {
        app: "Buddy & Study",
        exportedAt: parsed.exportedAt || null,
        profile: profile,
        goals: goals,
        settings: settings,
        subjects: subjects,
        subjectGoals: subjectGoals,
        sessions: validatedSessions
      }
    };
  }

  /**
   * Compares a validated backup against current localStorage data
   * and lists duplicates and conflicts without modifying stored data.
   */
  function analyzeImport(backup) {
    const existingSessions = getSessions();
    const existingProfile = getProfile();
    const existingGoals = getGoals();
    const existingSettings = getSettings();

    const existingIds = new Set(existingSessions.map((s) => s.id));
    const existingSigs = new Set(existingSessions.map(sessionSignature));

    let newSessionsCount = 0;
    let duplicateSessionsCount = 0;
    let idConflictCount = 0;

    backup.sessions.forEach((sess) => {
      const hasId = existingIds.has(sess.id);
      const hasSig = existingSigs.has(sessionSignature(sess));
      if (hasId || hasSig) {
        duplicateSessionsCount += 1;
        if (hasId && !hasSig) {
          idConflictCount += 1;
        }
      } else {
        newSessionsCount += 1;
      }
    });

    const conflicts = [];
    if (existingSessions.length > 0) {
      conflicts.push(`You currently have ${existingSessions.length} saved study ${existingSessions.length === 1 ? "session" : "sessions"}.`);
    }
    if (idConflictCount > 0) {
      conflicts.push(`${idConflictCount} imported ${idConflictCount === 1 ? "session shares" : "sessions share"} an ID with an existing record.`);
    }
    if (backup.profile && backup.profile.name !== existingProfile.name) {
      conflicts.push(`Profile name differs: current "${existingProfile.name}" vs backup "${backup.profile.name}".`);
    }
    if (backup.goals &&
        (backup.goals.weeklyHours !== existingGoals.weeklyHours ||
         backup.goals.dailyMinutes !== existingGoals.dailyMinutes)) {
      conflicts.push(
        `Goals differ: current (${existingGoals.weeklyHours} hrs/wk, ${existingGoals.dailyMinutes} mins/day) vs backup (${backup.goals.weeklyHours} hrs/wk, ${backup.goals.dailyMinutes} mins/day).`
      );
    }
    if (backup.settings && backup.settings.smartAlerts !== existingSettings.smartAlerts) {
      conflicts.push(
        `Smart Alerts differ: current ${existingSettings.smartAlerts ? "ON" : "OFF"} vs backup ${backup.settings.smartAlerts ? "ON" : "OFF"}.`
      );
    }

    return {
      totalInBackup: backup.sessions.length,
      newSessionsCount: newSessionsCount,
      duplicateSessionsCount: duplicateSessionsCount,
      existingSessionsCount: existingSessions.length,
      conflicts: conflicts,
      hasConflicts: conflicts.length > 0
    };
  }

  /**
   * Imports a validated backup using either:
   * - "merge" (default): preserves existing sessions, profile, goals, and settings; adds only non-duplicate sessions.
   * - "replace": replaces stored data with the backup after explicit user confirmation.
   */
  function importBackupData(backup, mode) {
    const importMode = mode === "replace" ? "replace" : "merge";

    if (importMode === "replace") {
      const nextProfile = backup.profile ? sanitizeProfile(backup.profile) : getProfile();
      const nextGoals = backup.goals ? sanitizeGoals(backup.goals) : getGoals();
      const nextSettings = backup.settings ? sanitizeSettings(backup.settings) : getSettings();
      const nextSubjects = backup.subjects !== null && backup.subjects !== undefined
        ? sanitizeCustomSubjects(backup.subjects)
        : getCustomSubjects();
      const nextSubjectGoals = backup.subjectGoals !== null && backup.subjectGoals !== undefined
        ? sanitizeSubjectGoals(backup.subjectGoals)
        : getSubjectGoals();
      const nextSessions = sortSessionsNewestFirst(backup.sessions);

      writeJSON(STORAGE_KEYS.PROFILE, { name: nextProfile.name, isCustom: true });
      writeJSON(STORAGE_KEYS.GOALS, {
        weeklyHours: nextGoals.weeklyHours,
        dailyMinutes: nextGoals.dailyMinutes,
        isCustom: true
      });
      writeJSON(STORAGE_KEYS.SETTINGS, nextSettings);
      writeJSON(STORAGE_KEYS.SUBJECTS, nextSubjects);
      writeJSON(STORAGE_KEYS.SUBJECT_GOALS, nextSubjectGoals);
      writeJSON(STORAGE_KEYS.SESSIONS, nextSessions);

      return {
        ok: true,
        mode: "replace",
        addedCount: nextSessions.length,
        skippedDuplicates: 0,
        totalSessions: nextSessions.length
      };
    }

    // Default safe mode: Merge without overwriting existing records
    const existingSessions = getSessions();
    const existingIds = new Set(existingSessions.map((s) => s.id));
    const existingSigs = new Set(existingSessions.map(sessionSignature));

    let addedCount = 0;
    let skippedDuplicates = 0;
    const mergedSessions = existingSessions.slice();

    backup.sessions.forEach((sess) => {
      const sig = sessionSignature(sess);
      if (existingIds.has(sess.id) || existingSigs.has(sig)) {
        skippedDuplicates += 1;
        return;
      }
      existingIds.add(sess.id);
      existingSigs.add(sig);
      mergedSessions.push(sess);
      addedCount += 1;
    });

    if (backup.subjects && backup.subjects.length > 0) {
      backup.subjects.forEach((subjName) => addCustomSubject(subjName));
    }

    if (backup.subjectGoals) {
      const currentSubjGoals = getSubjectGoals();
      let changedGoals = false;
      Object.keys(backup.subjectGoals).forEach((subj) => {
        if (!Object.prototype.hasOwnProperty.call(currentSubjGoals, subj)) {
          currentSubjGoals[subj] = backup.subjectGoals[subj];
          changedGoals = true;
        }
      });
      if (changedGoals) {
        writeJSON(STORAGE_KEYS.SUBJECT_GOALS, currentSubjGoals);
      }
    }

    saveSessionsList(mergedSessions);

    return {
      ok: true,
      mode: "merge",
      addedCount: addedCount,
      skippedDuplicates: skippedDuplicates,
      totalSessions: mergedSessions.length
    };
  }

  function clearAllData() {
    try {
      global.localStorage.removeItem(STORAGE_KEYS.PROFILE);
      global.localStorage.removeItem(STORAGE_KEYS.SESSIONS);
      global.localStorage.removeItem(STORAGE_KEYS.GOALS);
      global.localStorage.removeItem(STORAGE_KEYS.SETTINGS);
      global.localStorage.removeItem(STORAGE_KEYS.SUBJECTS);
      global.localStorage.removeItem(STORAGE_KEYS.SUBJECT_GOALS);
      global.localStorage.removeItem(STORAGE_KEYS.SUBJECT_GOAL_NOTIFIED);
      global.localStorage.removeItem(STORAGE_KEYS.ACTIVE_TIMER);
    } catch (error) {
      // Ignore storage removal errors cleanly
    }
    initStorage();
  }

  initStorage();

  global.BuddyStorage = {
    STORAGE_KEYS: STORAGE_KEYS,
    DEFAULT_SUBJECTS: DEFAULT_SUBJECTS,
    VALID_SUBJECTS: VALID_SUBJECTS,
    CORE_ALERT_SUBJECTS: CORE_ALERT_SUBJECTS,
    getTodayISO: getTodayISO,
    getOffsetISODate: getOffsetISODate,
    isValidCalendarDate: isValidCalendarDate,
    isValidConfidence: isValidConfidence,
    parsePositiveInt: parsePositiveInt,
    parsePositiveNumber: parsePositiveNumber,
    parsePositiveDuration: parsePositiveDuration,
    formatDisplayDate: formatDisplayDate,
    diffCalendarDays: diffCalendarDays,
    initStorage: initStorage,
    getProfile: getProfile,
    saveProfile: saveProfile,
    getGoals: getGoals,
    saveGoals: saveGoals,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getSubjects: getSubjects,
    getCustomSubjects: getCustomSubjects,
    addCustomSubject: addCustomSubject,
    removeCustomSubject: removeCustomSubject,
    getSubjectGoals: getSubjectGoals,
    saveSubjectGoal: saveSubjectGoal,
    removeSubjectGoal: removeSubjectGoal,
    getSubjectDailyStats: getSubjectDailyStats,
    getSubjectGoalNotifiedKeys: getSubjectGoalNotifiedKeys,
    hasSubjectGoalNotified: hasSubjectGoalNotified,
    markSubjectGoalNotified: markSubjectGoalNotified,
    pruneSubjectGoalNotifiedKeys: pruneSubjectGoalNotifiedKeys,
    getActiveTimerState: getActiveTimerState,
    saveActiveTimerState: saveActiveTimerState,
    clearActiveTimerState: clearActiveTimerState,
    getSessions: getSessions,
    addSession: addSession,
    updateSession: updateSession,
    deleteSession: deleteSession,
    getSummaryStats: getSummaryStats,
    getWeakestSubject: getWeakestSubject,
    getSubjectExamState: getSubjectExamState,
    checkExamDateConflict: checkExamDateConflict,
    resolveSubjectExamConflict: resolveSubjectExamConflict,
    getUpcomingExams: getUpcomingExams,
    exportAllData: exportAllData,
    validateBackupData: validateBackupData,
    analyzeImport: analyzeImport,
    importBackupData: importBackupData,
    clearAllData: clearAllData
  };
})(window);
