import * as ParsingPractice from '../domain/grammar/parsing-practice.js';
import { cardIsReversed, mixedDirectionStore, reviewCards, reviewIdentity } from '../domain/deck/review-identity.js';
// ═══════════════════════════════════════════════════════
//  GREEK FLASHCARDS — Modular Entry Point
// ═══════════════════════════════════════════════════════
//
// ┌─ LLM ORIENTATION ─ READ FIRST ──────────────────────────────────────┐
// │                                                                     │
// │ This file (main.js) is the entry point + glue. Most logic lives in  │
// │ modules under js/ui/, js/state/, and js/domain/. For most changes   │
// │ you do NOT need to load this file — load the relevant module(s)     │
// │ and js/state/runtime.js, that's it. See the task-to-files map below.│
// │                                                                     │
// │ STATE                                                               │
// │   All cross-module state lives in js/state/runtime.js as a single   │
// │   mutable `runtime` object. Modules `import { runtime }` and        │
// │   mutate properties directly (runtime.deck = ..., runtime.marks[id] │
// │   = 'known'). main.js does NOT own any module-level state.          │
// │                                                                     │
// │ WIRING                                                              │
// │   This file imports each module, then calls configure*(deps) at the │
// │   top to inject host callbacks the module needs. New host callbacks │
// │   go in the matching configure* block; new modules add their own    │
// │   configure call here. GLOBAL_CLICK_HANDLERS at the bottom is the   │
// │   onclick="..." surface used by index.html — every name there must  │
// │   resolve to either a local function or a named import.             │
// │                                                                     │
// │ MODULE MAP (load these, not this file, for the matching task)       │
// │   js/state/runtime.js       all shared mutable state                │
// │   js/state/persistence.js   save/restore, JSON export/import,       │
// │                             Transfer modal, deck-state bank         │
// │   js/state/store.js         storage keys, gamification sanitize     │
// │   js/state/migrations.js    versioned state migrations              │
// │   js/domain/srs/*           SRS scheduler, confidence, constants    │
// │   js/domain/deck/*          deck ordering + filters (pure)          │
// │   js/domain/gamification/   XP math, levels, usage-stats primitives │
// │   js/domain/grammar/        grammar-support HTML                    │
// │   js/ui/reader.js           Reader tab (drills + verses)            │
// │   js/ui/keyboard.js         keyboard shortcuts                      │
// │   js/ui/toast.js            level-up / badge toast queue            │
// │   js/ui/touchTapBridge.js   iOS synthetic-tap polyfill              │
// │   js/ui/modals.js           disclaimer, what's new, study selector, │
// │                             shortcuts, analytics open/close,        │
// │                             startStudying, isXxxOpen predicates     │
// │   js/ui/charts.js           pure SVG/HTML builders (histogram,      │
// │                             line, heatmap, ring, word stat card)    │
// │   js/ui/progress.js         progress bar + Review panel +           │
// │                             returnSeenCardToDeck                    │
// │   js/ui/render.js           renderCard, flipCard (vocab + grammar)  │
// │   js/ui/selectors.js        Study Selector overlay + load flow      │
// │                             (buildSessions/Chapter/Suppl/Advanced,  │
// │                             toggle/deselect, loadDeckFromKeys)      │
// │   js/ui/navigation.js       navigate, markCard, setStudyMode,       │
// │                             toggles (shuffle/required/direction/    │
// │                             spaced/morphSelfCheck), reshuffle,      │
// │                             fastForward, resetCurrentDeck,          │
// │                             resetAllStats                           │
// │   js/ui/analytics.js        renderAnalyticsOverlay + ~16 helpers,   │
// │                             runtime-bound XP wrappers, celebrate-   │
// │                             on-level-up/badge plumbing              │
// │   js/utils/*                helpers, time, storage, Greek sort      │
// │   js/logic/pos_logic.js     parsing helpers                         │
// │                                                                     │
// │ WHAT STAYS IN main.js (you only need this file for these)           │
// │   - Theme bootstrap (resolve/applyThemeMode, sync*Buttons, init)    │
// │   - Usage tracking (accumulate*, noteStudyInteraction,              │
// │     startUsageTracking, updateUsageMeta)                            │
// │   - Deck primitives: buildStudyDeck, applySpacedReview,             │
// │     getDueCount, getKnownCount, getHighConfidenceCount,             │
// │     getRemainingCards, moveCardToBackOfActivePile, reshuffle*,      │
// │     maybe*, capture/restore SpacedUndoSnapshot,                     │
// │     applyUnspacedSharedSchedule, recordStudyOutcome,                │
// │     advanceScheduledCards, getWordProgress, getDeckAggregateStats   │
// │   - Morphology answer flow (answerMorphologyChoice,                 │
// │     revealMorphologyAnswer, rateMorphologySelfCheck,                │
// │     passMorphologyChoice)                                           │
// │   - Mode predicates (isMorphologyMode, isReaderMode,                │
// │     canAccessGrammarUi, getDirectionalMarksStore, etc.)             │
// │   - startNextCycle, resetStudyState, resetUnspacedCycleState        │
// │   - GLOBAL_CLICK_HANDLERS, init at bottom                           │
// │                                                                     │
// │ TASK → MINIMAL FILE SET                                             │
// │   "fix a card-render bug"           render.js + runtime.js          │
// │   "fix an analytics chart"          analytics.js + charts.js +      │
// │                                       runtime.js                    │
// │   "tweak SRS scheduling"            domain/srs/scheduler.js +       │
// │                                       main.js (applySpacedReview,   │
// │                                       buildStudyDeck) + runtime.js  │
// │   "change progress-bar text"        progress.js + runtime.js        │
// │   "add a new toggle"                navigation.js + runtime.js +    │
// │                                       main.js (configureNavigation, │
// │                                       GLOBAL_CLICK_HANDLERS,        │
// │                                       syncToggleButtons) +          │
// │                                       index.html                    │
// │   "add a new onclick handler"       owning module + main.js         │
// │                                       (GLOBAL_CLICK_HANDLERS) +     │
// │                                       index.html                    │
// │   "add a Study Selector section"    selectors.js + runtime.js +     │
// │                                       index.html                    │
// │   "tweak export/import JSON shape"  persistence.js + runtime.js +   │
// │                                       state/migrations.js (if       │
// │                                       schema-breaking)              │
// │   "add a new XP source"             domain/gamification/levels.js + │
// │                                       domain/gamification/xp.js +   │
// │                                       maybe analytics.js            │
// │   "fix a modal close bug"           modals.js                       │
// │   "fix the reader drill flow"       reader.js                       │
// │                                                                     │
// │ WHEN TO LOAD THIS FILE                                              │
// │   - Wiring a brand-new module (you need to add a configure* call)   │
// │   - A bug in one of the deck primitives or morphology answer flow   │
// │   - A bug in the boot sequence (init at bottom of file)             │
// │   - Adding a new onclick handler (GLOBAL_CLICK_HANDLERS)            │
// │   In all other cases, prefer the relevant module(s). main.js is     │
// │   ~1,450 lines; loading it for a small change wastes tokens.        │
// │                                                                     │
// │ DEPLOY                                                              │
// │   Bump CACHE_NAME in sw.js (e.g. v64 → v65) AND every ?v=64 in      │
// │   sw.js + index.html. New js/* files must be added to                │
// │   APP_SHELL_PATHS in sw.js.                                         │
// │                                                                     │
// │ VERIFICATION                                                        │
// │   Strict-import parse catches more than `node --check`:             │
// │     node --input-type=module -e \                                   │
// │       "import('./js/app/main.js').catch(e=>{                        │
// │         console.error(e.message); process.exit(1);})"               │
// │   `document is not defined` is a successful parse (DOM unavailable  │
// │   in Node) — only treat actual SyntaxError / Invalid… as failures.  │
// │                                                                     │
// │ HISTORY                                                             │
// │   See REFACTOR_PLAN.txt for module-by-module rationale, the         │
// │   runtime-sweep methodology, and patterns to follow for future      │
// │   extractions.                                                      │
// └─────────────────────────────────────────────────────────────────────┘

// Utils
import { clamp, isPlainObject, shuffleArray, escapeHtml, cloneForUndo } from '../utils/helpers.js';
import { formatUsageDuration, formatAnalyticsDate, formatAnalyticsDateTime, getUsageDayKey, getUnspacedArchiveDayKey } from '../utils/time.js';
import { getStorage, isLikelyIOS } from '../utils/storage.js';
import { compareGreekAlphabetical } from '../utils/greekSort.js';
import * as Retention from '../domain/deck/retention.js';

// Domain — SRS
import { SRS_NEAR_WINDOW_MS, SRS_CYCLE_ADVANCE_MS, SESSION_IDLE_RESET_MS, getCadencePreset,
         SRS_UNCERTAIN_MIN_MS, SRS_VARIANT_HOLD_MS, SRS_RELEARN_STEP_DAYS, SRS_HARD_RELEARN_STEPS,
         LEECH_LAPSE_THRESHOLD, LEECH_UNPIN_STREAK, LEECH_DRILL_DAYS } from '../domain/srs/constants.js';
import { msFromDays, daysFromMs, setProgressDelay,
         getSrsEase, getSrsStage, getLastEasyIntervalDays, getNextEasyIntervalDays,
         formatRemainingForTable } from '../domain/srs/scheduler.js';
import { recordConfidenceSample, getConfidencePct, computeCardXpAward,
         addVariantFaceSample, recordVariantRoundConfidence } from '../domain/srs/confidence.js';

// Domain — Gamification
import { XP_LEVELS, REVIEW_XP_SCHEDULE } from '../domain/gamification/levels.js';
import {
  sanitizeUsageStats,
  accumulateUsageTime as accumulateUsageTimeForStats,
  accumulateActiveStudyTime as accumulateActiveStudyTimeForStats,
  finalizeStudySession as finalizeStudySessionForStats,
  noteStudyInteraction as noteStudyInteractionForStats,
  getUsageMsForDay,
  getActiveStudyMsForDay
} from '../domain/gamification/usageStats.js';
// xp.js wrappers are exposed by analytics.js (which owns the runtime-bound
// versions). Importing them here keeps existing call sites in main.js working.

// Domain — Deck
import { isChapterKey, isAdvancedKey, sortSetKeys, sourceHint, expandSessionSets } from '../domain/deck/ordering.js';
import { getSelectedVocabCards, getSelectedGrammarCards, filterHardVocabCards, getAllVocabKeys, getAllChapterKeys,
         getAllVocabCards, getAllGrammarCards, getChapterVocabCards, expandIrregularCards, irregularEnabledTags, isIrregularCardEnabled, IRREGULAR_CARD_CONFIGS, progressCardId, derivedCardFaceKey,
         getCardReviewLeft, getCardReviewRight, getCardMetaLine, getCardAuxLine } from '../domain/deck/filters.js';

// Domain — Grammar
import { buildGrammarSupportHtml } from '../domain/grammar/explanations.js';
import { recordParadigmAttempt, inferredFollowupDims, buildInferredStep, structuralImpossibilityReason, paradigmGapReason, lemmaInventoryGapReason, isLemmaFormKnown, getLemmaFormStatus, weightedRecentMissScore, parseAnswerDimensions, isPartialCompositePick, PARTIAL_COMPOSITE_CREDIT } from '../domain/grammar/morph_steps.js';
import { listAvailableParadigms, listAvailableParadigmsByCategory, getCardsForFocusedParadigm, getCardsForParadigmCategory, getCardsForParadigmLemmas, getAllParsingCards, parseCategoryShuffleValue, makeCategoryShuffleValue, chooseDefaultFocusedParadigm } from '../domain/grammar/paradigm_focus.js';
import { buildLookupPool, truncatePicksFrom } from '../domain/grammar/morph_lookup.js';

// UI
import {
  configureReader,
  renderReaderModule,
  advanceReaderDrill,
  selectReaderDrillChoice,
  openReaderTab
} from '../ui/reader.js';
import { installKeyboardShortcuts } from '../ui/keyboard.js';
import { showLevelToast, showBadgeToast } from '../ui/toast.js';
import {
  initPwaInstall,
  maybeScheduleInstallPrompt,
  triggerInstall,
  closeInstallInstructions,
  isInstallInstructionsOpen,
  dontShowInstallAgain
} from '../ui/pwaInstall.js';
import { installTouchSafeTapBridge } from '../ui/touchTapBridge.js';
import { installClickShield, shieldClicksBriefly } from '../utils/clickShield.js';
import {
  configureModals,
  updateConsentButtonState,
  openDisclaimerModal,
  closeDisclaimerModal,
  handleConsentAction,
  initializeConsentGate,
  showDisclaimerModal,
  isDisclaimerModalOpen,
  maybeShowWhatsNewV1_1Modal,
  openWhatsNewV1_1Modal,
  closeWhatsNewV1_1Modal,
  isWhatsNewV1_1ModalOpen,
  isTransferModalOpen,
  isStudySelectorOpen,
  openStudySelector,
  closeStudySelector,
  isShortcutsModalOpen,
  openShortcutsModal,
  closeShortcutsModal,
  isAnalyticsModalOpen,
  openAnalyticsOverlay,
  closeAnalyticsOverlay,
  startStudying
} from '../ui/modals.js';
import {
  configureProgress,
  renderProgress,
  renderReview,
  returnSeenCardToDeck,
  setReviewSortMode,
  clearParsingMorph
} from '../ui/progress.js';
import { configureRender, renderCard, flipCard } from '../ui/render.js';
import {
  configureSelectors,
  isSessionFullySelected,
  findExactSessionMatch,
  setActiveSessionButton,
  setActiveSetButtons,
  buildSessions,
  buildChapterSelector,
  buildSupplementalSelector,
  buildAdvancedSelector,
  buildBookVocabSelector,
  deselectAllSupplementals,
  deselectAllAdvanced,
  deselectAllBooks,
  deselectAllChapters,
  deselectAll,
  toggleAdvancedSubGroup,
  loadDeckFromKeys,
  loadSession,
  toggleSession,
  getParadigmBaseKey,
  toggleSet
} from '../ui/selectors.js';
import {
  configureNavigation,
  navigate,
  markCard,
  setStudyMode,
  setAppProfile,
  toggleMorphSelfCheck,
  toggleMorphStepByStep,
  setMorphFocusedParadigm,
  toggleShuffle,
  toggleHardVocabReview,
  toggleStemNotes,
  toggleIrregularCards,
  toggleIrregularTense,
  toggleDirection,
  toggleSpacedRepetition,
  toggleSpacingCadence,
  toggleSplitSelection,
  toggleAspectStep,
  toggleDimStep,
  toggleOptionalForms,
  toggleOptionalFormFilter,
  toggleDimValueFilter,
  toggleExcludeKnownMorphs,
  toggleParsingShuffleAll,
  toggleParsingCustomReview,
  toggleParsingCustomParadigm,
  setAllParsingCustomParadigms,
  toggleParsingReverse,
  toggleParsingLookup,
  toggleAccentLookalikes,
  toggleUnspacedDailyReset,
  reshuffleEligible,
  fastForwardOneDay,
  fastForwardOneWeek,
  resetCurrentDeck,
  resetKnownMorphs,
  closeResetKnownModal,
  confirmResetKnownFocused,
  confirmResetKnownAll,
  clearParsingStats,
  closeResetSpacedModal,
  confirmResetSpacedTimingOnly,
  confirmResetSpacedProgress,
  confirmResetSpacedSmooth,
  closeResetUnspacedModal,
  confirmResetUnspacedMarks,
  openResetStatsModal,
  closeResetStatsModal,
  confirmResetStatsKeepSettings,
  confirmResetToStart,
  resetAllStats
} from '../ui/navigation.js';
import {
  configureAnalytics,
  migrateLegacyXp,
  computeXpAndLevel,
  computeAchievements,
  syncEarnedAchievementSnapshot,
  maybeCelebrateLevelUp,
  maybeCelebrateAchievements,
  renderAnalyticsOverlay
} from '../ui/analytics.js';
import {
  configurePersistence,
  closeTransferModal,
  handleTransferPrimaryAction,
  handleTransferSecondaryAction,
  exportProgressJson,
  triggerImportProgress,
  getDeckStateKey,
  saveCurrentDeckStateToBank,
  markActiveDeckRef,
  saveState,
  clearSavedState,
  reorderDeckFromIds,
  restoreState,
  buildPersistedStatePayload
} from '../state/persistence.js';
import {
  backfillConfirmedMilestones,
  buildDailyCumulativeSeriesFromMap,
  buildCumulativeConfirmationSeries,
  getCertaintyBucketForCard,
  buildCertaintyBuckets,
  buildConfirmationHistogram,
  buildHistogramSvg,
  buildLineChartSvg,
  buildBarChartSvg,
  buildHeatmapSvg,
  buildCircularProgressSvg,
  buildLevelBarHtml,
  buildTitleLadderHtml,
  buildWordStatCardHtml
} from '../ui/charts.js';

// State
import { runtime } from '../state/runtime.js';
import { STATE_MIGRATIONS, summarizePersistedState, formatPersistedStateSummary } from '../state/migrations.js';
import {
  sanitizeGamificationState,
  STORAGE_KEY,
  CONSENT_STORAGE_KEY,
  WHATS_NEW_V1_1_STORAGE_KEY,
  THEME_STORAGE_KEY,
  FONT_FAMILY_STORAGE_KEY,
  TEXT_SIZE_STORAGE_KEY,
  PROGRESS_EXPORT_FORMAT,
  PROGRESS_EXPORT_VERSION,
  STUDY_IDLE_MS,
  STUDY_SESSION_BREAK_MS,
  MAX_STUDY_SESSION_HISTORY
} from '../state/store.js';

// Wire UI modules with the host helpers they call back into.
// Function declarations are hoisted; getter/setter closures defer reads to
// invocation time, so let-binding values are valid by the time they're called.
configureReader({ noteStudyInteraction, setStudyMode });
configureModals({
  renderAnalyticsOverlay: () => renderAnalyticsOverlay(),
  buildSessions: () => buildSessions(),
  buildChapterSelector: () => buildChapterSelector(),
  buildSupplementalSelector: () => buildSupplementalSelector(),
  buildAdvancedSelector: () => buildAdvancedSelector(),
  buildBookVocabSelector: () => buildBookVocabSelector(),
  getHasAcceptedDisclaimer: () => runtime.hasAcceptedDisclaimer,
  setHasAcceptedDisclaimer: (v) => { runtime.hasAcceptedDisclaimer = v; },
  getDisclaimerModalRequiresAgreement: () => runtime.disclaimerModalRequiresAgreement,
  setDisclaimerModalRequiresAgreement: (v) => { runtime.disclaimerModalRequiresAgreement = v; },
  hasSelectedKeys: () => runtime.selectedKeys.length > 0,
  setSpacingCadence: (cadence) => {
    if (cadence !== 'relaxed' && cadence !== 'intensive') return;
    runtime.spacingCadence = cadence;
    syncToggleButtons();
    saveState();
  },
  // New user accepted consent → schedule the phone-only PWA install banner.
  onDisclaimerAccepted: () => maybeScheduleInstallPrompt()
});
configureProgress({
  renderParsingDrillProgress: () => renderParsingDrillProgress(),
  getParsingSrsSummary: () => getParsingSrsSummary(),
  renderParsingFlipProgress: () => renderParsingFlipProgress(),
  renderParsingFlipReview: () => renderParsingFlipReview(),
  renderRetentionProgress: () => renderRetentionProgress(),
  renderRetentionReview: () => renderRetentionReview(),
  accumulateUsageTime: () => accumulateUsageTime(),
  accumulateActiveStudyTime: () => accumulateActiveStudyTime(),
  updateUsageMeta: () => updateUsageMeta(),
  getKnownCount: () => getKnownCount(),
  getDueCount: (cards) => getDueCount(cards),
  getRemainingCards: () => getRemainingCards(),
  getHighConfidenceCount: () => getHighConfidenceCount(),
  getWordProgress: (id, opts) => getWordProgress(id, opts),
  isMorphologyMode: () => isMorphologyMode(),
  isParsingMode: () => isParsingMode(),
  renderAnalyticsOverlay: () => renderAnalyticsOverlay(),
  moveCardToBackOfActivePile: (card) => moveCardToBackOfActivePile(card),
  buildStudyDeck: (cards, opts) => buildStudyDeck(cards, opts),
  renderCard: () => renderCard(),
  saveState: () => saveState(),
  getEnabledParsingDims: () => getEnabledParsingDims(),
  // Rebuild the parsing deck after a single form's tally is cleared via the
  // review panel's ✕ — needed so a freshly-cleared form re-enters the deck
  // when "skip confident" (exclude-known-morphs) is on. Re-renders + persists.
  rebuildParsingDeck: () => rebuildMorphDeckForStepMode(),
  // Same pool the parsing drill uses for `lemma`: chapter-gated against
  // the user's aggregate selection, and including optional paradigm
  // extensions iff the user has toggled them on. Used by the parsing-
  // review row expansion to list "testable forms" with last-attempt
  // outcomes. Excludes known morphs only when the user has the toggle on;
  // otherwise lists the full focused-paradigm pool so the panel always
  // shows everything in scope (including 2/2-known forms).
  getMorphCardsForLemma: (lemma) => getCardsForFocusedParadigm(
    getAggregateSelectionKeys(),
    lemma,
    {
      includeOptional: !!runtime.includeOptionalForms,
      optionalFilters: runtime.optionalFormFilters,
      dimValueFilters: runtime.dimValueFilters
    }
  ),
  // Every concrete (non-aggregate) paradigm whose chapter gate the current
  // selection has met — the same chapter-gated catalog the focused-paradigm
  // dropdown and the deck use. The parsing review panel lists these by default
  // so unseen-but-in-scope paradigms are visible (not just the drilled ones).
  // Aggregates ("λύω — all forms") are excluded: their forms are their members'
  // forms, so including them would double-count in the overall row.
  getInScopeParadigmLemmas: () => listAvailableParadigms(getAggregateSelectionKeys())
    .filter((p) => !p.isAggregate)
    .map((p) => p.lemma)
});
configureRender({
  isQuizRetentionActive: () => isQuizRetentionActive(),
  isQuizParsingCard: (card) => isQuizParsingCard(card),
  getQuizParsingScope: () => [String(getParsingChapter())],
  renderQuizRetentionComplete: (area) => renderQuizRetentionComplete(area),
  renderParsingDrillComplete: (area) => renderParsingDrillComplete(area),
  renderRetentionComplete: (area) => renderRetentionComplete(area),
  saveState: () => saveState(),
  syncLayoutVisibility: () => syncLayoutVisibility(),
  noteStudyInteraction: () => noteStudyInteraction(),
  getNearDueCount: () => getNearDueCount(),
  isMorphologyMode: () => isMorphologyMode(),
  isParsingMode: () => isParsingMode(),
  isReverseGrammarActive: () => isReverseGrammarActive(),
  isMorphCard: (card) => isMorphCard(card),
  reverseDisplayActive: (card) => reverseDisplayActive(card),
  cardIsReversed: (card) => cardIsReversed(runtime, card?.id, progressCardId),
  startNextCycle: (mode, opts) => startNextCycle(mode, opts),
  resetMorphAnswerState: () => resetMorphAnswerState(),
  noteParsingCardShown: (cardId) => noteParsingCardShown(cardId),
  maybeReturnKnownCardToActivePile: () => maybeReturnKnownCardToActivePile(),
  formatGreekHeadword: (g) => typeof window !== 'undefined' && typeof window.formatGreekHeadword === 'function' ? window.formatGreekHeadword(g) : (g || '—'),
  transliterateGreek: (s) => typeof window !== 'undefined' && typeof window.transliterateGreek === 'function' ? window.transliterateGreek(s) : s,
  detectPartOfSpeech: (card) => typeof window !== 'undefined' && typeof window.detectPartOfSpeech === 'function' ? window.detectPartOfSpeech(card) : '',
  isMultiCasePreposition: (card) => typeof window !== 'undefined' && typeof window.isMultiCasePreposition === 'function' ? window.isMultiCasePreposition(card) : false,
  getEnabledParsingDims: () => getEnabledParsingDims(),
  getLookupFocusLemma: () => getLookupFocusLemma(),
  getLookupFormsForLemma: (lemma) => getLookupFormsForLemma(lemma),
  // Full focused-paradigm pool for paradigm-gap detection: chapter-gated, but
  // deliberately NOT pruned by exclude-known or per-value dim filters, so the
  // present-values truth reflects the whole paradigm (e.g. ἐγώ/σύ has only
  // 1st/2nd person regardless of which forms the user has mastered/excluded).
  getFocusedParadigmAllCards: (card) => {
    if (!isParsingMode() && !isQuizParsingCard(card)) return [];
    // When the deck mixes paradigms — the global shuffle-all toggle, or a
    // category "shuffle all of type" selection — the gap-detection pool must
    // key off the CURRENT card's own lemma, since morphFocusedParadigm holds a
    // sentinel, not a lemma. Otherwise use the focused lemma as before.
    const mixing = runtime.parsingShuffleAll || runtime.parsingCustomReview || !!parseCategoryShuffleValue(runtime.morphFocusedParadigm);
    const lemma = mixing ? (card && card.lemma) : runtime.morphFocusedParadigm;
    if (!lemma) return [];
    return getCardsForFocusedParadigm(
      getAggregateSelectionKeys(),
      lemma,
      {
        includeOptional: !!runtime.includeOptionalForms,
        optionalFilters: runtime.optionalFormFilters
      }
    );
  },
  // The full parsing pool the student is actually drilling right now — one
  // focused paradigm, a category "↯ Shuffle all" pool, a custom set, shuffle-all,
  // or the cumulative aggregate. Used to compute which dimensions never vary
  // across the pool, so a constant step (e.g. mood is always "participle" in the
  // participles shuffle; tense/voice in a single future paradigm) collapses to a
  // single reinforcing option. Returns [] outside parsing mode.
  getParsingPoolCards: () => (isParsingMode() ? buildFilteredFocusedParadigmCards() : [])
});
configureSelectors({
  getSessions: () => getSessions(),
  getSelectedCards: (keys) => getSelectedCards(keys),
  getDirectionalMarksStore: () => getDirectionalMarksStore(),
  getDirectionalProgressStore: () => getDirectionalProgressStore(),
  resetMorphAnswerState: () => resetMorphAnswerState(),
  resetParsingShowCounts: () => resetParsingShowCounts(),
  getDeckStateKey: (keys, req, spaced) => getDeckStateKey(keys, req, spaced),
  reorderDeckFromIds: (cards, ids) => reorderDeckFromIds(cards, ids),
  buildStudyDeck: (cards, opts) => buildStudyDeck(cards, opts),
  getDueCount: (cards) => getDueCount(cards),
  resetUnspacedCycleState: () => resetUnspacedCycleState(),
  resetStudyState: () => resetStudyState(),
  syncToggleButtons: () => syncToggleButtons(),
  clearSpacedUndoSnapshot: () => clearSpacedUndoSnapshot(),
  saveCurrentDeckStateToBank: () => saveCurrentDeckStateToBank(),
  markActiveDeckRef: () => markActiveDeckRef(),
  saveState: () => saveState(),
  canAccessGrammarUi: () => canAccessGrammarUi(),
  isQuizRetentionActive: () => isQuizRetentionActive(),
  isMorphStepByStepActive: () => isParsingMode(),
  getFocusedParadigmCards: () => {
    if (!isParsingMode()) return null;
    return buildFilteredFocusedParadigmCards();
  }
});
configureNavigation({
  isQuizRetentionActive: () => isQuizRetentionActive(),
  toggleQuizRetentionSrs: () => toggleQuizRetentionSrs(),
  parsingDrillNavigate: (dir) => parsingDrillNavigate(dir),
  parsingFlipNavigate: (dir) => parsingFlipNavigate(dir),
  parsingFlipMark: (outcome) => parsingFlipMark(outcome),
  isParsingFlipActive: () => isParsingFlipActive(),
  restartParsingFlip: () => restartParsingFlip(),
  shuffleParsingFlip: (randomize) => shuffleParsingFlip(randomize),
  retentionNavigate: (dir) => retentionNavigate(dir),
  retentionMark: (outcome) => retentionMark(outcome),
  isRetentionActive: () => isRetentionActive(),
  pickNewRetentionBatch: () => pickNewRetentionBatch(),
  noteStudyInteraction: () => noteStudyInteraction(),
  isMorphologyMode: () => isMorphologyMode(),
  isParsingMode: () => isParsingMode(),
  isReaderMode: () => isReaderMode(),
  normalizeStudyMode: (m) => normalizeStudyMode(m),
  resetMorphAnswerState: () => resetMorphAnswerState(),
  ensureDirectionalStores: () => ensureDirectionalStores(),
  getDirectionalMarksStore: () => getDirectionalMarksStore(),
  getDirectionalProgressStore: () => getDirectionalProgressStore(),
  syncToggleButtons: () => syncToggleButtons(),
  syncLayoutVisibility: () => syncLayoutVisibility(),
  startNextCycle: (mode, opts) => startNextCycle(mode, opts),
  getKnownCount: () => getKnownCount(),
  advanceScheduledCards: (cards, ms) => advanceScheduledCards(cards, ms),
  buildStudyDeck: (cards, opts) => buildStudyDeck(cards, opts),
  captureSpacedUndoSnapshot: () => captureSpacedUndoSnapshot(),
  applySpacedReview: (card, outcome) => applySpacedReview(card, outcome),
  clearSpacedUndoSnapshot: () => clearSpacedUndoSnapshot(),
  restoreSpacedUndo: () => restoreSpacedUndo(),
  pushUnspacedHistory: (type) => pushUnspacedHistory(type),
  restoreUnspacedHistoryStep: () => restoreUnspacedHistoryStep(),
  clearSavedState: () => clearSavedState(),
  maybeReturnConfirmedDeferredCard: () => maybeReturnConfirmedDeferredCard(),
  maybePeriodicReshuffle: () => maybePeriodicReshuffle(),
  recordStudyOutcome: (id, outcome, at) => recordStudyOutcome(id, outcome, at),
  applyUnspacedSharedSchedule: (card, outcome, at) => applyUnspacedSharedSchedule(card, outcome, at),
  getRemainingCards: () => getRemainingCards(),
  resetUnspacedCycleState: () => resetUnspacedCycleState(),
  noteUnspacedArchiveActivity: () => noteUnspacedArchiveActivity(),
  saveCurrentDeckStateToBank: () => saveCurrentDeckStateToBank(),
  markActiveDeckRef: () => markActiveDeckRef(),
  saveState: () => saveState(),
  renderReaderModule: () => renderReaderModule(),
  getDeckStateKey: (keys, req, spaced) => getDeckStateKey(keys, req, spaced),
  getSessions: () => getSessions(),
  getSelectedCards: (keys) => getSelectedCards(keys),
  resetMorphStepState: () => resetMorphStepState(),
  ensureMorphFocusedParadigm: () => ensureMorphFocusedParadigm(),
  rebuildMorphDeckForStepMode: () => rebuildMorphDeckForStepMode(),
  rebuildParsingCycle: (opts) => rebuildParsingCycle(opts),
  // In-scope paradigm lemmas at the current selection — used by the custom
  // paradigm set's "Select all" action.
  listAvailableParadigmLemmas: () => listAvailableParadigms(getAggregateSelectionKeys()).map((p) => p.lemma),
  prepareLookupFocus: () => prepareLookupFocus()
});
configureAnalytics({
  ensureUsageStats: () => ensureUsageStats(),
  accumulateActiveStudyTime: () => accumulateActiveStudyTime(),
  canAccessGrammarUi: () => canAccessGrammarUi(),
  saveState: () => saveState(),
  getEnabledParsingDims: () => getEnabledParsingDims(),
  // Chapter-gated in-scope forms for a paradigm (same pool the deck + the
  // review panel use), so the analytics breakdown only shows values the
  // student's current chapter scope has unlocked.
  getMorphCardsForLemma: (lemma) => getCardsForFocusedParadigm(
    getAggregateSelectionKeys(),
    lemma,
    {
      includeOptional: !!runtime.includeOptionalForms,
      optionalFilters: runtime.optionalFormFilters,
      dimValueFilters: runtime.dimValueFilters
    }
  )
});
configurePersistence({
  ensureUsageStats: (stats) => ensureUsageStats(stats),
  normalizeStudyMode: (m) => normalizeStudyMode(m),
  ensureDirectionalStores: () => ensureDirectionalStores(),
  getDirectionalMarksStore: () => getDirectionalMarksStore(),
  getStudyStoreKey: () => getStudyStoreKey(),
  accumulateUsageTime: () => accumulateUsageTime(),
  accumulateActiveStudyTime: () => accumulateActiveStudyTime(),
  getSessions: () => getSessions(),
  getSelectedCards: (keys) => getSelectedCards(keys),
  buildStudyDeck: (cards, opts) => buildStudyDeck(cards, opts),
  getDueCount: (cards) => getDueCount(cards),
  resetMorphAnswerState: () => resetMorphAnswerState(),
  resetUnspacedCycleState: () => resetUnspacedCycleState(),
  clearSpacedUndoSnapshot: () => clearSpacedUndoSnapshot(),
  syncToggleButtons: () => syncToggleButtons(),
  syncLayoutVisibility: () => syncLayoutVisibility(),
  getDirectionalProgressStore: () => getDirectionalProgressStore(),
  isReaderMode: () => isReaderMode(),
  renderReaderModule: () => renderReaderModule(),
  maybeAutoResetUnspacedArchives: () => maybeAutoResetUnspacedArchives()
});


