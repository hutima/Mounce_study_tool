import { getCadencePreset, SRS_UNCERTAIN_MIN_MS, SRS_HARD_RELEARN_STEPS } from '../srs/constants.js';
import { getNextEasyIntervalDays, msFromDays, daysFromMs } from '../srs/scheduler.js';

const DIMS = ['aspect', 'tense', 'voice', 'mood', 'person', 'number', 'case', 'gender'];
const finite = value => Number.isFinite(value) ? Math.max(0, value) : 0;

// Schedules follow a form across chapter/root selections, while changes in
// direction or tested dimensions get their own schedule. Old forms have no
// schedule and remain due; their existing attempts are never reinterpreted.
export function scheduleKey(reverse, enabled = {}) {
  return JSON.stringify([reverse ? 'reverse' : 'forward', DIMS.filter(dim => enabled?.[dim] !== false)]);
}

export function sanitizeSchedules(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  return Object.fromEntries(Object.entries(input).filter(([key, value]) => key.length < 512 && value && typeof value === 'object' && !Array.isArray(value))
    .slice(-32).map(([key, value]) => [key, {
      seenCount: Math.floor(finite(value.seenCount)),
      passCount: Math.floor(finite(value.passCount)),
      failCount: Math.floor(finite(value.failCount)),
      lastReviewedAt: finite(value.lastReviewedAt), dueAt: finite(value.dueAt),
      intervalDays: Math.min(60, finite(value.intervalDays)),
      lastEasyIntervalDays: Math.min(60, finite(value.lastEasyIntervalDays)),
      streak: Math.floor(finite(value.streak)),
      inRelearn: value.inRelearn === true, relearnLeft: Math.min(SRS_HARD_RELEARN_STEPS, Math.floor(finite(value.relearnLeft))),
      preLapseIntervalDays: Math.min(60, finite(value.preLapseIntervalDays)),
      lapseCount: Math.floor(finite(value.lapseCount)),
      ease: Math.max(1.3, Math.min(3, Number.isFinite(value.ease) ? value.ease : 2.3)),
      confidenceHistory: (Array.isArray(value.confidenceHistory) ? value.confidenceHistory : []).filter(n => Number.isFinite(n) && n >= 0 && n <= 1).slice(-10)
    }]));
}

export function getSchedule(stats, card, key) {
  return stats?.byLemma?.[card?.lemma]?.forms?.[card?.id]?.srs?.[key];
}

export function isDue(stats, card, key, now = Date.now()) {
  return !(getSchedule(stats, card, key)?.dueAt > now);
}

export function recordSchedule(stats, card, key, results, cadenceId, now = Date.now(), createForm = false) {
  const values = Object.values(results || {}).filter(Number.isFinite).map(n => Math.max(0, Math.min(1, n)));
  if (createForm && values.length && card?.lemma && card?.id) {
    // Self-rated recognition can be scheduled without recording a parsing attempt.
    const lemmas = stats.byLemma ||= {};
    const lemma = lemmas[card.lemma] ||= { attempts: [], forms: {} };
    const forms = lemma.forms ||= {};
    forms[card.id] ||= { seen: 0, recent: [] };
  }
  const form = stats?.byLemma?.[card?.lemma]?.forms?.[card?.id];
  if (!form || !values.length) return null;
  form.srs = sanitizeSchedules(form.srs);
  const prior = form.srs[key];
  const record = prior || { seenCount: 0, passCount: 0, failCount: 0, streak: 0, ease: 2.3, intervalDays: 0, lastEasyIntervalDays: 0, confidenceHistory: [], inRelearn: false, relearnLeft: 0, preLapseIntervalDays: 0, lapseCount: 0 };
  const clean = values.every(n => n === 1);
  const partial = !clean && values.every(n => n >= .75);
  const score = values.reduce((sum, n) => sum + n, 0) / values.length;
  record.seenCount += 1;
  record.passCount += clean ? 1 : 0;
  record.failCount += clean ? 0 : 1;
  record.streak = clean ? record.streak + 1 : 0;
  record.lastReviewedAt = now;
  record.confidenceHistory = [...record.confidenceHistory, score].slice(-10);
  record.ease = Math.max(1.3, Math.min(3, record.ease + (clean ? .05 : partial ? -.15 : -.2)));
  const cadence = getCadencePreset(cadenceId);
  const established = Math.max(record.lastEasyIntervalDays || 0, record.intervalDays || 0);
  if (!clean && established > 1 && !record.inRelearn) {
    record.inRelearn = true;
    record.preLapseIntervalDays = established;
    record.relearnLeft = partial ? 0 : SRS_HARD_RELEARN_STEPS;
    record.lapseCount += 1;
  }
  let delay = 0; // A missed dimension repeats in the current practice queue.
  if (clean) {
    if (record.inRelearn && record.relearnLeft > 0) {
      record.intervalDays = 1;
      record.relearnLeft -= 1;
    } else if (record.inRelearn) {
      record.intervalDays = Math.min(cadence.lapseResumeCapDays || 7, Math.max(1, Math.round(record.preLapseIntervalDays / 2)));
      record.inRelearn = false;
      record.preLapseIntervalDays = 0;
    } else record.intervalDays = getNextEasyIntervalDays(record, cadence);
    record.lastEasyIntervalDays = record.intervalDays;
    delay = msFromDays(record.intervalDays);
  } else if (partial) {
    delay = SRS_UNCERTAIN_MIN_MS;
    record.intervalDays = daysFromMs(delay);
  } else record.intervalDays = 0;
  record.dueAt = now + delay;
  form.srs[key] = record;
  return { clean, partial, dueAt: record.dueAt, score };
}
