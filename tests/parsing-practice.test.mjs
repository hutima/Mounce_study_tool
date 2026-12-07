import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as ParsingPractice from '../js/domain/grammar/parsing-practice.js';
import * as Retention from '../js/domain/deck/retention.js';
import { recordParadigmAttempt, isLemmaFormKnown } from '../js/domain/grammar/morph_steps.js';

const main = readFileSync(new URL('../js/app/main.js', import.meta.url), 'utf8');
const fn = (source, name) => {
  const start = source.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};
function harness(size = 20, srs = false, cards = Array.from({ length: 80 }, (_, i) => ({ id: 'form-' + i, lemma: 'λύω' }))) {
  const runtime = {
    studyMode: 'parsing', parsingFlipMode: false, parsingLookup: false,
    parsingRetentionMode: true, parsingSrsMode: srs, parsingBatchSize: size,
    parsingRetentionSessions: {}, paradigmStepStats: { byLemma: {} },
    parsingReverse: false, parsingChapter: 20, morphFocusedParadigm: 'λύω',
    selectedKeys: ['20'], optionalFormFilters: {}, dimValueFilters: {}, dimToggles: {},
    originalDeck: cards, deck: [], spacingCadence: 'relaxed', shuffled: false,
    globalWordProgress: { g2e: { keep: 1 } }, globalWordMarks: { g2e: { keep: 'known' } }
  };
  const elements = new Map();
  const enabled = { aspect: false };
  const ctx = vm.createContext({ runtime, Retention, ParsingPractice, recordParadigmAttempt, isLemmaFormKnown,
    Date, Math,
    PARTIAL_COMPOSITE_CREDIT: .75,
    isParsingMode: () => runtime.studyMode === 'parsing', isParsingFlipActive: () => runtime.parsingFlipMode && !runtime.parsingLookup,
    isRetentionActive: () => false, getEnabledParsingDims: () => enabled,
    getSelectedCustomParadigmLemmas: () => [], shuffleArray: cards => [...cards].reverse(),
    buildFilteredFocusedParadigmCards: () => cards, renderCard() {}, renderProgress() {}, renderReview() {}, saveState() {},
    resetMorphStepState() { runtime.morphStepState = { steps: [], answers: [], completed: false }; },
    resetMorphAnswerState() { runtime.morphAnswerState = { answered: false }; },
    syncToggleButtons() {}, rebuildMorphDeckForStepMode() {}, noteStudyInteraction() {},
    document: { getElementById(id) { if (!elements.has(id)) elements.set(id, { style: {}, textContent: '', classList: { toggle() {} }, setAttribute() {} }); return elements.get(id); } }
  });
  vm.runInContext(main.slice(main.indexOf('function isRegularParsing()'), main.indexOf('function isParsingFlipActive()')), ctx);
  for (const name of ['isQuizRetentionActive', 'isQuizParsingCard', 'maybeRefreshRetentionDay', 'finalizeMorphStepAttempt', 'recordParsingReverseAttempt', 'answerMorphologyStep', 'syncParsingRetentionControls', 'applyExcludeKnownMorphsFilter']) vm.runInContext(fn(main, name), ctx);
  runtime.deck = ctx.buildParsingDrillDeck(cards);
  const grade = (results = { tense: 1, voice: 1 }) => {
    const card = runtime.deck[0];
    const state = { steps: Object.keys(results).map(key => ({ key })), answers: Object.values(results).map(value => ({ isCorrect: value > 0, partial: value === .75 })), forcedWrong: {}, firstAttemptCredit: {} };
    ctx.finalizeMorphStepAttempt(card, state);
    return state;
  };
  return { ctx, runtime, elements, cards, enabled, grade };
}

test('regular parsing randomly samples exactly 10 or 20 forms even with Shuffle off', () => {
  for (const size of [10, 20]) {
    const h = harness(size);
    assert.equal(h.runtime.deck.length, size);
    assert.equal(new Set(h.runtime.deck.map(c => c.id)).size, size);
    assert.ok(h.runtime.deck.every(c => h.cards.includes(c)));
    h.ctx.renderParsingDrillProgress();
    assert.match(h.elements.get('progressText').textContent, new RegExp('/ ' + size + ' forms'));
  }
  const h = harness(20, false, [{ id: 'one', lemma: 'λύω' }]);
  assert.equal(h.runtime.deck.length, 1);
});

