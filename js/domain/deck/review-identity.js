// Queue identities include direction; saved progress keeps its existing word IDs.
// Prefixes leave virtual-form suffixes intact for shared-face scheduling.
import { cardIsReversed as legacyReversed, mixedDirectionStore as legacyStore } from './direction.js';

export function reviewIdentity(id) {
  const match = typeof id === 'string' && id.match(/^@(g2e|e2g):(.*)$/s);
  return match ? { id: match[2], direction: match[1] } : { id, direction: null };
}

export function reviewCards(cards, mode, studyMode = 'vocab') {
  if (mode !== 'random' || studyMode === 'parsing') return cards;
  return cards.flatMap(card => {
    const directions = card.stemFlip || (studyMode === 'morph' && card.reversible !== true) ? ['g2e'] : ['g2e', 'e2g'];
    return directions.map(direction => ({ ...card, id: `@${direction}:${card.id}`, reviewDirection: direction }));
  });
}

export function cardIsReversed(runtime, id, groupId, random) {
  const identity = reviewIdentity(id);
  return identity.direction ? identity.direction === 'e2g' : legacyReversed(runtime, id, groupId, random);
}

const views = new WeakMap();
export function mixedDirectionStore(runtime, buckets, groupId) {
  if (views.has(buckets)) return views.get(buckets);
  const legacy = legacyStore(runtime, buckets, groupId);
  const entry = id => {
    const identity = reviewIdentity(id);
    if (!identity.direction) return [legacy, id];
    const key = runtime.studyMode === 'morph' ? (identity.direction === 'e2g' ? 'morph_e2g' : 'morph') : identity.direction;
    return [buckets[key] ||= {}, identity.id];
  };
  const read = id => { const [bucket, key] = entry(id); return bucket[key]; };
  const has = id => { const [bucket, key] = entry(id); return Object.hasOwn(bucket, key); };
  const keys = () => {
    if (!(runtime.originalDeck || []).some(card => reviewIdentity(card.id).direction)) return Object.keys(legacy);
    const pair = runtime.studyMode === 'morph' ? ['morph', 'morph_e2g'] : ['g2e', 'e2g'];
    return pair.flatMap((key, index) => Object.keys(buckets[key] || {}).map(id => `@${index ? 'e2g' : 'g2e'}:${id}`));
  };
  const view = new Proxy(Object.create(null), {
    get: (_, id) => typeof id === 'string' && id !== 'toJSON' ? read(id) : undefined,
    set: (_, id, value) => { const [bucket, key] = entry(id); bucket[key] = value; return true; },
    deleteProperty: (_, id) => { const [bucket, key] = entry(id); delete bucket[key]; return true; },
    ownKeys: keys,
    has: (_, id) => typeof id === 'string' && has(id),
    getOwnPropertyDescriptor: (_, id) => typeof id === 'string' && has(id)
      ? { configurable: true, enumerable: true, writable: true, value: read(id) } : undefined
  });
  views.set(buckets, view);
  return view;
}
