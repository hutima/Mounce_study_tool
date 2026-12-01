// Random direction is chosen once per word (including its virtual forms).
// Keeping it stable makes flips, redraws, saved sessions, and Undo deterministic.
export function cardIsReversed(runtime, id, groupId = value => value, random = Math.random) {
  if (runtime.directionMode !== 'random') return !!runtime.directionToGreek;
  runtime.randomDirections ||= {};
  const key = JSON.stringify([runtime.studyMode || 'vocab', groupId(id)]);
  if (typeof runtime.randomDirections[key] !== 'boolean') runtime.randomDirections[key] = random() < .5;
  return runtime.randomDirections[key];
}

export function sanitizeRandomDirections(value) {
  return Object.fromEntries(Object.entries(value && typeof value === 'object' && !Array.isArray(value) ? value : {})
    .filter(([key, reversed]) => key.length < 1000 && typeof reversed === 'boolean').slice(-20000));
}

const views = new WeakMap();
// Route each word's marks/progress into its actual forward or reverse store.
// The adapter is never saved: the underlying directional stores remain canonical.
export function mixedDirectionStore(runtime, buckets, groupId = value => value) {
  if (views.has(buckets)) return views.get(buckets);
  const bucketFor = id => {
    const reversed = cardIsReversed(runtime, id, groupId);
    const key = runtime.studyMode === 'morph' ? (reversed ? 'morph_e2g' : 'morph') : (reversed ? 'e2g' : 'g2e');
    return buckets[key] ||= {};
  };
  const keys = () => {
    const pair = runtime.studyMode === 'morph' ? ['morph', 'morph_e2g'] : ['g2e', 'e2g'];
    return [...new Set(pair.flatMap(key => Object.keys(buckets[key] || {})))]
      .filter(id => Object.hasOwn(bucketFor(id), id));
  };
  const view = new Proxy(Object.create(null), {
    get: (_, id) => typeof id === 'string' && id !== 'toJSON' ? bucketFor(id)[id] : undefined,
    set: (_, id, value) => { bucketFor(id)[id] = value; return true; },
    deleteProperty: (_, id) => { delete bucketFor(id)[id]; return true; },
    ownKeys: keys,
    has: (_, id) => typeof id === 'string' && Object.hasOwn(bucketFor(id), id),
    getOwnPropertyDescriptor: (_, id) => typeof id === 'string' && Object.hasOwn(bucketFor(id), id)
      ? { configurable: true, enumerable: true, writable: true, value: bucketFor(id)[id] } : undefined
  });
  views.set(buckets, view);
  return view;
}