function getDirectionKey() {
  if (runtime.directionMode === 'random') return 'random';
  return runtime.directionToGreek ? 'e2g' : 'g2e';
}

function getStudyStoreKey() {
  if (runtime.studyMode === 'morph') {
    return runtime.directionMode === 'random' ? 'morph_random' : runtime.directionToGreek ? 'morph_e2g' : 'morph';
  }
  // Parsing mode is off-the-record (no SRS / no main-stats writes), so it
  // reads its directional store under its own key — keeping it cleanly
  // separated from the grammar-mode mark store.
  if (runtime.studyMode === 'parsing') return 'parsing';
  return getDirectionKey();
}

function isReverseGrammarActive() {
  return runtime.studyMode === 'morph' && cardIsReversed(runtime, runtime.deck[runtime.currentIdx]?.id, progressCardId);
}

function reverseDisplayActive(card) {
  return runtime.studyMode === 'morph' && !!card && card.reversible === true && cardIsReversed(runtime, card.id, progressCardId);
}

function ensureDirectionalStores() {
  if (!runtime.globalWordMarks || typeof runtime.globalWordMarks !== 'object' || Array.isArray(runtime.globalWordMarks)) runtime.globalWordMarks = {};
  if (!runtime.globalWordProgress || typeof runtime.globalWordProgress !== 'object' || Array.isArray(runtime.globalWordProgress)) runtime.globalWordProgress = {};

  const migrateLegacyBucket = (bucketObj) => {
    const keys = Object.keys(bucketObj || {});
    if (keys.length && !('g2e' in bucketObj) && !('e2g' in bucketObj) && !('morph' in bucketObj)) {
      return { g2e: { ...bucketObj }, e2g: {}, morph: {} };
    }
    return bucketObj;
  };

  runtime.globalWordMarks = migrateLegacyBucket(runtime.globalWordMarks);
  runtime.globalWordProgress = migrateLegacyBucket(runtime.globalWordProgress);

  if (!runtime.globalWordMarks.g2e || typeof runtime.globalWordMarks.g2e !== 'object') runtime.globalWordMarks.g2e = {};
  if (!runtime.globalWordMarks.e2g || typeof runtime.globalWordMarks.e2g !== 'object') runtime.globalWordMarks.e2g = {};
  if (!runtime.globalWordMarks.morph || typeof runtime.globalWordMarks.morph !== 'object') runtime.globalWordMarks.morph = {};
  if (!runtime.globalWordMarks.morph_e2g || typeof runtime.globalWordMarks.morph_e2g !== 'object') runtime.globalWordMarks.morph_e2g = {};
  if (!runtime.globalWordMarks.parsing || typeof runtime.globalWordMarks.parsing !== 'object') runtime.globalWordMarks.parsing = {};
  if (!runtime.globalWordProgress.g2e || typeof runtime.globalWordProgress.g2e !== 'object') runtime.globalWordProgress.g2e = {};
  if (!runtime.globalWordProgress.e2g || typeof runtime.globalWordProgress.e2g !== 'object') runtime.globalWordProgress.e2g = {};
  if (!runtime.globalWordProgress.morph || typeof runtime.globalWordProgress.morph !== 'object') runtime.globalWordProgress.morph = {};
  if (!runtime.globalWordProgress.morph_e2g || typeof runtime.globalWordProgress.morph_e2g !== 'object') runtime.globalWordProgress.morph_e2g = {};
  if (!runtime.globalWordProgress.parsing || typeof runtime.globalWordProgress.parsing !== 'object') runtime.globalWordProgress.parsing = {};
}

function getDirectionalMarksStore() {
  ensureDirectionalStores();
  return runtime.directionMode === 'random' && runtime.studyMode !== 'parsing'
    ? mixedDirectionStore(runtime, runtime.globalWordMarks, progressCardId)
    : runtime.globalWordMarks[getStudyStoreKey()];
}

function getDirectionalProgressStore() {
  ensureDirectionalStores();
  return runtime.directionMode === 'random' && runtime.studyMode !== 'parsing'
    ? mixedDirectionStore(runtime, runtime.globalWordProgress, progressCardId)
    : runtime.globalWordProgress[getStudyStoreKey()];
}


// Fixed 1-in-N chance per flip (not scaled by pool size) to return one
// random known card to the active pile. 100 → ~1 return per 100 flips.
const KNOWN_CARD_RANDOM_RETURN_FLIP_ODDS = 100;
// Same idea but for spaced-mode confirmed cards (>75% confidence): 1-in-50
// pseudo-random chance per flip (~2%).
const CONFIRMED_CARD_RANDOM_RETURN_FLIP_ODDS = 50;


function isMorphologyMode() {
  return runtime.studyMode === 'morph' && !isQuizRetentionActive();
}

// Parsing is its own top-level study mode (separate from Grammar). Grammar
// keeps its single-MC parse cards; Parsing always runs the step-by-step
// dimensional walk against the focused paradigm.
function isParsingMode() {
  return runtime.studyMode === 'parsing';
}

// Map of parsing dims the user currently has enabled — used to filter
// per-dim values out of stats/forms reads when the user has toggled the
// corresponding step off. Aspect lives on its own toggle (predates the
// dimToggles bag) so it's surfaced explicitly here. Returned object is
// reused as a plain { dim: bool } lookup; missing keys count as enabled.
function getEnabledParsingDims() {
  const dt = (runtime.dimToggles && typeof runtime.dimToggles === 'object') ? runtime.dimToggles : {};
  return {
    aspect: runtime.aspectStep !== false,
    tense:  dt.tense  !== false,
    voice:  dt.voice  !== false,
    mood:   dt.mood   !== false,
    person: dt.person !== false,
    number: dt.number !== false,
    case:   dt.case   !== false,
    gender: dt.gender !== false
  };
}

function isReaderMode() {
  return runtime.studyMode === 'reader';
}

function isCardStudyMode() {
  return runtime.studyMode === 'vocab' || runtime.studyMode === 'morph' || runtime.studyMode === 'parsing' || runtime.studyMode === 'reader';
}

function isReviewDeckMode() {
  return runtime.studyMode === 'vocab' || runtime.studyMode === 'morph' || runtime.studyMode === 'parsing';
}

function isVocabOnlyProfile() {
  return false;
}

function canAccessGrammarUi() {
  return !isVocabOnlyProfile();
}

function getSessions() {
  return Array.isArray(window.SESSIONS) ? window.SESSIONS : [];
}

function getProfileDescription() {
  return 'Full layout with vocabulary, grammar, translation drills, and memorization. Time totals stay shared, while progress remains separate by module.';
}

function normalizeStudyMode(mode) {
  if (mode === 'morph' && canAccessGrammarUi()) return 'morph';
  if (mode === 'parsing' && canAccessGrammarUi()) return 'parsing';
  if (mode === 'reader') return 'reader';
  return 'vocab';
}

function isMorphCard(card) {
  return !!card && card.kind === 'morph';
}

function resetMorphAnswerState() {
  runtime.morphAnswerState = { answered: false, revealed: false, selfRated: false, selectedIndex: -1, isCorrect: null, skipped: false };
  runtime.morphPendingAdvance = false;
}

function resetMorphStepState() {
  runtime.morphStepState = { cardId: null, steps: [], stepIdx: 0, answers: [], completed: false };
}

// Selection keys used for chapter-gating paradigm pools. In parsing mode
// the dedicated "Current chapter" dropdown is the single source of truth
// (runtime.parsingChapter), so we synthesize a one-element key array from
// it and ignore vocab/grammar's selectedKeys. Everywhere else we fall
// back to the union across modes so the student's "max effective chapter"
// reflects their highest point in the course.
function getAggregateSelectionKeys() {
  if (isParsingMode() || isQuizRetentionActive()) {
    return [String(getParsingChapter())];
  }
  const union = new Set((runtime.selectedKeys || []).map(String));
  const ms = runtime.modeSelections || {};
  Object.keys(ms).forEach((mode) => {
    if (mode === 'parsing') return; // parsing has its own gating; don't leak it into other modes
    const entry = ms[mode];
    if (entry && Array.isArray(entry.selectedKeys)) {
      entry.selectedKeys.forEach((k) => union.add(String(k)));
    }
  });
  return [...union];
}

// Pick a default focused paradigm if none chosen, drawn from the current
// selection. Called when toggling step-by-step on; safe to call any time —
// it only writes when the field is currently null and a candidate exists.
function ensureMorphFocusedParadigm() {
  if (runtime.morphFocusedParadigm) return;
  const available = listAvailableParadigms(getAggregateSelectionKeys());
  if (available.length) runtime.morphFocusedParadigm = available[0].lemma;
}

// Parsing mode narrows the deck to the focused paradigm's forms via the
// selectors-host hook; switching the focused paradigm re-runs
// loadDeckFromKeys so the deck rebuilds accordingly.
function rebuildMorphDeckForStepMode() {
  if (!isParsingMode()) return;
  loadDeckFromKeys(runtime.selectedKeys, runtime.currentSession ? runtime.currentSession.id : null);
}

// The earliest chapter that introduces a parseable paradigm — the lowest
// MORPHOLOGY_SETS chapter key (the Ch-6 nouns today). Memoized. Parsing mode
// defaults its scope here so a new user starts at the first gate.
let _firstParadigmChapter = null;
function firstParadigmChapter() {
  if (_firstParadigmChapter != null) return _firstParadigmChapter;
  const sets = (typeof window !== 'undefined' && window.MORPHOLOGY_SETS) || {};
  const chapters = Object.keys(sets).map(Number).filter((n) => Number.isInteger(n) && n >= 1);
  _firstParadigmChapter = chapters.length ? Math.min(...chapters) : 6;
  return _firstParadigmChapter;
}

// Coerce runtime.parsingChapter to a valid 1..36 integer. Falls back to the
// first parseable-paradigm chapter (the default scope) for unset/invalid values.
function getParsingChapter() {
  const n = Number(runtime.parsingChapter);
  if (Number.isFinite(n) && Number.isInteger(n) && n >= 1 && n <= 36) return n;
  return firstParadigmChapter();
}

// Handler for the parsing-mode redirect card. The stem-highlighted
// stem-pair cards (e.g. W4_SECOND_AORIST_STEMS — "γινώσκω → ἔγνων") live
// in Vocab mode as a supplemental set; parsing can't walk them
// dimensionally. The card is a one-tap shortcut: switch to vocab mode,
// replace the current vocab selection with just that supplemental set,
// and rebuild the deck.
function goToStemDrillFromParsing(setKey) {
  if (typeof setKey !== 'string' || !setKey) return;
  // The supplemental set must actually be registered — otherwise we'd
  // switch the user into vocab mode with an empty deck for no visible
  // reason. Both SETS (master vocab registry) and the supplemental-vocab
  // registry get the same key when registerSupplementalVocabSet runs.
  const vocabSets = (typeof window !== 'undefined' && window.SUPPLEMENTAL_VOCAB_SETS) || {};
  if (!vocabSets[setKey]) return;
  // setStudyMode handles the parsing→vocab save/restore of modeSelections
  // (parsing's chapter key gets stashed under modeSelections.parsing so
  // it survives the round trip). After the mode flip, loadDeckFromKeys
  // overwrites whatever vocab selection was restored with just the
  // supplemental set the user tapped on.
  setStudyMode('vocab');
  loadDeckFromKeys([setKey], null, { clearUnspacedMarks: true });
}

// Handler for the parsing-mode chapter dropdown. Updates runtime.parsingChapter,
// resyncs the deck's gating, and lets the focused-paradigm dropdown pick a
// new default if the previous lemma falls out of scope at the new chapter.
// Sentinel <option> value at the head of the parsing chapter dropdown that
// toggles Build (Lookup) mode instead of selecting a chapter.
const PARSING_BUILD_MODE_VALUE = 'build';

function setParsingChapter(value) {
  if (!isParsingMode()) return;
  // "Build mode" option: turn Lookup on (if not already) and stop — there's no
  // chapter to set. Picking a real chapter below turns it back off.
  if (value === PARSING_BUILD_MODE_VALUE) {
    if (!runtime.parsingLookup) toggleParsingLookup();
    return;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 36) return;
  // Selecting a real chapter while Build mode is on exits it first.
  if (runtime.parsingLookup) toggleParsingLookup();
  if (n === runtime.parsingChapter) return;
  runtime.parsingChapter = n;
  runtime.selectedKeys = [String(n)];
  runtime.currentSession = null;
  // If the previously-focused paradigm isn't introduced until a later
  // chapter, drop it so ensureMorphFocusedParadigm picks the first
  // in-scope lemma on the next rebuild. Without this, loadDeckFromKeys
  // builds an empty deck once before syncParadigmFocusUi corrects it.
  if (runtime.morphFocusedParadigm) {
    const available = listAvailableParadigms(getAggregateSelectionKeys());
    if (!available.some((p) => p.lemma === runtime.morphFocusedParadigm)) {
      runtime.morphFocusedParadigm = null;
    }
  }
  loadDeckFromKeys(runtime.selectedKeys, null);
}

// Dynamically appends ungraded follow-up steps when the student's pick
// implies a parse class richer than the source card supplies (e.g.
// picking mood=indicative on an imperative card means they need to
// commit to a person before we can resolve their picks to a single
// form). Returns the number of steps appended, or 0 if none.
function maybeInjectInferredSteps(state, stepKey, picked) {
  if (!state || !Array.isArray(state.steps)) return 0;
  const existing = new Set(state.steps.map((s) => s.key));
  // Dims that were auto-resolved (chapter-gated, user-toggled off, or the
  // single-gender auto-skip) count as already present: their value is filled in
  // silently and surfaced via impliedDims, so injecting an inferred step for
  // them would re-ask a dim we deliberately didn't ask — and double-count it in
  // the parse summary (e.g. a single-gender lemma's gender showing twice when
  // the student picks mood=participle).
  Object.keys(state.autoFilledDims || {}).forEach((k) => existing.add(k));
  const needs = inferredFollowupDims(stepKey, picked, existing, { maxChapter: state.maxChapter });
  if (!needs.length) return 0;
  const pools = state.accessiblePools || {};
  // `picked` is the mood that triggered the injection, so an imperative pick can
  // restrict the inferred Person step to 2nd/3rd (no 1st in Koine).
  const newSteps = needs.map((dk) => buildInferredStep(dk, pools, { mood: picked })).filter(Boolean);
  if (!newSteps.length) return 0;
  // Insert right after the current step so the natural dimension order
  // (mood → person → number, etc.) is preserved.
  state.steps.splice(state.stepIdx + 1, 0, ...newSteps);
  state.answers.splice(state.stepIdx + 1, 0, ...new Array(newSteps.length).fill(null));
  return newSteps.length;
}

// When an inferred follow-up step is answered, the trigger step that
// caused its injection should reveal its correctness. Walks backward
// from the just-answered inferred step, decrements the most recent
// pending trigger, and clears the deferred flag when its counter hits
// zero.
function noteInferredAnswerSatisfied(state, answeredIdx) {
  if (!state || !Array.isArray(state.answers)) return;
  for (let i = answeredIdx - 1; i >= 0; i--) {
    const a = state.answers[i];
    if (a && a.deferred && a.triggersInferred > 0) {
      a.triggersInferred -= 1;
      if (a.triggersInferred === 0) {
        delete a.deferred;
        delete a.triggersInferred;
      }
      return;
    }
  }
}

// ─── Parsing-walk undo ────────────────────────────────────────────────────
// Undo is a pedagogical tool, not a free retry. It reverts the most recent
// guess so the student can re-open that step and pick a different value to keep
// walking the parse along a sensible path (e.g. correcting a wrong mood pick
// that sent them down the participle branch). Any dimension that gets undone is
// still recorded as (fractional) credit when the walk finally completes
// (state.forcedWrong counts undos per dim), so stats and the spaced /
// exclude-known machinery treat a reattempt as not-fully-correct.
function cloneParsingData(value) {
  if (value == null) return value;
  if (typeof structuredClone === 'function') {
    try { return structuredClone(value); } catch (e) { /* fall through to JSON */ }
  }
  return JSON.parse(JSON.stringify(value));
}

// Snapshot only the mutable parts of a forward-walk state before an action
// changes them, so undo can restore them exactly. The static fields
// (accessiblePools, paradigmPresentValues, autoFilledDims, impliedDims) don't
// change during a walk, so they're kept by reference rather than cloned.
function snapshotMorphStepState(state) {
  return {
    steps: cloneParsingData(state.steps),
    answers: cloneParsingData(state.answers),
    stepIdx: state.stepIdx,
    completed: state.completed,
    structuralImpossibility: cloneParsingData(state.structuralImpossibility || null),
    paradigmGap: cloneParsingData(state.paradigmGap || null)
  };
}

const MORPH_HISTORY_CAP = 64;
function pushMorphHistory(state) {
  if (!state) return;
  if (!Array.isArray(state.history)) state.history = [];
  state.history.push(snapshotMorphStepState(state));
  while (state.history.length > MORPH_HISTORY_CAP) state.history.shift();
}

// Keys of the graded (non-inferred) steps that currently carry an answer.
// Diffed across an undo to learn which dimensions the undone action committed.
function gradedAnsweredStepKeys(steps, answers) {
  const keys = new Set();
  (steps || []).forEach((s, i) => {
    if (!s || s.inferred) return;
    if (answers && answers[i] != null) keys.add(s.key);
  });
  return keys;
}

function undoMorphologyStep() {
  if (!isParsingMode() && !isQuizParsingCard()) return;
  const card = runtime.deck[runtime.currentIdx];
  const state = runtime.morphStepState;
  if (!card || !state || !Array.isArray(state.history) || !state.history.length) return;
  // NOTE: duff calls noteStudyInteraction() here. Mounce parsing is
  // off-the-record, so it is deliberately OMITTED.
  // Diff the graded answers before vs. after the restore so the dimensions the
  // undone action committed (one step for an answer/skip, every remaining step
  // for a give-up) can be force-failed. Undo is offered only while the walk is
  // in progress (never on the summary), so no finalized attempt can exist to
  // roll back — the forced-wrong dims are simply recorded when the walk later
  // completes normally.
  const beforeKeys = gradedAnsweredStepKeys(state.steps, state.answers);
  // Capture, from the pre-pop answers, the merit credit of each graded dim
  // about to be rolled back — 1 (clean correct), 0.75 (partial composite), or 0
  // (wrong) — so finalize can floor an undone dimension at what the first
  // attempt already earned rather than applying the full undo penalty.
  const beforeMerit = {};
  (state.steps || []).forEach((s, i) => {
    if (!s || s.inferred) return;
    const a = state.answers[i];
    if (!a) return;
    beforeMerit[s.key] = a.partial ? PARTIAL_COMPOSITE_CREDIT : (a.isCorrect === true ? 1 : 0);
  });
  const frame = state.history.pop();
  state.steps = frame.steps;
  state.answers = frame.answers;
  state.stepIdx = frame.stepIdx;
  state.completed = frame.completed;
  state.structuralImpossibility = frame.structuralImpossibility;
  state.paradigmGap = frame.paradigmGap;
  if (!state.forcedWrong || typeof state.forcedWrong !== 'object') state.forcedWrong = {};
  if (!state.firstAttemptCredit || typeof state.firstAttemptCredit !== 'object') state.firstAttemptCredit = {};
  const afterKeys = gradedAnsweredStepKeys(state.steps, state.answers);
  // Count undos per dimension rather than a flat flag: each time a graded
  // step's committed answer is rolled back, bump its tally so a wrong-first
  // dimension's self-correction credit halves per undo (1 undo → 0.5, 2 →
  // 0.25, …) when the walk completes. Record the FIRST rolled-back pick's merit
  // (set once) as the floor finalize won't let the undo penalty drop below.
  beforeKeys.forEach((k) => {
    if (!afterKeys.has(k)) {
      state.forcedWrong[k] = (Number(state.forcedWrong[k]) || 0) + 1;
      if (!(k in state.firstAttemptCredit)) state.firstAttemptCredit[k] = beforeMerit[k] || 0;
    }
  });
  renderCard();
  renderProgress();
  saveState();
}

// Step answer: record dimension correctness locally, advance through the
// steps, write a single attempt to the rolling per-lemma window on
// completion. NO writes to SRS, recordStudyOutcome, directional marks, or
// usage timers — parsing mode is explicitly off-the-record per the in-card
// "Stats not affected" label.
function answerMorphologyStep(choiceIdx) {
  if (!isParsingMode() && !isQuizParsingCard()) return;
  if (maybeRefreshRetentionDay()) return;
  const card = runtime.deck[runtime.currentIdx];
  if (!card || !runtime.morphStepState || runtime.morphStepState.completed) return;
  const state = runtime.morphStepState;
  const step = state.steps[state.stepIdx];
  if (!step) return;
  const picked = step.choices[choiceIdx];
  if (state.revealedDimensions?.[step.key] && !step.inferred) {
    if (picked === step.correct) advanceSkippedMorphologyStep(card, state, step);
    return;
  }
  pushMorphHistory(state);
  // Inferred follow-up steps are ungraded — they exist to converge on a
  // single form for feedback, not to score the student. For graded steps
  // we still use `acceptable` (multi-valid like aspect's continuous/
  // undefined composite) with a fallback to `correct`.
  const validSet = Array.isArray(step.acceptable) && step.acceptable.length
    ? new Set(step.acceptable)
    : new Set([step.correct]);
  // Partial composite credit: naming one valid value of a multi-value case /
  // gender / aspect form (e.g. 'nominative' for a 'nominative/accusative'
  // neuter) is accepted — isCorrect true so it advances and the shuffler treats
  // it as right — but flagged `partial` so finalizeMorphStepAttempt scores it
  // 0.75 and the strict 2/2 "known" test never passes (the form keeps coming
  // back until the full composite is named). Full / exact picks stay plain
  // correct; values outside the composite stay plain wrong.
  let isCorrect;
  let partial = false;
  if (step.inferred) {
    isCorrect = null;
  } else if (validSet.has(picked)) {
    isCorrect = true;
  } else if (isPartialCompositePick(step, picked)) {
    isCorrect = true;
    partial = true;
  } else {
    isCorrect = false;
  }
  state.answers[state.stepIdx] = { selectedIdx: choiceIdx, isCorrect, partial };

  const answeredIdx = state.stepIdx;
  const wasInferred = !!step.inferred;

  // Structural impossibility check: once the picks collectively name a
  // non-existent paradigm cell (e.g. future + imperative), there's nothing
  // sensible to ask for the remaining downstream dimensions — the form
  // doesn't exist, so person/number are moot. Stop the walk, record the
  // reason, and let the summary explain why.
  const struct = detectStructuralImpossibility(state);
  if (struct) {
    state.structuralImpossibility = struct;
    state.stepIdx = state.steps.length;
    state.completed = true;
    finalizeMorphStepAttempt(card, state);
    renderCard();
    renderProgress();
    saveState();
    return;
  }

  // Paradigm value gap: the pick names a value the focused paradigm has no
  // forms for (e.g. third person for ἐγώ/σύ). Like a structural impossibility,
  // there's no form to resolve and no point asking the remaining dimensions —
  // cut the walk off and let the summary explain the gap.
  const gap = detectParadigmGap(state, card);
  if (gap) {
    state.paradigmGap = gap;
    state.stepIdx = state.steps.length;
    state.completed = true;
    finalizeMorphStepAttempt(card, state);
    renderCard();
    renderProgress();
    saveState();
    return;
  }

  const injectedCount = maybeInjectInferredSteps(state, step.key, picked);
  if (injectedCount > 0) {
    // Defer this step's correctness reveal until the injected follow-ups
    // are answered, so the student doesn't see "mood wrong" before they
    // commit to the person/number that completes their parse.
    state.answers[answeredIdx].deferred = true;
    state.answers[answeredIdx].triggersInferred = injectedCount;
  }
  state.stepIdx += 1;
  if (wasInferred) noteInferredAnswerSatisfied(state, answeredIdx);

  if (state.stepIdx >= state.steps.length) {
    state.completed = true;
    finalizeMorphStepAttempt(card, state);
  }
  renderCard();
  renderProgress();
  saveState();
}

// Walks the answers collected so far and asks morph_steps whether the
// (tense, mood) combination names a structurally impossible paradigm cell.
// Returns { reason } or null. Ignores ungraded inferred steps (their picks
// still inform the lookup, since e.g. the user might inject person before
// the impossibility surfaces).
function detectStructuralImpossibility(state) {
  if (!state || !Array.isArray(state.steps)) return null;
  const picked = {};
  state.steps.forEach((s, idx) => {
    if (!s) return;
    const ans = state.answers[idx];
    if (!ans || ans.selectedIdx < 0) return;
    picked[s.key] = s.choices[ans.selectedIdx];
  });
  const reason = structuralImpossibilityReason(picked);
  return reason ? { reason } : null;
}

// Walks the graded picks so far and asks morph_steps whether any names a value
// the focused paradigm / lemma structurally lacks. Returns a gap descriptor
// { dim, picked, short, note } or null. Two sources, both conservative:
//   1) Person on a person-bearing nominal paradigm that lacks it — third
//      person on ἐγώ/σύ — derived from the paradigm's own drilled forms
//      (guarded to non-verbs so it can't misfire on undrilled conjugations).
//   2) A tense/voice/mood from the lemma's hand-reviewed negative inventory
//      (lemma_inventory.js) — e.g. the non-existent aorist of εἰμί.
// Ignores ungraded inferred steps.
function detectParadigmGap(state, card) {
  if (!state || !Array.isArray(state.steps)) return null;
  const picked = {};
  state.steps.forEach((s, idx) => {
    if (!s || s.inferred) return;
    const ans = state.answers[idx];
    if (!ans || ans.selectedIdx < 0) return;
    picked[s.key] = s.choices[ans.selectedIdx];
  });
  if (state.paradigmPresentValues) {
    const pGap = paradigmGapReason(picked, state.paradigmPresentValues, card && card.lemma);
    if (pGap) return pGap;
  }
  const inv = (card && card.lemma && typeof window !== 'undefined' && window.LEMMA_INVENTORY)
    ? window.LEMMA_INVENTORY[card.lemma] : null;
  if (inv) {
    const invGap = lemmaInventoryGapReason(picked, inv, card.lemma);
    if (invGap) return invGap;
  }
  return null;
}


function skipMorphologyStep() {
  if (!isParsingMode() && !isQuizParsingCard()) return;
  if (maybeRefreshRetentionDay()) return;
  const card = runtime.deck[runtime.currentIdx];
  if (!card || !runtime.morphStepState || runtime.morphStepState.completed) return;
  const state = runtime.morphStepState;
  const step = state.steps[state.stepIdx];
  if (!step) return;
  if (!step.inferred) {
    // Keep the reveal through Undo so seeing the answer cannot earn credit.
    state.revealedDimensions ??= {};
    state.revealedDimensions[step.key] = true;
    renderCard();
    document.querySelector('#cardArea .revealed-answer')?.focus({ preventScroll: true });
    return;
  }
  advanceSkippedMorphologyStep(card, state, step);
}

function advanceSkippedMorphologyStep(card, state, step) {
  pushMorphHistory(state);
  const isCorrect = step.inferred ? null : false;
  state.answers[state.stepIdx] = { selectedIdx: -1, isCorrect, answerRevealed: !step.inferred };
  const answeredIdx = state.stepIdx;
  if (step.inferred) noteInferredAnswerSatisfied(state, answeredIdx);
  state.stepIdx += 1;
  if (state.stepIdx >= state.steps.length) {
    state.completed = true;
    finalizeMorphStepAttempt(card, state);
  }
  renderCard();
  renderProgress();
  saveState();
}

// "I give up" jumps straight to the summary, which removes the choice / "I
// give up" rows — so the nav row's "Next →" button slides up to roughly where
// the finger just tapped. On touch devices the browser re-dispatches that tap
// as a click to whatever now sits at the point, hitting "Next →" and advancing
// past the summary the moment it appears. Stamp a short shield window on give-
// up and swallow any Next that fires inside it (see handleNavNext). 200ms is
// long enough to eat the ghost click but short enough that a real "advance"
// tap a beat later still goes through.
const MORPH_GIVEUP_SHIELD_MS = 200;
let morphGiveUpShieldUntil = 0;

// "I give up" — abandon the whole form rather than just the current step.
// Marks every remaining graded step wrong, satisfies any pending inferred
// steps without scoring them, and jumps straight to the summary. Parsing
// stays off the record in Mounce, so (unlike duff) this does NOT call
// noteStudyInteraction().
function giveUpMorphologyStep() {
  if (!isParsingMode() && !isQuizParsingCard()) return;
  if (maybeRefreshRetentionDay()) return;
  const card = runtime.deck[runtime.currentIdx];
  if (!card || !runtime.morphStepState || runtime.morphStepState.completed) return;
  const state = runtime.morphStepState;
  pushMorphHistory(state);
  for (let i = state.stepIdx; i < state.steps.length; i += 1) {
    const step = state.steps[i];
    if (!step) continue;
    state.answers[i] = { selectedIdx: -1, isCorrect: step.inferred ? null : false };
  }
  state.stepIdx = state.steps.length;
  state.completed = true;
  finalizeMorphStepAttempt(card, state);
  morphGiveUpShieldUntil = Date.now() + MORPH_GIVEUP_SHIELD_MS;
  renderCard();
  renderProgress();
  saveState();
}

// English → Greek parsing answer. "I don't know" reveals the correct form
// and records a miss. Tapping the revealed form then opens the usual feedback.
// Otherwise this grades the picked form against the cached correct
// form, records a paradigm attempt across the enabled dims (the form encodes
// every dimension, so a right pick is all-correct, a wrong pick all-wrong),
// and shows feedback. Mounce keeps parsing off the record, so (unlike duff)
// this omits noteStudyInteraction(). Advancing is the normal Next button
// (navigate), which steps the parsing cursor linearly — the same path the
// forward walk uses; we deliberately do NOT set morphPendingAdvance.
function answerParsingReverseChoice(choiceIdx) {
  if ((!isParsingMode() && !isQuizParsingCard()) || !runtime.parsingReverse) return;
  if (maybeRefreshRetentionDay()) return;
  const card = runtime.deck[runtime.currentIdx];
  if (!card || runtime.morphAnswerState.answered) return;
  const st = runtime.parsingReverseState;
  if (!st || st.cardId !== card.id || !Array.isArray(st.options)) return;
  const answerRevealed = runtime.morphAnswerState.answerRevealed;
  if (choiceIdx === -1) {
    if (answerRevealed) return;
    runtime.morphAnswerState.answerRevealed = true;
    recordParsingReverseAttempt(card, false);
    renderCard();
    document.querySelector('#cardArea .revealed-answer')?.focus({ preventScroll: true });
    renderProgress();
    saveState();
    return;
  }
  const picked = st.options[choiceIdx];
  if (answerRevealed && picked !== st.correctForm) return;
  const isCorrect = !answerRevealed && picked != null && picked === st.correctForm;
  runtime.morphAnswerState = {
    answered: true,
    revealed: true,
    selfRated: true,
    selectedIndex: answerRevealed ? -1 : choiceIdx,
    answerRevealed,
    isCorrect
  };
  // Don't set morphPendingAdvance — that flag routes navigate() into the
  // grammar-quiz reshuffle branch. Parsing (forward and reverse alike)
  // advances linearly via the normal currentIdx++/rebuildParsingCycle path.
  if (!answerRevealed) recordParsingReverseAttempt(card, isCorrect);
  renderCard();
  renderProgress();
  saveState();
}

