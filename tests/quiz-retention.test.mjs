import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as Retention from '../js/domain/deck/retention.js';
import * as ParsingPractice from '../js/domain/grammar/parsing-practice.js';
import { progressCardId } from '../js/domain/deck/filters.js';
import { recordParadigmAttempt, isLemmaFormKnown } from '../js/domain/grammar/morph_steps.js';

const main = readFileSync(new URL('../js/app/main.js', import.meta.url), 'utf8');
const persistence = readFileSync(new URL('../js/state/persistence.js', import.meta.url), 'utf8');
const extract = (source, name) => {
  const start = source.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name);
  return source.slice(start, source.indexOf('\n}\n', start) + 3);
};

function harness() {
  const vocab = Array.from({ length: 50 }, (_, i) => ({ id: 'word-' + i, required: true }));
  const forms = Array.from({ length: 80 }, (_, i) => ({ id: 'form-' + i, kind: 'morph', lemma: 'λύω' }));
  const runtime = {
    studyMode: 'morph', quizRetention: true, quizRetentionSrs: true,
    splitSelection: true, selectedKeys: ['4'], modeSelections: { vocab: { selectedKeys: ['19'] } },
    requiredOnly: true, retentionSessions: {}, spacedByMode: { vocab: true, morph: false },
    spacedRepetition: false, parsingRetentionSessions: {}, parsingBatchSize: 20,
    parsingChapter: 20, morphFocusedParadigm: 'λύω', parsingReverse: true,
    paradigmStepStats: { byLemma: {} }, spacingCadence: 'relaxed',
    originalDeck: [], deck: [], currentIdx: 0
  };
  const reviews = [];
  const ctx = vm.createContext({
    runtime, Retention, ParsingPractice, progressCardId, isLemmaFormKnown,
    getEnabledParsingDims: () => ({ aspect: false }),
    getSelectedCustomParadigmLemmas: () => [],
    host: { getStudyStoreKey: () => runtime.studyMode === 'vocab' ? 'g2e' : 'morph' },
    sortSetKeys: keys => keys.sort(),
    getSelectedCards(keys) {
      assert.equal(runtime.studyMode, 'vocab');
      assert.deepEqual([...keys], ['19']);
      return vocab;
    },
    isCardDue: () => true, buildFilteredFocusedParadigmCards: () => forms,
    renderCard() {}, renderProgress() {}, resetMorphStepState() {}, resetMorphAnswerState() {},
    maybeRefreshRetentionDay: () => false, noteStudyInteraction() {}, syncToggleButtons() {}, saveState() {},
    applySpacedReview(card, outcome) { reviews.push([runtime.studyMode, runtime.spacedRepetition, card.id, outcome]); },
    recordStudyOutcome(id, outcome) { reviews.push([runtime.studyMode, runtime.spacedRepetition, id, outcome]); }
  });
  const quizFunctions = main.slice(main.indexOf('function isQuizRetentionActive()'), main.indexOf('function isRetentionActive()'));
  vm.runInContext(quizFunctions, ctx);
  vm.runInContext(extract(persistence, 'getDeckStateKey'), ctx);
  for (const name of ['retentionBatch', 'parsingScheduleKey', 'parsingDrillKey', 'recordParsingDrillAttempt']) {
    vm.runInContext(extract(main, name), ctx);
  }

  const vocabKey = ctx.withQuizVocabContext({ retentionMode: true }, () => ctx.getDeckStateKey(['19'], true, true));
  const parsingKey = ctx.parsingDrillKey();
  // Select from the end of each pool and clear a card before opening Quiz.
  const vocabBatch = Retention.getBatch(runtime.retentionSessions, vocabKey, vocab.slice(30), () => true);
  const parsingBatch = Retention.getBatch(runtime.parsingRetentionSessions, parsingKey, forms.slice(60), () => true);
  Retention.rateBatch(vocabBatch, 'easy');
  Retention.rateBatch(parsingBatch, 'easy');
  return { runtime, ctx, reviews, vocabKey, parsingKey, vocabBatch, parsingBatch };
}

test('Quiz Retention alternates the exact pending Vocab and Parsing batches and can resume them', () => {
  const { runtime, ctx, vocabKey, parsingKey, vocabBatch, parsingBatch } = harness();
  const words = [...vocabBatch.pending];
  const forms = [...parsingBatch.pending];
  ctx.buildQuizRetentionDeck();
  assert.deepEqual(Array.from(runtime.deck.filter(card => card.kind !== 'morph'), card => card.id), words);
  assert.deepEqual(Array.from(runtime.deck.filter(card => card.kind === 'morph'), card => card.id), forms);
  assert.equal(runtime.deck[0].id, words[0]);
  assert.equal(runtime.deck[1].id, forms[0]);
  assert.equal(runtime.quizRetentionSession.vocabBatch, vocabBatch);
  assert.equal(runtime.quizRetentionSession.parsingBatch, parsingBatch);

  ctx.markQuizRetentionCard('easy');
  assert.equal(runtime.deck[0].id, forms[0]);
  ctx.navigateQuizRetention(1); // Skipping a parse preserves it for later in the batch.
  assert.equal(parsingBatch.pending.length, forms.length);
  assert.equal(runtime.deck[0].id, words[1]);

  runtime.retentionSessions = Retention.sanitizeSessions(runtime.retentionSessions);
  runtime.parsingRetentionSessions = Retention.sanitizeSessions(runtime.parsingRetentionSessions);
  ctx.buildQuizRetentionDeck();
  assert.equal(runtime.quizRetentionSession.vocabBatch, runtime.retentionSessions[vocabKey]);
  assert.equal(runtime.quizRetentionSession.parsingBatch, runtime.parsingRetentionSessions[parsingKey]);
  assert.equal(runtime.deck[0].id, words[1]);
});

test('Quiz ratings use source progress and the Quiz-only SRS preference', () => {
  const { runtime, ctx, reviews, parsingBatch } = harness();
  ctx.buildQuizRetentionDeck();
  const vocab = runtime.deck[0];
  ctx.markQuizRetentionCard('easy');
  assert.deepEqual(reviews, [['vocab', true, vocab.id, 'easy']]);
  assert.equal(runtime.studyMode, 'morph');
  assert.equal(runtime.spacedRepetition, false);

  const form = runtime.deck[0];
  const results = { tense: 1, person: 1 };
  recordParadigmAttempt(runtime.paradigmStepStats, form.lemma, results, { cardId: form.id });
  ctx.recordParsingDrillAttempt(form, results);
  assert.ok(ParsingPractice.getSchedule(runtime.paradigmStepStats, form, ctx.parsingScheduleKey()).dueAt > Date.now());
  assert.ok(!parsingBatch.pending.includes(form.id));
  assert.equal(runtime.deck[0].id, form.id, 'the answer stays visible until Next');
  ctx.navigateQuizRetention(1);
  ctx.toggleQuizRetentionSrs();
  assert.deepEqual(runtime.spacedByMode, { vocab: true, morph: false });
  ctx.markQuizRetentionCard('again');
  assert.deepEqual(reviews.at(-1).slice(0, 2), ['vocab', false]);
});
