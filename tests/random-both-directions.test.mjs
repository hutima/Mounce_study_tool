import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { reviewCards, reviewIdentity, cardIsReversed, mixedDirectionStore } from '../js/domain/deck/review-identity.js';
import { progressCardId, derivedCardFaceKey } from '../js/domain/deck/filters.js';
import { getBatch, rateBatch, sanitizeSessions } from '../js/domain/deck/retention.js';
const source = readFileSync(new URL('../js/app/main.js', import.meta.url), 'utf8');
function install(ctx, names) {
  for (const name of names) {
    const start = source.indexOf('function ' + name + '(');
    assert.ok(start >= 0, name);
    vm.runInContext(source.slice(start, source.indexOf('\n}\n', start) + 3), ctx);
  }
}
function harness() {
  const cards = Array.from({ length: 69 }, (_, i) => ({ id: `word${i}`, g: `Greek${i}`, e: `English${i}` }));
  const runtime = { directionMode: 'random', studyMode: 'vocab', directionToGreek: false, selectedKeys: [],
    spacedRepetition: true, deck: [], originalDeck: [], globalWordMarks: {}, globalWordProgress: {
      g2e: Object.fromEntries(cards.map((c, i) => [c.id, { dueAt: i < 17 ? 0 : Date.now() + 86400000, seenCount: 1 }])), e2g: {}
    } };
  const ctx = vm.createContext({ runtime, reviewCards, cardIsReversed, mixedDirectionStore, progressCardId,
    clamp: (v, min, max) => Math.min(max, Math.max(min, v)), isMorphologyMode: () => runtime.studyMode === 'morph',
    isParsingMode: () => runtime.studyMode === 'parsing', getSelectedVocabCards: () => cards,
    irregularEnabledTags: () => [], getVariantCycleInfo: () => null, isParsingFlipActive: () => false, isRetentionActive: () => false,
    shuffleArray: list => list.reverse(), avoidHeadCollision() {}, SESSION_IDLE_RESET_MS: 18000000 });
  install(ctx, ['isQuizRetentionActive', 'getDirectionKey', 'getStudyStoreKey', 'ensureDirectionalStores', 'getDirectionalMarksStore', 'getDirectionalProgressStore', 'getWordProgress', 'getSelectedCards', 'isCardDue', 'sortCardsByDue', 'buildStudyDeck']);
  runtime.originalDeck = ctx.getSelectedCards([]);
  runtime.marks = ctx.getDirectionalMarksStore();
  runtime.deck = ctx.buildStudyDeck(runtime.originalDeck);
  return { ctx, runtime, cards };
}

test('real selection and SRS include all 69 unseen reverse cards plus 17 due forward cards', () => {
  const { ctx, runtime } = harness();
  assert.equal(runtime.originalDeck.length, 138);
  const due = runtime.originalDeck.filter(ctx.isCardDue);
  assert.equal(due.length, 86);
  assert.equal(runtime.activeDeckCount, 86);
  assert.equal(runtime.deck.length, 138);
  assert.ok(runtime.deck.slice(0, 86).every(ctx.isCardDue));
  assert.ok(runtime.deck.slice(86).every(c => !ctx.isCardDue(c)));
  assert.equal(due.filter(c => cardIsReversed(runtime, c.id)).length, 69);
  assert.equal(runtime.originalDeck.filter(c => !ctx.isCardDue(c)).length, 52);
  ctx.getWordProgress('@e2g:word0', { persist: true }).seenCount = 7;
  assert.equal(runtime.globalWordProgress.e2g.word0.seenCount, 7);
  assert.equal(runtime.globalWordProgress.g2e.word0.seenCount, 1);
  assert.ok(Object.keys(runtime.globalWordProgress.e2g).every(id => !id.startsWith('@')));
});

test('mixed Undo snapshots enumerate and restore both canonical directional stores', () => {
  const { ctx, runtime } = harness();
  const view = ctx.getDirectionalProgressStore();
  view['@e2g:word0'] = { seenCount: 4 };
  const snapshot = JSON.parse(JSON.stringify(view));
  assert.equal(snapshot['@g2e:word0'].seenCount, 1);
  assert.equal(snapshot['@e2g:word0'].seenCount, 4);
  view['@e2g:word1'] = { seenCount: 99 };
  Object.keys(view).forEach(id => delete view[id]);
  Object.assign(view, snapshot);
  assert.equal(runtime.globalWordProgress.e2g.word1, undefined);
  assert.equal(runtime.globalWordProgress.e2g.word0.seenCount, 4);
  runtime.marks['@e2g:word0::2aor'] = 'known';
  assert.equal(runtime.globalWordMarks.e2g['word0::2aor'], 'known');
  assert.equal(runtime.marks['@g2e:word0::2aor'], undefined);
});