// Fold a reverse-drill outcome into the per-paradigm stats the same way the
// forward walk does: every enabled dimension the card actually carries gets
// the shared correctness (1 if the right form was picked, else 0), so the
// per-form recent tally updates and the 2/2 "known"/exclude-known machinery
// keeps working across both directions.
function recordParsingReverseAttempt(card, isCorrect) {
  if (!card || !card.lemma) return;
  const dims = parseAnswerDimensions(card.parsedAnswer || card.answer || '');
  const enabled = getEnabledParsingDims();
  const result = {};
  ['tense', 'voice', 'mood', 'person', 'number', 'case', 'gender'].forEach((k) => {
    if (!dims[k]) return;
    if (enabled && enabled[k] === false) return;
    result[k] = isCorrect ? 1 : 0;
  });
  if (!Object.keys(result).length) return;
  if (!runtime.paradigmStepStats || typeof runtime.paradigmStepStats !== 'object') {
    runtime.paradigmStepStats = { byLemma: {} };
  }
  recordParadigmAttempt(runtime.paradigmStepStats, card.lemma, result, { cardId: card.id });
  recordParsingDrillAttempt(card, result);
}

function finalizeMorphStepAttempt(card, state) {
  if (!card || !card.lemma || state.practiceFinalized) return;
  state.practiceFinalized = true;
  const forced = (state && state.forcedWrong) || {};
  const firstAttemptCredit = (state && state.firstAttemptCredit) || {};
  const dims = {};
  state.steps.forEach((step, idx) => {
    if (step.inferred) return; // ungraded — don't contribute to per-dim stats
    const ans = state.answers[idx];
    // Steps left unanswered because a structural impossibility ended the
    // walk early aren't graded — the form doesn't exist, so person/number
    // couldn't have been asked.
    if (!ans) return;
    const pickRight = !!ans.isCorrect;
    // Scoring per dimension:
    //   clean correct pick     → 1   (full credit)
    //   partial composite pick → PARTIAL_COMPOSITE_CREDIT (0.75) — named one
    //                            valid value of a multi-value case/gender/aspect form
    //   reattempted via undo   → see the credit-floor below
    //   wrong pick             → 0
    // Any value below 1 also keeps the form out of "known": evaluateRecent
    // Attempt counts a dimension correct only when it's exactly 1, so a
    // reattempt OR a partial composite fails the 2/2 exclude-known test (the
    // whole parse reads as not-yet-known) while still scoring fractional credit
    // in the accuracy stats.
    //
    // Undo credit-floor: an undo can never drop a dimension below the credit
    // its FIRST attempt earned (1 if it was clean-correct, 0.75 if partial),
    // so "correct → undo" stays full (an accidental/curious undo of a right
    // answer isn't penalised) and form-parity is kept (undo stays available
    // everywhere). A wrong first attempt floors at 0, so "undo → correct"
    // earns only the self-correction credit 0.5^undos — half for one undo,
    // a quarter for two, … It's cheat-proof: the floor is what you actually
    // picked first, never more. And a final WRONG pick (the "alternate"
    // carried through to the end) scores 0 regardless of what came before.
    const undos = Number(forced[step.key]) || 0;
    let credit;
    if (undos > 0) {
      if (!pickRight) credit = 0;
      else credit = Math.max(Number(firstAttemptCredit[step.key]) || 0, Math.pow(0.5, undos));
    } else if (ans.partial) {
      credit = PARTIAL_COMPOSITE_CREDIT; // one value of a multi-value form
    } else {
      credit = pickRight ? 1 : 0;
    }
    dims[step.key] = credit;
  });
  // Stash the computed per-dimension credit so the parse summary's marks and
  // colours match the recorded score exactly (full → ✓, 0.75 → †, the small
  // undo-recovery → *, 0 → ✗).
  state.finalCredit = { ...dims };
  if (!runtime.paradigmStepStats || typeof runtime.paradigmStepStats !== 'object') {
    runtime.paradigmStepStats = { byLemma: {} };
  }
  recordParadigmAttempt(runtime.paradigmStepStats, card.lemma, dims, {
    cardId: card.id
  });
  recordParsingDrillAttempt(card, dims);
}

// ─── Lookup mode ("Build mode") ───────────────────────────────────────────
//
// The reverse of the parsing drill: the student selects a focused paradigm and
// walks the dimension breadcrumbs to build (conjugate / decline) any form, and
// the tool resolves the picks to the matching Greek. Deck-independent and
// off-the-record (no stats — and, unlike duff, no noteStudyInteraction). The
// pool covers EVERY legitimate form of the paradigm — built at the widest
// chapter scope with optional + extra forms folded in — so a form the student
// hasn't drilled is still lookable.

// Mounce caps at chapter 36, so the widest paradigm scope is the ch-36 key.
const PARSING_FULL_SCOPE_KEYS = ['36'];

// Scope keys for the focused-paradigm dropdown / default focus. In Build mode
// the pool is the whole curriculum (drop the chapter gate so a low parsing
// chapter doesn't empty the dropdown); the normal drill stays chapter-gated.
function getParadigmFocusScopeKeys() {
  return runtime.parsingLookup ? PARSING_FULL_SCOPE_KEYS : getAggregateSelectionKeys();
}

// The concrete lemma the lookup walk explores: the focused paradigm, with a
// category-shuffle sentinel (or an empty focus) resolved to a real lemma so the
// walk always has exactly one paradigm to read.
function getLookupFocusLemma() {
  if (!isParsingMode()) return null;
  let sel = runtime.morphFocusedParadigm;
  const category = parseCategoryShuffleValue(sel);
  if (category) {
    const inCat = listAvailableParadigms(getParadigmFocusScopeKeys())
      .filter((p) => p.category === category);
    sel = inCat.length ? inCat[0].lemma : null;
  }
  if (!sel) sel = chooseDefaultFocusedParadigm(getParadigmFocusScopeKeys());
  return sel || null;
}

// Build (and cache on morphLookupState) the lookup form pool for a lemma. Full
// chapter scope (['36']) = all legitimate morphs regardless of the parsing
// chapter gate; optional + syncretic + extra forms folded in. Cached by lemma
// so breadcrumb picks don't rebuild it; picks survive while the lemma is
// unchanged and reset when it switches.
function getLookupFormsForLemma(lemma) {
  if (!lemma) return [];
  const poolKey = `lookup::${lemma}`;
  const st = runtime.morphLookupState;
  if (st && st.poolKey === poolKey && Array.isArray(st.pool)) return st.pool;
  const cards = getCardsForFocusedParadigm(PARSING_FULL_SCOPE_KEYS, lemma, {
    includeOptional: true,
    includeSyncretic: true
  });
  const pool = buildLookupPool(cards, lemma);
  runtime.morphLookupState = {
    lemma,
    poolKey,
    pool,
    picks: (st && st.lemma === lemma && st.picks && typeof st.picks === 'object') ? st.picks : {}
  };
  return pool;
}

// Seed morphLookupState for the currently focused lemma before a pick handler
// mutates its picks (render seeds it too, but a handler can fire first).
function ensureLookupState() {
  const lemma = getLookupFocusLemma();
  if (!lemma) return null;
  if (!runtime.morphLookupState || runtime.morphLookupState.poolKey !== `lookup::${lemma}`) {
    getLookupFormsForLemma(lemma);
  }
  return runtime.morphLookupState;
}

// Toggling lookup on: pin the focused paradigm to a concrete lemma (not a
// category-shuffle sentinel or empty) so the dropdown and the walk agree, and
// clear stale picks. Called from the navigation toggle.
function prepareLookupFocus() {
  const lemma = getLookupFocusLemma();
  if (lemma) runtime.morphFocusedParadigm = lemma;
  runtime.morphLookupState = { lemma: null, poolKey: '', pool: [], picks: {} };
}

// Pick a value for the current breadcrumb dimension. Drops the dim + any later
// picks first (defensive) so the walk stays a clean prefix, then records it.
// Off the record: no noteStudyInteraction (matches Mounce's parsing handlers).
function pickLookupDimension(dim, value) {
  if (!isParsingMode() || !runtime.parsingLookup || !dim) return;
  const state = ensureLookupState();
  if (!state) return;
  const next = truncatePicksFrom(state.picks, dim);
  next[dim] = value;
  state.picks = next;
  renderCard();
  renderProgress();
  saveState();
}

// Tap a decided breadcrumb chip: drop that dimension and everything after it
// so the student re-picks from there.
function editLookupDimension(dim) {
  if (!isParsingMode() || !runtime.parsingLookup || !dim) return;
  const state = ensureLookupState();
  if (!state) return;
  state.picks = truncatePicksFrom(state.picks, dim);
  renderCard();
  renderProgress();
  saveState();
}

// Clear every pick — back to the first breadcrumb.
function resetLookup() {
  if (!isParsingMode() || !runtime.parsingLookup) return;
  const state = ensureLookupState();
  if (!state) return;
  state.picks = {};
  renderCard();
  renderProgress();
  saveState();
}

function getModeDescription() {
  if (isQuizRetentionActive()) return 'Quiz Retention';
  if (isMorphologyMode()) return 'Grammar Quiz';
  if (isParsingMode()) return 'Step-by-step Parsing';
  if (isReaderMode()) return 'Reader';
  return 'Vocabulary Flashcards';
}

function resolveThemeMode(mode = runtime.themeMode) {
  if (mode === 'light' || mode === 'dark') return mode;
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefersDark ? 'dark' : 'light';
}

function applyThemeMode(mode = runtime.themeMode, persist = true) {
  runtime.themeMode = mode === 'light' || mode === 'dark' ? mode : 'system';
  const resolved = resolveThemeMode(runtime.themeMode);
  document.documentElement.setAttribute('data-theme', resolved);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', resolved === 'light' ? '#f4efe3' : '#0e0f14');

  const storage = getStorage();
  if (persist && storage) storage.setItem(THEME_STORAGE_KEY, runtime.themeMode);
  syncThemeButtons();
}

function syncThemeButtons() {
  const systemBtn = document.getElementById('themeSystemBtn');
  const darkBtn = document.getElementById('themeDarkBtn');
  const lightBtn = document.getElementById('themeLightBtn');
  if (systemBtn) systemBtn.classList.toggle('active', runtime.themeMode === 'system');
  if (darkBtn) darkBtn.classList.toggle('active', runtime.themeMode === 'dark');
  if (lightBtn) lightBtn.classList.toggle('active', runtime.themeMode === 'light');
}

function setThemeMode(mode) {
  applyThemeMode(mode, true);
}

function initializeThemeMode() {
  const storage = getStorage();
  const savedMode = storage ? storage.getItem(THEME_STORAGE_KEY) : null;
  runtime.themeMode = savedMode === 'light' || savedMode === 'dark' || savedMode === 'system' ? savedMode : 'system';
  applyThemeMode(runtime.themeMode, false);

  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (runtime.themeMode === 'system') applyThemeMode('system', false);
    };
    if (typeof media.addEventListener === 'function') media.addEventListener('change', handleChange);
    else if (typeof media.addListener === 'function') media.addListener(handleChange);
  }
}

const FONT_FAMILY_OPTIONS = ['serif', 'sans'];
const TEXT_SIZE_OPTIONS = ['medium', 'large', 'x-large'];

function applyFontFamily(value = runtime.fontFamily, persist = true) {
  runtime.fontFamily = FONT_FAMILY_OPTIONS.includes(value) ? value : 'serif';
  document.documentElement.setAttribute('data-font-family', runtime.fontFamily);
  const storage = getStorage();
  if (persist && storage) storage.setItem(FONT_FAMILY_STORAGE_KEY, runtime.fontFamily);
  syncFontFamilyButtons();
}

function syncFontFamilyButtons() {
  const serifBtn = document.getElementById('fontSerifBtn');
  const sansBtn = document.getElementById('fontSansBtn');
  if (serifBtn) serifBtn.classList.toggle('active', runtime.fontFamily === 'serif');
  if (sansBtn) sansBtn.classList.toggle('active', runtime.fontFamily === 'sans');
}

function setFontFamily(value) {
  applyFontFamily(value, true);
  // Swapping serif/sans changes glyph metrics, so the layout reflows and a
  // button can slide under the finger before the iOS ghost click lands. Same
  // document-wide guard the modal closers use.
  shieldClicksBriefly();
}

function initializeFontFamily() {
  const storage = getStorage();
  const saved = storage ? storage.getItem(FONT_FAMILY_STORAGE_KEY) : null;
  runtime.fontFamily = FONT_FAMILY_OPTIONS.includes(saved) ? saved : 'serif';
  applyFontFamily(runtime.fontFamily, false);
}

function applyTextSize(value = runtime.textSize, persist = true) {
  runtime.textSize = TEXT_SIZE_OPTIONS.includes(value) ? value : 'medium';
  document.documentElement.setAttribute('data-text-size', runtime.textSize);
  const storage = getStorage();
  if (persist && storage) storage.setItem(TEXT_SIZE_STORAGE_KEY, runtime.textSize);
  syncTextSizeButtons();
}

function syncTextSizeButtons() {
  const map = {
    'medium': 'textSizeMediumBtn',
    'large': 'textSizeLargeBtn',
    'x-large': 'textSizeXLargeBtn'
  };
  for (const [size, id] of Object.entries(map)) {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle('active', runtime.textSize === size);
  }
}

function setTextSize(value) {
  applyTextSize(value, true);
  // Changing text size grows the glyphs and reflows spacing, so a button can
  // slide under the finger between the tap and the iOS ghost click ~300 ms
  // later. Shield clicks document-wide to absorb that stray press.
  shieldClicksBriefly();
}

function initializeTextSize() {
  const storage = getStorage();
  const saved = storage ? storage.getItem(TEXT_SIZE_STORAGE_KEY) : null;
  runtime.textSize = TEXT_SIZE_OPTIONS.includes(saved) ? saved : 'medium';
  applyTextSize(runtime.textSize, false);
}

// Populate the parsing-mode chapter dropdown (1..36) and reflect the
// current runtime.parsingChapter. Only relevant in parsing mode — the
// row is hidden elsewhere by syncLayoutVisibility.
// Escape a string for safe interpolation into an HTML attribute value. main.js
// builds a few option/label strings inline (the parsing chapter + custom-
// paradigm selectors); without this, syncParsingCustomParadigmsUi threw a
// ReferenceError on every parsing-mode entry (the mode switch silently aborted).
function escapeAttr(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function syncParsingChapterUi() {
  const select = document.getElementById('parsingChapterSelect');
  if (!select) return;
  if (!isParsingMode()) return;
  const chapter = getParsingChapter();
  if (!select.options.length) {
    // Lead with the "Build mode" sentinel (mirrors the Lookup toggle), then the
    // chapters 1–36.
    const opts = [`<option value="${PARSING_BUILD_MODE_VALUE}">Build mode</option>`];
    for (let ch = 1; ch <= 36; ch++) {
      opts.push(`<option value="${ch}">Chapter ${ch}</option>`);
    }
    select.innerHTML = opts.join('');
  }
  select.value = runtime.parsingLookup ? PARSING_BUILD_MODE_VALUE : String(chapter);
}

// Populate the primary focused-paradigm dropdown from the current selection
// when parsing mode is active, and resync runtime.morphFocusedParadigm if
// the current pick is no longer available (e.g. user changed chapters).
// Populate the "custom paradigm set" checkbox selector from the current
// selection's in-scope paradigms, grouped by category to mirror the
// focused-paradigm dropdown. Each checkbox reflects (and writes back via its
// onchange) runtime.parsingCustomParadigms[lemma]. Scroll position is preserved
// across the re-render so ticking a box deep in the list doesn't jump it.
function syncParsingCustomParadigmsUi() {
  const list = document.getElementById('parsingCustomParadigmsList');
  const countEl = document.getElementById('parsingCustomParadigmsCount');
  if (!list) return;
  if (!isParsingMode()) return;
  const aggregateKeys = getAggregateSelectionKeys();
  const grouped = listAvailableParadigmsByCategory(aggregateKeys);
  const selected = runtime.parsingCustomParadigms || {};
  if (!grouped.length) {
    list.innerHTML = '<div class="paradigm-custom-empty">No paradigms in the current selection. Choose a chapter (or raise the parsing chapter) to pick paradigms.</div>';
    if (countEl) countEl.textContent = 'none selected';
    return;
  }
  let checkedInScope = 0;
  const html = grouped.map((g) => {
    const items = g.lemmas.map((p) => {
      const isChecked = !!selected[p.lemma];
      if (isChecked) checkedInScope += 1;
      return `<label class="paradigm-custom-item">`
        + `<input type="checkbox" value="${escapeAttr(p.lemma)}"${isChecked ? ' checked' : ''} onchange="toggleParsingCustomParadigm(this.value, this.checked)">`
        + `<span class="paradigm-custom-item-text">${escapeAttr(p.displayLabel)}</span>`
        + `</label>`;
    }).join('');
    return `<div class="paradigm-custom-group">`
      + `<div class="paradigm-custom-group-label">${escapeAttr(g.category)}</div>`
      + `<div class="paradigm-custom-group-items">${items}</div>`
      + `</div>`;
  }).join('');
  const prevScroll = list.scrollTop;
  list.innerHTML = html;
  list.scrollTop = prevScroll;
  if (countEl) countEl.textContent = checkedInScope ? `${checkedInScope} selected` : 'none selected';
}

// Sentinel value for the "All paradigms through selected chapter" dropdown
// option. Defined locally (NOT imported from navigation.js) on purpose: ES-module
// import paths carry no `?v=` cache-bust, so during a service-worker update the
// new main.js can momentarily load against an OLD cached navigation.js. Importing
// a brand-new export across that boundary throws a SyntaxError that wedges the
// whole app (frozen page, no update prompt). Keep this string identical to the
// `PARSING_SHUFFLE_ALL_VALUE` export in navigation.js — both must match.
const PARSING_SHUFFLE_ALL_VALUE = '__shuffleAllToChapter__';

function syncParadigmFocusUi() {
  const select = document.getElementById('paradigmFocusSelectPrimary');
  if (!select) return;
  if (!isParsingMode()) return;
  // Build mode pools the whole curriculum so a low parsing chapter doesn't
  // empty the focus dropdown; the drill stays chapter-gated.
  const aggregateKeys = getParadigmFocusScopeKeys();
  // "Liquid-stem futures" is a stem-recall drill (no parse dimensions); in
  // parsing mode we surface Mounce's parseable liquid-future paradigm
  // ("κρίνω → κρινῶ") instead, which carries the liquid-future pattern
  // dimensionally. Hide the stem-recall lemma from the dropdown so the
  // user can't pick it back, and remap an already-focused selection
  // forward to κρίνω → κρινῶ.
  const PARSING_DROPDOWN_SUBSTITUTIONS = { 'Liquid-stem futures': 'κρίνω → κρινῶ' };
  const isHiddenFromParsing = (lemma) => Object.prototype.hasOwnProperty.call(PARSING_DROPDOWN_SUBSTITUTIONS, lemma);
  // Build mode (Lookup) is a whole-paradigm reference, so collapse the focus
  // dropdown to the cumulative "— all forms" aggregates: hide the individual
  // principal-part sub-paradigms (all reachable from the aggregate) and the
  // "↯ Shuffle all" entries. Standalone paradigms with no ≥2-member aggregate
  // family (single nouns / adjectives / pronouns / εἰμί / contracts) stay —
  // they already ARE the whole paradigm.
  const buildModeLookup = !!runtime.parsingLookup;
  const aggregateMemberLemmas = new Set();
  if (buildModeLookup) {
    const fams = (typeof window !== 'undefined' && window.PARADIGM_VARIANT_FAMILIES) || {};
    Object.keys(fams).forEach((base) => {
      const members = Array.isArray(fams[base]) ? fams[base] : [];
      if (members.length >= 2) members.forEach((m) => aggregateMemberLemmas.add(m));
    });
  }
  const visibleInLookup = (p) => !buildModeLookup || p.isAggregate || !aggregateMemberLemmas.has(p.lemma);
  const available = listAvailableParadigms(aggregateKeys)
    .filter((p) => !isHiddenFromParsing(p.lemma))
    .filter(visibleInLookup)
    .filter(p => !runtime.parsingFlipMode || !isParsingIncompatibleLemma(p.lemma));
  if (!available.length) {
    select.innerHTML = '<option value="">No paradigms in current selection</option>';
    select.value = '';
    return;
  }
  // Build the grouped option list first: the "shuffle all of type" entries and
  // the current-pick fallback both depend on which categories have two or more
  // concrete (non-aggregate) lemmas in scope.
  const grouped = listAvailableParadigmsByCategory(aggregateKeys)
    .map((g) => ({ category: g.category, lemmas: g.lemmas.filter((p) => !isHiddenFromParsing(p.lemma) && visibleInLookup(p) && (!runtime.parsingFlipMode || !isParsingIncompatibleLemma(p.lemma))) }))
    .filter((g) => g.lemmas.length);
  const shuffleableCategories = new Set(
    buildModeLookup ? [] : grouped.filter((g) => g.lemmas.filter((p) => !p.isAggregate).length >= 2).map((g) => g.category)
  );

  // "All paradigms through selected chapter" heads the list as the dropdown face
  // of the shuffle-all toggle (see setMorphFocusedParadigm / the
  // PARSING_SHUFFLE_ALL_VALUE sentinel) — mirrors the chapter dropdown's "Build
  // mode" entry driving Lookup mode. Not offered in Build mode (Lookup), where
  // the dropdown is a single-paradigm reference and shuffle-all doesn't apply.
  const sentinelOpt = buildModeLookup || runtime.parsingFlipMode
    ? ''
    : `<option value="${PARSING_SHUFFLE_ALL_VALUE}">All paradigms through selected chapter</option>`;
  const groupsHtml = grouped.map((g) => {
    const shuffleOpt = !runtime.parsingFlipMode && !buildModeLookup && shuffleableCategories.has(g.category)
      ? `<option value="${escapeHtml(makeCategoryShuffleValue(g.category))}">${escapeHtml(categoryShuffleLabel(g.category))}</option>`
      : '';
    const opts = g.lemmas
      .map((p) => `<option value="${escapeHtml(p.lemma)}">${escapeHtml(p.displayLabel)}</option>`)
      .join('');
    return `<optgroup label="${escapeHtml(g.category)}">${shuffleOpt}${opts}</optgroup>`;
  }).join('');

  // Shuffle-all on: the dropdown stays visible but is the toggle's face — show
  // the sentinel selected and leave runtime.morphFocusedParadigm untouched (the
  // toggle owns the multi-paradigm deck). Picking a concrete paradigm drops back
  // out of shuffle-all via setMorphFocusedParadigm.
  if (runtime.parsingShuffleAll) {
    select.innerHTML = sentinelOpt + groupsHtml;
    select.value = PARSING_SHUFFLE_ALL_VALUE;
    return;
  }

  const currentValue = runtime.morphFocusedParadigm;
  const currentCategory = parseCategoryShuffleValue(currentValue);
  let chosen;
  if (currentCategory && !runtime.parsingFlipMode) {
    // A "shuffle all of type" selection stays put while its category still
    // has two or more shuffleable lemmas in scope; otherwise it falls back to
    // the first concrete lemma (e.g. the chapter dropped below where the type
    // first appears).
    chosen = shuffleableCategories.has(currentCategory) ? currentValue : available[0].lemma;
  } else {
    const substitutedCurrent = isHiddenFromParsing(currentValue)
      ? PARSING_DROPDOWN_SUBSTITUTIONS[currentValue]
      : currentValue;
    const stillAvailable = substitutedCurrent && available.some((p) => p.lemma === substitutedCurrent);
    chosen = stillAvailable ? substitutedCurrent : available[0].lemma;
  }
  if (chosen !== currentValue) {
    runtime.morphFocusedParadigm = chosen;
    rebuildMorphDeckForStepMode();
  }
  // Render with native <optgroup>s — categories like "Verbs · standard
  // ω-pattern (λύω)" head sections of lemmas, so the user can scan by paradigm
  // type instead of reading a flat alphabetical list. Categories with two or
  // more concrete lemmas also get a "↯ Shuffle all — <type>" entry at the head
  // of their group (single-lemma categories don't — that would just equal
  // picking the lemma). The "All paradigms through selected chapter" sentinel
  // (sentinelOpt, built above) heads the whole list outside Build mode.
  select.innerHTML = sentinelOpt + groupsHtml;
  select.value = chosen;
}

// Label for a category's "shuffle all of type" dropdown entry. The optgroup
// heading already names the category, so this reads as an action; we strip the
// "Nouns · " style prefix to the subtype when present (→ "3rd declension"),
// else use the whole category (→ "Adjectives").
function categoryShuffleLabel(category) {
  const text = String(category || '');
  const sub = text.includes('·') ? text.split('·').pop().trim() : text;
  return `↯ Shuffle all — ${sub}`;
}

// ── Per-toggle info modal ────────────────────────────────────────────────
// Each Advanced-settings master toggle gets a small (i) button that opens a
// modal describing what it does — sourced from the toggle's own `title`, so one
// description serves as both the desktop tooltip and (more importantly) surfaces
// on touch devices where hover tooltips never appear. The per-value exclude
// sub-filters (dimValueFilter_* / optionalFilter_*) are skipped: their labels
// already name the value (e.g. "Aorist (Ch. 22)").
function installToggleInfoForContainer(bar) {
  if (!bar) return;
  bar.querySelectorAll('.toggle-label').forEach(label => {
    if (/^(dimValueFilter_|optionalFilter_)/.test(label.id)) return;
    if (!label.getAttribute('title')) return;
    if (label.querySelector('.toggle-info')) return; // idempotent
    const info = document.createElement('span');
    info.className = 'toggle-info';
    info.setAttribute('role', 'button');
    info.setAttribute('tabindex', '0');
    info.setAttribute('aria-label', 'What this setting does');
    info.textContent = 'i';
    const open = (e) => { e.preventDefault(); e.stopPropagation(); showToggleInfo(label); };
    info.addEventListener('click', open);
    info.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(e); });
    const textEl = label.querySelector('.toggle-text');
    if (textEl) textEl.insertAdjacentElement('afterend', info);
    else label.appendChild(info);
  });
}

function installToggleInfoButtons() {
  // The controls bar plus the promoted Lookup/Build-mode row, which lives
  // outside controlsBar (in the display-prefs block, under Text size).
  installToggleInfoForContainer(document.getElementById('controlsBar'));
  installToggleInfoForContainer(document.getElementById('parsingLookupRow'));
}

function showToggleInfo(label) {
  const overlay = document.getElementById('toggleInfoOverlay');
  if (!label || !overlay) return;
  const textEl = label.querySelector('.toggle-text');
  const titleEl = document.getElementById('toggleInfoTitle');
  const bodyEl = document.getElementById('toggleInfoBody');
  if (titleEl) titleEl.textContent = textEl ? textEl.textContent.trim() : 'Setting';
  if (bodyEl) bodyEl.textContent = label.getAttribute('title') || '';
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}

function closeToggleInfoModal() {
  const overlay = document.getElementById('toggleInfoOverlay');
  if (!overlay) return;
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.consent-overlay.show')) document.body.classList.remove('modal-open');
  // Absorb the iOS ghost click (~300 ms after the "Got it" tap) so it can't
  // land on the Advanced-settings toggle now sitting under the finger. Same
  // guard every other modal close handler uses.
  shieldClicksBriefly();
}

function isToggleInfoModalOpen() {
  const overlay = document.getElementById('toggleInfoOverlay');
  return !!overlay && overlay.classList.contains('show');
}

function openContactAuthorModal() {
  const overlay = document.getElementById('contactAuthorOverlay');
  if (!overlay) return;
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}

function closeContactAuthorModal() {
  const overlay = document.getElementById('contactAuthorOverlay');
  if (!overlay) return;
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
  if (!document.querySelector('.consent-overlay.show')) document.body.classList.remove('modal-open');
  // Absorb the iOS ghost click after the "Close" tap, same guard every other
  // modal close handler uses.
  shieldClicksBriefly();
}

function isContactAuthorModalOpen() {
  const overlay = document.getElementById('contactAuthorOverlay');
  return !!overlay && overlay.classList.contains('show');
}

// Open a "Contact the author" link reliably from an installed PWA. Two things
// break a plain <a target="_blank"> there:
//   1. In a standalone/installed PWA (notably iOS home-screen apps) WebKit
//      silently swallows the "open in a new tab" default of a target="_blank"
//      link — there's no browser tab to open into — so the tap does nothing.
//   2. The touch-tap bridge (touchTapBridge.js) treats only buttons and
//      [onclick] elements as tap targets. A bare link in the modal matches
//      neither, so the bridge routed the synthetic tap up to the nearest
//      match — the overlay's [onclick] close handler — and tapping a link
//      CLOSED the modal instead of following it (while suppressing the link's
//      own native click).
// Giving each link its own onclick makes it a first-class tap target (fixes 2)
// and routes the open through window.open() from inside the tap gesture, which
// iOS honours where the bare target="_blank" default does not (fixes 1). http
// links open in a new context; mailto:/tel: hand off to the OS handler in place.
// Modified / non-primary clicks fall through to the browser's native handling.
function openExternalLink(anchor, event) {
  if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0)) {
    return true; // let the browser open-in-new-tab / save-link / etc. natively
  }
  const href = anchor && anchor.href;
  if (!href) return true;
  if (event && typeof event.preventDefault === 'function') event.preventDefault();
  if (/^https?:/i.test(href)) {
    let opened = null;
    try { opened = window.open(href, '_blank'); } catch (_) {}
    if (opened) {
      try { opened.opener = null; } catch (_) {} // reverse-tabnabbing guard
    } else {
      window.location.href = href; // popup blocked → open in place (swipe back to return)
    }
  } else {
    // mailto:, tel:, etc. — hand off to the OS handler without leaving the page.
    window.location.href = href;
  }
  return false;
}

// Persist the review-panel due-histogram's collapsed state. Reuses the already-
// persisted runtime.analyticsCollapsed map (so no extra save field is needed);
// the analytics-overlay copy is handled by that overlay's own collapse-sync.
// Called from the histogram <details>'s inline ontoggle.
function onDueHistogramToggle(key, el) {
  if (!key || !el) return;
  if (!runtime.analyticsCollapsed || typeof runtime.analyticsCollapsed !== 'object') runtime.analyticsCollapsed = {};
  runtime.analyticsCollapsed[key] = !el.open;
  saveState();
}

