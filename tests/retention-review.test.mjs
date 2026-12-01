import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function harness(spacedRepetition = true) {
  const source = readFileSync(new URL('../js/ui/progress.js', import.meta.url), 'utf8')
    .replace(/^import[\s\S]*?;\r?\n/gm, '').replace(/^export /gm, '');
  const main = readFileSync(new URL('../js/app/main.js', import.meta.url), 'utf8');
  const runtime = {
    studyMode: 'vocab', retentionMode: true, spacedRepetition,
    originalDeck: [{ id: 'old', g: 'alpha' }, { id: 'new', g: 'beta' }, { id: 'unseen', g: 'gamma' }],
    deck: [{ id: 'old' }], activeDeckCount: 1, marks: {}, analyticsCollapsed: {}
  };
  const history = {
    old: { seenCount: 1, lastReviewedAt: 10, dueAt: Date.now() + 86400000, confidence: 100 },
    new: { seenCount: 1, lastReviewedAt: 20, dueAt: 0, confidence: 0 },
    unseen: {}
  };
  const elements = new Map();
  const document = { querySelector: () => null, getElementById(id) {
    if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', classList: { add() {} }, style: {} });
    return elements.get(id);
  } };
  const hooks = main.slice(main.indexOf('function renderParsingFlipReview()'), main.indexOf('function isRetentionActive()'))
    + main.slice(main.indexOf('function renderRetentionReview()'), main.indexOf('function buildStudyDeck('));
  const renderers = new Function('runtime', 'isParsingFlipActive', 'document',
    hooks + '\nreturn { renderRetentionReview, renderParsingFlipReview };'
  )(runtime, () => runtime.studyMode === 'parsing', document);
  const deps = {
    runtime, document,
    compareGreekAlphabetical: (a, b) => a.g.localeCompare(b.g),
    getConfidencePct: p => p.confidence ?? null,
    formatRemainingForTable: () => '1d',
    getCardReviewLeft: card => card.g, getCardReviewRight: () => 'meaning', getCardMetaLine: () => '',
    getAllLemmaStats: () => [], createValueBreakdownAcc: () => ({}),
    finalizeValueBreakdown: () => ({ groups: [], weakest: null, totals: { seen: 0, scope: 0 } })
  };
  const api = new Function(...Object.keys(deps), source + '\nreturn { configureProgress, renderReview, buildDueHistogramBars };')(...Object.values(deps));
  api.configureProgress({ ...renderers, getWordProgress: id => history[id] || {}, getKnownCount: () => 1, isParsingMode: () => runtime.studyMode === 'parsing' });
  return { ...api, runtime, elements, history };
}

test('retention keeps normal stats, SRS due chart, sorting and latest reviewed word', () => {
  const h = harness();
  h.renderReview();
  const stats = h.elements.get('reviewStats').innerHTML;
  assert.match(stats, /In deck: 1/);
  assert.match(stats, /Due now: 2/);
  assert.match(stats, /Due later: 1/);
  assert.match(stats, /High confidence: 1/);
  assert.match(stats, /Low confidence: 2/);
  assert.match(stats, /Due by day/);
  assert.equal(h.buildDueHistogramBars().dueNow, 2);
  assert.match(h.elements.get('reviewSortRow').innerHTML, /Last seen/);
  const list = h.elements.get('reviewList').innerHTML;
  assert.ok(list.indexOf('beta') < list.indexOf('alpha'));
  assert.doesNotMatch(list, /20 random|Virtual cards do not use/);
});

test('unspaced retention uses normal unconfirmed and archived totals', () => {
  const h = harness(false);
  h.renderReview();
  assert.match(h.elements.get('reviewStats').innerHTML, /Unconfirmed: 2/);
  assert.match(h.elements.get('reviewStats').innerHTML, /Archived: 1/);
  assert.match(h.elements.get('reviewSortRow').innerHTML, /Last seen/);
});

test('parsing retention uses the normal paradigm statistics', () => {
  const h = harness();
  h.runtime.studyMode = 'parsing';
  h.runtime.parsingRetentionMode = true;
  h.renderReview();
  assert.equal(h.elements.get('reviewDeckTag').textContent, 'Paradigm parsing');
  assert.match(h.elements.get('reviewStats').innerHTML, /Paradigms:/);
  assert.doesNotMatch(h.elements.get('reviewList').innerHTML, /Flip to check/);
});

test('ordinary review still uses the active and middle SRS session', () => {
  const h = harness();
  h.runtime.retentionMode = false;
  h.runtime.deck = [{ id: 'old' }, { id: 'new' }];
  h.runtime.middleDeckCount = 1;
  h.renderReview();
  assert.match(h.elements.get('reviewStats').innerHTML, /Due now: 2/);
  assert.equal(h.buildDueHistogramBars().dueNow, 2);
});