test('virtual faces share schedules only within their direction', () => {
  const { ctx, runtime } = harness();
  runtime.originalDeck = reviewCards([{ id: 'word' }, { id: 'word::2aor' }], 'random');
  const forward = ctx.getWordProgress('@g2e:word', { persist: true });
  const reverse = ctx.getWordProgress('@e2g:word', { persist: true });
  assert.equal(ctx.getWordProgress('@g2e:word::2aor'), forward);
  assert.equal(ctx.getWordProgress('@e2g:word::2aor'), reverse);
  assert.notEqual(forward, reverse);
  assert.equal(derivedCardFaceKey({ id: '@e2g:word::2aor' }), '2aor');
  assert.equal(progressCardId('@e2g:word::2aor'), '@e2g:word');
});

test('retention shares fixed-direction history without excluding the other side, including reload', () => {
  const now = Date.now(), sessions = {}, cards = reviewCards([{ id: 'word' }], 'random');
  const options = { now, directionForCard: id => reviewIdentity(id).direction, historyCardId: id => reviewIdentity(id).id };
  const batch = getBatch(sessions, '{"direction":"random","mixedBankVersion":2}', cards, () => true, () => 0, undefined, options);
  const passed = reviewIdentity(batch.pending[0]);
  rateBatch(batch, 'easy', () => 0, now);
  assert.equal(sessions.__history__.passedAt[JSON.stringify([passed.direction, 'word'])], now);
  const saved = sanitizeSessions(JSON.parse(JSON.stringify(sessions)));
  const fixed = getBatch(saved, JSON.stringify({ direction: passed.direction }), [{ id: 'word' }], () => true, () => 0, undefined, { now });
  assert.equal(fixed.pending.length, 0);
  const mixed = getBatch(saved, '{"direction":"random","mixedBankVersion":2}', cards, () => true, () => 0, undefined, { ...options, replace: true });
  assert.equal(mixed.pending.length, 1);
  assert.notEqual(reviewIdentity(mixed.pending[0]).direction, passed.direction);
});

test('grammar includes both reversible sides and keeps one-way Greek drills single', () => {
  const cards = [{ id: 'both', reversible: true }, { id: 'single' }, { id: 'stem', stemFlip: true }];
  assert.equal(reviewCards(cards, 'random', 'morph').length, 4);
  assert.equal(reviewCards(cards, 'forward'), cards);
  assert.equal(reviewCards(cards, 'random', 'parsing'), cards);
  const { ctx, runtime } = harness();
  runtime.studyMode = 'morph';
  ctx.getSelectedGrammarCards = () => cards;
  assert.equal(ctx.getSelectedCards([]).length, 4);
  const stores = ctx.getDirectionalProgressStore();
  stores['@e2g:both'] = { seenCount: 3 };
  assert.equal(runtime.globalWordProgress.morph_e2g.both.seenCount, 3);
});

test('bottom statistics report the combined bank and show each row direction', () => {
  const { ctx, runtime } = harness();

  const elements = new Map();
  const document = { querySelector: () => null, getElementById(id) {
    if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', classList: { add() {} }, style: {} });
    return elements.get(id);
  } };
  const progress = readFileSync(new URL('../js/ui/progress.js', import.meta.url), 'utf8')
    .replace(/^import[\s\S]*?;\r?\n/gm, '').replace(/^export /gm, '');
  const deps = { runtime, document, compareGreekAlphabetical: (a, b) => a.g.localeCompare(b.g), getConfidencePct: () => null,
    formatRemainingForTable: () => '1d', getCardReviewLeft: c => c.g, getCardReviewRight: c => c.e, getCardMetaLine: () => '' };
  const api = new Function(...Object.keys(deps), progress + '\nreturn { configureProgress, renderReview, buildDueHistogramBars };')(...Object.values(deps));
  api.configureProgress({ getWordProgress: ctx.getWordProgress });
  api.renderReview();
  assert.match(elements.get('reviewStats').innerHTML, /Due now: 86/);
  assert.match(elements.get('reviewStats').innerHTML, /Due later: 52/);
  assert.equal(api.buildDueHistogramBars().dueNow, 86);
  ctx.getWordProgress('@e2g:word0', { persist: true }).seenCount = 1;
  api.renderReview();
  const html = elements.get('reviewList').innerHTML;
  assert.match(html, /English → Greek/);
  assert.match(html, /Greek → English/);
});