test('legacy two-correct behavior clears retention without creating SRS records; Next is neutral', () => {
  const h = harness(10, false, [{ id: 'one', lemma: 'λύω' }]);
  h.ctx.parsingDrillNavigate(1);
  assert.equal(Object.keys(h.runtime.paradigmStepStats.byLemma).length, 0);
  const first = h.grade();
  assert.equal(h.runtime.parsingDrillSession.pending.length, 1);
  h.ctx.finalizeMorphStepAttempt(h.runtime.deck[0], first);
  assert.equal(h.runtime.paradigmStepStats.byLemma['λύω'].forms.one.seen, 1, 'redraw cannot record twice');
  h.ctx.parsingDrillNavigate(1);
  h.grade();
  assert.equal(h.runtime.parsingDrillSession.pending.length, 0);
  assert.equal(h.runtime.deck.length, 1, 'completed parse remains visible until Next');
  h.ctx.parsingDrillNavigate(1);
  assert.equal(h.runtime.deck.length, 0);
  assert.equal(h.runtime.paradigmStepStats.byLemma['λύω'].forms.one.srs, undefined);
  const area = {};
  assert.equal(h.ctx.renderParsingDrillComplete(area), true);
  assert.match(area.innerHTML, /Parsing batch complete|Pick new 10 forms/);
  assert.deepEqual(h.runtime.globalWordProgress, { g2e: { keep: 1 } });
});

test('batch progress resumes after serialization and five-day passes cross selection scopes', () => {
  const h = harness(10, false, [{ id: 'one', lemma: 'λύω' }]);
  h.grade(); h.ctx.parsingDrillNavigate(1); h.grade();
  const saved = Retention.sanitizeSessions(JSON.parse(JSON.stringify(h.runtime.parsingRetentionSessions)));
  h.runtime.parsingRetentionSessions = saved;
  assert.equal(h.ctx.buildParsingDrillDeck(h.cards).length, 0);
  h.runtime.parsingChapter = 19;
  assert.equal(h.ctx.buildParsingDrillDeck(h.cards, { replace: true }).length, 0);
  assert.equal(h.runtime.paradigmStepStats.byLemma['λύω'].forms.one.seen, 2);
});

test('SRS replaces two-correct exclusion with due dates, confidence and increasing intervals', t => {
  const now = Date.now(); t.mock.method(Date, 'now', () => now);
  const card = { id: 'one', lemma: 'λύω' }, stats = { byLemma: {} }, key = ParsingPractice.scheduleKey(false, { aspect: false });
  recordParadigmAttempt(stats, card.lemma, { tense: 1 }, { cardId: card.id });
  recordParadigmAttempt(stats, card.lemma, { tense: 1 }, { cardId: card.id });
  assert.equal(isLemmaFormKnown(stats, card.lemma, card.id), true);
  assert.equal(ParsingPractice.isDue(stats, card, key, now), true, 'legacy mastery does not invent a due date');
  let previous = 0;
  for (let i = 0; i < 12; i++) {
    recordParadigmAttempt(stats, card.lemma, { tense: 1 }, { cardId: card.id });
    const grade = ParsingPractice.recordSchedule(stats, card, key, { tense: 1 }, 'relaxed', now + i * 86400000);
    const schedule = ParsingPractice.getSchedule(stats, card, key);
    assert.ok(schedule.intervalDays >= previous);
    previous = schedule.intervalDays;
    assert.ok(grade.dueAt > now + i * 86400000);
    assert.equal(ParsingPractice.isDue(stats, card, key, grade.dueAt), true);
  }
  assert.ok(previous > 1);
  assert.equal(ParsingPractice.getSchedule(stats, card, key).seenCount, 12, 'there is no two-attempt cap');
  assert.equal(stats.byLemma['λύω'].forms.one.seen, 14, 'legacy attempts stay intact');
});

test('SRS mistakes retry; partial composite gets two hours; ungraded forms stay due', () => {
  const now = Date.now(), card = { id: 'one', lemma: 'λύω' }, stats = { byLemma: {} };
  const key = ParsingPractice.scheduleKey(false);
  assert.equal(ParsingPractice.recordSchedule(stats, card, key, {}, 'intensive', now), null);
  recordParadigmAttempt(stats, card.lemma, { case: 0 }, { cardId: card.id });
  assert.equal(ParsingPractice.recordSchedule(stats, card, key, { case: 0 }, 'intensive', now).dueAt, now);
  recordParadigmAttempt(stats, card.lemma, { case: .75 }, { cardId: card.id });
  assert.equal(ParsingPractice.recordSchedule(stats, card, key, { case: .75 }, 'intensive', now).dueAt, now + 7200000);
  assert.equal(ParsingPractice.isDue(stats, card, ParsingPractice.scheduleKey(true), now), true);
  assert.equal(ParsingPractice.isDue(stats, card, ParsingPractice.scheduleKey(false, { case: false }), now), true);
});

