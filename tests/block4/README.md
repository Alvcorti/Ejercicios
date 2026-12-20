# Block 4 (P1) · Behaviours without a drill, and what "Simpler" means

State on 20 Dec 2026 (drills, cards and library tabs identical to the audited copy of 18 Dec), computed by the page
itself (`coverage.py`): 78 behaviours, 74 with at least one visible drill, 60 with both levels, 14 with one, 4 with
none (A–D below, all Watch 1, every reference hidden). First Simpler option vs first Game-like: 11 need more players,
5 the same, 44 fewer.

Sports-direction proposal (not written to the sheet): `proposed_rows.json`, one Game-like option per behaviour —
A u11-12 Reorganize behind the ball and B u13-19 Reorganize → 6v6 Small Sided; C u11-12 Concede space / compact and
D u13-19 Concede space → High Press Small-Sided Game; rule and ask as in the audit prompts. With them: 78 of 78.
`Propuesta_bloque4.md` and `Preview_bloque4_PostGame.png` are what direction validates.

Code (match-observation.js `whyFor`): Inconsistent + a Simpler option no longer promises "fewer players"; it says
"You rated this Inconsistent. Focus on one cue from the match. Repeat the situation, then check whether the players
recognise the cue without a reminder." Consistent and Not enough opportunities texts unchanged.

Run with the local server on 8765 (tests/audit-8/serve.py):
- `python3 coverage.py drills_20dec.json [proposed_rows.json]` — the counts, today or with the proposal.
- `python3 check_block4.py main` — the published text (2 fails: the "fewer players" promise).
- `python3 check_block4.py` — 112 checks: today's A–D (honest message, own priority saved) for both 11v11 age groups
  and the three ratings; the local preview of A–D (drill, Game-like, rule, question, library link, reason for each
  rating, Add to next session); the new text on all 60 behaviours with both levels; Pre-Game unchanged.
- `python3 preview_shots.py` — the preview image.

Revert: `git revert <commit>` (match-observation.js, the ?v= number in match-observation.html and this folder).
