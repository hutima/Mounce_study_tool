# Progress backup format, version 3

Version 3 removes repeated JSON strings without discarding study information.
The outer object contains `format`, `version: 3`, `app`, `exportedAt`, and
`appState`. Greek apps also include `disclaimerAccepted`. The summary is derived
from decoded state on import rather than storing a second copy of those counts.

`appState` is `{ encoding: "string-table-v1", strings: [...], data: {...} }`.
Repeated property names and card IDs appear once in `strings`. A string `~n`
in `data` (including object keys) references index `n` in base 36. Literal
strings starting with `~` are escaped with another `~`. Unique/short strings
remain inline. Use `decodeBackupState` to inspect the original JSON state.
The codec copies the JSON snapshot and never mutates live progress. JSON files
are compact rather than indented. Invalid references, duplicate decoded keys,
foreign app identities, and unsupported future versions fail before replacement.

The runtime and localStorage formats remain unchanged: only portable backup
serialization changes. Existing local progress does not need an invasive migration.
Older backup imports remain supported. New backups require the updated app.

Do not remove similar-looking progress fields: the two translation directions,
marks versus lifetime review counts, streak versus easy streak, scheduling versus
lapse/relearn state, parsing attempts versus per-form recent results, and daily
versus session time have distinct uses. In particular, a principal-part face
and its root can share progress while retaining separate deck/retention IDs.

## Verification

Codec tests cover exact round trips, Unicode, token escaping, reserved keys,
separate directions, retention state, lapse/cycle state, history and cursor data.
Transfer tests cover legacy imports, version 3 exports/imports, cancellation,
and rejection before replacement. Service workers precache the new modules.

App identity: `mounce`.

Legacy plain saves and wrapped version 1/2 backups are accepted. New exports
retain the app-specific format identifier. Import summaries are recomputed.

Open-session snapshots are appended to an export-only history copy, preventing
repeated exports from adding duplicate sessions to live history.
