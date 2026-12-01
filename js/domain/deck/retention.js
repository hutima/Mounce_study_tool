import { getUnspacedArchiveDayKey } from '../../utils/time.js';

// A synthetic review deck. Eligibility is supplied by the existing scheduler;
// Sample base-word groups; their virtual faces ride along without using a slot.
export const BATCH_SIZE = 20;
const WINDOW_MS = 5 * 24 * 60 * 60 * 1000;
const MAX_BATCH_FACES = 1000; // defensive persistence bound, not the word limit

export function sanitizeSessions(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const history = value.__history__?.passedAt || {};
  const passedAt = Object.fromEntries(Object.entries(history).filter(([, ts]) => Number.isFinite(ts) && ts > Date.now() - WINDOW_MS && ts <= Date.now()).slice(-20000));
  const entries = Object.entries(value).filter(([key]) => key !== '__history__').filter(([, batch]) => batch && Array.isArray(batch.ids) && Array.isArray(batch.pending));
  entries.sort((a, b) => (Number(b[1].savedAt) || 0) - (Number(a[1].savedAt) || 0));
  return Object.assign({ __history__: { ids: [], pending: [], passedAt, savedAt: 0 } }, Object.fromEntries(entries.slice(0, 16).map(([key, batch]) => {
    const ids = [...new Set(batch.ids.filter(id => typeof id === 'string'))].slice(0, MAX_BATCH_FACES);
    const allowed = new Set(ids);
    const pending = [...new Set(batch.pending.filter(id => allowed.has(id)))];
    const savedAt = Number(batch.savedAt) || 0;
    const dayKey = typeof batch.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(batch.dayKey)
      ? batch.dayKey : getUnspacedArchiveDayKey(savedAt || Date.now());
    const roundRemaining = Array.isArray(batch.roundRemaining)
      ? [...new Set(batch.roundRemaining.filter(id => pending.includes(id)))] : undefined;
    const cleared = Array.isArray(batch.cleared) ? [...new Set(batch.cleared.filter(id => typeof id === 'string'))].slice(0, 10000) : [];
    return [key, { ids, pending, roundRemaining, cleared, historyVersion: batch.historyVersion || 0, groupsVersion: batch.groupsVersion === 2 ? 2 : 1, savedAt, dayKey }];
  })));
}

export function isBatchCurrent(batch, now = Date.now()) {
  return !!batch && (batch.dayKey || getUnspacedArchiveDayKey(batch.savedAt || now)) === getUnspacedArchiveDayKey(now);
}