test('regular SRS queues clean forms once, repeats failures, and preserves the summary', () => {
  const h = harness(10, true, [{ id: 'one', lemma: 'λύω' }, { id: 'two', lemma: 'λύω' }]);
  const first = h.runtime.deck[0];
  h.grade({ tense: 0, voice: 0 });
  assert.equal(h.runtime.parsingDrillSession.pending.length, 2);
  assert.equal(h.runtime.deck[0].id, first.id);
  h.ctx.parsingDrillNavigate(1);
  assert.notEqual(h.runtime.deck[0].id, first.id);
  const second = h.runtime.deck[0]; h.grade();
  assert.equal(h.runtime.parsingDrillSession.pending.length, 1);
  assert.ok(ParsingPractice.getSchedule(h.runtime.paradigmStepStats, second, h.ctx.parsingScheduleKey()).dueAt > Date.now());
  h.ctx.parsingDrillNavigate(1); h.grade(); h.ctx.parsingDrillNavigate(1);
  assert.equal(h.runtime.deck.length, 0);
});

test('SRS retention returns by due date rather than waiting five days', t => {
  let now = Date.now(); t.mock.method(Date, 'now', () => now);
  const h = harness(10, true, [{ id: 'one', lemma: 'λύω' }]);
  h.grade(); h.ctx.parsingDrillNavigate(1);
  const due = ParsingPractice.getSchedule(h.runtime.paradigmStepStats, h.cards[0], h.ctx.parsingScheduleKey()).dueAt;
  assert.ok(due < now + 5 * 86400000);
  assert.equal(h.ctx.buildParsingDrillDeck(h.cards, { replace: true }).length, 0);
  now = due + 1;
  assert.equal(h.ctx.buildParsingDrillDeck(h.cards, { replace: true }).length, 1);
});

test('SRS works without retention and switching off restores the legacy known filter', () => {
  const h = harness(10, true, [{ id: 'one', lemma: 'λύω' }]);
  h.runtime.parsingRetentionMode = false;
  h.runtime.deck = h.ctx.buildParsingDrillDeck(h.cards);
  h.grade(); h.ctx.parsingDrillNavigate(1);
  assert.equal(h.runtime.deck.length, 0);
  h.runtime.parsingSrsMode = false;
  h.runtime.excludeKnownMorphs = true;
  const card = h.cards[0];
  recordParadigmAttempt(h.runtime.paradigmStepStats, card.lemma, { tense: 1, voice: 1 }, { cardId: card.id });
  assert.equal(h.ctx.applyExcludeKnownMorphsFilter(h.cards).length, 0);
  assert.equal(h.ctx.parsingDrillNavigate(1), false);
});

test('daily rollover refreshes before answering a stale parse', () => {
  const h = harness(10, true);
  h.runtime.parsingDrillSession.dayKey = '2000-01-01';
  h.ctx.answerMorphologyStep(0);
  assert.notEqual(h.runtime.parsingDrillSession.dayKey, '2000-01-01');
  assert.equal(Object.keys(h.runtime.paradigmStepStats.byLemma).length, 0);
});

test('saved schedules survive the real legacy-form sanitizer and later legacy attempts', () => {
  const h = harness(10, true, [{ id: 'one', lemma: 'λύω' }]); h.grade();
  const source = readFileSync(new URL('../js/state/persistence.js', import.meta.url), 'utf8');
  const context = vm.createContext({ sanitizeSchedules: ParsingPractice.sanitizeSchedules, FORM_HISTORY_CAP: 10,
    isPlainObject: value => !!value && typeof value === 'object' && !Array.isArray(value) });
  for (const name of ['sanitizeDimCredit', 'sanitizeFormRecentList', 'sanitizeLemmaForms']) vm.runInContext(fn(source, name), context);
  const before = h.runtime.paradigmStepStats.byLemma['λύω'].forms;
  const restored = context.sanitizeLemmaForms(JSON.parse(JSON.stringify(before)));
  assert.equal(restored.one.seen, 1);
  const key = h.ctx.parsingScheduleKey();
  assert.equal(restored.one.srs[key].dueAt, before.one.srs[key].dueAt);
  const stats = { byLemma: { 'λύω': { forms: restored } } };
  recordParadigmAttempt(stats, 'λύω', { tense: 1 }, { cardId: 'one' });
  assert.equal(stats.byLemma['λύω'].forms.one.srs[key].dueAt, before.one.srs[key].dueAt);
  const legacy = context.sanitizeLemmaForms({ old: { seen: 4, lastCorrect: true } });
  assert.equal(legacy.old.srs, undefined);
  assert.equal(legacy.old.recent[0].allDims, true);
});

