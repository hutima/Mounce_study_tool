import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { encodeBackupState, decodeBackupState } from '../js/state/backup-format.js';

test('backup encoding preserves separate directions, lapse/cycle state, history and resume cursors', () => {
  const id = 'long-stable-card-identity-λυω-present-active';
  const progress = { seenCount: 8, passCount: 3, dueAt: 1796000000123, inRelearn: true, relearnLeft: 2, leechDrill: true, confidenceHistory: [0, .5, 1], cycleFacesPassed: [id], cycleFaceSamples: { [id]: [.5, 1] } };
  const state = { selectedKeys: ['17'], globalWordProgress: { g2e: { [id]: progress }, e2g: { [id]: { ...progress, seenCount: 2 } } }, globalWordMarks: { g2e: { [id]: 'known' } }, deckStates: { selection: { deckIds: [id], currentIdx: 0 } }, retentionSessions: { selection: { ids: [id], pending: [id], passedAt: { [id]: 1796000000000 } } }, paradigmStepStats: { byLemma: { λύω: { attempts: [{ at: 1796000000000, dims: { tense: 1 } }] } } }, appUsageStats: { totalMs: 3210, studySessionHistory: [{ startedAt: 123, durationMs: 456 }] } };
  const before = JSON.stringify(state);
  const packed = encodeBackupState(state);
  assert.ok(packed.strings.includes(id));
  assert.deepEqual(decodeBackupState(JSON.parse(JSON.stringify(packed))), state);
  assert.equal(JSON.stringify(state), before, 'export must not mutate live history');
  assert.ok(JSON.stringify(packed).length < before.length);
});

test('literal tokens, unicode, reserved object keys and empty states round trip', () => {
  const state = JSON.parse('{"~0":"~abc","~~":"~","__proto__":{"constructor":"ἀγάπη"},"empty":{},"list":[null,false,0,"~0"]}');
  const decoded = decodeBackupState(JSON.parse(JSON.stringify(encodeBackupState(state))));
  assert.deepEqual(decoded, state);
  assert.equal(Object.getPrototypeOf(decoded), Object.prototype);
  assert.equal(Object.hasOwn(decoded, '__proto__'), true);
  assert.deepEqual(decodeBackupState(encodeBackupState({})), {});
});

test('legacy plain state is accepted and malformed/future encodings are rejected', () => {
  const old = { selectedKeys: [], globalWordProgress: {} };
  assert.equal(decodeBackupState(old), old);
  for (const bad of [
    { encoding: 'future', strings: [], data: {} },
    { encoding: 'string-table-v1', strings: [1], data: {} },
    { encoding: 'string-table-v1', strings: [], data: { key: '~0' } },
    { encoding: 'string-table-v1', strings: ['x'], data: { key: '~00' } },
    { encoding: 'string-table-v1', strings: ['name'], data: { name: 1, '~0': 2 } }
  ]) assert.throws(() => decodeBackupState(bad));
});

