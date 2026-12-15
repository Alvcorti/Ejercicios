# Audit 2 · Quality of the built plan (sessions)

- `real_snapshot.py`: the library as it was on 15 Dec 2026 (visible columns only), for the audited cases.
- `fixtures.py`: small fixed library for edge cases (range 4-12, 6-player rondo).

Serve the site as in `tests/audit-1/README.md`, then run `python3 tests/audit-2/verify.py`.
The task 1 tests (`tests/audit-1/`) still pass on this branch; they now pick how the players are organised before printing.
