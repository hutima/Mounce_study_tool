// Lossless JSON backup encoding. Repeated field names and card IDs are stored
// once; runtime/localStorage state stays readable and retains its existing shape.
export function encodeBackupState(state) {
  const snapshot = JSON.parse(JSON.stringify(state));
  const counts = new Map();
  const count = text => counts.set(text, (counts.get(text) || 0) + 1);
  function visit(value) {
    if (typeof value === 'string') count(value);
    else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) { count(key); visit(item); }
    }
  }
  visit(snapshot);
  // Include an entry only when its repeated references save space even after
  // paying for its dictionary entry. Short/unique strings stay readable.
  const strings = [...counts].filter(([text, n]) => {
    const size = JSON.stringify(text).length;
    return n > 1 && size > 7 && (n - 1) * size > n * 6 + 1;
  }).map(([text]) => text);
  const indexes = new Map(strings.map((text, index) => [text, index]));
  function encodeString(text) {
    if (indexes.has(text)) return '~' + indexes.get(text).toString(36);
    return text.startsWith('~') ? '~' + text : text;
  }
  function encode(value) {
    if (typeof value === 'string') return encodeString(value);
    if (Array.isArray(value)) return value.map(encode);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [encodeString(key), encode(item)]));
    }
    return value;
  }
  return { encoding: 'string-table-v1', strings, data: encode(snapshot) };
}

export function decodeBackupState(state) {
  // Unwrapped v1/v2 saves are intentionally accepted unchanged.
  if (!state || typeof state !== 'object' || !Object.hasOwn(state, 'encoding')) return state;
  if (state.encoding !== 'string-table-v1' || !Array.isArray(state.strings)
      || !state.strings.every(text => typeof text === 'string')
      || !state.data || typeof state.data !== 'object' || Array.isArray(state.data)) {
    throw new Error('Unsupported or invalid backup encoding.');
  }
  const strings = state.strings;
  function decodeString(text) {
    if (!text.startsWith('~')) return text;
    if (text.startsWith('~~')) return text.slice(1);
    const token = text.slice(1);
    const index = parseInt(token, 36);
    if (!/^[0-9a-z]+$/.test(token) || !Number.isSafeInteger(index)
        || index.toString(36) !== token || index >= strings.length) {
      throw new Error('Invalid backup string reference.');
    }
    return strings[index];
  }
  function decode(value) {
    if (typeof value === 'string') return decodeString(value);
    if (Array.isArray(value)) return value.map(decode);
    if (value && typeof value === 'object') {
      const entries = Object.entries(value).map(([key, item]) => [decodeString(key), decode(item)]);
      if (new Set(entries.map(([key]) => key)).size !== entries.length) throw new Error('Duplicate backup key.');
      // fromEntries preserves a literal __proto__ key without changing a prototype.
      return Object.fromEntries(entries);
    }
    return value;
  }
  return decode(state.data);
}