function syncParsingRetentionControls() {
  const creditToggle = document.getElementById('parsingFlipCreditToggle');
  if (creditToggle) {
    creditToggle.style.display = isParsingFlipActive() ? 'flex' : 'none';
    creditToggle.setAttribute?.('aria-checked', runtime.parsingFlipCredit ? 'true' : 'false');
  }
  const creditSwitch = document.getElementById('parsingFlipCreditBtn');
  creditSwitch?.classList?.toggle('on', !!runtime.parsingFlipCredit);
  const parsingRetentionToggle = document.getElementById('parsingRetentionToggle');
  if (parsingRetentionToggle) {
    parsingRetentionToggle.style.display = isParsingMode() && !runtime.parsingLookup ? 'flex' : 'none';
    parsingRetentionToggle.setAttribute('aria-checked', runtime.parsingRetentionMode ? 'true' : 'false');
  }
  const parsingRetentionSwitch = document.getElementById('parsingRetentionBtn');
  if (parsingRetentionSwitch) parsingRetentionSwitch.classList.toggle('on', !!runtime.parsingRetentionMode);
  const parsingRetentionPick = document.getElementById('pickParsingRetentionBtn');
  if (parsingRetentionPick) {
    parsingRetentionPick.style.display = isParsingMode() && !runtime.parsingLookup && runtime.parsingRetentionMode ? '' : 'none';
    parsingRetentionPick.textContent = `↻ Pick new ${!runtime.parsingFlipMode && runtime.parsingBatchSize === 10 ? 10 : 20} forms`;
  }
  const regular = isParsingMode() && !runtime.parsingFlipMode && !runtime.parsingLookup;
  const sizeRow = document.getElementById('parsingBatchSizeRow');
  if (sizeRow) sizeRow.style.display = regular && runtime.parsingRetentionMode ? 'flex' : 'none';
  const sizeSelect = document.getElementById('parsingBatchSizeSelect');
  if (sizeSelect) sizeSelect.value = String(runtime.parsingBatchSize === 10 ? 10 : 20);
  const srs = document.getElementById('parsingSrsToggle');
  if (srs) { srs.style.display = regular ? 'flex' : 'none'; srs.setAttribute?.('aria-checked', runtime.parsingSrsMode ? 'true' : 'false'); }
  document.getElementById('parsingSrsBtn')?.classList?.toggle('on', !!runtime.parsingSrsMode);
}