export function getBatch(sessions, key, cards, eligible, random = Math.random, groupKey = card => card.id, { replace = false, now = Date.now(), excludeCleared = false, directionForCard = null, historyCardId = id => id, batchSize = BATCH_SIZE, ignoreHistory = false } = {}) {
  let direction = 'shared';
  try { direction = JSON.parse(key).direction || 'shared'; } catch (_) {}
  const history = sessions.__history__ ||= { ids: [], pending: [], passedAt: {}, savedAt: 0 };
  history.passedAt ||= {};
  for (const [id, ts] of Object.entries(history.passedAt)) {
    if (!Number.isFinite(ts) || ts <= now - WINDOW_MS || ts > now) delete history.passedAt[id];
  }
  const historyId = id => JSON.stringify([directionForCard ? directionForCard(id) : direction, historyCardId(id)]);
  // Migrate saved retention clears; never infer passes from SRS/normal marks.
  for (const [scope, prior] of Object.entries(sessions)) {
    if (scope === '__history__') continue;
    let priorDirection = 'shared';
    try { priorDirection = JSON.parse(scope).direction || 'shared'; } catch (_) {}
    if (priorDirection !== direction || !(prior.savedAt > now - WINDOW_MS)) continue;
    if (!prior.historyVersion) for (const id of prior.cleared || prior.ids.filter(id => !prior.pending.includes(id))) {
      history.passedAt[historyId(id)] ||= prior.savedAt;
    }
  }
  const recent = id => !ignoreHistory && history.passedAt[historyId(id)] > now - WINDOW_MS;
  const allowed = new Set(cards.map(card => card.id));
  const groups = new Map();
  const byId = new Map();
  for (const card of cards) {
    const group = groupKey(card);
    if (!groups.has(group)) groups.set(group, new Set());
    groups.get(group).add(card.id);
    byId.set(card.id, card);
  }
  let batch = sessions[key];
  const cleared = excludeCleared && isBatchCurrent(batch, now) ? (batch.cleared || []) : [];
  const clearedIds = new Set(cleared);
  const previousGroups = new Set((batch?.ids || []).filter(id => allowed.has(id)).map(id => groupKey(byId.get(id))));
  if (replace || !isBatchCurrent(batch, now)) batch = null;
  if (batch) {
    batch.ids = batch.ids.filter(id => allowed.has(id));
    batch.pending = batch.pending.filter(id => allowed.has(id));
  }
  // Repair old batches and include any newly enabled sibling faces in place,
  // even if the batch was previously complete. Keep existing grades and words.
  let addedFaces = false;
  if (batch?.ids.length) {
    const selectedGroups = new Set(batch.ids.map(id => groupKey(byId.get(id))));
    const present = new Set(batch.ids);
    for (const group of selectedGroups) {
      for (const id of groups.get(group)) {
        if (present.has(id)) continue;
        batch.ids.push(id);
        addedFaces = true;
        if (eligible(byId.get(id))) batch.pending.push(id);
        present.add(id);
      }
    }
    batch.groupsVersion = 2;
  }
  if (!batch || !batch.ids.length) {
    const eligibleIds = new Set(cards.filter(card => eligible(card) && !recent(card.id)).map(card => card.id));
    const pool = [...groups.entries()].filter(([, ids]) => [...ids].some(id => eligibleIds.has(id)));
    // Sample new words first, then fill from the old batch if the eligible
    // pool is small. A word's virtual faces always travel together.
    const selected = [];
    const size = Math.min(batchSize === 10 ? 10 : BATCH_SIZE, pool.length);
    for (let i = 0; i < size; i++) {
      const j = i + Math.floor(random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
      selected.push(pool[i]);
    }
    const ids = selected.flatMap(([, group]) => [...group]);
    batch = sessions[key] = { ids, pending: ids.filter(id => eligibleIds.has(id)), groupsVersion: 2, cleared, savedAt: now, dayKey: getUnspacedArchiveDayKey(now) };
  }
  if (addedFaces || !Array.isArray(batch.roundRemaining)) {
    shufflePending(batch, random);
  }
  batch.roundRemaining = batch.roundRemaining.filter(id => batch.pending.includes(id));
  batch.history = history.passedAt;
  batch.historyPrefix = direction;
  batch.directionForCard = directionForCard;
  batch.historyCardId = historyCardId;
  batch.historyVersion = 1;
  batch.dayKey ||= getUnspacedArchiveDayKey(now);
  batch.savedAt = now;
  return batch;
}

// Shuffle faces, not word families. The batch membership and shared grading
// stay intact; this only changes presentation order at a round boundary.
function shufflePending(batch, random = Math.random, avoidId) {
  const queue = [...batch.pending];
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  if (queue.length > 1 && queue[0] === avoidId) {
    const j = 1 + Math.floor(random() * (queue.length - 1));
    [queue[0], queue[j]] = [queue[j], queue[0]];
  }
  batch.pending = queue;
  batch.roundRemaining = [...queue];
}

export function rateBatch(batch, outcome, random = Math.random, now = Date.now()) {
  if (!Array.isArray(batch.roundRemaining)) batch.roundRemaining = [...batch.pending];
  const id = batch.pending.shift();
  if (id === undefined) return;
  if (outcome === 'easy' && batch.history) batch.history[JSON.stringify([batch.directionForCard ? batch.directionForCard(id) : batch.historyPrefix, batch.historyCardId ? batch.historyCardId(id) : id])] = now;
  batch.roundRemaining = batch.roundRemaining.filter(other => other !== id && batch.pending.includes(other));
  if (outcome !== 'easy') batch.pending.push(id);
  if (!batch.roundRemaining.length && batch.pending.length) shufflePending(batch, random, id);
}