test('size and SRS controls apply only to regular parsing; flip remains twenty', () => {
  const h = harness();
  h.ctx.syncParsingRetentionControls();
  assert.equal(h.elements.get('parsingSrsToggle').style.display, 'flex');
  assert.equal(h.elements.get('parsingBatchSizeRow').style.display, 'flex');
  h.ctx.setParsingBatchSize('10'); assert.equal(h.runtime.parsingBatchSize, 10);
  h.ctx.toggleParsingSrsMode(); assert.equal(h.runtime.parsingSrsMode, true);
  h.runtime.parsingFlipMode = true; h.ctx.syncParsingRetentionControls();
  assert.equal(h.elements.get('parsingSrsToggle').style.display, 'none');
  assert.equal(h.elements.get('parsingBatchSizeRow').style.display, 'none');
  assert.match(h.elements.get('pickParsingRetentionBtn').textContent, /20 forms/);
  h.runtime.parsingLookup = true; h.ctx.syncParsingRetentionControls();
  assert.equal(h.elements.get('parsingRetentionToggle').style.display, 'none');
  assert.equal(h.ctx.isParsingDrillActive(), false);
  const runtimeSource = readFileSync(new URL('../js/state/runtime.js', import.meta.url), 'utf8');
  assert.match(runtimeSource, /parsingSrsMode: false/);
});

test('an established SRS form relearns after a lapse instead of returning immediately to its long interval', () => {
  const card = { id: 'one', lemma: 'λύω' }, key = ParsingPractice.scheduleKey(false), now = Date.now();
  const stats = { byLemma: {} };
  recordParadigmAttempt(stats, card.lemma, { tense: 1 }, { cardId: card.id });
  stats.byLemma[card.lemma].forms[card.id].srs = { [key]: {
    seenCount: 10, passCount: 10, failCount: 0, streak: 10, ease: 2.3, intervalDays: 30,
    lastEasyIntervalDays: 30, confidenceHistory: Array(10).fill(1)
  } };
  ParsingPractice.recordSchedule(stats, card, key, { tense: 0 }, 'relaxed', now);
  let schedule = ParsingPractice.getSchedule(stats, card, key);
  assert.equal(schedule.inRelearn, true);
  assert.equal(schedule.lapseCount, 1);
  assert.equal(schedule.preLapseIntervalDays, 30);
  ParsingPractice.recordSchedule(stats, card, key, { tense: 0 }, 'relaxed', now + 1);
  assert.equal(ParsingPractice.getSchedule(stats, card, key).lapseCount, 1);
  ParsingPractice.recordSchedule(stats, card, key, { tense: 1 }, 'relaxed', now + 2);
  assert.equal(ParsingPractice.getSchedule(stats, card, key).intervalDays, 1);
});

test('reverse parsing records and schedules the chosen form under its own direction', () => {
  const h = harness(10, true, [{ id: 'one', lemma: 'λύω', parsedAnswer: 'present active indicative first singular' }]);
  h.runtime.parsingReverse = true;
  h.ctx.parseAnswerDimensions = () => ({ tense: 'present', voice: 'active', person: 'first' });
  h.runtime.deck = h.ctx.buildParsingDrillDeck(h.cards);
  h.ctx.recordParsingReverseAttempt(h.cards[0], true);
  const key = h.ctx.parsingScheduleKey();
  assert.ok(ParsingPractice.getSchedule(h.runtime.paradigmStepStats, h.cards[0], key).dueAt > Date.now());
  assert.equal(h.runtime.parsingDrillSession.pending.length, 0);
  const forward = ParsingPractice.scheduleKey(false, h.enabled);
  assert.equal(ParsingPractice.getSchedule(h.runtime.paradigmStepStats, h.cards[0], forward), undefined);
  assert.equal(h.runtime.globalWordProgress.g2e.keep, 1);
});

test('regular retention samples the real chapter-gated focused-paradigm pool', async () => {
  const Paradigms = await import('../js/domain/grammar/paradigm_focus.js');
  const data = vm.createContext({ console, addEventListener() {} }); data.window = data;
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const match of html.matchAll(/<script defer src="([^"?]+)\?[^\"]+"><\/script>/g)) {
    vm.runInContext(readFileSync(new URL('../' + match[1], import.meta.url), 'utf8'), data);
  }
  const prior = globalThis.window; globalThis.window = data;
  try {
    const h = harness(10);
    Object.assign(h.ctx, Paradigms, { getAggregateSelectionKeys: () => ['20'], ensureMorphFocusedParadigm() {} });
    vm.runInContext(fn(main, 'buildFilteredFocusedParadigmCards'), h.ctx);
    const pool = h.ctx.buildFilteredFocusedParadigmCards();
    assert.ok(pool.length > 0);
    assert.ok(pool.every(card => card.lemma === 'λύω'));
    const selected = h.ctx.buildParsingDrillDeck(pool, { replace: true });
    assert.equal(selected.length, Math.min(10, pool.length));
    assert.ok(selected.every(card => pool.some(candidate => candidate.id === card.id)));
    h.runtime.parsingCustomReview = true;
    h.ctx.getSelectedCustomParadigmLemmas = () => [];
    assert.equal(h.ctx.buildFilteredFocusedParadigmCards().length, 0, 'empty custom selection never imports unrelated forms');
  } finally { globalThis.window = prior; }
});