function syncToggleButtons() {
  syncParsingRetentionControls();
  const retentionActions = document.getElementById('retentionActions');
  if (retentionActions) {
    const vocabRetention = isRetentionActive() && runtime.selectedKeys.length > 0;
    const parsingRetention = isParsingMode() && !runtime.parsingLookup && runtime.parsingRetentionMode;
    retentionActions.style.display = vocabRetention || parsingRetention ? 'flex' : 'none';
  }
  const flipToggle = document.getElementById('parsingFlipToggle');
  if (flipToggle) flipToggle.setAttribute('aria-checked', runtime.parsingFlipMode ? 'true' : 'false');
  const flipSwitch = document.getElementById('parsingFlipBtn');
  if (flipSwitch) flipSwitch.classList.toggle('on', !!runtime.parsingFlipMode);
  const retentionToggle = document.getElementById('retentionToggle');
  if (retentionToggle) retentionToggle.setAttribute('aria-checked', runtime.retentionMode ? 'true' : 'false');
  const retentionSwitch = document.getElementById('retentionBtn');
  if (retentionSwitch) retentionSwitch.classList.toggle('on', !!runtime.retentionMode);
  const requiredSwitch  = document.getElementById('requiredBtn');
  const shuffleSwitch   = document.getElementById('shuffleBtn');
  const directionSwitch = document.getElementById('directionBtn');
  const spacedSwitch    = document.getElementById('spacedBtn');
  const hardReviewSwitch = document.getElementById('hardReviewBtn');
  const splitSelectionSwitch = document.getElementById('splitSelectionBtn');
  const selfCheckBtn    = document.getElementById('selfCheckBtn');
  const aspectStepSwitch = document.getElementById('aspectStepBtn');
  const DIM_TOGGLE_KEYS = ['tense', 'voice', 'mood', 'person', 'number', 'case', 'gender'];
  const dimStepSwitches = Object.fromEntries(DIM_TOGGLE_KEYS.map(k => [k, document.getElementById(`${k}StepBtn`)]));
  const dimStepToggles = Object.fromEntries(DIM_TOGGLE_KEYS.map(k => [k, document.getElementById(`${k}StepToggle`)]));
  const optionalFormsSwitch = document.getElementById('optionalFormsBtn');
  const optionalFormsToggle = document.getElementById('optionalFormsToggle');
  const OPTIONAL_FILTER_KEYS = ['imperative', 'subjunctive', 'optative', 'infinitive', 'participle', 'thirdPerson', 'futureTense', 'perfectTense'];
  const optionalFilterSwitches = Object.fromEntries(OPTIONAL_FILTER_KEYS.map(k => [k, document.getElementById(`optionalFilter_${k}_Btn`)]));
  const optionalFilterToggles  = Object.fromEntries(OPTIONAL_FILTER_KEYS.map(k => [k, document.getElementById(`optionalFilter_${k}_Toggle`)]));
  // Per-value sub-filters under each parsing dim. Keys mirror DIM_VALUE_FILTER_VALUES
  // in navigation.js; the IDs are dimValueFilter_<dim>_<value>_Toggle/Btn.
  // Aspect's 'continuousUndefined' is a UI-only key — flipping it sets BOTH
  // dimValueFilters.aspect.continuous and .undefined to the same state.
  const DIM_VALUE_FILTER_VALUES = {
    aspect: ['continuousUndefined', 'perfect'],
    tense:  ['present', 'future', 'imperfect', 'aorist', 'perfect', 'pluperfect'],
    voice:  ['active', 'middle', 'passive'],
    mood:   ['indicative', 'subjunctive', 'optative', 'imperative', 'infinitive', 'participle'],
    person: ['first', 'second', 'third'],
    number: ['singular', 'plural'],
    case:   ['nominative', 'accusative', 'genitive', 'dative', 'vocative'],
    gender: ['masculine', 'feminine', 'neuter']
  };
  // Same UI-key → underlying-canonical-value mapping as
  // dimFilterUnderlyingValues in navigation.js. Kept inline rather than
  // imported so syncToggleButtons doesn't pull in navigation.js's deck
  // rebuild logic just to read a label.
  const dimFilterUnderlying = (dim, value) => (
    (dim === 'aspect' && value === 'continuousUndefined') ? ['continuous', 'undefined'] : [value]
  );
  const dailyResetSwitch = document.getElementById('unspacedDailyResetBtn');
  const shuffleToggle   = document.getElementById('shuffleToggle');
  const requiredToggle  = document.getElementById('requiredToggle');
  const directionToggle = document.getElementById('directionToggle');
  const spacedToggle    = document.getElementById('spacedToggle');
  const hardReviewToggle = document.getElementById('hardReviewToggle');
  const splitSelectionToggle = document.getElementById('splitSelectionToggle');
  const selfCheckToggle = document.getElementById('selfCheckToggle');
  const aspectStepToggle = document.getElementById('aspectStepToggle');
  const dailyResetToggle = document.getElementById('unspacedDailyResetToggle');
  const modeVocabBtn    = document.getElementById('modeVocabBtn');
  const modeMorphBtn    = document.getElementById('modeMorphBtn');
  const modeReaderBtn   = document.getElementById('modeReaderBtn');
  const modeShortcutVocabBtn = document.getElementById('modeShortcutVocabBtn');
  const modeShortcutMorphBtn = document.getElementById('modeShortcutMorphBtn');
  const modeShortcutReaderBtn = document.getElementById('modeShortcutReaderBtn');
  const resetDeckBtn = document.getElementById('resetDeckBtn');

  if (shuffleSwitch)   shuffleSwitch.classList.toggle('on',   !!runtime.shuffled);
  if (requiredSwitch)  requiredSwitch.classList.toggle('on',  !!runtime.requiredOnly);
  if (directionSwitch) directionSwitch.textContent = '↻';
  if (spacedSwitch)    spacedSwitch.classList.toggle('on', isQuizRetentionActive() ? runtime.quizRetentionSrs !== false : !!runtime.spacedRepetition);
  // Spacing cadence (inverted toggle): ON = intensive (2-month course),
  // OFF = relaxed (8-month, the default for new users — they pick it on the
  // first-launch consent gate). Old/returning users keep intensive via their
  // persisted value / the DEFAULT_SRS_CADENCE fallback.
  const cadenceIntensive = runtime.spacingCadence === 'intensive';
  const cadenceSwitch = document.getElementById('cadenceBtn');
  if (cadenceSwitch) cadenceSwitch.classList.toggle('on', cadenceIntensive);
  const cadenceToggleEl = document.getElementById('cadenceToggle');
  if (cadenceToggleEl) cadenceToggleEl.setAttribute('aria-checked', cadenceIntensive ? 'true' : 'false');
  if (hardReviewSwitch) hardReviewSwitch.classList.toggle('on', !!runtime.hardVocabReviewMode);
  const stemNotesSwitch = document.getElementById('stemNotesBtn');
  if (stemNotesSwitch) stemNotesSwitch.classList.toggle('on', runtime.stemNotes !== false);
  const stemNotesToggleEl = document.getElementById('stemNotesToggle');
  if (stemNotesToggleEl) stemNotesToggleEl.setAttribute('aria-checked', runtime.stemNotes !== false ? 'true' : 'false');
  // "Variant forms as cards": reflect each per-concept toggle (effective state
  // = explicit override, else default-on-when-its-chapter-selected) and the
  // "N on" count in the section summary.
  let irregularOnCount = 0;
  IRREGULAR_CARD_CONFIGS.forEach(c => {
    const on = isIrregularCardEnabled(c.tag, runtime.selectedKeys, runtime.irregularCards);
    if (on) irregularOnCount += 1;
    const sw = document.getElementById(`irregularCards_${c.tag}_Btn`);
    if (sw) sw.classList.toggle('on', on);
    const toggleEl = document.getElementById(`irregularCards_${c.tag}_Toggle`);
    if (toggleEl) toggleEl.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  const variantFormsCount = document.getElementById('variantFormsCount');
  if (variantFormsCount) variantFormsCount.textContent = irregularOnCount ? ` · ${irregularOnCount} on` : '';
  const irregularTenseSwitch = document.getElementById('irregularTenseBtn');
  if (irregularTenseSwitch) irregularTenseSwitch.classList.toggle('on', runtime.irregularTense !== false);
  const irregularTenseToggleEl = document.getElementById('irregularTenseToggle');
  if (irregularTenseToggleEl) irregularTenseToggleEl.setAttribute('aria-checked', runtime.irregularTense !== false ? 'true' : 'false');
  if (splitSelectionSwitch) splitSelectionSwitch.classList.toggle('on', !!runtime.splitSelection);
  if (selfCheckBtn)    selfCheckBtn.classList.toggle('on',    !!runtime.morphSelfCheck && isMorphologyMode());
  if (aspectStepSwitch) aspectStepSwitch.classList.toggle('on', runtime.aspectStep !== false);
  DIM_TOGGLE_KEYS.forEach(k => {
    const sw = dimStepSwitches[k];
    const on = !runtime.dimToggles || runtime.dimToggles[k] !== false;
    if (sw) sw.classList.toggle('on', on);
  });
  if (optionalFormsSwitch) optionalFormsSwitch.classList.toggle('on', !!runtime.includeOptionalForms);
  OPTIONAL_FILTER_KEYS.forEach((k) => {
    const sw = optionalFilterSwitches[k];
    const on = !runtime.optionalFormFilters || runtime.optionalFormFilters[k] !== false;
    if (sw) sw.classList.toggle('on', on);
  });
  const excludeKnownMorphsSwitch = document.getElementById('excludeKnownMorphsBtn');
  if (excludeKnownMorphsSwitch) excludeKnownMorphsSwitch.classList.toggle('on', !!runtime.excludeKnownMorphs);
  const excludeKnownMorphsToggle = document.getElementById('excludeKnownMorphsToggle');
  if (excludeKnownMorphsToggle) excludeKnownMorphsToggle.setAttribute('aria-checked', runtime.excludeKnownMorphs ? 'true' : 'false');
  const parsingShuffleAllSwitch = document.getElementById('parsingShuffleAllBtn');
  if (parsingShuffleAllSwitch) parsingShuffleAllSwitch.classList.toggle('on', !!runtime.parsingShuffleAll);
  const parsingShuffleAllToggle = document.getElementById('parsingShuffleAllToggle');
  if (parsingShuffleAllToggle) parsingShuffleAllToggle.setAttribute('aria-checked', runtime.parsingShuffleAll ? 'true' : 'false');
  const parsingCustomReviewSwitch = document.getElementById('parsingCustomReviewBtn');
  if (parsingCustomReviewSwitch) parsingCustomReviewSwitch.classList.toggle('on', !!runtime.parsingCustomReview);
  const parsingCustomReviewToggle = document.getElementById('parsingCustomReviewToggle');
  if (parsingCustomReviewToggle) parsingCustomReviewToggle.setAttribute('aria-checked', runtime.parsingCustomReview ? 'true' : 'false');
  const parsingReverseSwitch = document.getElementById('parsingReverseBtn');
  if (parsingReverseSwitch) parsingReverseSwitch.classList.toggle('on', !!runtime.parsingReverse);
  const parsingReverseToggleBtn = document.getElementById('parsingReverseToggle');
  if (parsingReverseToggleBtn) parsingReverseToggleBtn.setAttribute('aria-checked', runtime.parsingReverse ? 'true' : 'false');
  const parsingLookupSwitch = document.getElementById('parsingLookupBtn');
  if (parsingLookupSwitch) parsingLookupSwitch.classList.toggle('on', !!runtime.parsingLookup);
  const parsingLookupToggleBtn = document.getElementById('parsingLookupToggle');
  if (parsingLookupToggleBtn) parsingLookupToggleBtn.setAttribute('aria-checked', runtime.parsingLookup ? 'true' : 'false');
  const accentLookalikeSwitch = document.getElementById('accentLookalikeBtn');
  if (accentLookalikeSwitch) accentLookalikeSwitch.classList.toggle('on', !!runtime.accentLookalikes);
  const accentLookalikeToggle = document.getElementById('accentLookalikeToggle');
  if (accentLookalikeToggle) accentLookalikeToggle.setAttribute('aria-checked', runtime.accentLookalikes ? 'true' : 'false');
  // The toggles read as "Exclude X" — ON in the UI means the value is
  // excluded (sub[value] === false in the model). Default is all values
  // included → all toggles OFF in the UI.
  Object.keys(DIM_VALUE_FILTER_VALUES).forEach((dim) => {
    DIM_VALUE_FILTER_VALUES[dim].forEach((value) => {
      const sw = document.getElementById(`dimValueFilter_${dim}_${value}_Btn`);
      const sub = runtime.dimValueFilters && runtime.dimValueFilters[dim];
      const underlying = dimFilterUnderlying(dim, value);
      // For grouped UI keys (aspect's continuousUndefined → continuous +
      // undefined) the toggle reads as ON when EVERY underlying value is
      // excluded; a partial state shouldn't read as "fully excluded".
      const on = !!sub && underlying.every((u) => sub[u] === false);
      if (sw) sw.classList.toggle('on', on);
      const t = document.getElementById(`dimValueFilter_${dim}_${value}_Toggle`);
      if (t) t.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  });
  syncParsingChapterUi();
  syncParadigmFocusUi();
  syncParsingCustomParadigmsUi();
  if (dailyResetSwitch) dailyResetSwitch.classList.toggle('on', !!runtime.unspacedAutoResetEnabled);
  if (shuffleToggle)   shuffleToggle.setAttribute('aria-checked',   runtime.shuffled ? 'true' : 'false');
  if (requiredToggle)  requiredToggle.setAttribute('aria-checked',  runtime.requiredOnly ? 'true' : 'false');
  if (directionToggle) directionToggle.removeAttribute('aria-checked');
  if (spacedToggle)    spacedToggle.setAttribute('aria-checked', String(isQuizRetentionActive() ? runtime.quizRetentionSrs !== false : !!runtime.spacedRepetition));
  if (hardReviewToggle) hardReviewToggle.setAttribute('aria-checked', runtime.hardVocabReviewMode ? 'true' : 'false');
  if (splitSelectionToggle) splitSelectionToggle.setAttribute('aria-checked', runtime.splitSelection ? 'true' : 'false');
  if (selfCheckToggle) selfCheckToggle.setAttribute('aria-checked', (runtime.morphSelfCheck && isMorphologyMode()) ? 'true' : 'false');
  if (aspectStepToggle) aspectStepToggle.setAttribute('aria-checked', runtime.aspectStep !== false ? 'true' : 'false');
  DIM_TOGGLE_KEYS.forEach(k => {
    const t = dimStepToggles[k];
    const on = !runtime.dimToggles || runtime.dimToggles[k] !== false;
    if (t) t.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  if (optionalFormsToggle) optionalFormsToggle.setAttribute('aria-checked', runtime.includeOptionalForms ? 'true' : 'false');
  OPTIONAL_FILTER_KEYS.forEach((k) => {
    const t = optionalFilterToggles[k];
    const on = !runtime.optionalFormFilters || runtime.optionalFormFilters[k] !== false;
    if (t) t.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  if (dailyResetToggle) dailyResetToggle.setAttribute('aria-checked', runtime.unspacedAutoResetEnabled ? 'true' : 'false');

  if (directionToggle) {
    const directionLabel = directionToggle.querySelector('.toggle-text');
    if (directionLabel) {
      directionLabel.textContent = runtime.directionMode === 'random' ? 'Random'
        : runtime.directionToGreek ? 'English → Greek' : 'Greek → English';
      directionToggle.setAttribute('aria-label', directionLabel.textContent + '. Tap to change direction.');
    }
  }
  if (modeVocabBtn)    modeVocabBtn.classList.toggle('active', runtime.studyMode === 'vocab');
  if (modeMorphBtn)    modeMorphBtn.classList.toggle('active', runtime.studyMode === 'morph');
  if (modeReaderBtn)   modeReaderBtn.classList.toggle('active', runtime.studyMode === 'reader');
  if (modeShortcutVocabBtn) modeShortcutVocabBtn.classList.toggle('active', runtime.studyMode === 'vocab');
  if (modeShortcutMorphBtn) modeShortcutMorphBtn.classList.toggle('active', runtime.studyMode === 'morph');
  const modeShortcutParsingBtn = document.getElementById('modeShortcutParsingBtn');
  if (modeShortcutParsingBtn) modeShortcutParsingBtn.classList.toggle('active', runtime.studyMode === 'parsing');
  if (modeShortcutReaderBtn) modeShortcutReaderBtn.classList.toggle('active', runtime.studyMode === 'reader');
  syncThemeButtons();
  if (resetDeckBtn) {
    resetDeckBtn.textContent = runtime.spacedRepetition ? 'Reset spaced' : 'Reset unspaced';
    resetDeckBtn.title = runtime.spacedRepetition
      ? 'Choose to set every card due now or fully reset SRS progress for this deck'
      : 'Reset unspaced marks for this deck only';
  }
  // Reset deck/required don't apply in parsing mode (no SRS, no
  // required/supplemental split — parsing's record is the per-form recent
  // attempts). Swap both for a single "Reset known" that drops every
  // form's per-form tally back to 0/2 (per-paradigm history kept).
  const resetKnownBtn = document.getElementById('resetKnownBtn');
  const clearParsingStatsBtn = document.getElementById('clearParsingStatsBtn');
  const parsing = isParsingMode();
  if (resetDeckBtn) resetDeckBtn.style.display = parsing ? 'none' : '';
  if (resetKnownBtn) resetKnownBtn.style.display = parsing ? '' : 'none';
  // "Clear parsing stats" is parsing-mode-only — it wipes runtime.paradigmStepStats
  // and nothing else, so it's meaningless (and hidden) in vocab/morph/reader.
  if (clearParsingStatsBtn) clearParsingStatsBtn.style.display = parsing ? '' : 'none';

  const subtitle = document.getElementById('appSubtitle');
  if (subtitle) subtitle.textContent = getModeDescription();

  syncLayoutVisibility();
}

function syncLayoutVisibility() {
  const flipActive = isParsingFlipActive();
  const quizRetention = isQuizRetentionActive();
  const quizToggle = document.getElementById('quizRetentionToggle');
  if (quizToggle) {
    quizToggle.style.display = runtime.studyMode === 'morph' ? 'flex' : 'none';
    quizToggle.setAttribute('aria-checked', String(quizRetention));
  }
  document.getElementById('quizRetentionBtn')?.classList.toggle('on', quizRetention);
  const quizProgress = document.getElementById('quizRetentionProgress');
  if (quizProgress) quizProgress.hidden = !quizRetention;
  const retentionShuffle = document.getElementById('shuffleRetentionBtn');
  if (retentionShuffle) retentionShuffle.style.display = isRetentionActive() && runtime.selectedKeys.length ? '' : 'none';
  const retentionPicker = document.getElementById('pickNewRetentionBtn');
  if (retentionPicker) retentionPicker.style.display = isRetentionActive() && runtime.selectedKeys.length ? '' : 'none';
  syncParsingRetentionControls();
  const retentionActions = document.getElementById('retentionActions');
  if (retentionActions) {
    const vocabRetention = isRetentionActive() && runtime.selectedKeys.length > 0;
    const parsingRetention = isParsingMode() && !runtime.parsingLookup && runtime.parsingRetentionMode;
    retentionActions.style.display = vocabRetention || parsingRetention ? 'flex' : 'none';
  }
  const flipToggle = document.getElementById('parsingFlipToggle');
  if (flipToggle) flipToggle.style.display = isParsingMode() ? 'flex' : 'none';
  const flipPass = document.getElementById('parsingFlipPassBtn');
  if (flipPass) flipPass.style.display = flipActive ? '' : 'none';
  const retentionToggle = document.getElementById('retentionToggle');
  if (retentionToggle) retentionToggle.style.display = runtime.studyMode === 'vocab' ? 'flex' : 'none';
  const controlsBar = document.getElementById('controlsBar');
  const navRow = document.getElementById('navRow');
  const markRow = document.getElementById('markRow');
  const fastForwardRow = document.getElementById('fastForwardRow');
  const prevBtn = navRow ? navRow.querySelector('.nav-prev') : null;
  const nextBtn = navRow ? navRow.querySelector('.nav-next') : null;
  const undoBtn = document.getElementById('spacedUndoBtn');
  const navResetBtn = document.getElementById('navResetBtn');
  const directionToggle = document.getElementById('directionToggle');
  const requiredToggle = document.getElementById('requiredToggle');
  const hardReviewToggle = document.getElementById('hardReviewToggle');
  const splitSelectionToggle = document.getElementById('splitSelectionToggle');
  const selfCheckToggle = document.getElementById('selfCheckToggle');
  const shuffleToggle = document.getElementById('shuffleToggle');
  const spacedToggle = document.getElementById('spacedToggle');
  const dailyResetToggle = document.getElementById('unspacedDailyResetToggle');
  const modeGroup = document.querySelector('.mode-group[aria-label="Study mode"]');
  const cardArea = document.getElementById('cardArea');
  const reviewShell = document.querySelector('.review-shell');
  const cardMode = isCardStudyMode();
  const reviewDeckMode = isReviewDeckMode();
  // Build mode (Lookup) is a deck-independent paradigm reference — no deck nav,
  // no review panel, no reset-deck actions.
  const lookupActive = isParsingMode() && runtime.parsingLookup;

  // In reader mode every toggle in the controls bar is hidden, leaving an
  // empty bordered frame — hide the whole bar there so it doesn't show blank.
  if (controlsBar) controlsBar.style.display = isReaderMode() ? 'none' : 'flex';
  if (cardArea) cardArea.style.display = cardMode ? '' : 'none';
  if (reviewShell) reviewShell.style.display = (reviewDeckMode && !lookupActive) ? '' : 'none';
  if (navRow) navRow.style.display = reviewDeckMode && runtime.selectedKeys.length && !lookupActive ? 'flex' : 'none';
  // Reader keeps no deck and Build mode acts on no deck, so the Reshuffle /
  // Reset actions have nothing to act on — hide the whole grid in either.
  const resetActionsGrid = document.querySelector('.reset-actions-grid');
  const resetActionsSection = resetActionsGrid;
  if (resetActionsGrid) resetActionsGrid.style.display = (isReaderMode() || lookupActive) ? 'none' : '';
  if (markRow) markRow.style.display = reviewDeckMode && runtime.selectedKeys.length && !isMorphologyMode() && !isParsingMode() ? 'flex' : 'none';
  if (fastForwardRow) fastForwardRow.style.display = reviewDeckMode && runtime.selectedKeys.length && runtime.spacedRepetition && !isParsingMode() ? 'flex' : 'none';
  if (directionToggle) directionToggle.style.display = (runtime.studyMode === 'vocab' || runtime.studyMode === 'morph') ? 'flex' : 'none';
  if (requiredToggle) requiredToggle.style.display = runtime.studyMode === 'vocab' ? 'flex' : 'none';
  // Spacing cadence only affects the spaced scheduler, so show it only when
  // spaced review is on for the current (vocab/grammar) mode.
  const cadenceToggle = document.getElementById('cadenceToggle');
  if (cadenceToggle) cadenceToggle.style.display = (runtime.spacedRepetition && (runtime.studyMode === 'vocab' || runtime.studyMode === 'morph')) ? 'flex' : 'none';
  if (hardReviewToggle) hardReviewToggle.style.display = runtime.studyMode === 'vocab' ? 'flex' : 'none';
  // Stem & declension notes annotate standard vocab cards only.
  const stemNotesToggleVis = document.getElementById('stemNotesToggle');
  if (stemNotesToggleVis) stemNotesToggleVis.style.display = runtime.studyMode === 'vocab' ? 'flex' : 'none';
  // "Variant forms as cards" expands the vocab deck only; it's a collapsible
  // section, so show/hide the whole container.
  const variantFormsDetails = document.getElementById('variantFormsDetails');
  if (variantFormsDetails) variantFormsDetails.style.display = runtime.studyMode === 'vocab' ? '' : 'none';
  // Split vocab/grammar selection only makes sense between vocab and morph;
  // parsing mode owns its chapter via the dedicated dropdown, so hide the
  // toggle there entirely.
  if (splitSelectionToggle) splitSelectionToggle.style.display = (canAccessGrammarUi() && !isParsingMode()) ? 'flex' : 'none';
  if (selfCheckToggle) selfCheckToggle.style.display = (isMorphologyMode() && canAccessGrammarUi()) ? 'flex' : 'none';
  const parsingChapterRow = document.getElementById('parsingChapterRow');
  if (parsingChapterRow) parsingChapterRow.style.display = isParsingMode() ? 'flex' : 'none';
  const paradigmFocusRowPrimary = document.getElementById('paradigmFocusRowPrimary');
  // Shuffle-all keeps the dropdown visible — its head "All paradigms through
  // selected chapter" entry is the toggle's own face (picking a real paradigm
  // drops back out of shuffle-all). Only the custom paradigm set hides it,
  // swapping in the checkbox selector. Build mode keeps the focus dropdown too
  // (you pick which paradigm to build).
  if (paradigmFocusRowPrimary) paradigmFocusRowPrimary.style.display = (isParsingMode() && (lookupActive || !runtime.parsingCustomReview)) ? 'flex' : 'none';
  // Custom paradigm set: the checkbox selector takes the dropdown's place while
  // the toggle is on.
  const parsingCustomParadigmsRow = document.getElementById('parsingCustomParadigmsRow');
  if (parsingCustomParadigmsRow) parsingCustomParadigmsRow.style.display = (isParsingMode() && runtime.parsingCustomReview && !lookupActive) ? 'flex' : 'none';
  if (shuffleToggle) shuffleToggle.style.display = (reviewDeckMode && !lookupActive) ? 'flex' : 'none';
  // Exclude-known-morphs is a parsing-only filter on the deck pool —
  // promoted from inside Parsing options to a top-level toggle next to
  // Shuffle so it's reachable without expanding the per-dim section.
  const excludeKnownMorphsToggle = document.getElementById('excludeKnownMorphsToggle');
  if (excludeKnownMorphsToggle) excludeKnownMorphsToggle.style.display = (isParsingMode() && !lookupActive && (runtime.parsingFlipMode || !runtime.parsingSrsMode && !runtime.parsingRetentionMode)) ? 'flex' : 'none';
  // Shuffle-all-paradigms: parsing-only, sits next to Exclude known morphs.
  const parsingShuffleAllToggle = document.getElementById('parsingShuffleAllToggle');
  if (parsingShuffleAllToggle) parsingShuffleAllToggle.style.display = (isParsingMode() && !lookupActive) ? 'flex' : 'none';
  // Custom paradigm set: parsing-only, sits next to Shuffle all paradigms.
  const parsingCustomReviewToggle = document.getElementById('parsingCustomReviewToggle');
  if (parsingCustomReviewToggle) parsingCustomReviewToggle.style.display = (isParsingMode() && !lookupActive) ? 'flex' : 'none';
  // English → Greek (pick the form) is also a parsing-only drill direction.
  const parsingReverseToggle = document.getElementById('parsingReverseToggle');
  if (parsingReverseToggle) parsingReverseToggle.style.display = (isParsingMode() && !lookupActive) ? 'flex' : 'none';
  // The parsing-step master toggles + optional-forms section (which dims to walk,
  // the optional-form pool) only apply to the parsing drill, so hide the whole
  // group outside parsing mode — otherwise they leak into vocab/grammar.
  const parsingStepOptions = document.getElementById('parsingStepOptions');
  if (parsingStepOptions) parsingStepOptions.style.display = isParsingMode() ? '' : 'none';
  // Lookup / Build mode toggle lives in its own row (under Text size); show it
  // whenever parsing mode is active.
  const parsingLookupRow = document.getElementById('parsingLookupRow');
  if (parsingLookupRow) parsingLookupRow.style.display = isParsingMode() ? 'flex' : 'none';
  // Accent/breathing look-alike distractors only do anything in the reverse
  // drill, so the toggle only shows once English → Greek is on.
  const accentLookalikeToggle = document.getElementById('accentLookalikeToggle');
  if (accentLookalikeToggle) accentLookalikeToggle.style.display = (isParsingMode() && runtime.parsingReverse && !lookupActive) ? 'flex' : 'none';
  // Spaced repetition writes confidence stats — parsing mode is explicitly
  // off-the-record, so the toggle is irrelevant there and gets hidden.
  const spacedText = spacedToggle?.querySelector('.toggle-text');
  if (spacedText) spacedText.textContent = quizRetention ? 'SRS' : 'Spaced review';
  if (spacedToggle) spacedToggle.style.display = (reviewDeckMode && !isParsingMode()) ? 'flex' : 'none';
  if (dailyResetToggle) dailyResetToggle.style.display = (reviewDeckMode && !runtime.spacedRepetition && runtime.studyMode === 'vocab') ? 'flex' : 'none';
  if (modeGroup) modeGroup.style.display = canAccessGrammarUi() ? 'inline-flex' : 'none';
  if (!reviewDeckMode) return;
  const unspacedVocab = !runtime.spacedRepetition && !isMorphologyMode();
  const unspacedHistoryTop = unspacedVocab ? getUnspacedHistoryTopType() : null;
  const unspacedHasHistory = !!unspacedHistoryTop;
  if (prevBtn) {
    // Spaced/morph keep their dedicated Undo button (Prev stays hidden).
    // In unspaced vocab Prev is always present — a constant anchor in
    // the nav row — and walks the history stack. Label flips to
    // "↶ Undo" when the next pop will roll back a confidence-impacting
    // mark so the user sees the warning at exactly that step. The
    // button is functionally disabled (CSS keeps the Reset-like swatch
    // instead of greying out) when there's nothing to undo or step back.
    const atStart = !runtime.deck.length || runtime.currentIdx <= 0;
    const hidePrev = isMorphologyMode() || isParsingMode() || (runtime.spacedRepetition && !isMorphologyMode());
    prevBtn.style.display = hidePrev || isParsingDrillActive() ? 'none' : '';
    const prevDisabled = unspacedVocab ? (!unspacedHasHistory && atStart) : atStart;
    prevBtn.disabled = prevDisabled;
    prevBtn.classList.toggle('nav-disabled', prevDisabled);
    if (unspacedVocab) {
      prevBtn.textContent = unspacedHistoryTop === 'mark' ? '↶ Undo' : '← Prev';
    } else {
      prevBtn.textContent = '← Prev';
    }
  }
  if (undoBtn) {
    const morphUndoActive = isMorphologyMode() && runtime.morphAnswerState.answered && !!runtime.spacedUndoSnapshot;
    const vocabUndoActive = runtime.spacedRepetition && !isMorphologyMode() && !!runtime.spacedUndoSnapshot;
    // Unspaced now routes undo through the Prev button, so the separate
    // Undo control only shows for spaced/morph.
    undoBtn.style.display = (morphUndoActive || vocabUndoActive) ? '' : 'none';
  }
  if (navResetBtn) {
    // Unspaced vocab keeps the inline Reset visible at all times so the
    // user has a one-tap escape from the all-archived "Session Confirmed"
    // state without Next having to morph.
    navResetBtn.style.display = unspacedVocab && !isParsingMode() && runtime.selectedKeys.length > 0 ? '' : 'none';
  }
  if (nextBtn) {
    if (isParsingMode()) {
      // Parsing has no SRS/confidence writes. Mid-walk, Next doubles as the
      // "skip this card without recording stats" action (the standalone
      // skip-card button was removed since pressing it had the same effect
      // as advancing here). After the walk completes, stats are already
      // written so the label reverts to plain Next.
      const stepState = runtime.morphStepState;
      const midWalk = !!(stepState && Array.isArray(stepState.steps) && stepState.steps.length > 0 && !stepState.completed);
      nextBtn.textContent = midWalk ? 'Skip card →' : 'Next →';
      nextBtn.classList.remove('spaced-again', 'nav-next-as-reset');
    } else if (isMorphologyMode()) {
      // Grammar has no SRS/confidence writes, so the "Again →" semantic
      // doesn't apply — Next is just "advance to the next card".
      nextBtn.textContent = 'Next →';
      nextBtn.classList.remove('spaced-again', 'nav-next-as-reset');
    } else if (runtime.spacedRepetition) {
      nextBtn.textContent = 'Again →';
      nextBtn.classList.toggle('spaced-again', true);
      nextBtn.classList.remove('nav-next-as-reset');
    } else {
      nextBtn.textContent = 'Next →';
      nextBtn.classList.remove('spaced-again', 'nav-next-as-reset');
    }
  }

  if (flipActive) {
    for (const el of [prevBtn, undoBtn, fastForwardRow,
      document.getElementById('parsingShuffleAllToggle'), document.getElementById('parsingCustomReviewToggle'),
      document.getElementById('parsingReverseToggle'), document.getElementById('accentLookalikeToggle'),
      document.getElementById('parsingCustomParadigmsRow')]) {
      if (el) el.style.display = 'none';
    }
    if (resetActionsSection) resetActionsSection.style.display = 'none';
    if (paradigmFocusRowPrimary) paradigmFocusRowPrimary.style.display = 'flex';
    if (navResetBtn) navResetBtn.style.display = '';
    if (markRow) { markRow.style.display = runtime.deck.length ? 'flex' : 'none'; markRow.classList.add('recognition-marks'); }
    if (nextBtn) { nextBtn.textContent = 'Pass →'; nextBtn.classList.remove('spaced-again', 'nav-next-as-reset'); }
  } else if (markRow) markRow.classList.remove('recognition-marks');

  if (quizRetention) {
    const hasCard = !!runtime.deck[runtime.currentIdx];
    const stepCard = isQuizParsingCard() && !runtime.parsingFlipMode;
    for (const el of [prevBtn, undoBtn, navResetBtn, fastForwardRow, resetActionsSection, reviewShell,
      directionToggle, shuffleToggle, splitSelectionToggle]) {
      if (el) el.style.display = 'none';
    }
    if (navRow) navRow.style.display = hasCard ? 'flex' : 'none';
    if (markRow) markRow.style.display = hasCard && !stepCard ? 'flex' : 'none';
    if (nextBtn) {
      nextBtn.textContent = stepCard && runtime.quizRetentionSession?.answered ? 'Next →'
        : isQuizParsingCard() ? 'Skip card →' : 'Again →';
      nextBtn.classList.toggle('spaced-again', !isQuizParsingCard());
      nextBtn.classList.remove('nav-next-as-reset');
    }
  }


  if (isRetentionActive()) {
    // Keep navigation inside the fixed batch and leave the review clock alone.
    for (const el of [prevBtn, undoBtn, navResetBtn, fastForwardRow, resetActionsSection, spacedToggle, dailyResetToggle, shuffleToggle]) {
      if (el) el.style.display = 'none';
    }
    if (markRow) markRow.style.display = runtime.deck.length ? 'flex' : 'none';
    if (navRow) navRow.style.display = runtime.deck.length ? 'flex' : 'none';
    if (nextBtn) {
      nextBtn.textContent = 'Again →';
      nextBtn.classList.add('spaced-again');
      nextBtn.classList.remove('nav-next-as-reset');
    }
  }
}

function ensureUsageStats(stats = runtime.appUsageStats) {
  const safe = sanitizeUsageStats(stats, MAX_STUDY_SESSION_HISTORY);
  if (stats !== safe) runtime.appUsageStats = safe;
  return safe;
}

function accumulateUsageTime(now = Date.now()) {
  const usage = ensureUsageStats();
  return accumulateUsageTimeForStats(usage, now);
}

function accumulateActiveStudyTime(now = Date.now()) {
  const usage = ensureUsageStats();
  return accumulateActiveStudyTimeForStats(usage, STUDY_IDLE_MS, now);
}

function finalizeStudySession(now = Date.now()) {
  const usage = ensureUsageStats();
  finalizeStudySessionForStats(usage, STUDY_IDLE_MS, MAX_STUDY_SESSION_HISTORY, now);
}

function noteStudyInteraction(now = Date.now()) {
  const usage = ensureUsageStats();
  noteStudyInteractionForStats(usage, {
    now,
    documentHidden: document.hidden,
    hasSelectedCards: runtime.selectedKeys.length > 0 || (isQuizRetentionActive() && runtime.deck.length > 0),
    studyIdleMs: STUDY_IDLE_MS,
    studySessionBreakMs: STUDY_SESSION_BREAK_MS,
    maxStudySessionHistory: MAX_STUDY_SESSION_HISTORY
  });
  // Session-boundary clock for the three-deck flow. Snapshot the previous
  // value into previousStudyActivityAt BEFORE updating lastStudyActivityAt,
  // so buildStudyDeck (called later in the same flip handler) sees the
  // timestamp of the PREVIOUS activity, not the one we just recorded. Any
  // study event (vocab mark, grammar mark, reader interaction) updates
  // both; persistence saves lastStudyActivityAt to gate session-state
  // restore across reloads.
  if (!document.hidden) {
    runtime.previousStudyActivityAt = runtime.lastStudyActivityAt || 0;
    runtime.lastStudyActivityAt = now;
  }
}

function getTodayUsageMs() {
  const usage = ensureUsageStats();
  return getUsageMsForDay(usage, getUsageDayKey());
}

function getTodayActiveStudyMs() {
  const usage = ensureUsageStats();
  return getActiveStudyMsForDay(usage, getUsageDayKey());
}

function updateUsageMeta() {
  const el = document.getElementById('progressMeta');
  if (!el) return;
  const usage = ensureUsageStats();
  el.textContent = `Today ${formatUsageDuration(getTodayActiveStudyMs())} · Study ${formatUsageDuration(usage.activeStudyMs)} · Total ${formatUsageDuration(usage.totalMs)}`;
}

function startUsageTracking() {
  ensureUsageStats();
  if (!document.hidden && !runtime.appUsageStats.lastActiveAt) {
    runtime.appUsageStats.lastActiveAt = Date.now();
  }

  if (!runtime.usageVisibilityBound) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        const now = Date.now();
        accumulateUsageTime(now);
        finalizeStudySession(now);
        runtime.appUsageStats.lastActiveAt = 0;
        updateUsageMeta();
        saveState();
      } else {
        runtime.appUsageStats.lastActiveAt = Date.now();
        updateUsageMeta();
        maybeAutoResetUnspacedArchivesAndRefresh();
        maybeRefreshRetentionDay();
      }
    });

    window.addEventListener('pagehide', () => {
      const now = Date.now();
      accumulateUsageTime(now);
      finalizeStudySession(now);
      runtime.appUsageStats.lastActiveAt = 0;
      saveState();
    });

    runtime.usageVisibilityBound = true;
  }

  if (!runtime.usageTickHandle) {
    runtime.usageTickHandle = window.setInterval(() => {
      if (document.hidden) return;
      maybeAutoResetUnspacedArchivesAndRefresh();
      maybeRefreshRetentionDay();
      const now = Date.now();
      const delta = accumulateUsageTime(now);
      const activeDelta = accumulateActiveStudyTime(now);
      if (delta > 0 || activeDelta > 0) {
        updateUsageMeta();
        if (isAnalyticsModalOpen()) renderAnalyticsOverlay();
        runtime.usageTickCounter += 1;
        if (runtime.usageTickCounter >= 4) {
          runtime.usageTickCounter = 0;
          saveState();
        }
      }
    }, 15000);
  }
}


// ── Unspaced cycle state helpers (state-coupled) ──

function resetUnspacedCycleState() {
  runtime.unspacedCycleState = {};
  runtime.unspacedDeferredIds = new Set();
  runtime.flipsSinceReshuffle = 0;
  runtime.lastPeriodicReshuffleAt = 0;
}

// Stamp the current archive day so subsequent auto-reset checks know the
// "current batch" started today. Called whenever an archive (Easy mark in
// unspaced vocab) is created.
function noteUnspacedArchiveActivity() {
  runtime.lastUnspacedArchiveDayKey = getUnspacedArchiveDayKey();
}

// Clears all unspaced 'known' marks across g2e and e2g when the local
// archive-day key has rolled past the 5 AM cutoff since the last archive
// activity. Retention always uses this daily reset, even when the normal
// deck's optional reset is off. Morph marks are untouched. Returns true if anything was
// cleared so callers can rebuild the active deck.
function maybeAutoResetUnspacedArchives() {
  if (!runtime.unspacedAutoResetEnabled) return false;
  const todayKey = getUnspacedArchiveDayKey();
  const lastKey = runtime.lastUnspacedArchiveDayKey || '';
  if (!lastKey) {
    runtime.lastUnspacedArchiveDayKey = todayKey;
    return false;
  }
  if (lastKey === todayKey) return false;

  ensureDirectionalStores();
  let didClear = false;
  ['g2e', 'e2g'].forEach(dirKey => {
    const bucket = runtime.globalWordMarks[dirKey];
    if (!bucket) return;
    Object.keys(bucket).forEach(cardId => {
      if (bucket[cardId] === 'known') {
        delete bucket[cardId];
        didClear = true;
      }
    });
  });
  runtime.lastUnspacedArchiveDayKey = todayKey;
  runtime.marks = getDirectionalMarksStore();
  return didClear;
}

// Wrapper that runs the auto-reset and, if it actually cleared archives,
// rebuilds the active vocab unspaced deck + repaints so the freshly
// restored cards show up immediately.
function maybeAutoResetUnspacedArchivesAndRefresh() {
  const didClear = maybeAutoResetUnspacedArchives();
  if (!didClear) return;
  if (!runtime.selectedKeys.length) return;
  if (runtime.spacedRepetition || runtime.studyMode === 'morph') return;
  runtime.deck = buildStudyDeck(runtime.originalDeck);
  runtime.currentIdx = 0;
  runtime.isFlipped = false;
  resetMorphAnswerState();
  renderCard();
  renderProgress();
  renderReview();
  saveState();
}

function getUnspacedCycleEntry(cardId) {
  if (!runtime.unspacedCycleState[cardId] || typeof runtime.unspacedCycleState[cardId] !== 'object') {
    runtime.unspacedCycleState[cardId] = { wrongThisCycle: false, correctCount: 0, lastOutcome: null };
  }
  return runtime.unspacedCycleState[cardId];
}

function applyUnspacedSharedSchedule(card, outcome, _reviewedAt = Date.now()) {
  // Unspaced reviews update only the unspaced cycle bookkeeping. The spaced
  // SRS schedule (progress.dueAt / intervalDays) is intentionally NOT touched
  // here, so flipping into spaced-repetition mode later finds untouched
  // schedules that reflect only previous spaced reviews.
  const cycleEntry = getUnspacedCycleEntry(card.id);
  const normalizedOutcome = outcome === 'easy' ? 'easy' : outcome === 'pass' ? 'pass' : 'again';

  if (normalizedOutcome === 'again') {
    cycleEntry.wrongThisCycle = true;
    cycleEntry.lastOutcome = 'again';
    return;
  }

  cycleEntry.correctCount += 1;
  cycleEntry.lastOutcome = normalizedOutcome;
}

// ── Card selection wrapper (state-coupled) ──

function getSelectedCards(keys) {
  if (isQuizRetentionActive()) return []; // The two retention queues supply their own cards.
  if (isMorphologyMode()) {
    const cards = getSelectedGrammarCards(keys);
    if (runtime.directionMode === 'random') return reviewCards(cards, 'random', 'morph');
    if (isReverseGrammarActive()) {
      return cards.filter(card => card && card.reversible === true);
    }
    return cards;
  }
  // Parsing mode loads the focused paradigm's cards regardless of which
  // call path got us here (selectors.loadDeckFromKeys vs. restoreState).
  // selectors.js layers an extra override on top, but restoreState rebuilds
  // its own deck without that hook — so without this branch a fresh app
  // load in parsing mode would surface vocab cards until the user picks a
  // paradigm.
  if (isParsingMode()) {
    return buildFilteredFocusedParadigmCards();
  }
  const vocabCards = getSelectedVocabCards(keys, false);
  // "Variant forms as cards" (advanced settings, vocab-only): each enabled
  // concept's non-present principal part joins the deck as its own card. A
  // concept's toggle defaults on once its chapter is selected, unless the user
  // overrode it (isIrregularCardEnabled). Only in vocab mode.
  const tags = runtime.studyMode === 'vocab'
    ? irregularEnabledTags(runtime.selectedKeys, runtime.irregularCards)
    : [];
  return reviewCards(tags.length ? expandIrregularCards(vocabCards, tags) : vocabCards, runtime.directionMode, runtime.studyMode);
}

// When the "Exclude known morphs" toggle is on, drop any card that already
// passes the strict 2/2 "known" threshold under the user's current dim
// toggles. When every form in the focused paradigm is known the deck goes
// empty on purpose — renderCard then shows the "paradigm mastered" empty
// state (see js/ui/render.js) instead of silently re-admitting the known
// forms, which is what made the toggle look broken: a fully-mastered
// paradigm kept surfacing its blue 2/2 cards.
//
// `runtime.parsingAllMastered` records whether this emptying was the
// known-filter draining a non-empty pool (genuine mastery) rather than the
// pool already being empty for another reason (chapter gating, value/optional
// filters); render.js gates the mastery message on it so it can't
// false-positive.
function applyExcludeKnownMorphsFilter(cards) {
  if (!Array.isArray(cards) || !cards.length) { runtime.parsingAllMastered = false; return cards || []; }
  if (!runtime.parsingFlipMode && (runtime.parsingSrsMode || runtime.parsingRetentionMode || isQuizRetentionActive())) { runtime.parsingAllMastered = false; return cards; }
  if (!runtime.excludeKnownMorphs) { runtime.parsingAllMastered = false; return cards; }
  const stats = runtime.paradigmStepStats || {};
  const enabledDims = getEnabledParsingDims();
  const filtered = cards.filter((c) => !isLemmaFormKnown(stats, c.lemma, c.id, enabledDims));
  runtime.parsingAllMastered = filtered.length === 0;
  return filtered;
}

// The focused paradigm's in-scope, chapter-gated pool with the
// exclude-known-morphs filter applied — the single source of truth for what
// parsing mode should be drilling right now. Used at deck-build time
// (getFocusedParadigmCards / getSelectedCards) and at every parsing cycle
// boundary (rebuildParsingCycle), so a form that crossed the 2/2 "known"
// threshold mid-session drops out the moment the deck is next rebuilt.
// The lemmas the user has ticked for the custom paradigm set — the truthy keys
// of runtime.parsingCustomParadigms. Order is irrelevant here; the pool builder
// re-orders by course progression. Out-of-scope lemmas can be in the map (a
// saved tick from a higher chapter); the builder drops them.
function getSelectedCustomParadigmLemmas() {
  const map = runtime.parsingCustomParadigms;
  if (!map || typeof map !== 'object') return [];
  return Object.keys(map).filter((lemma) => map[lemma]);
}

function buildFilteredFocusedParadigmCards() {
  const keys = getAggregateSelectionKeys();
  const opts = {
    includeOptional: !!runtime.includeOptionalForms,
    optionalFilters: runtime.optionalFormFilters,
    dimValueFilters: runtime.dimValueFilters,
    includeSyncretic: isParsingFlipActive() || (isQuizRetentionActive() && runtime.parsingFlipMode)
  };
  // "Custom paradigm set" wins over everything else: pool only the paradigms the
  // user has ticked, shuffled together. (Mutually exclusive with shuffle-all,
  // but checked first regardless so it takes precedence if both somehow set.)
  if (runtime.parsingCustomReview) {
    return applyExcludeKnownMorphsFilter(
      getCardsForParadigmLemmas(keys, getSelectedCustomParadigmLemmas(), opts)
    );
  }
  // Global "shuffle all paradigms" toggle wins over the focused paradigm: pool
  // every in-scope paradigm up to the chapter gate, shuffled together.
  if (runtime.parsingShuffleAll) {
    return applyExcludeKnownMorphsFilter(getAllParsingCards(keys, opts));
  }
  ensureMorphFocusedParadigm();
  const sel = runtime.morphFocusedParadigm;
  if (!sel) return [];
  // "Shuffle all of type" dropdown selection: pool every in-scope lemma in the
  // chosen category instead of a single paradigm.
  const category = parseCategoryShuffleValue(sel);
  if (category) {
    return applyExcludeKnownMorphsFilter(getCardsForParadigmCategory(keys, category, opts));
  }
  return applyExcludeKnownMorphsFilter(getCardsForFocusedParadigm(keys, sel, opts));
}

// Status-weighted ordering for the parsing deck. A plain shuffle treats a form
// the student has never seen exactly like one they've already nailed twice, so
// (especially with "Exclude known morphs" off) a review run can open with a
// stack of mastered 2/2 forms while the unseen ones wait at the back. Two
// things shape the order instead:
//
// 1. Session show-count (the hard rule). Every time a form is displayed this
//    run we bump runtime.parsingShowCounts (see noteParsingCardShown). The deck
//    is bucketed by that count, fewest-shown first, so a form can't be shown a
//    third time until every less-shown form — the never-seen ones included —
//    has had its turn. In practice: while any unseen form remains, nothing gets
//    shown more than twice.
//
// 2. Status weight (the soft bias, applied within a show-count bucket). Each
//    form's per-form recent status (the same 0/2 → 2/2 tally the dots and the
//    exclude-known filter read via getLemmaFormStatus) sets a base priority:
//    unseen (fixed, highest) > wrong/uncertain (GRADED, see below) > right
//    (fixed, low) > known (fixed, lowest). For the wrong/uncertain tier — the
//    only "unknown" forms with recorded misses — the weight isn't flat: it
//    scales with weightedRecentMissScore, the comprehension-weighted magnitude
//    of the form's recent wrong steps, so a form that keeps blowing high-impact
//    dimensions (mood/tense/case) is surfaced ahead of one that only fumbles a
//    low-impact one (gender), and a verb outranks a noun at similar shakiness.
//    Efraimidis–Spirakis weighted-random ordering (key = random^(1/weight),
//    sort descending) gives P(a before b) = weight_a/(weight_a+weight_b) — a
//    soft bias, not a hard sort: nothing is pinned, so the deck still feels
//    shuffled. The show-count rule (1) stays primary, so the grading never
//    breaks the "shown at most twice before every form has had a turn" cap.
//
// Shuffle off keeps strict paradigm order (neither rule applies).
const PARSING_UNSEEN_WEIGHT = 6;   // never attempted → highest
const PARSING_RIGHT_WEIGHT = 1.5;  // 1/1 clean → low (confirm once more)
const PARSING_PARTIAL_WEIGHT = 1.5; // named one value of a multi-value form →
                                    // treat as correct (low), but it's never
                                    // excluded as 2/2-known, so it still
                                    // resurfaces until the full form is named.
const PARSING_KNOWN_WEIGHT = 1;    // 2/2 clean → lowest, flat (not re-ranked)
// Wrong/uncertain forms: a base that lifts any form with recent misses above a
// clean 1/1, plus the comprehension-weighted recent miss magnitude, capped just
// under PARSING_UNSEEN_WEIGHT so an unseen form still leads the most-missed one.
const PARSING_WRONG_BASE = 2.5;
const PARSING_WRONG_SCALE = 0.7;
const PARSING_WRONG_MAX = 5.5;
function parsingFormPriorityWeight(card, stats, enabledDims) {
  if (!card) return PARSING_RIGHT_WEIGHT;
  const status = getLemmaFormStatus(stats, card.lemma, card.id, enabledDims);
  if (status === 'unseen') return PARSING_UNSEEN_WEIGHT;
  if (status === 'known') return PARSING_KNOWN_WEIGHT;
  if (status === 'right') return PARSING_RIGHT_WEIGHT;
  if (status === 'partial') return PARSING_PARTIAL_WEIGHT;
  // wrong | uncertain — grade by how badly / how importantly it's been missed.
  const miss = weightedRecentMissScore(stats, card.lemma, card.id, enabledDims);
  return Math.min(PARSING_WRONG_BASE + PARSING_WRONG_SCALE * miss, PARSING_WRONG_MAX);
}
function orderParsingPool(pool) {
  const list = Array.isArray(pool) ? [...pool] : [];
  if (!runtime.shuffled || list.length < 2) return list;
  const stats = runtime.paradigmStepStats || {};
  const enabledDims = getEnabledParsingDims();
  const counts = runtime.parsingShowCounts || {};
  return list
    .map((card) => {
      const shows = card && card.id ? (counts[card.id] || 0) : 0;
      const weight = parsingFormPriorityWeight(card, stats, enabledDims);
      // Math.random() can return 0; clamp away from it so the pow stays finite
      // (a 0 key would otherwise pin that card to the back of its bucket).
      const r = Math.random() || Number.MIN_VALUE;
      return { card, shows, key: Math.pow(r, 1 / weight) };
    })
    // Primary: fewest session-shows first (the "max two until unseen expended"
    // rule). Secondary: the status-weighted random key, so within an equal
    // show-count the unseen > wrong > … > known priority still applies.
    .sort((a, b) => (a.shows - b.shows) || (b.key - a.key))
    .map((entry) => entry.card);
}

// Record that a parsing card is now on screen. Called from the render layer
// each time it paints a parsing card; the parsingLastShownCardId guard means
// the many re-renders of one card during its dimensional walk count as a single
// show, while genuinely moving to (or cycling back to) another card bumps its
// tally. Feeds orderParsingPool's fewest-shown-first ordering.
function noteParsingCardShown(cardId) {
  if (!cardId || runtime.parsingLastShownCardId === cardId) return;
  runtime.parsingLastShownCardId = cardId;
  if (!runtime.parsingShowCounts || typeof runtime.parsingShowCounts !== 'object') {
    runtime.parsingShowCounts = {};
  }
  runtime.parsingShowCounts[cardId] = (runtime.parsingShowCounts[cardId] || 0) + 1;
}

// Wipe the per-session parsing display tally — called when the parsing pool is
// rebuilt for a genuinely new scope (paradigm / chapter / pool-toggle change,
// all routed through loadDeckFromKeys) so the "shown at most twice" budget
// starts fresh. A plain reshuffle deliberately does NOT reset it: the budget
// should keep bounding repeats across reshuffles within the same run.
function resetParsingShowCounts() {
  runtime.parsingFlipSession = null;
  runtime.parsingDrillSession = null;
  runtime.parsingDrillGradedCardId = null;
  runtime.parsingShowCounts = {};
  runtime.parsingLastShownCardId = null;
}

// Rebuild the parsing deck for a fresh cycle. Unlike startNextCycle's generic
// 'remaining' path — which reshuffles the existing originalDeck and never
// re-runs the exclude-known filter — this re-derives the filtered focused
// pool so newly-mastered (2/2) forms are dropped. Honors the shuffle toggle
// and avoidHeadId so the just-shown card doesn't lead the new cycle. When the
// pool is empty (every form mastered) the deck drains and renderCard shows
// the "paradigm mastered" empty state.
function rebuildParsingCycle(options = {}) {
  const pool = buildFilteredFocusedParadigmCards();
  runtime.originalDeck = pool;
  const ordered = isParsingDrillActive() ? buildParsingDrillDeck(pool) : isParsingFlipActive() ? buildParsingFlipDeck(pool) : orderParsingPool(pool);
  avoidHeadCollision(ordered, options.avoidHeadId);
  runtime.deck = ordered;
  runtime.activeDeckCount = ordered.length;
  runtime.currentIdx = ordered.length ? 0 : runtime.deck.length;
  runtime.unspacedPendingRecycle = false;
  // Drop the cached step-walk for the card we just left. A reshuffled cycle can
  // land the same card back at the head — most often when the focused paradigm
  // is down to a single in-scope form (e.g. one form left after
  // exclude-known-morphs), since avoidHeadCollision can't displace a head in a
  // <2-card deck. Without this, ensureStepStateForCard reuses the *completed*
  // morphStepState (same cardId) and re-renders the "PARSE COMPLETE" summary, so
  // Next looks dead. Clearing it forces a fresh walk for whatever card now leads
  // the cycle.
  resetMorphStepState();
  resetUnspacedCycleState();
}


function isSupplementalCard(card) {
  const key = String((card && card.sourceKey) || '');
  const set = key && window.SETS && typeof window.SETS === 'object' ? window.SETS[key] : null;
  return !!(
    card && (
      card.supplemental ||
      (set && (set.supplemental || set.type === 'supplemental')) ||
      /^W\d+O$/.test(key) ||
      /^W\d+_/.test(key)
    )
  );
}

function isAdvancedCard(card) {
  const key = String((card && card.sourceKey) || '');
  const set = key && window.SETS && typeof window.SETS === 'object' ? window.SETS[key] : null;
  return !!(
    card && (
      card.advanced ||
      (set && (set.advanced || set.type === 'advanced')) ||
      isAdvancedKey(key)
    )
  );
}

function advanceScheduledCards(cards = runtime.originalDeck, advanceMs = SRS_CYCLE_ADVANCE_MS) {
  const now = Date.now();
  // A base card and its derived second-aorist card share one progress entry;
  // advance it once, not once per face.
  const advanced = new Set();
  (cards || []).forEach(card => {
    const progressId = progressCardId(card.id);
    if (advanced.has(progressId)) return;
    advanced.add(progressId);
    const progress = getWordProgress(card.id);
    if (progress.dueAt && progress.dueAt > now) {
      progress.dueAt = Math.max(now, progress.dueAt - advanceMs);
      progress.intervalDays = Math.max(0, daysFromMs(progress.dueAt - now));
    }
  });
}

// Read-only callers (deck building, review list, analytics, scheduling
// queries) far outnumber the handful that actually record progress. Only the
// latter pass { persist: true }; everyone else gets a throwaway default object
// and the store is never polluted with no-information entries — which is what
// kept bloating both the in-memory state and the saved payload.
function getWordProgress(cardId, { persist = false } = {}) {
  // Derived second-aorist cards share their base card's progress entry —
  // reviewing εἶπον records onto λέγω's stats (and schedule). Deck mechanics
  // (marks, cycle state, deck order) keep the suffixed id; only this
  // progress-store identity is normalized.
  cardId = progressCardId(cardId);
  const progressStore = getDirectionalProgressStore();
  const existing = progressStore[cardId];
  if (existing && typeof existing === 'object') {
    existing.seenCount = Number.isFinite(existing.seenCount) ? Math.max(0, existing.seenCount) : 0;
    existing.passCount = Number.isFinite(existing.passCount) ? Math.max(0, existing.passCount) : 0;
    existing.failCount = Number.isFinite(existing.failCount) ? Math.max(0, existing.failCount) : 0;
    existing.streak = Number.isFinite(existing.streak) ? Math.max(0, existing.streak) : 0;
    existing.easyStreak = Number.isFinite(existing.easyStreak) ? Math.max(0, existing.easyStreak) : 0;
    existing.srsStage = Number.isFinite(existing.srsStage) ? Math.max(0, Math.floor(existing.srsStage)) : 0;
    existing.ease = clamp(Number.isFinite(existing.ease) ? existing.ease : 2.3, 1.3, 3.0);
    existing.intervalDays = Number.isFinite(existing.intervalDays) ? Math.max(0, existing.intervalDays) : 0;
    existing.lastEasyIntervalDays = Number.isFinite(existing.lastEasyIntervalDays) ? Math.max(0, existing.lastEasyIntervalDays) : 0;
    existing.dueAt = Number.isFinite(existing.dueAt) ? Math.max(0, existing.dueAt) : 0;
    existing.lastReviewedAt = Number.isFinite(existing.lastReviewedAt) ? Math.max(0, existing.lastReviewedAt) : 0;
    existing.firstSeenAt = Number.isFinite(existing.firstSeenAt) ? Math.max(0, existing.firstSeenAt) : 0;
    existing.firstConfirmedAt = Number.isFinite(existing.firstConfirmedAt) ? Math.max(0, existing.firstConfirmedAt) : 0;
    existing.confidence = Number.isFinite(existing.confidence) ? Math.max(0, existing.confidence) : 0;
    existing.confidenceHistory = Array.isArray(existing.confidenceHistory) ? existing.confidenceHistory.filter(value => Number.isFinite(value)).slice(-10) : [];
    // Lapse / relearn ladder + leech + variant-cycle bookkeeping (see
    // applySpacedReview). Coerced defensively so a pre-#296 save (none of these
    // keys) loads as a clean no-lapse state.
    existing.inRelearn = existing.inRelearn === true;
    existing.relearnLeft = Number.isFinite(existing.relearnLeft) ? Math.max(0, Math.floor(existing.relearnLeft)) : 0;
    existing.preLapseIntervalDays = Number.isFinite(existing.preLapseIntervalDays) ? Math.max(0, existing.preLapseIntervalDays) : 0;
    existing.lapseCount = Number.isFinite(existing.lapseCount) ? Math.max(0, Math.floor(existing.lapseCount)) : 0;
    existing.leechDrill = existing.leechDrill === true;
    existing.leechStreak = Number.isFinite(existing.leechStreak) ? Math.max(0, Math.floor(existing.leechStreak)) : 0;
    existing.cycleFacesPassed = Array.isArray(existing.cycleFacesPassed) ? existing.cycleFacesPassed.filter(f => typeof f === 'string') : [];
    existing.cycleFacesUncertain = Array.isArray(existing.cycleFacesUncertain) ? existing.cycleFacesUncertain.filter(f => typeof f === 'string') : [];
    existing.cycleFacesHeld = (existing.cycleFacesHeld && typeof existing.cycleFacesHeld === 'object' && !Array.isArray(existing.cycleFacesHeld)) ? existing.cycleFacesHeld : {};
    existing.cycleStartedAt = Number.isFinite(existing.cycleStartedAt) ? Math.max(0, existing.cycleStartedAt) : 0;
    existing.cycleFaceSamples = (existing.cycleFaceSamples && typeof existing.cycleFaceSamples === 'object' && !Array.isArray(existing.cycleFaceSamples)) ? existing.cycleFaceSamples : {};
    return existing;
  }
  const fresh = {
    seenCount: 0,
    passCount: 0,
    failCount: 0,
    streak: 0,
    easyStreak: 0,
    srsStage: 0,
    ease: 2.3,
    intervalDays: 0,
    lastEasyIntervalDays: 0,
    dueAt: 0,
    lastReviewedAt: 0,
    firstSeenAt: 0,
    firstConfirmedAt: 0,
    confidence: 0,
    confidenceHistory: [],
    inRelearn: false,
    relearnLeft: 0,
    preLapseIntervalDays: 0,
    lapseCount: 0,
    leechDrill: false,
    leechStreak: 0,
    cycleFacesPassed: [],
    cycleFacesUncertain: [],
    cycleFacesHeld: {},
    cycleStartedAt: 0,
    cycleFaceSamples: {}
  };
  if (persist) progressStore[cardId] = fresh;
  return fresh;
}

function isCardDue(card) {
  if (!runtime.spacedRepetition) return true;
  const progress = getWordProgress(card.id);
  const naturallyDue = !progress.dueAt || progress.dueAt <= Date.now();
  // Variant-form round model: cards that share one progress entry — a base verb
  // and its derived principal-part faces (the "… as cards" toggles) — run as a
  // ROUND, one attempt at the whole set bounded by a 2 h window from when its
  // first face is seen (progress.cycleStartedAt). Each face is marked until it
  // reaches a FINAL disposition this round — Easy (cycleFacesPassed) or Uncertain
  // (cycleFacesUncertain); a Hard just requeues the face (no final mark). A face
  // that is final is parked OUT of "Due now" (deferred until the round resolves);
  // a face still pending (unreached, or Hard-requeued) stays due so it keeps
  // surfacing. The set only advances its shared schedule when EVERY face is
  // cleared Easy in one round (see applySpacedReview); any Uncertain in the mix —
  // or the 2 h window elapsing with faces still pending — resets the whole set so
  // it can be re-attempted. Each round close records one confidence sample (mean
  // across faces, an unreached form counting 0%). See applySpacedReview /
  // getVariantCycleInfo / endVariantRound.
  const info = getVariantCycleInfo(card);
  if (info) {
    const passed = progress.cycleFacesPassed;
    const uncertain = progress.cycleFacesUncertain || [];
    const inProgress = progress.cycleStartedAt > 0
      || passed.length > 0
      || uncertain.length > 0
      || (progress.cycleFacesHeld && Object.keys(progress.cycleFacesHeld).length > 0);
    if (naturallyDue) {
      // The shared 2 h round window has elapsed (or a fresh sitting): close out
      // any in-progress round — recording its confidence with unreached faces at
      // 0% — then put the WHOLE set due-now so a fresh round begins cleanly with
      // every face surfaceable again (an incomplete set, where not all faces were
      // cleared in time, isn't left half-done — all forms reset to due now).
      if (inProgress) {
        endVariantRound(progress, info.siblingFaces);
        progress.dueAt = Date.now();
        progress.intervalDays = 0;
      }
      return true;
    }
    if (!inProgress) return false;                   // set scheduled out, not mid-round
    if (passed.includes(info.face)) return false;    // Easy-cleared this round → parked
    if (uncertain.includes(info.face)) return false; // Uncertain this round → parked (deferred)
    return true;                                     // pending face → due now (unreached / Hard-requeued)
  }
  return naturallyDue;
}

// Close out a variant set's current round: record its confidence (mean across
// all active faces, a face never reached this round counting 0%) and clear the
// per-round bookkeeping so the next review opens a fresh round. The confidence
// is only recorded for a real, post-change round (cycleStartedAt set) — a legacy
// mid-cycle entry with no start stamp is just reset, never scored a spurious 0.
function endVariantRound(progress, siblingFaces) {
  if (progress.cycleStartedAt > 0) recordVariantRoundConfidence(progress, siblingFaces);
  progress.cycleFacesPassed = [];
  progress.cycleFacesUncertain = [];
  progress.cycleFacesHeld = {};
  progress.cycleStartedAt = 0;
  progress.cycleFaceSamples = {};
}

// Map progress-id → set of derived face keys present in the current deck, so a
// shared set (base + ≥1 derived face) can be gated as a unit. Built off
// runtime.originalDeck (which already reflects the "… as cards" toggles) and
// memoized by deck identity — runtime.originalDeck is reassigned on every deck
// rebuild, so the cache invalidates exactly when faces change.
let variantFacesCache = { deck: null, map: new Map() };
function getVariantFacesMap() {
  const deck = runtime.originalDeck;
  if (variantFacesCache.deck === deck) return variantFacesCache.map;
  const map = new Map();
  (Array.isArray(deck) ? deck : []).forEach((card) => {
    if (!card) return;
    const face = derivedCardFaceKey(card);
    if (!face) return;
    const pid = progressCardId(card.id);
    if (!map.has(pid)) map.set(pid, new Set());
    map.get(pid).add(face);
  });
  variantFacesCache = { deck, map };
  return map;
}

// For a card whose progress id is shared by ≥2 faces, return { face, siblingFaces }
// (this card's face + the full set sharing its entry); null otherwise (no gating).
function getVariantCycleInfo(card) {
  if (!card || runtime.studyMode !== 'vocab') return null;
  const face = derivedCardFaceKey(card);
  if (!face) return null;
  const siblingFaces = getVariantFacesMap().get(progressCardId(card.id));
  if (!siblingFaces || siblingFaces.size < 2) return null;
  return { face, siblingFaces };
}

function sortCardsByDue(cards) {
  return [...cards].sort((a, b) => {
    const aDue = getWordProgress(a.id).dueAt || 0;
    const bDue = getWordProgress(b.id).dueAt || 0;
    if (aDue !== bDue) return aDue - bDue;
    return a.id.localeCompare(b.id);
  });
}

function clearSpacedUndoSnapshot() {
  // Clears both the single-level spaced/morph snapshot and the unspaced
  // history stack. The two share the same "the deck context just
  // changed, drop any pending undo" invalidation points (mode toggles,
  // deck rebuilds, resets, selection changes), so collapsing them into
  // one clear keeps every call site honest.
  runtime.spacedUndoSnapshot = null;
  runtime.unspacedHistory = [];
}

// Snapshot of everything markCard / applyUnspacedMark / a reshuffle can
// mutate. Used by both the single-shot spaced/morph undo and the
// multi-step unspaced history stack.
function buildUndoSnapshot(extra = {}) {
  return {
    selectedKeys: cloneForUndo(runtime.selectedKeys),
    currentSessionId: runtime.currentSession ? runtime.currentSession.id : null,
    studyMode: runtime.studyMode,
    directionToGreek: runtime.directionToGreek,
    requiredOnly: runtime.requiredOnly,
    shuffled: runtime.shuffled,
    spacedRepetition: runtime.spacedRepetition,
    currentIdx: runtime.currentIdx,
    activeDeckCount: runtime.activeDeckCount,
    isFlipped: runtime.isFlipped,
    unspacedPendingRecycle: runtime.unspacedPendingRecycle,
    unspacedRoundSize: runtime.unspacedRoundSize,
    unspacedRoundMarks: runtime.unspacedRoundMarks,
    unspacedMiddleIds: Array.from(runtime.unspacedMiddleIds || []),
    unspacedMiddleCount: runtime.unspacedMiddleCount || 0,
    // Three-deck spaced state — captured here so the 2% revival (which can
    // fire between the snapshot and the next user action) doesn't leave
    // stale spacedActiveIds/middleDeckCount lying around after an undo.
    // Without this, the visible card is correct after undo but the next
    // navigation can mis-route end-of-active or treat a card as middle when
    // it should be active.
    spacedActiveIds: Array.isArray(runtime.spacedActiveIds) ? [...runtime.spacedActiveIds] : [],
    middleDeckCount: runtime.middleDeckCount || 0,
    lastStudyActivityAt: runtime.lastStudyActivityAt || 0,
    unspacedCycleState: cloneForUndo(runtime.unspacedCycleState),
    lastUnspacedArchiveDayKey: runtime.lastUnspacedArchiveDayKey,
    morphAnswerState: cloneForUndo(runtime.morphAnswerState),
    morphPendingAdvance: runtime.morphPendingAdvance,
    deck: cloneForUndo(runtime.deck),
    originalDeck: cloneForUndo(runtime.originalDeck),
    marksStore: cloneForUndo(getDirectionalMarksStore()),
    progressStore: cloneForUndo(getDirectionalProgressStore()),
    appUsageStats: cloneForUndo(runtime.appUsageStats),
    appGamification: cloneForUndo(runtime.appGamification),
    ...extra
  };
}

// Restore runtime.* from a previously built snapshot. Returns false if
// the snapshot is incompatible with the current selection/mode (in
// which case the caller should discard it rather than apply).
function applyUndoSnapshot(snapshot) {
  if (!snapshot) return false;
  if (runtime.studyMode !== snapshot.studyMode) return false;
  if (runtime.directionToGreek !== snapshot.directionToGreek) return false;
  if (runtime.requiredOnly !== snapshot.requiredOnly) return false;
  if (runtime.shuffled !== snapshot.shuffled) return false;
  if (!isMorphologyMode() && runtime.spacedRepetition !== snapshot.spacedRepetition) return false;
  if (JSON.stringify(runtime.selectedKeys) !== JSON.stringify(snapshot.selectedKeys || [])) return false;
  if ((runtime.currentSession ? runtime.currentSession.id : null) !== (snapshot.currentSessionId || null)) return false;

  const marksStore = getDirectionalMarksStore();
  Object.keys(marksStore).forEach(key => delete marksStore[key]);
  Object.assign(marksStore, cloneForUndo(snapshot.marksStore) || {});

  const progressStore = getDirectionalProgressStore();
  Object.keys(progressStore).forEach(key => delete progressStore[key]);
  Object.assign(progressStore, cloneForUndo(snapshot.progressStore) || {});

  runtime.marks = marksStore;
  runtime.originalDeck = cloneForUndo(snapshot.originalDeck) || [];
  runtime.deck = cloneForUndo(snapshot.deck) || [];
  runtime.appUsageStats = ensureUsageStats(cloneForUndo(snapshot.appUsageStats));
  runtime.appGamification = sanitizeGamificationState(cloneForUndo(snapshot.appGamification));
  const restoredLevel = computeXpAndLevel(runtime.appUsageStats).currentLevel.level;
  if (!Number.isFinite(runtime.appGamification.lastCelebratedLevel) || runtime.appGamification.lastCelebratedLevel < 1 || runtime.appGamification.lastCelebratedLevel > restoredLevel) {
    runtime.appGamification.lastCelebratedLevel = restoredLevel;
  }
  // Reshuffle entries park the cursor at deck.length, so clamp to deck.length
  // (inclusive) rather than deck.length - 1.
  const maxIdx = runtime.deck.length;
  runtime.currentIdx = Math.max(0, Math.min(snapshot.currentIdx || 0, maxIdx));
  runtime.activeDeckCount = Math.max(0, snapshot.activeDeckCount || 0);
  runtime.isFlipped = !!snapshot.isFlipped;
  runtime.unspacedPendingRecycle = !!snapshot.unspacedPendingRecycle;
  if (Number.isFinite(snapshot.unspacedRoundSize)) runtime.unspacedRoundSize = snapshot.unspacedRoundSize;
  if (Number.isFinite(snapshot.unspacedRoundMarks)) runtime.unspacedRoundMarks = snapshot.unspacedRoundMarks;
  if (Array.isArray(snapshot.unspacedMiddleIds)) runtime.unspacedMiddleIds = new Set(snapshot.unspacedMiddleIds);
  if (Number.isFinite(snapshot.unspacedMiddleCount)) runtime.unspacedMiddleCount = snapshot.unspacedMiddleCount;
  if (Array.isArray(snapshot.spacedActiveIds)) runtime.spacedActiveIds = [...snapshot.spacedActiveIds];
  if (Number.isFinite(snapshot.middleDeckCount)) runtime.middleDeckCount = snapshot.middleDeckCount;
  if (Number.isFinite(snapshot.lastStudyActivityAt)) runtime.lastStudyActivityAt = snapshot.lastStudyActivityAt;
  if (snapshot.unspacedCycleState) runtime.unspacedCycleState = cloneForUndo(snapshot.unspacedCycleState);
  if (typeof snapshot.lastUnspacedArchiveDayKey === 'string') runtime.lastUnspacedArchiveDayKey = snapshot.lastUnspacedArchiveDayKey;
  if (isMorphologyMode() && snapshot.morphAnswerState) {
    runtime.morphAnswerState = cloneForUndo(snapshot.morphAnswerState);
    runtime.morphPendingAdvance = !!snapshot.morphPendingAdvance;
  } else {
    resetMorphAnswerState();
  }
  return true;
}

function captureSpacedUndoSnapshot() {
  if (!runtime.selectedKeys.length || !runtime.deck[runtime.currentIdx]) {
    runtime.spacedUndoSnapshot = null;
    return;
  }
  if (!isMorphologyMode()) {
    if (!runtime.spacedRepetition || runtime.currentIdx >= runtime.activeDeckCount) {
      runtime.spacedUndoSnapshot = null;
      return;
    }
  }
  runtime.spacedUndoSnapshot = buildUndoSnapshot();
}

// Capacity cap on the unspaced history stack — full snapshots aren't
// tiny, and the user gets multi-step Prev without keeping every
// breadcrumb from a long session in memory.
const UNSPACED_HISTORY_MAX = 30;

// Push a snapshot tagged with the kind of action it's the inverse of.
// 'mark' entries roll back a confidence-impacting Hard/Uncertain/Easy
// (Prev label shows "↶ Undo"); 'next' entries roll back the neutral
// pass; 'reshuffle' entries roll back the end-of-deck shuffle.
function pushUnspacedHistory(entryType) {
  if (!Array.isArray(runtime.unspacedHistory)) runtime.unspacedHistory = [];
  if (!runtime.selectedKeys.length) return;
  // Reshuffles capture from the end-of-deck parked state, where
  // deck[currentIdx] is undefined; everything else needs a real card.
  if (entryType !== 'reshuffle' && (runtime.currentIdx >= runtime.deck.length || !runtime.deck[runtime.currentIdx])) return;

  const snapshot = buildUndoSnapshot({ entryType });
  runtime.unspacedHistory.push(snapshot);
  if (runtime.unspacedHistory.length > UNSPACED_HISTORY_MAX) {
    runtime.unspacedHistory.splice(0, runtime.unspacedHistory.length - UNSPACED_HISTORY_MAX);
  }
}

function restoreUnspacedHistoryStep() {
  if (!Array.isArray(runtime.unspacedHistory) || !runtime.unspacedHistory.length) return false;
  const snapshot = runtime.unspacedHistory.pop();
  const restored = applyUndoSnapshot(snapshot);
  if (!restored) {
    // Snapshot from a different mode/selection — discard the whole stack
    // rather than leaving incompatible entries to surface later.
    runtime.unspacedHistory = [];
    return false;
  }
  renderCard();
  renderReview();
  renderProgress();
  syncLayoutVisibility();
  saveState();
  return true;
}

function getUnspacedHistoryTopType() {
  if (!Array.isArray(runtime.unspacedHistory) || !runtime.unspacedHistory.length) return null;
  return runtime.unspacedHistory[runtime.unspacedHistory.length - 1].entryType || null;
}

function restoreSpacedUndo() {
  if (!runtime.spacedUndoSnapshot) return;
  const restored = applyUndoSnapshot(runtime.spacedUndoSnapshot);
  if (!restored) return;
  clearSpacedUndoSnapshot();
  renderCard();
  renderReview();
  renderProgress();
  syncLayoutVisibility();
  saveState();
}

// Returns a deck where deck[0] is guaranteed not to equal avoidHeadId — used
// to prevent a card the user just saw at the end of one cycle from appearing
// first in the very next cycle. Mutates the input array in place.
function avoidHeadCollision(deck, avoidHeadId) {
  if (!avoidHeadId || !Array.isArray(deck) || deck.length < 2) return deck;
  if (!deck[0] || deck[0].id !== avoidHeadId) return deck;
  // Pick a random later slot to swap into; the original head moves elsewhere
  // in the deck rather than being deferred to the very end (which would be
  // predictable). With ≥ 2 cards there's always at least one valid swap.
  const swapIdx = 1 + Math.floor(Math.random() * (deck.length - 1));
  [deck[0], deck[swapIdx]] = [deck[swapIdx], deck[0]];
  return deck;
}

// Recognition queues are transient. Only the mode preference is persisted;
// rating these cards never calls the scheduler or records parsing attempts.
const PARSING_INCOMPATIBLE_LEMMAS = {
  'Second-aorist stems': 'W3_SECOND_AORIST_FLIP'
}
function isParsingIncompatibleLemma(lemma) { return Object.hasOwn(PARSING_INCOMPATIBLE_LEMMAS, lemma); }

// Regular parsing uses the existing per-form attempts, with optional schedules.
function isRegularParsing() {
  return isParsingMode() && !runtime.parsingFlipMode && !runtime.parsingLookup;
}
function isParsingDrillActive() {
  return isRegularParsing() && (runtime.parsingRetentionMode || runtime.parsingSrsMode);
}
function parsingScheduleKey() {
  return ParsingPractice.scheduleKey(runtime.parsingReverse, getEnabledParsingDims());
}
function parsingDrillKey() {
  return JSON.stringify({ mode: 'parsing-drill', direction: parsingScheduleKey(),
    scope: [runtime.parsingChapter, runtime.morphFocusedParadigm, runtime.parsingShuffleAll,
      runtime.parsingCustomReview, getSelectedCustomParadigmLemmas().sort(), runtime.includeOptionalForms,
      runtime.optionalFormFilters, runtime.dimValueFilters],
    size: runtime.parsingBatchSize === 10 ? 10 : 20, srs: !!runtime.parsingSrsMode });
}
function toggleParsingSrsMode() {
  if (!isRegularParsing()) return;
  runtime.parsingSrsMode = !runtime.parsingSrsMode;
  runtime.parsingDrillSession = null;
  rebuildMorphDeckForStepMode();
  syncToggleButtons();
  saveState();
}
function setParsingBatchSize(value) {
  if (!isRegularParsing()) return;
  runtime.parsingBatchSize = Number(value) === 10 ? 10 : 20;
  runtime.parsingDrillSession = null;
  rebuildMorphDeckForStepMode();
  syncToggleButtons();
  saveState();
}
function buildParsingDrillDeck(cards, options = {}) {
  const pool = [...new Map((cards || []).map(card => [card.id, card])).values()];
  const key = parsingScheduleKey();
  const eligible = card => !runtime.parsingSrsMode || ParsingPractice.isDue(runtime.paradigmStepStats, card, key);
  let session;
  if (runtime.parsingRetentionMode) {
    runtime.parsingRetentionSessions ||= {};
    session = Retention.getBatch(runtime.parsingRetentionSessions, parsingDrillKey(), pool,
      eligible, Math.random, card => card.id, { ...options,
        batchSize: runtime.parsingBatchSize === 10 ? 10 : 20,
        ignoreHistory: !!runtime.parsingSrsMode, excludeCleared: !runtime.parsingSrsMode });
  } else {
    const due = pool.filter(eligible);
    const ordered = runtime.shuffled ? shuffleArray(due) : due;
    session = { ids: ordered.map(card => card.id), pending: ordered.map(card => card.id), roundRemaining: ordered.map(card => card.id) };
  }
  session.cards = pool;
  runtime.parsingDrillSession = session;
  runtime.parsingDrillGradedCardId = null;
  const byId = new Map(pool.map(card => [card.id, card]));
  const pending = session.pending.map(id => byId.get(id)).filter(Boolean);
  runtime.activeDeckCount = pending.length;
  runtime.middleDeckCount = 0;
  runtime.unspacedMiddleCount = 0;
  runtime.currentIdx = 0;
  return pending;
}
function refreshParsingDrill() {
  const session = runtime.parsingDrillSession;
  const byId = new Map((session?.cards || []).map(card => [card.id, card]));
  runtime.deck = (session?.pending || []).map(id => byId.get(id)).filter(Boolean);
  runtime.activeDeckCount = runtime.deck.length;
  runtime.currentIdx = 0;
  runtime.parsingDrillGradedCardId = null;
  runtime.isFlipped = false;
  resetMorphStepState();
  resetMorphAnswerState();
  renderCard();
  renderProgress();
  renderReview();
  saveState();
}
function refreshParsingDueForms() {
  if (!isParsingDrillActive()) return;
  runtime.originalDeck = buildFilteredFocusedParadigmCards();
  runtime.deck = buildParsingDrillDeck(runtime.originalDeck);
  refreshParsingDrill();
}
function recordParsingDrillAttempt(card, results) {
  if (isQuizParsingCard(card)) {
    const clear = runtime.quizRetentionSrs
      ? recordQuizParsingSchedule(card, results)?.dueAt > Date.now()
      : isLemmaFormKnown(runtime.paradigmStepStats, card.lemma, card.id, getEnabledParsingDims());
    rateQuizParsingCard(clear ? 'easy' : 'again');
    runtime.quizRetentionSession.answered = true;
    return;
  }
  if (!isParsingDrillActive() || runtime.parsingDrillGradedCardId === card.id) return;
  const scheduled = runtime.parsingSrsMode
    ? ParsingPractice.recordSchedule(runtime.paradigmStepStats, card, parsingScheduleKey(), results, runtime.spacingCadence)
    : null;
  const clear = runtime.parsingSrsMode ? !!scheduled && scheduled.dueAt > Date.now()
    : isLemmaFormKnown(runtime.paradigmStepStats, card.lemma, card.id, getEnabledParsingDims());
  const session = runtime.parsingDrillSession;
  if (session?.pending.includes(card.id)) {
    // Keep the completed parse on screen; Next paints the already-updated queue.
    session.pending = [card.id, ...session.pending.filter(id => id !== card.id)];
    if (clear) session.cleared = [...new Set([...(session.cleared || []), card.id])];
    Retention.rateBatch(session, clear ? 'easy' : 'again');
  }
  runtime.parsingDrillGradedCardId = card.id;
}
function parsingDrillNavigate(dir) {
  if (!isParsingDrillActive()) return false;
  if (maybeRefreshRetentionDay()) return true;
  if (dir < 0) return true; // Step Undo is available within the unfinished parse.
  const card = runtime.deck[runtime.currentIdx];
  if (!card) {
    if (!runtime.parsingRetentionMode) refreshParsingDueForms();
    return true;
  }
  if (runtime.parsingDrillGradedCardId !== card.id && runtime.parsingDrillSession) {
    Retention.rateBatch(runtime.parsingDrillSession, 'skip'); // ungraded Next
  }
  refreshParsingDrill();
  return true;
}
function renderParsingDrillProgress() {
  if (!isParsingDrillActive()) return false;
  const session = runtime.parsingDrillSession;
  const total = session?.ids.length || 0, remaining = session?.pending.length || 0;
  const done = Math.max(0, total - remaining), pct = total ? Math.round(100 * done / total) : 0;
  const text = document.getElementById('progressText');
  if (text) text.textContent = `${runtime.parsingRetentionMode ? 'Retention' : 'Parsing SRS'} · ${done} / ${total} forms completed · ${remaining} left`;
  const fill = document.getElementById('progressFill');
  if (fill) fill.style.width = `${pct}%`;
  const percent = document.getElementById('progressPercent');
  if (percent) percent.textContent = `${pct}%`;
  return true;
}
function renderParsingDrillComplete(area) {
  if (!isParsingDrillActive() || runtime.deck.length) return false;
  const retention = runtime.parsingRetentionMode;
  const size = runtime.parsingBatchSize === 10 ? 10 : 20;
  area.innerHTML = `<div class="done-card show"><div class="done-title">${retention && runtime.parsingDrillSession?.ids.length ? 'Parsing batch complete' : 'No forms due right now'}</div>
    <button type="button" class="ctrl-btn" onclick="${retention ? 'pickParsingRetentionBatch()' : 'refreshParsingDueForms()'}">${retention ? `Pick new ${size} forms` : 'Check due forms'}</button></div>`;
  return true;
}
function getParsingSrsSummary() {
  if (!isRegularParsing() || !runtime.parsingSrsMode) return '';
  const cards = runtime.originalDeck || [], key = parsingScheduleKey();
  const due = cards.filter(card => ParsingPractice.isDue(runtime.paradigmStepStats, card, key)).length;
  return `SRS: ${due} due · ${cards.length - due} scheduled`;
}

function isParsingFlipActive() {
  return isParsingMode() && runtime.parsingFlipMode && !runtime.parsingLookup;
}

function toggleParsingFlipMode() {
  if (!isParsingMode()) return;
  saveCurrentDeckStateToBank();
  runtime.parsingFlipMode = !runtime.parsingFlipMode;
  if (runtime.parsingFlipMode) {
    runtime.parsingLookup = false;
    runtime.parsingReverse = false;
    runtime.parsingShuffleAll = false;
    runtime.parsingCustomReview = false;
    const available = listAvailableParadigms(getAggregateSelectionKeys())
      .filter(p => !isParsingIncompatibleLemma(p.lemma));
    if (!available.some(p => p.lemma === runtime.morphFocusedParadigm)) {
      runtime.morphFocusedParadigm = available[0]?.lemma || null;
    }
  }
  runtime.parsingFlipSession = null;
  resetMorphStepState();
  resetMorphAnswerState();
  rebuildMorphDeckForStepMode();
  syncToggleButtons();
  saveState();
}

function toggleParsingFlipCredit() {
  if (!isParsingFlipActive()) return;
  runtime.parsingFlipCredit = !runtime.parsingFlipCredit;
  syncToggleButtons();
  saveState();
}

function parsingFlipPassed(card) {
  const attempt = runtime.paradigmStepStats?.byLemma?.[card.lemma]?.forms?.[card.id]?.recent?.at(-1);
  if (!attempt?.dims) return false;
  const dims = parseAnswerDimensions(card.parsedAnswer || card.answer || '');
  const enabled = getEnabledParsingDims();
  const tested = Object.keys(dims).filter(key => dims[key] && enabled[key] !== false);
  return tested.length > 0 && tested.every(key => attempt.dims[key] === 1);
}

function recordFlipParsingPass(card) {
  const dims = parseAnswerDimensions(card.parsedAnswer || card.answer || '');
  const enabled = getEnabledParsingDims();
  const result = Object.fromEntries(Object.keys(dims).filter(key => dims[key] && enabled[key] !== false).map(key => [key, 1]));
  if (!Object.keys(result).length) return;
  runtime.paradigmStepStats ||= { byLemma: {} };
  recordParadigmAttempt(runtime.paradigmStepStats, card.lemma, result, { cardId: card.id });
}

function parsingRetentionKey() {
  return JSON.stringify([runtime.morphFocusedParadigm, runtime.parsingChapter, runtime.includeOptionalForms,
    runtime.optionalFormFilters, runtime.dimValueFilters, runtime.dimToggles, runtime.excludeKnownMorphs]);
}

function toggleParsingRetentionMode() {
  if (!isParsingMode() || runtime.parsingLookup) return;
  runtime.parsingRetentionMode = !runtime.parsingRetentionMode;
  runtime.parsingFlipSession = null;
  rebuildMorphDeckForStepMode();
  syncToggleButtons();
  saveState();
}

function pickParsingRetentionBatch() {
  if (!isParsingMode() || runtime.parsingLookup || !runtime.parsingRetentionMode) return;
  if (isParsingFlipActive()) {
    runtime.deck = buildParsingFlipDeck(buildFilteredFocusedParadigmCards(), { replace: true });
    refreshParsingFlip();
  } else {
    runtime.originalDeck = buildFilteredFocusedParadigmCards();
    runtime.deck = buildParsingDrillDeck(runtime.originalDeck, { replace: true });
    refreshParsingDrill();
  }
}

function getParsingRecognitionCards(cards) {
  const forms = new Map();
  for (const card of cards || []) {
    const key = `${card.lemma}‖${String(card.form || '').normalize('NFC')}`;
    if (!forms.has(key)) forms.set(key, { ...card, recognitionAnswers: [] });
    const entry = forms.get(key);
    if (!entry.recognitionAnswers.some(c => c.parsedAnswer === card.parsedAnswer && c.answer === card.answer)) {
      entry.recognitionAnswers.push(card);
    }
  }
  return [...forms.values()].filter(card => !card.recognitionAnswers.some(parsingFlipPassed));
}

function buildParsingFlipDeck(cards, options = {}) {
  const ordered = shuffleArray(getParsingRecognitionCards(cards));
  if (runtime.parsingRetentionMode) {
    runtime.parsingRetentionSessions ||= {};
    const batch = Retention.getBatch(runtime.parsingRetentionSessions, parsingRetentionKey(), ordered,
      () => true, Math.random, card => card.id, { ...options, excludeCleared: true });
    batch.cards = ordered;
    runtime.parsingFlipSession = batch;
    const byId = new Map(ordered.map(card => [card.id, card]));
    const pending = batch.pending.map(id => byId.get(id)).filter(Boolean);
    runtime.activeDeckCount = pending.length;
    runtime.currentIdx = 0;
    return pending;
  }
  runtime.parsingFlipSession = { ids: ordered.map(c => c.id), pending: ordered.map(c => c.id), roundRemaining: ordered.map(c => c.id), cards: ordered };
  runtime.activeDeckCount = ordered.length;
  runtime.currentIdx = 0;
  return ordered;
}

function refreshParsingFlip() {
  const session = runtime.parsingFlipSession;
  const byId = new Map((session?.cards || []).map(c => [c.id, c]));
  runtime.deck = (session?.pending || []).map(id => byId.get(id)).filter(Boolean);
  runtime.activeDeckCount = runtime.deck.length;
  runtime.currentIdx = 0;
  runtime.isFlipped = false;
  renderCard();
  renderProgress();
  renderReview();
  saveState();
}

function parsingFlipMark(outcome) {
  if (!isParsingFlipActive()) return false;
  if (runtime.parsingRetentionMode && !Retention.isBatchCurrent(runtime.parsingFlipSession)) {
    runtime.deck = buildParsingFlipDeck(buildFilteredFocusedParadigmCards());
    refreshParsingFlip();
    return true;
  }
  const session = runtime.parsingFlipSession;
  if (!session || !runtime.deck.length) return true;
  if (runtime.parsingFlipCredit && outcome === 'easy') recordFlipParsingPass(runtime.deck[0]);
  if (runtime.parsingRetentionMode && outcome === 'easy') {
    session.cleared = [...new Set([...(session.cleared || []), session.pending[0]])];
  }
  // Easy clears this run; Hard, Uncertain, and neutral Pass rotate the queue.
  Retention.rateBatch(session, outcome);
  refreshParsingFlip();
  return true;
}

function parsingFlipNavigate(dir) {
  if (!isParsingFlipActive()) return false;
  if (dir > 0) parsingFlipMark('skip');
  return true;
}

function shuffleParsingFlip(randomize = true) {
  if (!isParsingFlipActive() || !runtime.parsingFlipSession) return;
  const session = runtime.parsingFlipSession;
  const remaining = new Set(session.pending);
  session.pending = randomize ? shuffleArray([...session.pending]) : session.ids.filter(id => remaining.has(id));
  session.roundRemaining = [...session.pending];
  refreshParsingFlip();
}

function restartParsingFlip() {
  if (!isParsingFlipActive()) return;
  if (runtime.parsingRetentionMode) return pickParsingRetentionBatch();
  runtime.deck = buildParsingFlipDeck(buildFilteredFocusedParadigmCards());
  refreshParsingFlip();
}

function renderParsingFlipProgress() {
  if (!isParsingFlipActive()) return false;
  const total = runtime.parsingFlipSession?.ids.length || 0;
  const done = total - runtime.deck.length;
  const pct = total ? Math.round(100 * done / total) : 0;
  const text = document.getElementById('progressText');
  if (text) text.textContent = `${runtime.parsingRetentionMode ? 'Retention' : 'Recognition'} · ${done} / ${total} forms cleared${runtime.parsingRetentionMode ? ' in this batch' : ' this session'}`;
  const fill = document.getElementById('progressFill');
  if (fill) fill.style.width = `${pct}%`;
  const percent = document.getElementById('progressPercent');
  if (percent) percent.textContent = `${pct}%`;
  return true;
}

function renderParsingFlipReview() {
  // Retention keeps the normal per-paradigm statistics below the cards.
  if (!isParsingFlipActive() || runtime.parsingRetentionMode) return false;
  const tag = document.getElementById('reviewDeckTag');
  if (tag) tag.textContent = 'Parsing recognition';
  const stats = document.getElementById('reviewStats');
  if (stats) stats.textContent = `${runtime.deck.length} forms left in this session`;
  const sort = document.getElementById('reviewSortRow');
  if (sort) sort.innerHTML = '';
  const list = document.getElementById('reviewList');
  if (list) list.innerHTML = '<p>Flip to check the parsing and meaning. Hard and Uncertain repeat; Easy clears a form for this session; Pass skips without grading. Chapter and variant filters set the form pool. Successful parses are excluded. When Count Easy as parsing pass is on, Easy records one successful parsing attempt. Hard, Uncertain, and Pass do not record parsing grades. XP, confidence, and vocabulary schedules are unchanged.</p>';
  return true;
}

function isQuizRetentionActive() {
  return runtime.studyMode === 'morph' && runtime.quizRetention === true;
}

function isQuizParsingCard(card = runtime.deck[runtime.currentIdx]) {
  return isQuizRetentionActive() && card?.kind === 'morph';
}

function toggleQuizRetention() {
  if (runtime.studyMode !== 'morph') return;
  saveCurrentDeckStateToBank();
  runtime.quizRetention = !runtime.quizRetention;
  loadDeckFromKeys(runtime.selectedKeys, runtime.currentSession?.id);
}

function toggleQuizRetentionSrs() {
  runtime.quizRetentionSrs = runtime.quizRetentionSrs === false;
  syncToggleButtons();
  saveState();
}

// Deck selection and vocabulary SRS use the same context as the Vocab tab.
function withQuizVocabContext(overrides, run) {
  const fields = { studyMode: 'vocab', ...overrides };
  const previous = Object.fromEntries(Object.keys(fields).map(key => [key, runtime[key]]));
  Object.assign(runtime, fields);
  try {
    return run();
  } finally {
    Object.assign(runtime, previous);
  }
}

function getQuizVocabSource() {
  const keys = runtime.splitSelection ? runtime.modeSelections.vocab?.selectedKeys || [] : runtime.selectedKeys;
  return withQuizVocabContext({ retentionMode: true, selectedKeys: keys, originalDeck: [], spacedRepetition: runtime.quizRetentionSrs }, () => {
    const selected = getSelectedCards(keys).filter(card => !runtime.requiredOnly || card.required);
    const cards = runtime.hardVocabReviewMode ? filterHardVocabCards(selected, getDirectionalProgressStore()) : selected;
    const sourceKey = getDeckStateKey(keys, runtime.requiredOnly, runtime.spacedByMode.vocab);
    runtime.originalDeck = cards;
    const batch = keys.length
      ? retentionBatch({ key: sourceKey }, isCardDue)
      : null;
    return { cards, batch };
  });
}

function quizParsingScheduleKey() {
  return runtime.parsingFlipMode ? `recognition:${parsingScheduleKey()}` : parsingScheduleKey();
}

function recordQuizParsingSchedule(card, results) {
  return ParsingPractice.recordSchedule(runtime.paradigmStepStats, card, quizParsingScheduleKey(), results, runtime.spacingCadence, Date.now(), runtime.parsingFlipMode);
}

function buildQuizRetentionDeck() {
  const { cards: vocabCards, batch: vocabBatch } = getQuizVocabSource();
  const parsingPool = buildFilteredFocusedParadigmCards().filter(card => card.dimensional !== false);
  const parsingCards = runtime.parsingFlipMode ? getParsingRecognitionCards(parsingPool) : parsingPool;
  const key = runtime.parsingFlipMode ? parsingRetentionKey() : parsingDrillKey();
  const scheduleKey = quizParsingScheduleKey();
  runtime.parsingRetentionSessions ||= {};
  const parsingBatch = Retention.getBatch(runtime.parsingRetentionSessions, key, parsingCards,
    card => !runtime.quizRetentionSrs || ParsingPractice.isDue(runtime.paradigmStepStats, card, scheduleKey),
    Math.random, card => card.id, {
      batchSize: runtime.parsingFlipMode ? 20 : runtime.parsingBatchSize,
      ignoreHistory: !!runtime.quizRetentionSrs,
      excludeCleared: true
    });
  runtime.originalDeck = parsingPool; // Reverse parsing draws distractors from the source scope.
  runtime.quizRetentionSession = {
    vocabCards, vocabBatch, parsingBatch,
    vocabById: new Map(vocabCards.map(card => [card.id, card])),
    parsingById: new Map(parsingCards.map(card => [card.id, card]))
  };
  setQuizRetentionQueue();
}

function setQuizRetentionQueue(afterCard) {
  const { vocabBatch, parsingBatch, vocabById, parsingById } = runtime.quizRetentionSession;
  const vocab = (vocabBatch?.pending || []).map(id => vocabById.get(id)).filter(Boolean);
  const parsing = parsingBatch.pending.map(id => parsingById.get(id)).filter(Boolean);
  const preferVocab = !afterCard || isQuizParsingCard(afterCard);
  const first = preferVocab ? vocab : parsing;
  const second = preferVocab ? parsing : vocab;
  // Alternate the source queue heads without changing the order inside either batch.
  runtime.deck = [];
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    if (first[i]) runtime.deck.push(first[i]);
    if (second[i]) runtime.deck.push(second[i]);
  }
  runtime.activeDeckCount = runtime.deck.length;
  runtime.currentIdx = 0;
  runtime.middleDeckCount = 0;
  runtime.unspacedMiddleCount = 0;
  runtime.unspacedPendingRecycle = false;
  runtime.isFlipped = false;
  runtime.quizRetentionSession.answered = false;
  resetMorphStepState();
  resetMorphAnswerState();
}

function refreshQuizRetention(afterCard) {
  setQuizRetentionQueue(afterCard);
  renderCard();
  renderProgress();
  saveState();
}

function rateQuizParsingCard(outcome) {
  const batch = runtime.quizRetentionSession.parsingBatch;
  if (outcome === 'easy') batch.cleared = [...new Set([...(batch.cleared || []), batch.pending[0]])];
  Retention.rateBatch(batch, outcome);
}

function markQuizRetentionCard(outcome) {
  if (maybeRefreshRetentionDay()) return true;
  const card = runtime.deck[0];
  if (!card) return true;
  const parsing = isQuizParsingCard(card);
  if (parsing && !runtime.parsingFlipMode) return true;

  noteStudyInteraction();
  const rated = outcome === 'easy' ? 'easy' : outcome === 'pass' ? 'pass' : 'again';
  if (parsing) {
    if (runtime.parsingFlipCredit && rated === 'easy') recordFlipParsingPass(card);
    if (runtime.quizRetentionSrs) {
      const credit = rated === 'easy' ? 1 : rated === 'pass' ? .75 : 0;
      recordQuizParsingSchedule(card, { recognition: credit });
    }
    rateQuizParsingCard(rated);
  } else {
    const { vocabCards, vocabBatch } = runtime.quizRetentionSession;
    withQuizVocabContext({
      originalDeck: vocabCards, spacedRepetition: runtime.quizRetentionSrs,
      marks: runtime.marks, spacedActiveIds: runtime.spacedActiveIds
    }, () => {
      if (runtime.quizRetentionSrs) applySpacedReview(card, rated);
      else recordStudyOutcome(card.id, rated === 'easy' ? 'known' : rated === 'pass' ? 'pass' : 'review');
    });
    Retention.rateBatch(vocabBatch, rated);
  }
  refreshQuizRetention(card);
  return true;
}

function navigateQuizRetention(dir) {
  if (dir < 0 || maybeRefreshRetentionDay()) return true;
  const card = runtime.deck[0];
  if (!card) return true;
  if (!isQuizParsingCard(card)) return markQuizRetentionCard('again');
  if (!runtime.quizRetentionSession.answered) rateQuizParsingCard('skip');
  refreshQuizRetention(card);
  return true;
}

function renderQuizRetentionComplete(area) {
  if (!isQuizRetentionActive() || runtime.deck.length) return false;
  const { vocabBatch, parsingBatch } = runtime.quizRetentionSession || {};
  const hadCards = vocabBatch?.ids.length || parsingBatch?.ids.length;
  area.innerHTML = `<div class="empty-state"><strong>${hadCards ? 'Retention batches complete' : 'No cards ready for review'}</strong>
    <p>Open Vocab or Parsing to choose another batch.</p></div>`;
  return true;
}

function renderQuizRetentionProgress() {
  const { vocabBatch, parsingBatch } = runtime.quizRetentionSession || {};
  const vocabLeft = vocabBatch?.pending.length || 0;
  const parsingLeft = parsingBatch?.pending.length || 0;
  const text = document.getElementById('quizRetentionProgress');
  if (text) text.textContent = `${vocabLeft} vocab left · ${parsingLeft} parsing left`;
  return true;
}

function isRetentionActive() {
  return runtime.retentionMode && runtime.studyMode === 'vocab';
}

function retentionBatch({ key = getDeckStateKey(), ...options } = {}, eligible = () => true) {
  return Retention.getBatch(runtime.retentionSessions, key, runtime.originalDeck,
    eligible,
    Math.random, card => progressCardId(card.id), { ...options,
      ...(runtime.directionMode === 'random' ? { directionForCard: id => cardIsReversed(runtime, id, progressCardId) ? 'e2g' : 'g2e', historyCardId: id => reviewIdentity(id).id } : {}) });
}

function syncRetentionVariantBatch(batch) {
  if (!runtime.spacedRepetition) return;
  const members = new Set(batch.ids);
  const groups = new Map();
  for (const card of runtime.originalDeck) {
    if (!members.has(card.id)) continue;
    const id = progressCardId(card.id);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(card);
  }
  for (const cards of groups.values()) {
    const info = getVariantCycleInfo(cards[0]);
    if (!info) continue;
    const progress = getWordProgress(cards[0].id);
    const groupIds = new Set(cards.map(card => card.id));
    const hasPending = batch.pending.some(id => groupIds.has(id));
    if (!hasPending && !progress.cycleStartedAt) continue;
    // Let the existing scheduler close expired rounds and record confidence.
    // A round reset (timeout or Uncertain) requeues the whole word in this
    // same batch; batch completion must never conceal an unfinished set.
    if (progress.cycleStartedAt > 0 && Date.now() >= progress.cycleStartedAt + SRS_VARIANT_HOLD_MS) {
      isCardDue(cards[0]);
    }
    const passed = new Set(progress.cycleFacesPassed || []);
    const needsReview = progress.cycleStartedAt > 0
      ? cards.filter(card => !passed.has(derivedCardFaceKey(card)))
      : cards.filter(isCardDue);
    const required = new Set(needsReview.map(card => card.id));
    batch.pending = batch.pending.filter(id => !groupIds.has(id) || required.has(id));
    const queued = new Set(batch.pending);
    for (const card of needsReview) {
      if (!queued.has(card.id)) batch.pending.push(card.id);
    }
  }
}

function retentionCounts(batch) {
  const baseIds = new Set(batch.ids.map(progressCardId));
  const pendingBaseIds = new Set(batch.pending.map(progressCardId));
  return { total: baseIds.size, done: baseIds.size - pendingBaseIds.size, virtual: batch.ids.length - baseIds.size };
}

function buildRetentionDeck() {
  const batch = retentionBatch();
  // Retention queues are independent of normal-deck due dates and marks.
  const byId = new Map(runtime.originalDeck.map(card => [card.id, card]));
  const cards = batch.pending.map(id => byId.get(id)).filter(Boolean);
  runtime.activeDeckCount = cards.length;
  runtime.middleDeckCount = 0;
  runtime.unspacedMiddleCount = 0;
  runtime.currentIdx = 0;
  return cards;
}

function refreshRetention() {
  runtime.deck = buildRetentionDeck();
  runtime.isFlipped = false;
  clearSpacedUndoSnapshot();
  renderCard();
  renderProgress();
  renderReview();
  saveState();
}

function toggleRetentionMode() {
  saveCurrentDeckStateToBank();
  runtime.retentionMode = !runtime.retentionMode;
  clearSpacedUndoSnapshot();
  runtime.unspacedHistory = [];
  syncToggleButtons();
  if (runtime.selectedKeys.length) {
    loadDeckFromKeys(runtime.selectedKeys, runtime.currentSession?.id || null);
  } else {
    saveState();
    syncLayoutVisibility();
  }
}

function nextRetentionBatch() {
  if (maybeRefreshRetentionDay()) return;
  if (!isRetentionActive() || retentionBatch().pending.length) return;
  pickNewRetentionBatch();
}

function shuffleRetentionCards() {
  if (!isRetentionActive()) return;
  const batch = retentionBatch();
  batch.pending = shuffleArray([...batch.pending]);
  batch.roundRemaining = [...batch.pending];
  refreshRetention();
}

function pickNewRetentionBatch() {
  if (!isRetentionActive() || !runtime.selectedKeys.length) return;
  retentionBatch({ replace: true });
  refreshRetention();
}

function maybeRefreshRetentionDay() {
  if (isQuizRetentionActive() && runtime.quizRetentionSession &&
      !Retention.isBatchCurrent(runtime.quizRetentionSession.parsingBatch)) {
    buildQuizRetentionDeck();
    refreshQuizRetention();
    return true;
  }
  if (runtime.studyMode === "parsing" && !runtime.parsingFlipMode && runtime.parsingRetentionMode && !runtime.parsingLookup
    && runtime.parsingDrillSession && !Retention.isBatchCurrent(runtime.parsingDrillSession)) {
    refreshParsingDueForms();
    return true;
  }
  if (isParsingFlipActive() && runtime.parsingRetentionMode && runtime.parsingFlipSession
    && !Retention.isBatchCurrent(runtime.parsingFlipSession)) {
    runtime.deck = buildParsingFlipDeck(buildFilteredFocusedParadigmCards());
    refreshParsingFlip();
    return true;
  }
  if (!isRetentionActive() || !runtime.selectedKeys.length) return false;
  const batch = runtime.retentionSessions[getDeckStateKey()];
  if (!batch || Retention.isBatchCurrent(batch)) return false;
  refreshRetention();
  return true;
}

function retentionMark(outcome) {
  if (isQuizRetentionActive()) return markQuizRetentionCard(outcome);
  if (!isRetentionActive()) return false;
  if (maybeRefreshRetentionDay()) return true;
  const batch = retentionBatch();
  const card = runtime.deck[0];
  if (!card || !batch.pending.length) return true;
  noteStudyInteraction();
  const rated = outcome === 'easy' ? 'easy' : outcome === 'pass' ? 'pass' : 'again';
  if (runtime.spacedRepetition) {
    applySpacedReview(card, rated);
  } else {
    recordStudyOutcome(card.id, rated === 'easy' ? 'known' : rated === 'pass' ? 'pass' : 'review');
    applyUnspacedSharedSchedule(card, rated);
    if (rated === 'easy') {
      runtime.marks[card.id] = 'known';
      noteUnspacedArchiveActivity();
    } else delete runtime.marks[card.id];
  }
  Retention.rateBatch(batch, rated);
  refreshRetention();
  return true;
}

function retentionNavigate(dir) {
  if (isQuizRetentionActive()) return navigateQuizRetention(dir);
  if (!isRetentionActive()) return false;
  // Retention navigation records the same negative review as the Hard button.
  // retentionMark also handles day rollover and empty/completed batches.
  if (dir > 0) retentionMark('again');
  return true;
}

function renderRetentionComplete(area) {
  if (!isRetentionActive() || runtime.deck.length || !runtime.originalDeck.length) return false;
  const batch = retentionBatch();
  const counts = retentionCounts(batch);
  area.innerHTML = batch.ids.length
    ? `<div class="empty-state"><div class="big">✓</div><strong>Batch complete · ${counts.total} base cards</strong><p>${counts.virtual} virtual cards included. Good stopping point. Your progress is saved.</p><button class="ctrl-btn" type="button" onclick="nextRetentionBatch()">Review next 20 →</button></div>`
    : '<div class="empty-state"><div class="big">✓</div><strong>No eligible cards right now</strong><p>All items in this selection were passed within the last five days.</p><button class="ctrl-btn" type="button" onclick="nextRetentionBatch()">Check again</button></div>';
  return true;
}

function renderRetentionProgress() {
  if (isQuizRetentionActive()) return renderQuizRetentionProgress();
  const pickButton = document.getElementById('pickNewRetentionBtn');
  if (pickButton) pickButton.style.display = isRetentionActive() && runtime.selectedKeys.length ? '' : 'none';
  if (!isRetentionActive()) return false;
  const batch = retentionBatch();
  const counts = retentionCounts(batch);
  const pct = counts.total ? Math.round(counts.done / counts.total * 100) : 0;
  const text = document.getElementById('progressText');
  if (text) text.textContent = `Retention · ${counts.done} / ${counts.total} base cards completed · ${batch.pending.length} cards left${counts.virtual ? ` · ${counts.virtual} virtual cards included` : ''}`;
  const fill = document.getElementById('progressFill');
  if (fill) fill.style.width = `${pct}%`;
  const percent = document.getElementById('progressPercent');
  if (percent) percent.textContent = `${pct}%`;
  if (isAnalyticsModalOpen()) renderAnalyticsOverlay();
  return true;
}

function renderRetentionReview() {
  if (isQuizRetentionActive()) return true; // The two source modes own their review panels.
  // Use the standard statistics, due chart, and last-seen word list.
  // Batch completion is already shown in the progress bar above the card.
  return false;
}

function buildStudyDeck(cards, options = {}) {
  if (isQuizRetentionActive()) {
    buildQuizRetentionDeck();
    return runtime.deck;
  }
  if (isParsingMode() && !isParsingFlipActive() && (runtime.parsingRetentionMode || runtime.parsingSrsMode)) return buildParsingDrillDeck(cards);
  if (isParsingFlipActive()) return buildParsingFlipDeck(cards);
  if (isRetentionActive()) return buildRetentionDeck();
  // Parsing owns its deck ordering: a status-weighted shuffle (orderParsingPool)
  // that floats unseen/wrong forms ahead of mastered ones, rather than the
  // spaced/unspaced pile machinery below. It carries no SRS schedule and no
  // archive pile — every in-scope form is part of the active deck — so the
  // ordered pool is the whole deck. (Cycle boundaries go through
  // rebuildParsingCycle, which shares the same ordering.)
  if (isParsingMode()) {
    const ordered = orderParsingPool(cards || []);
    avoidHeadCollision(ordered, options.avoidHeadId);
    runtime.activeDeckCount = ordered.length;
    return ordered;
  }
  if (!runtime.spacedRepetition) {
    // Unspaced flip deck has three sections: [active..., middle..., known...].
    //   active — cards not yet seen this round (the in-flight pile).
    //   middle — cards Hard/Uncertain-marked this round, parked until the
    //            next reshuffle so they don't reappear before the round ends.
    //   known  — Easy-archived cards; stay out until the user resets.
    // Default: every fresh build starts a new round, so middle clears and
    // every unmarked card collapses back into active. Callers that need to
    // preserve mid-round middle membership pass preserveUnspacedRound: true.
    if (options.preserveUnspacedRound !== true) {
      runtime.unspacedMiddleIds = new Set();
    }
    const middleIds = runtime.unspacedMiddleIds || new Set();
    const active = cards.filter(card => runtime.marks[card.id] !== 'known' && !middleIds.has(card.id));
    const middle = cards.filter(card => runtime.marks[card.id] !== 'known' && middleIds.has(card.id));
    const known = cards.filter(card => runtime.marks[card.id] === 'known');
    runtime.activeDeckCount = active.length;
    runtime.unspacedMiddleCount = middle.length;
    const orderedActive = (runtime.shuffled || runtime.directionMode === 'random') ? shuffleArray([...active]) : [...active];
    avoidHeadCollision(orderedActive, options.avoidHeadId);
    if (options.preserveUnspacedRound !== true) {
      runtime.unspacedRoundSize = orderedActive.length;
      runtime.unspacedRoundMarks = 0;
    }
    return [...orderedActive, ...middle, ...known];
  }

  // Three-section spaced deck: [active..., middle..., deferred...].
  //   active  — due-now cards already in the in-flight rotation. Drains as
  //             the user reviews; preserved in order across rebuilds.
  //   middle  — due-now cards that weren't in active when the session
  //             started (their dueAt timer expired mid-session, OR they got
  //             pushed back to due by ✕-return). Doesn't interrupt the
  //             active rotation; only joins active when active drains,
  //             when the user hits the Reshuffle button, on a 2% revival,
  //             or after a ≥ 5 h idle gap.
  //   deferred — dueAt in the future, sorted by dueAt.
  // runtime.spacedActiveIds is the source of truth for who lives in active;
  // it's filtered on every rebuild against the currently-due set, so reviewed
  // cards (now scheduled forward) drop out automatically.
  const forceShuffle = !!options.forceShuffle;
  const shuffleActive = !!options.shuffleActive;
  const now = Date.now();
  let promotedNearCards = false;
  let dueCards = cards.filter(isCardDue);

  // Backstop: if nothing is due but cards are deferred within 30 minutes,
  // promote them to due immediately so the user never hits a dead deck.
  if (!dueCards.length) {
    const nearCards = cards.filter(card => {
      const p = getWordProgress(card.id);
      return p.dueAt && p.dueAt > now && p.dueAt <= now + SRS_NEAR_WINDOW_MS;
    });
    if (nearCards.length) {
      nearCards.forEach(card => {
        const progress = getWordProgress(card.id);
        progress.dueAt = now;
        progress.intervalDays = 0;
      });
      promotedNearCards = true;
      dueCards = cards.filter(isCardDue);
    }
  }

  const deferredCards = cards.filter(card => !isCardDue(card));
  const dueIds = new Set(dueCards.map(c => c.id));

  // Drop any carry-over IDs that aren't due anymore (reviewed cards that
  // got bumped to deferred, or stale IDs from a different deck after a
  // mode/chapter switch).
  const carriedActiveIds = (runtime.spacedActiveIds || []).filter(id => dueIds.has(id));

  // Treat as a fresh start when:
  //  - the caller asked for it (forceShuffle: manual reshuffle, active-drain
  //    dump, or restore path),
  //  - the near-due backstop just fired (no real active to carry forward),
  //  - the last card flip was ≥ 5 h ago (genuine idle gap), or
  //  - there's no carry-over at all (initial build, post-reload, post-reset,
  //    or deck-identity change so no previous active IDs match the new deck).
  // Use the previous-activity snapshot (taken at the start of the current
  // noteStudyInteraction call) so the idle gap reflects time since the
  // PREVIOUS activity, not the one we just recorded a millisecond ago.
  const lastActivityAt = Number(runtime.previousStudyActivityAt) || 0;
  const idleReset = lastActivityAt && (now - lastActivityAt > SESSION_IDLE_RESET_MS);
  // Parsing mode always starts fresh — it maintains no SRS scheduling state,
  // so there's no "continued session" to preserve and the carried active-ids
  // list is meaningless. Without this, restoring a parsing session would
  // honor a stale active-ids list from whatever mode last wrote it.
  const freshStart = forceShuffle || promotedNearCards || idleReset || carriedActiveIds.length === 0 || isParsingMode();

  let activeDue;
  let middleDue;
  if (freshStart) {
    // Everything currently due collapses into active; middle clears.
    activeDue = (runtime.shuffled || runtime.directionMode === 'random') ? shuffleArray([...dueCards]) : sortCardsByDue(dueCards);
    avoidHeadCollision(activeDue, options.avoidHeadId);
    middleDue = [];
  } else {
    // Continue session: preserve the in-flight active order from the
    // previous deck where possible; anything else due lives in middle.
    const carriedSet = new Set(carriedActiveIds);
    const seen = new Set();
    const orderedFromPrev = [];
    (runtime.deck || []).forEach(card => {
      if (!card || !carriedSet.has(card.id) || seen.has(card.id)) return;
      const match = dueCards.find(d => d.id === card.id);
      if (match) {
        orderedFromPrev.push(match);
        seen.add(card.id);
      }
    });
    const orphans = carriedActiveIds
      .filter(id => !seen.has(id))
      .map(id => dueCards.find(d => d.id === id))
      .filter(Boolean);
    activeDue = [...orderedFromPrev, ...orphans];
    if (shuffleActive) activeDue = shuffleArray(activeDue);
    middleDue = sortCardsByDue(dueCards.filter(c => !carriedSet.has(c.id)));
  }

  runtime.spacedActiveIds = activeDue.map(c => c.id);
  runtime.activeDeckCount = activeDue.length;
  runtime.middleDeckCount = middleDue.length;
  const orderedDeferred = sortCardsByDue(deferredCards);
  return [...activeDue, ...middleDue, ...orderedDeferred];
}

// `skipConfidence` is set by the variant-set path (spaced mode): those cards
// score confidence once per ROUND from the mean of their faces, not once per
// face review, so the per-review rolling sample is suppressed here and the
// round sample is recorded by endVariantRound instead.
function recordStudyOutcome(cardId, outcome, reviewedAt = Date.now(), { skipConfidence = false } = {}) {
  const progress = getWordProgress(cardId, { persist: true });
  const isFirstConfirmation = !progress.firstConfirmedAt;
  const xpAward = computeCardXpAward(outcome, isFirstConfirmation, runtime.spacedRepetition);
  const usage = ensureUsageStats();
  if (usage.cardXpEarned < 0) migrateLegacyXp(usage);
  usage.cardXpEarned = (usage.cardXpEarned || 0) + xpAward;
  progress.seenCount += 1;
  progress.lastReviewedAt = reviewedAt;
  progress.firstSeenAt = progress.firstSeenAt || reviewedAt;
  if (!skipConfidence) recordConfidenceSample(progress, outcome);
  if (!progress.firstConfirmedAt) {
    const pct = getConfidencePct(progress);
    if (pct !== null && pct >= 70) progress.firstConfirmedAt = reviewedAt;
  }
  if (outcome === 'easy' || outcome === 'known') {
    progress.passCount += 1;
    progress.firstConfirmedAt = progress.firstConfirmedAt || reviewedAt;
  } else {
    progress.failCount += 1;
  }
  return progress;
}

// Active SRS spacing-cadence preset (2-month intensive vs 8-month). Read by the
// schedulers so the same flip lands a shorter or longer next interval depending
// on the course-length toggle in Advanced settings.
function getActiveCadence() {
  return getCadencePreset(runtime.spacingCadence);
}

function getDeckAggregateStats(cards = runtime.originalDeck) {
  // Shared base/second-aorist progress entries count once, not per face.
  const counted = new Set();
  return (cards || []).reduce((totals, card) => {
    const progressId = progressCardId(card.id);
    if (counted.has(progressId)) return totals;
    counted.add(progressId);
    const progress = getWordProgress(card.id);
    totals.seenCount += progress.seenCount || 0;
    totals.passCount += progress.passCount || 0;
    totals.failCount += progress.failCount || 0;
    return totals;
  }, { seenCount: 0, passCount: 0, failCount: 0 });
}

// ── Lapse / relearn ladder + leech helpers ───────────────────────────────
// A lapse no longer wipes a well-known card. Its pre-lapse interval is stashed
// (preLapseIntervalDays) and the card runs a short relearn ladder, then resumes
// at half that interval (capped per cadence). See applySpacedReview.
function preLapseIntervalDays(progress) {
  return Math.max(getLastEasyIntervalDays(progress), Number(progress.intervalDays) || 0);
}
function applyEasyGrowth(progress, cadence, now) {
  const nextIntervalDays = getNextEasyIntervalDays(progress, cadence);
  progress.streak += 1;
  progress.easyStreak = (progress.easyStreak || 0) + 1;
  progress.srsStage = getSrsStage(progress) + 1;
  progress.ease = clamp(getSrsEase(progress) + 0.08, 1.3, 3.0);
  progress.lastEasyIntervalDays = nextIntervalDays;
  progress.firstConfirmedAt = progress.firstConfirmedAt || now;
  setProgressDelay(progress, msFromDays(nextIntervalDays), now);
}
function resumeAfterLapse(progress, cadence, now) {
  const resumeDays = clamp(preLapseIntervalDays(progress) * 0.5, SRS_RELEARN_STEP_DAYS, cadence.lapseResumeCapDays);
  progress.inRelearn = false;
  progress.relearnLeft = 0;
  progress.streak += 1;
  progress.easyStreak = (progress.easyStreak || 0) + 1;
  progress.lastEasyIntervalDays = resumeDays;
  setProgressDelay(progress, msFromDays(resumeDays), now);
}
// Returns true if the card should drop from the carry-over active set (a Hard
// miss routes it to the middle pile to resurface this session).
function applyHardLapse(progress, cadence, now) {
  const wasInRelearn = progress.inRelearn === true;
  const wasLeech = progress.leechDrill === true;
  const establishedDays = preLapseIntervalDays(progress);
  // A lapse is a NEW failure episode of previously established spacing.
  // Fresh-card retries and repeated Hard marks during the same relearn
  // episode stay in the middle deck without repeatedly penalising ease,
  // stage, or the lifetime lapse counter.
  const startsLapseEpisode = !wasInRelearn && !wasLeech && establishedDays > 0;

  progress.streak = 0;
  progress.easyStreak = 0;
  if (startsLapseEpisode) {
    progress.srsStage = Math.max(0, getSrsStage(progress) - 1);
    progress.ease = clamp(getSrsEase(progress) - 0.2, 1.3, 3.0);
    progress.lapseCount = (progress.lapseCount || 0) + 1;
    progress.preLapseIntervalDays = establishedDays;
  }

  // Leech is a property of repeated genuine lapses of an established card.
  // Even a leech still relearns IN SESSION: a failed daily drill goes through
  // middle/due-now until cleared; the 1-day cadence begins after a clean answer.
  const shouldLeech = cadence.leechEnabled && (
    wasLeech || (startsLapseEpisode && progress.lapseCount >= LEECH_LAPSE_THRESHOLD)
  );
  if (shouldLeech) {
    progress.leechDrill = true;
    progress.leechStreak = 0;
    progress.inRelearn = false;
    progress.relearnLeft = 0;
    setProgressDelay(progress, 0, now);
    return true;
  }

  if (!wasInRelearn) progress.preLapseIntervalDays = establishedDays;
  progress.inRelearn = true;
  progress.relearnLeft = SRS_HARD_RELEARN_STEPS;
  setProgressDelay(progress, 0, now); // due now — route through middle
  return true;
}
function applyUncertainLapse(progress, now) {
  if (!progress.inRelearn) progress.preLapseIntervalDays = preLapseIntervalDays(progress);
  progress.inRelearn = true;
  progress.relearnLeft = 0;
  progress.streak += 1;
  progress.easyStreak = 0;
  setProgressDelay(progress, SRS_UNCERTAIN_MIN_MS, now); // 2h confirming pass
}
function applyCorrectOutcome(progress, cadence, now, ratedOutcome) {
  if (progress.leechDrill) {
    progress.leechStreak = (progress.leechStreak || 0) + 1;
    if (progress.leechStreak < LEECH_UNPIN_STREAK) {
      progress.streak += 1;
      setProgressDelay(progress, msFromDays(LEECH_DRILL_DAYS), now);
      return;
    }
    progress.leechDrill = false;
    progress.leechStreak = 0;
    progress.lapseCount = 0;
    progress.lastEasyIntervalDays = LEECH_DRILL_DAYS;
    applyEasyGrowth(progress, cadence, now);
    return;
  }
  if (progress.inRelearn) {
    if ((progress.relearnLeft || 0) > 0) {
      progress.relearnLeft -= 1;
      progress.streak += 1;
      setProgressDelay(progress, msFromDays(SRS_RELEARN_STEP_DAYS), now);
      return;
    }
    resumeAfterLapse(progress, cadence, now);
    return;
  }
  if (ratedOutcome === 'pass') { applyUncertainLapse(progress, now); return; }
  applyEasyGrowth(progress, cadence, now);
}

function applySpacedReview(card, outcome) {
  const now = Date.now();
  const ratedOutcome = outcome === 'pass' ? 'pass' : outcome === 'easy' ? 'easy' : 'again';
  const cadence = getActiveCadence();
  const variant = getVariantCycleInfo(card);
  // Variant sets score confidence once per round (mean of the faces), so the
  // per-face rolling sample is suppressed here; addVariantFaceSample collects
  // the face's sample for the round instead.
  const progress = recordStudyOutcome(card.id, ratedOutcome, now, { skipConfidence: !!variant });

  if (variant) {
    applyVariantRoundReview(card, ratedOutcome, variant, progress, cadence, now);
    return;
  }

  if (ratedOutcome === 'again') {
    const dropFromActive = applyHardLapse(progress, cadence, now);
    if (dropFromActive && Array.isArray(runtime.spacedActiveIds)) {
      runtime.spacedActiveIds = runtime.spacedActiveIds.filter(id => id !== card.id);
    }
    getDirectionalMarksStore()[card.id] = 'unsure';
  } else {
    applyCorrectOutcome(progress, cadence, now, ratedOutcome);
    getDirectionalMarksStore()[card.id] = ratedOutcome === 'easy' ? 'known' : 'unsure';
  }

  progress.lastSpacedOutcome = ratedOutcome;
  runtime.marks = getDirectionalMarksStore();
}

// One review of a face in a variant "split card" set (a base verb + its derived
// principal-part faces sharing one progress entry). The set runs as a ROUND —
// one attempt at the whole set, bounded by a 2 h window from when its first face
// is seen — and resolves like this:
//   • Hard  → requeue the face through the middle pile (no lapse, no round end).
//             It stays pending, so it keeps coming back until it's Easy/Uncertain.
//   • Easy  → finalize the face as cleared; it parks out of "Due now" (deferred)
//             until the round resolves.
//   • Uncertain → finalize the face as uncertain; it also parks out of "Due now"
//             (deferred) until the round resolves. It does NOT keep re-surfacing
//             this sitting — the whole set resets first (see below).
// Once EVERY face is final (Easy or Uncertain): all-Easy advances the shared
// schedule (~1 day for a fresh set, growing thereafter); any Uncertain in the
// mix resets the whole set — every face back to due-now for a fresh round. The
// 2 h window elapsing with faces still pending resets it the same way (handled
// in isCardDue). Each round close records one confidence sample.
function applyVariantRoundReview(card, ratedOutcome, variant, progress, cadence, now) {
  const marks = getDirectionalMarksStore();
  // Open a fresh round on the first mark after the previous one ended — or if the
  // 2 h window of a still-open round has already elapsed (the user came back
  // late), close that one out first so this mark starts a new attempt.
  if (progress.cycleStartedAt > 0 && now >= progress.cycleStartedAt + SRS_VARIANT_HOLD_MS) {
    endVariantRound(progress, variant.siblingFaces);
  }
  if (!(progress.cycleStartedAt > 0)) {
    progress.cycleStartedAt = now;
    progress.cycleFaceSamples = {};
  }
  addVariantFaceSample(progress, variant.face, ratedOutcome);

  // The round shares one deadline: 2 h after its first face was seen.
  const roundDeadlineMs = Math.max(0, (progress.cycleStartedAt + SRS_VARIANT_HOLD_MS) - now);
  const finish = () => {
    progress.lastSpacedOutcome = ratedOutcome;
    runtime.marks = marks;
  };
  // Drop the just-marked face from the active pile so navigate(1) advances to the
  // next card rather than re-rendering this one (it advances by relying on a
  // marked card leaving active, not by incrementing the cursor). A pending face
  // (Hard) returns from "middle" after the other due cards; a final face is
  // deferred and won't return until the round resolves.
  const dropFromActive = () => {
    if (Array.isArray(runtime.spacedActiveIds)) {
      runtime.spacedActiveIds = runtime.spacedActiveIds.filter(id => id !== card.id);
    }
  };

  // Hard / miss → requeue the face (no lapse, no round end). It stays pending and
  // keeps coming back (via the middle pile) until it's marked Easy or Uncertain.
  if (ratedOutcome === 'again') {
    setProgressDelay(progress, roundDeadlineMs, now);
    dropFromActive();
    marks[card.id] = 'unsure';
    finish();
    return;
  }

  // Easy or Uncertain → finalize this face (it parks out of "Due now").
  const passed = new Set(progress.cycleFacesPassed);
  const uncertain = new Set(progress.cycleFacesUncertain || []);
  if (ratedOutcome === 'easy') {
    passed.add(variant.face);
    uncertain.delete(variant.face);
    marks[card.id] = 'known';
  } else { // 'pass' → Uncertain
    uncertain.add(variant.face);
    passed.delete(variant.face);
    marks[card.id] = 'unsure';
  }
  progress.cycleFacesPassed = [...passed];
  progress.cycleFacesUncertain = [...uncertain];
  progress.streak += 1;
  setProgressDelay(progress, roundDeadlineMs, now);
  dropFromActive();

  // Not every face is final yet → leave the round in progress.
  const allFinal = [...variant.siblingFaces].every(f => passed.has(f) || uncertain.has(f));
  if (!allFinal) {
    finish();
    return;
  }

  // Every face is final this round. Record the round's confidence, then:
  if (uncertain.size === 0) {
    // All Easy → set complete: advance the shared schedule (~1 day for a fresh
    // set, growing with confidence on later rounds).
    endVariantRound(progress, variant.siblingFaces);
    applyCorrectOutcome(progress, cadence, now, 'easy');
    marks[card.id] = 'known';
  } else {
    // Any Uncertain in the mix → reset the whole set: every face back to due-now
    // for a fresh round so the learner can re-attempt the forms they were unsure
    // of (along with the rest).
    endVariantRound(progress, variant.siblingFaces);
    setProgressDelay(progress, 0, now);
  }
  finish();
}

function getDueCount(cards = runtime.originalDeck) {
  return (cards || []).filter(isCardDue).length;
}

// Count of cards that the end-of-deck "advance 1 h" Next press would
// promote from deferred to due-now. Used by render.js to show the user
// "(N near-due)" in brackets on the spaced session-complete card so
// they know whether pressing Next will actually surface more work.
function getNearDueCount(cards = runtime.originalDeck) {
  const now = Date.now();
  const threshold = now + SRS_CYCLE_ADVANCE_MS;
  return (cards || []).filter(card => {
    const p = getWordProgress(card.id);
    return p.dueAt && p.dueAt > now && p.dueAt <= threshold;
  }).length;
}




function getMorphSpacedOutcome(card, isCorrect) {
  if (!isCorrect) return 'again';
  const progress = getWordProgress(card.id);
  return progress.lastSpacedOutcome === 'again' ? 'pass' : 'easy';
}

function answerMorphologyChoice(choiceIndex) {
  // Multiple-choice answers are only valid in quiz mode; in self-check mode
  // the choices are hidden, so grading against them (e.g. from the 1-4
  // keyboard shortcuts) would silently mark the card against an invisible
  // option.
  if (!isMorphologyMode() || runtime.morphSelfCheck) return;
  const card = runtime.deck[runtime.currentIdx];
  if (!card || runtime.morphAnswerState.answered) return;

  const reversed = reverseDisplayActive(card);
  const choices = reversed ? card.reverseChoices : card.choices;
  if (!Array.isArray(choices)) return;
  // An out-of-range index (a digit key beyond the rendered options) must be
  // ignored, not graded as a wrong answer against `undefined`.
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= choices.length) return;
  noteStudyInteraction();

  captureSpacedUndoSnapshot();

  const selected = choices[choiceIndex];
  const correctAnswer = reversed ? card.form : card.answer;
  const isCorrect = selected === correctAnswer;
  runtime.morphAnswerState = {
    answered: true,
    revealed: true,
    selfRated: true,
    selectedIndex: choiceIndex,
    isCorrect,
    skipped: false
  };

  if (runtime.spacedRepetition) {
    applySpacedReview(card, getMorphSpacedOutcome(card, isCorrect));
    runtime.morphPendingAdvance = true;
  } else {
    const mark = isCorrect ? 'known' : 'unsure';
    const reviewedAt = Date.now();
    recordStudyOutcome(card.id, isCorrect ? 'known' : 'review', reviewedAt);
    applyUnspacedSharedSchedule(card, isCorrect ? 'easy' : 'again', reviewedAt);
    getDirectionalMarksStore()[card.id] = mark;
    runtime.marks = getDirectionalMarksStore();
  }

  renderCard();
  renderProgress();
  renderReview();
  saveState();
}

function revealMorphologyAnswer() {
  if (!isMorphologyMode()) return;
  noteStudyInteraction();
  const card = runtime.deck[runtime.currentIdx];
  if (!card || runtime.morphAnswerState.revealed) return;
  runtime.morphAnswerState = {
    ...runtime.morphAnswerState,
    revealed: true
  };
  renderCard();
}

function rateMorphologySelfCheck(isCorrect) {
  if (!isMorphologyMode()) return;
  noteStudyInteraction();
  const card = runtime.deck[runtime.currentIdx];
  if (!card || !runtime.morphAnswerState.revealed || runtime.morphAnswerState.answered) return;

  captureSpacedUndoSnapshot();

  runtime.morphAnswerState = {
    answered: true,
    revealed: true,
    selfRated: true,
    selectedIndex: -1,
    isCorrect: !!isCorrect,
    skipped: false
  };

  if (runtime.spacedRepetition) {
    applySpacedReview(card, getMorphSpacedOutcome(card, isCorrect));
    runtime.morphPendingAdvance = true;
  } else {
    const mark = isCorrect ? 'known' : 'unsure';
    const reviewedAt = Date.now();
    recordStudyOutcome(card.id, isCorrect ? 'known' : 'review', reviewedAt);
    applyUnspacedSharedSchedule(card, isCorrect ? 'easy' : 'again', reviewedAt);
    getDirectionalMarksStore()[card.id] = mark;
    runtime.marks = getDirectionalMarksStore();
  }

  renderCard();
  renderProgress();
  renderReview();
  saveState();
}

function passMorphologyChoice() {
  if (!isMorphologyMode()) return;
  noteStudyInteraction();
  const card = runtime.deck[runtime.currentIdx];
  if (!card || runtime.morphAnswerState.answered) return;

  captureSpacedUndoSnapshot();

  runtime.morphAnswerState = {
    answered: true,
    revealed: true,
    selfRated: true,
    selectedIndex: -1,
    isCorrect: false,
    skipped: true
  };

  if (runtime.spacedRepetition) {
    applySpacedReview(card, 'pass');
    runtime.morphPendingAdvance = true;
  } else {
    const reviewedAt = Date.now();
    recordStudyOutcome(card.id, 'review', reviewedAt);
    applyUnspacedSharedSchedule(card, 'again', reviewedAt);
    getDirectionalMarksStore()[card.id] = 'unsure';
    runtime.marks = getDirectionalMarksStore();
  }

  renderCard();
  renderProgress();
  renderReview();
  saveState();
}



function getKnownCount() {
  return runtime.originalDeck.filter(card => runtime.marks[card.id] === 'known').length;
}

function getHighConfidenceCount() {
  return runtime.originalDeck.filter(card => {
    const pct = getConfidencePct(getWordProgress(card.id));
    return pct !== null && pct > 75;
  }).length;
}

function getRemainingCards() {
  if (runtime.spacedRepetition) {
    return runtime.deck.slice(0, runtime.activeDeckCount);
  }
  return runtime.deck.filter(card => runtime.marks[card.id] !== 'known');
}

function moveCardToBackOfActivePile(card) {
  if (!card) return false;
  const directionalMarks = getDirectionalMarksStore();

  const currentCardId = runtime.deck[runtime.currentIdx]?.id || null;
  directionalMarks[card.id] = 'unsure';
  runtime.marks = directionalMarks;

  runtime.deck = runtime.deck.filter(candidate => candidate.id !== card.id);
  const splitAt = runtime.deck.findIndex(candidate => runtime.marks[candidate.id] === 'known');
  const insertAt = splitAt === -1 ? runtime.deck.length : splitAt;
  runtime.deck.splice(insertAt, 0, card);

  runtime.activeDeckCount = runtime.originalDeck.filter(candidate => runtime.marks[candidate.id] !== 'known').length;
  if (currentCardId) {
    const restoredIdx = runtime.deck.findIndex(candidate => candidate.id === currentCardId);
    if (restoredIdx >= 0) runtime.currentIdx = restoredIdx;
  }
  runtime.unspacedPendingRecycle = false;
  return true;
}

// Unspaced flip-deck hourly upcoming-cards reshuffle. Kept on its old
// cadence — the unspaced flow has no middle deck and still benefits from
// occasional order churn during long sessions.
const PERIODIC_RESHUFFLE_MIN_MS = 60 * 60 * 1000;

function maybePeriodicReshuffle() {
  // Spaced mode handles session boundaries inside buildStudyDeck via
  // SESSION_IDLE_RESET_MS, so there's nothing for this hook to do.
  if (runtime.spacedRepetition) return;
  if (!runtime.shuffled) return;
  runtime.flipsSinceReshuffle++;
  const now = Date.now();
  const lastAt = Number(runtime.lastPeriodicReshuffleAt) || 0;
  if (!lastAt) {
    runtime.lastPeriodicReshuffleAt = now;
    return;
  }
  if (now - lastAt < PERIODIC_RESHUFFLE_MIN_MS) return;
  runtime.lastPeriodicReshuffleAt = now;
  runtime.flipsSinceReshuffle = 0;
  reshuffleUpcomingCards();
}

// Per-flip ~1/50 (2%) chance to bring one high-confidence (>75%) deferred
// card back into the active pile. Skipped when shuffle is off or in
// morphology mode. The picked card is forced due, added to spacedActiveIds
// so it lands directly in active (not middle), and the active section is
// reshuffled so the returning card mixes in randomly instead of sitting on
// the back.
function maybeReturnConfirmedDeferredCard() {
  if (!runtime.spacedRepetition || !runtime.shuffled || isMorphologyMode()) return false;
  if (CONFIRMED_CARD_RANDOM_RETURN_FLIP_ODDS <= 0) return false;
  if (Math.random() >= 1 / CONFIRMED_CARD_RANDOM_RETURN_FLIP_ODDS) return false;

  const eligible = (runtime.originalDeck || []).filter(card => {
    if (isCardDue(card)) return false;
    const pct = getConfidencePct(getWordProgress(card.id));
    return pct !== null && pct > 75;
  });
  if (!eligible.length) return false;

  const pick = eligible[Math.floor(Math.random() * eligible.length)];
  getWordProgress(pick.id).dueAt = Date.now();
  runtime.spacedActiveIds = [...(runtime.spacedActiveIds || []), pick.id];
  runtime.deck = buildStudyDeck(runtime.originalDeck, { shuffleActive: true });
  return true;
}

function reshuffleUpcomingCards() {
  const start = runtime.currentIdx + 1;
  // In spaced mode keep deferred (not-yet-due) cards in their dueAt order at
  // the tail; only reshuffle the active (due) portion ahead of runtime.currentIdx.
  const end = runtime.spacedRepetition
    ? Math.min(runtime.activeDeckCount, runtime.deck.length)
    : runtime.deck.length;
  if (start >= end) return;
  const upcoming = [];
  const pinned = [];
  for (let i = start; i < end; i++) {
    const id = runtime.deck[i].id;
    if (runtime.marks[id] === 'known' || runtime.unspacedDeferredIds.has(id)) pinned.push(runtime.deck[i]);
    else upcoming.push(runtime.deck[i]);
  }
  if (upcoming.length < 2) return;
  const tail = runtime.deck.slice(end);
  runtime.deck = [...runtime.deck.slice(0, start), ...shuffleArray(upcoming), ...pinned, ...tail];
}

function maybeReturnKnownCardToActivePile() {
  if (isQuizRetentionActive()) return false;
  if (isParsingMode()) return false;
  if (isRetentionActive()) return false;
  if (runtime.spacedRepetition || isMorphologyMode() || KNOWN_CARD_RANDOM_RETURN_FLIP_ODDS <= 0) return false;
  if (!runtime.originalDeck.length || runtime.currentIdx >= runtime.deck.length) return false;

  const currentCardId = runtime.deck[runtime.currentIdx]?.id || null;
  const knownCards = runtime.originalDeck.filter(card => card.id !== currentCardId && runtime.marks[card.id] === 'known');
  if (!knownCards.length) return false;

  const returnChance = 1 / KNOWN_CARD_RANDOM_RETURN_FLIP_ODDS;
  if (Math.random() >= returnChance) return false;

  const card = knownCards[Math.floor(Math.random() * knownCards.length)];
  return moveCardToBackOfActivePile(card);
}


// Save/restore + JSON export/import + Transfer modal live in js/state/persistence.js

function startNextCycle(mode = 'remaining', options = {}) {
  runtime.unspacedDeferredIds = new Set();
  runtime.flipsSinceReshuffle = 0;
  // A new cycle is a fresh shuffle anchor — reset the hourly timer so the
  // next periodic reshuffle counts from now.
  runtime.lastPeriodicReshuffleAt = Date.now();
  // Parsing mode re-derives its pool from the filtered focused paradigm so
  // the exclude-known-morphs filter re-runs each cycle (the generic
  // 'remaining'/'full' paths below just reshuffle originalDeck and would
  // re-admit a form that became 2/2 known mid-session). saveState below.
  if (isParsingMode()) {
    rebuildParsingCycle(options);
    runtime.unspacedPendingRecycle = false;
    saveState();
    return;
  }
  if (mode === 'full') {
    const directionalMarks = getDirectionalMarksStore();
    (runtime.originalDeck || []).forEach(card => {
      delete directionalMarks[card.id];
    });
    runtime.marks = directionalMarks;
    const fullDeck = runtime.shuffled
      ? shuffleArray([...(runtime.originalDeck || [])])
      : [...(runtime.originalDeck || [])];
    avoidHeadCollision(fullDeck, options.avoidHeadId);
    runtime.deck = fullDeck;
    runtime.currentIdx = fullDeck.length ? 0 : runtime.deck.length;
  } else {
    const remaining = runtime.shuffled
      ? shuffleArray([...getRemainingCards()])
      : [...getRemainingCards()];
    avoidHeadCollision(remaining, options.avoidHeadId);
    const known = (runtime.originalDeck || []).filter(card => runtime.marks[card.id] === 'known');
    runtime.deck = [...remaining, ...known];
    runtime.currentIdx = remaining.length ? 0 : runtime.deck.length;
  }
  resetUnspacedCycleState();
  runtime.unspacedPendingRecycle = false;
  saveState();
}

// Onclick target for the Next button. Defers to navigate(1), which detects
// the "deck fully archived" case in unspaced vocab mode and re-routes the
// press to a no-confirm reset (the button's label morphs to "↻ Reset" via
// syncLayoutVisibility so the affordance matches the behaviour).
function handleNavNext() {
  // Swallow the touch "ghost click" that lands on Next → right after "I give
  // up" collapses the step rows under the finger (see giveUpMorphologyStep).
  if (Date.now() < morphGiveUpShieldUntil) return;
  navigate(1);
}

function resetStudyState() {
  runtime.marks = getDirectionalMarksStore();
  runtime.currentIdx = 0;
  runtime.activeDeckCount = runtime.spacedRepetition ? getDueCount(runtime.originalDeck) : runtime.originalDeck.filter(card => runtime.marks[card.id] !== 'known').length;
  // Fresh deck = fresh piles. The previous deck's active ids must not leak
  // into the next build: selections can share card ids (e.g. adding a
  // chapter keeps the old chapter's ids), and a stale carry-over would split
  // the brand-new deck into a bogus active/middle partition.
  runtime.spacedActiveIds = [];
  resetUnspacedCycleState();
  runtime.unspacedPendingRecycle = false;
  runtime.isFlipped = false;
}

// Study Selector builders + toggle/deselect/load flow live in js/ui/selectors.js
// Reader UI (drills + verses) lives in js/ui/reader.js; configured at module-top above.
// ═══════════════════════════════════════════════════════
//  RENDER
// ═══════════════════════════════════════════════════════
// renderCard and flipCard live in js/ui/render.js

// ═══════════════════════════════════════════════════════
//  NAVIGATE + MARK
// ═══════════════════════════════════════════════════════
// Navigation, marking, mode/profile setters, toggles and resets live in js/ui/navigation.js
// ═══════════════════════════════════════════════════════
//  PROGRESS + REVIEW
// ═══════════════════════════════════════════════════════
// Progress bar, Review panel, returnSeenCardToDeck live in js/ui/progress.js

// Modal/overlay control (disclaimer, what's new, study selector, shortcuts,
// analytics open/close, startStudying) lives in js/ui/modals.js


// Touch-safe tap bridge for iOS/pointer quirks lives in js/ui/touchTapBridge.js

// Pure SVG/HTML chart builders and series helpers now live in js/ui/charts.js

// Analytics overlay (renderAnalyticsOverlay + all its compute/build helpers,
// plus the celebrate-on-level-up plumbing) lives in js/ui/analytics.js

installKeyboardShortcuts({
  isAnalyticsModalOpen, closeAnalyticsOverlay,
  isStudySelectorOpen, closeStudySelector,
  isShortcutsModalOpen, closeShortcutsModal,
  isWhatsNewV1_1ModalOpen, closeWhatsNewV1_1Modal,
  isToggleInfoModalOpen, closeToggleInfoModal,
  isContactAuthorModalOpen, closeContactAuthorModal,
  isInstallInstructionsOpen, closeInstallInstructions,
  isDisclaimerModalOpen, isTransferModalOpen, closeTransferModal,
  isReviewDeckMode,
  getSelectedKeys: () => runtime.selectedKeys,
  isMorphologyMode,
  isMorphSelfCheck: () => !!runtime.morphSelfCheck,
  navigate, answerMorphologyChoice, revealMorphologyAnswer, rateMorphologySelfCheck,
  passMorphologyChoice, flipCard, markCard,
  restoreSpacedUndo,
  getMorphAnswerState: () => runtime.morphAnswerState,
  getSpacedUndoSnapshot: () => runtime.spacedUndoSnapshot
});

// ═══════════════════════════════════════════════════════
//  GLOBAL EXPORTS — needed for HTML onclick handlers
//  Export these BEFORE startup runs, so one later init error does not
//  leave the page rendered-but-unclickable.
// ═══════════════════════════════════════════════════════
const GLOBAL_CLICK_HANDLERS = {
  toggleQuizRetention,
  toggleRetentionMode, nextRetentionBatch, pickNewRetentionBatch, shuffleRetentionCards,
  toggleParsingSrsMode, setParsingBatchSize, refreshParsingDueForms,
  toggleParsingFlipMode, parsingFlipMark, restartParsingFlip, toggleParsingRetentionMode, pickParsingRetentionBatch, toggleParsingFlipCredit,
  flipCard, navigate, markCard, handleNavNext, answerMorphologyChoice,
  revealMorphologyAnswer, rateMorphologySelfCheck, passMorphologyChoice,
  answerMorphologyStep, skipMorphologyStep, giveUpMorphologyStep, undoMorphologyStep, answerParsingReverseChoice,
  returnSeenCardToDeck, clearParsingMorph,
  closeAnalyticsOverlay, closeTransferModal, exportProgressJson,
  closeShortcutsModal, closeStudySelector,
  deselectAllChapters, deselectAllSupplementals, deselectAllAdvanced, deselectAllBooks, deselectAll,
  handleConsentAction, handleTransferPrimaryAction, handleTransferSecondaryAction,
  openShortcutsModal, openStudySelector,
  openAnalyticsOverlay, resetAllStats, resetCurrentDeck,
  closeResetSpacedModal, confirmResetSpacedTimingOnly, confirmResetSpacedProgress,
  confirmResetSpacedSmooth,
  closeResetUnspacedModal, confirmResetUnspacedMarks,
  openResetStatsModal, closeResetStatsModal,
  confirmResetStatsKeepSettings, confirmResetToStart,
  setReviewSortMode,
  reshuffleEligible,
  fastForwardOneDay, fastForwardOneWeek,
  restoreSpacedUndo, setAppProfile, setStudyMode, setThemeMode, setFontFamily, setTextSize,
  showDisclaimerModal, startStudying, toggleDirection, toggleMorphSelfCheck,
  toggleMorphStepByStep, setMorphFocusedParadigm, setParsingChapter, goToStemDrillFromParsing,
  toggleHardVocabReview, toggleStemNotes, toggleIrregularCards, toggleIrregularTense, toggleShuffle, toggleSpacedRepetition, toggleSpacingCadence, toggleSplitSelection, toggleAspectStep, toggleDimStep, toggleOptionalForms, toggleOptionalFormFilter, toggleDimValueFilter, toggleExcludeKnownMorphs, toggleParsingShuffleAll, toggleParsingCustomReview, toggleParsingCustomParadigm, setAllParsingCustomParadigms, toggleParsingReverse, toggleParsingLookup, pickLookupDimension, editLookupDimension, resetLookup, toggleAccentLookalikes, resetKnownMorphs, closeResetKnownModal, confirmResetKnownFocused, confirmResetKnownAll, clearParsingStats, toggleUnspacedDailyReset, triggerImportProgress,
  openReaderTab, selectReaderDrillChoice, advanceReaderDrill,
  closeWhatsNewV1_1Modal, closeToggleInfoModal, onDueHistogramToggle,
  openContactAuthorModal, closeContactAuthorModal, openExternalLink,
  applyAppUpdate, dismissAppUpdate,
  triggerInstall, closeInstallInstructions, dontShowInstallAgain
};
if (typeof globalThis !== 'undefined') Object.assign(globalThis, GLOBAL_CLICK_HANDLERS);
if (typeof window !== 'undefined' && window !== globalThis) Object.assign(window, GLOBAL_CLICK_HANDLERS);
installToggleInfoButtons(); // add (i) info buttons to Advanced-settings toggles

initializeThemeMode();
initializeFontFamily();
initializeTextSize();
// Initial build with default state (needed so restoreState can find DOM elements)
buildSessions();
buildChapterSelector();
buildSupplementalSelector();
buildAdvancedSelector();
buildBookVocabSelector();
if (!restoreState()) {
  syncToggleButtons(); // reflect default controls on load
}
// Rebuild after restore: runtime.appProfile may have changed, affecting grammar summary text
buildSessions();
buildChapterSelector();
buildSupplementalSelector();
buildAdvancedSelector();
buildBookVocabSelector();
// PWA install nudge: capture the native prompt + sync the user-guide button.
// The banner itself is NOT scheduled here — it's scheduled only when a NEW user
// accepts the consent gate (configureModals.onDisclaimerAccepted below), so
// existing/returning users never see it.
initPwaInstall();
initializeConsentGate();
if (isReaderMode()) renderReaderModule();

window.addEventListener('greekSupplementalDataChanged', () => {
  buildSessions();
  buildChapterSelector();
  buildSupplementalSelector();
  buildAdvancedSelector();
  buildBookVocabSelector();
  if (runtime.selectedKeys.length && runtime.selectedKeys.some(key => window.SETS?.[key]?.type === 'other')) {
    const keysToLoad = runtime.currentSession ? expandSessionSets(runtime.currentSession) : runtime.selectedKeys;
    loadDeckFromKeys(keysToLoad, runtime.currentSession ? runtime.currentSession.id : null);
  }
});

const cardArea = document.getElementById('cardArea');
if (cardArea) {
  cardArea.addEventListener('click', (event) => {
    const target = event.target;
    if (!target || !(target instanceof Element)) return;
    // Completion and redirect actions own their click. Only bare empty-state
    // content opens the selector; a nested button may already have rebuilt
    // the deck by the time this delegated listener receives the event.
    if (target.closest('button, a, input, select, [role="button"]')) return;
    if (target.closest('.empty-state')) openStudySelector();
  });
}

startUsageTracking();
syncLayoutVisibility();
renderProgress();
installTouchSafeTapBridge();
installClickShield();

// Prevent mobile double-tap zoom on interactive controls
function preventDoubleTapZoom(el) {
  let lastTouchEnd = 0;
  el.addEventListener('touchend', function (event) {
    const now = (new Date()).getTime();
    if (now - lastTouchEnd <= 300) event.preventDefault();
    lastTouchEnd = now;
  }, false);
}

['shuffleToggle','directionToggle','spacedToggle','splitSelectionToggle','selfCheckToggle','aspectStepToggle','tenseStepToggle','voiceStepToggle','moodStepToggle','personStepToggle','numberStepToggle','caseStepToggle','genderStepToggle','optionalFormsToggle','optionalFilter_imperative_Toggle','optionalFilter_subjunctive_Toggle','optionalFilter_infinitive_Toggle','optionalFilter_participle_Toggle','optionalFilter_thirdPerson_Toggle','optionalFilter_futureTense_Toggle','optionalFilter_perfectTense_Toggle','unspacedDailyResetToggle','modeVocabBtn','modeMorphBtn','modeReaderBtn','modeShortcutVocabBtn','modeShortcutMorphBtn','modeShortcutReaderBtn','themeSystemBtn','themeDarkBtn','themeLightBtn'].forEach(id => {
  const el = document.getElementById(id);
  if (el) preventDoubleTapZoom(el);
});

let __pendingSwUpdate = null;
// Set true only when the user taps "Refresh". The SW no longer skipWaiting()s on
// install, so it WAITS rather than auto-activating; main.js's controllerchange
// listener reloads only when this flag is set, so the page never auto-reloads at
// launch — that programmatic reload froze iOS standalone PWAs (page renders, taps
// dead until force-quit). A waiting update otherwise lands silently on the next
// cold start.
let __refreshAccepted = false;

// Surfaces "update available" as a BLOCKING modal (was a passive corner banner —
// too easy to miss, which stranded users on a stale cached version). The waiting
// worker won't apply on its own this session, so there's no auto-reload to race;
// show it right away, the same way the reset modals open.
function showAppUpdatePrompt(worker) {
  __pendingSwUpdate = worker;
  const overlay = document.getElementById('refreshAvailableOverlay');
  if (!overlay) return;
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}

// "Refresh" button. The new SW installed but is WAITING (install no longer
// skipWaiting()s). Accepting the update posts SKIP_WAITING so it activates, which
// fires controllerchange → reload — now inside the user's tap gesture, which iOS
// handles reliably. A 1.5 s fallback reload covers the case where controllerchange
// never lands, so the tap is never a no-op.
function applyAppUpdate() {
  __refreshAccepted = true;
  if (__pendingSwUpdate) {
    try {
      __pendingSwUpdate.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(() => { window.location.reload(); }, 1500);
    } catch (_) {
      window.location.reload();
    }
  } else {
    window.location.reload();
  }
}

function dismissAppUpdate() {
  const overlay = document.getElementById('refreshAvailableOverlay');
  if (!overlay) return;
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
  const anyOtherOpen = document.querySelector('.consent-overlay.show');
  if (!anyOtherOpen) document.body.classList.remove('modal-open');
}

if ('serviceWorker' in navigator) {
  let __swReloading = false;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(reg => {
        try { reg.update(); } catch (_) {}
        // Also re-check whenever the tab regains focus, so a PWA reopened
        // a day later picks up a deploy without needing a hard reload.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          try { reg.update(); } catch (_) {}
          // A worker can already be waiting from before this resume — the
          // initial waiting-check runs only once at registration, so reopening a
          // backgrounded PWA would otherwise sit silently on the old version.
          // Re-surface the update banner here.
          if (reg.waiting && navigator.serviceWorker.controller) {
            showAppUpdatePrompt(reg.waiting);
          }
        });

        // A new SW already finished installing before we got here.
        if (reg.waiting && navigator.serviceWorker.controller) {
          showAppUpdatePrompt(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              showAppUpdatePrompt(installing);
            }
          });
        });
      })
      .catch(() => {});

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Reload ONLY for a user-accepted update (they tapped "Refresh", which
      // sets __refreshAccepted and posts SKIP_WAITING). Never automatically: a
      // controllerchange at launch — first install, or a waiting worker that
      // activates on cold start — must not reload, since that programmatic
      // reload hangs iOS standalone PWAs.
      if (!__refreshAccepted || __swReloading) return;
      __swReloading = true;
      window.location.reload();
    });
  });
}
