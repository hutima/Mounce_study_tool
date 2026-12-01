import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { cardIsReversed, mixedDirectionStore } from '../js/domain/deck/review-identity.js';
import { sanitizeRandomDirections } from '../js/domain/deck/direction.js';
import { progressCardId } from '../js/domain/deck/filters.js';
import { getBatch, rateBatch } from '../js/domain/deck/retention.js';

test('random direction is stable through redraws, virtual forms, and saved state', () => {
  const runtime = { directionMode: 'random', studyMode: 'vocab', randomDirections: {} };
  assert.equal(cardIsReversed(runtime, 'word', progressCardId, () => .1), true);
  assert.equal(cardIsReversed(runtime, 'word::2aor', progressCardId, () => .9), true);
  assert.equal(cardIsReversed(runtime, 'other', progressCardId, () => .9), false);
  const restored = { ...runtime, randomDirections: sanitizeRandomDirections(JSON.parse(JSON.stringify(runtime.randomDirections))) };
  assert.equal(cardIsReversed(restored, 'word', progressCardId, () => .9), true);
  assert.equal(cardIsReversed(restored, 'other', progressCardId, () => .1), false);
  assert.equal(cardIsReversed({ directionToGreek: true }, 'word'), true, 'legacy reverse setting survives');
});

test('mixed marks and schedules write only to the direction actually shown', () => {
  const runtime = { directionMode: 'random', studyMode: 'vocab', randomDirections: {} };
  cardIsReversed(runtime, 'a', progressCardId, () => .1);
  cardIsReversed(runtime, 'b', progressCardId, () => .9);
  const stores = { g2e: { b: { seenCount: 2 } }, e2g: { a: { seenCount: 3 } } };
  const view = mixedDirectionStore(runtime, stores, progressCardId);
  view.a.seenCount++;
  view.b.seenCount++;
  assert.equal(stores.e2g.a.seenCount, 4);
  assert.equal(stores.g2e.b.seenCount, 3);
  assert.equal(stores.g2e.a, undefined);
  assert.equal(stores.e2g.b, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(view)), { b: { seenCount: 3 }, a: { seenCount: 4 } });
  const snapshot = JSON.parse(JSON.stringify(view));
  view.a = { seenCount: 99 };
  Object.assign(view, snapshot);
  assert.equal(stores.e2g.a.seenCount, 4, 'Undo restores the same directional store');
  const marks = mixedDirectionStore(runtime, { g2e: {}, e2g: {} }, progressCardId);
  marks['a::2aor'] = 'known';
  assert.equal(marks['a::2aor'], 'known');
  delete marks['a::2aor'];
  assert.equal(marks['a::2aor'], undefined);
});

test('the actual direction button cycles forward, reverse, random, forward', () => {
  const source = readFileSync(new URL('../js/ui/navigation.js', import.meta.url), 'utf8');
  const start = source.indexOf('export function toggleDirection()');
  const end = source.indexOf('\nexport function ', start + 10);
  const runtime = { directionToGreek: false, selectedKeys: [], randomDirections: {} };
  const host = Object.fromEntries(['clearSpacedUndoSnapshot', 'ensureDirectionalStores', 'resetMorphAnswerState', 'syncToggleButtons', 'saveState'].map(key => [key, () => {}]));
  host.getDirectionalMarksStore = () => ({});
  const context = vm.createContext({ runtime, host, renderCard() {}, renderProgress() {}, renderReview() {} });
  vm.runInContext(source.slice(start, end).replace('export function', 'function'), context);
  context.toggleDirection();
  assert.equal(runtime.directionMode, 'reverse');
  assert.equal(runtime.directionToGreek, true);
  context.toggleDirection();
  assert.equal(runtime.directionMode, 'random');
  context.toggleDirection();
  assert.equal(runtime.directionMode, 'forward');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const button = html.match(/<button[^>]*id="directionToggle"[^>]*>/)[0];
  assert.doesNotMatch(button, /role="switch"|aria-checked/);
});

test('random retention shares the five-day history of the direction practiced', () => {
  const now = Date.now(), sessions = {}, cards = [{ id: 'a' }, { id: 'b' }];
  const directions = id => id === 'a' ? 'e2g' : 'g2e';
  const batch = getBatch(sessions, JSON.stringify({ direction: 'random' }), cards, () => true, () => 0, undefined, { now, directionForCard: directions });
  const passed = batch.pending[0];
  rateBatch(batch, 'easy', () => 0, now);
  assert.equal(sessions.__history__.passedAt[JSON.stringify([directions(passed), passed])], now);
  const same = getBatch(sessions, JSON.stringify({ direction: directions(passed) }), [{ id: passed }], () => true, () => 0, undefined, { now });
  assert.equal(same.pending.length, 0);
  const other = getBatch(sessions, JSON.stringify({ direction: directions(passed) === 'e2g' ? 'g2e' : 'e2g' }), [{ id: passed }], () => true, () => 0, undefined, { now });
  assert.equal(other.pending.length, 1);
});

test('real progress lookup and card renderer agree on the assigned random direction', () => {
  const main = readFileSync(new URL('../js/app/main.js', import.meta.url), 'utf8');
  const render = readFileSync(new URL('../js/ui/render.js', import.meta.url), 'utf8')
    .replace(/^import[\s\S]*?;\r?\n/gm, '').replace(/^export /gm, '');
  const runtime = { directionMode: 'random', studyMode: 'vocab', randomDirections: {}, directionToGreek: false,
    selectedKeys: ['1'], currentIdx: 0, spacedRepetition: true, activeDeckCount: 1, stemNotes: false,
    originalDeck: [], deck: [], globalWordMarks: {}, globalWordProgress: {} };
  const elements = new Map();
  const ctx = vm.createContext({ runtime, cardIsReversed, mixedDirectionStore, progressCardId,
    clamp: (v, min, max) => Math.min(max, Math.max(min, v)),
    renderProgress() {}, renderReview() {}, deriveSelectionLevels: () => ({ maxEffectiveChapter: 1 }),
    document: { getElementById(id) { if (!elements.has(id)) elements.set(id, { style: {}, innerHTML: '', textContent: '' }); return elements.get(id); } }
  });
  for (const name of ['getDirectionKey', 'getStudyStoreKey', 'ensureDirectionalStores', 'getDirectionalMarksStore', 'getDirectionalProgressStore', 'getWordProgress']) {
    const start = main.indexOf('function ' + name + '(');
    const end = main.indexOf('\n}\n', start) + 3;
    vm.runInContext(main.slice(start, end), ctx);
  }
  vm.runInContext(render, ctx);
  ctx.configureRender({ cardIsReversed: card => cardIsReversed(runtime, card.id, progressCardId) });
  for (const reversed of [true, false]) {
    runtime.randomDirections = {};
    cardIsReversed(runtime, 'word', progressCardId, () => reversed ? .1 : .9);
    const queueId = reversed ? '@e2g:word' : '@g2e:word';
    runtime.deck = runtime.originalDeck = [{ id: queueId, g: 'λόγος', e: 'word', sourceLabel: 'Ch. 1' }];
    ctx.renderCard();
    const html = elements.get('cardArea').innerHTML;
    const front = html.slice(html.indexOf('card-front'), html.indexOf('card-back'));
    assert.match(front, new RegExp(reversed ? '>English<' : '>Greek<'));
    ctx.getWordProgress(queueId, { persist: true }).seenCount = 7;
    assert.equal(runtime.globalWordProgress[reversed ? 'e2g' : 'g2e'].word.seenCount, 7);
  }
});