function loadTransferFunctions() {
  const source = readFileSync(new URL('../js/state/persistence.js', import.meta.url), 'utf8');
  const store = readFileSync(new URL('../js/state/store.js', import.meta.url), 'utf8');
  const format = store.match(/PROGRESS_EXPORT_FORMAT = '([^']+)'/)[1];
  const app = source.match(/app: '([^']+)'/)[1];
  const applied = [];
  let confirms = 0;
  const state = { selectedKeys: ['1'], globalWordProgress: { g2e: { 'word-long-canonical-id': { seenCount: 4 } } }, appUsageStats: { studySessionHistory: [] } };
  const context = vm.createContext({
    JSON, Date, encodeBackupState, decodeBackupState,
    PROGRESS_EXPORT_FORMAT: format, EXPORT_MAX_DECK_STATE_ENTRIES: 2,
    CONSENT_STORAGE_KEY: 'consent',
    isPlainObject: value => value && typeof value === 'object' && !Array.isArray(value),
    summarizePersistedState: value => ({ selectedSets: value.selectedKeys.length }),
    formatPersistedStateSummary: JSON.stringify,
    applyImportedState: (value, options) => { applied.push(JSON.parse(JSON.stringify({ value, options }))); return true; },
    window: { confirm() { confirms++; return true; } },
    getStorage: () => ({ getItem: () => 'accepted' }),
    host: { accumulateUsageTime() {}, accumulateActiveStudyTime() {} },
    buildPersistedStatePayload: () => ({ ...state, appUsageStats: { ...state.appUsageStats } }),
    runtime: { appUsageStats: { currentStudySession: null } }
  });
  const buildStart = source.indexOf('function buildProgressExportPayload()');
  const buildEnd = source.indexOf('function createProgressExportBundle()', buildStart);
  vm.runInContext(source.slice(buildStart, buildEnd), context);
  const start = source.indexOf('function importProgressFromJsonText(');
  const end = source.indexOf('function openNativeImportPicker()', start);
  vm.runInContext(source.slice(start, end), context);
  return { context, applied, state, app, format, confirms: () => confirms };
}

test('actual Greek export/import handles old wrapped/plain saves and v3 without trusting stored summaries', () => {
  const flow = loadTransferFunctions();
  const backup = JSON.parse(JSON.stringify(flow.context.buildProgressExportPayload()));
  assert.equal(backup.version, 3);
  assert.equal(backup.app, flow.app);
  assert.equal(Object.hasOwn(backup, 'summary'), false, 'summary is derived on import');
  assert.deepEqual(decodeBackupState(backup.appState), flow.state);
  for (const input of [flow.state, { format: flow.format, version: 1, summary: { selectedSets: 999 }, appState: flow.state }, { format: flow.format, version: 2, appState: flow.state }, backup]) {
    const summary = flow.context.importProgressFromJsonText(JSON.stringify(input));
    assert.equal(summary.selectedSets, 1);
    assert.deepEqual(flow.applied.at(-1).value, flow.state);
  }
  flow.context.window.confirm = () => false;
  const count = flow.applied.length;
  assert.equal(flow.context.importProgressFromJsonText(JSON.stringify(backup)), null);
  assert.equal(flow.applied.length, count, 'cancel leaves live state untouched');
});

test('actual Greek importer rejects future, corrupt and foreign saves before confirmation/write', () => {
  const flow = loadTransferFunctions();
  const backup = JSON.parse(JSON.stringify(flow.context.buildProgressExportPayload()));
  for (const bad of [
    { ...backup, version: 4 }, { ...backup, app: 'indonesian' },
    { ...backup, format: 'foreign-progress-export' },
    { ...backup, appState: flow.state },
    { ...backup, appState: { encoding: 'string-table-v1', strings: [], data: { selectedKeys: ['~0'] } } }
  ]) assert.throws(() => flow.context.importProgressFromJsonText(JSON.stringify(bad)));
  assert.equal(flow.confirms(), 0);
  assert.equal(flow.applied.length, 0);
});


test('exporting an open session twice never appends duplicate history to live state', () => {
  const flow = loadTransferFunctions();
  flow.context.runtime.appUsageStats.currentStudySession = { startedAt: 1000, durationMs: 250, interactionCount: 2 };
  flow.context.runtime.appUsageStats.lastStudyCountedAt = 1250;
  for (let i = 0; i < 2; i++) {
    const backup = flow.context.buildProgressExportPayload();
    const exported = decodeBackupState(backup.appState);
    assert.equal(exported.appUsageStats.studySessionHistory.length, 1);
    assert.equal(exported.appUsageStats.studySessionHistory[0].durationMs, 250);
    assert.equal(flow.state.appUsageStats.studySessionHistory.length, 0);
    assert.equal(flow.context.runtime.appUsageStats.currentStudySession.durationMs, 250);
  }
});
