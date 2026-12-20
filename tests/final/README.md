# Final check of the whole site (20 Dec 2026)

The "Comprobación final del conjunto" of the 18 Dec audit (Prompts_Claude_v3.md), run after blocks 1–6.
Sheet: the four tabs as read on 20 Dec in the afternoon (`sheet/`), served locally; fictitious team and notes;
nothing is written to the sheet. Results of each run are in `out/*.txt` (`out/published/*.txt` = the published site).

## What is checked

- `check_flow.py`: from a Pre-Game card to the printed session created in Post-Game (Add to next session, 12 players,
  Build-up, 3 exercises, organisation chosen, Print and A4 PDF). After going back to the match and reloading: the original
  notes, ratings, focus and priority. The session for the pitch carries none of the private notes on screen, in the print
  sheet, in the PDF (A4 and Letter), in storage or in the address.
- `check_generator.py [runs]`: Build my session against the library filters: 5 age groups × 11 objectives × 4–24
  players = 1,155 combinations, 3 exercises, no block fixed, each built 3 times (the choice is random). Compatibility with
  the library's own filtered list, no repeats, never forced to 3 when fewer match, partial-coverage warning, the reasons
  and counts when nothing matches, warm-up to game order, Swap, organisation, time and PDF counts. Then the same 1,155
  with a block fixed from Post-Game (3v2 Build Up): in the plan exactly when it fits, counted only if it shares the
  objective, labelled "not <objective>" otherwise. Table of matches per combination: `out/generator_combinations.json`
  (none 242, 1–2 283, 3 or more 630).
- `check_views.py`: Home, library (list and an open exercise), week (sheet today and a fictitious session), generator,
  generator with a fixed block, guide, model, system, curriculum, Pre-Game and Post-Game at 1440, 768 and 390 px:
  no sideways scroll, images load, no text out of its box, touch targets, nothing mouse-only; keyboard (every control
  reached with Tab, visible focus, menu, exercise dialog, build and print, Pre-Game → Post-Game → session); A4 print
  (content, no buttons, no exercise split, the paper chosen in the dialog); every link on these views.
- `check_data.py`: the library as the site reads it (IDs, diagrams and their small copies, players, age, duration,
  objectives, categories, descriptions, video column), every Post-Game drill reference, coverage of the 78 behaviours,
  age of each drill offered, and the site's own content check page.

## Results

| | Published (fbd0db8) | Branch final-check |
|---|---|---|
| Flow | 24 of 26 (A4 can't be chosen) | 26 of 26 |
| Generator, 1,155 × 3 + 1,155 with a fixed block | 31 of 32 (Ctrl/Cmd+P message) | 32 of 32 |
| Views, keyboard, A4, links | 304 of 334 (menu focus 24, A4 6) | 334 of 334 |
| Data | 14 of 15 | 14 of 15 (4v4+4 Overloads video cell, in the sheet) |

Earlier checks on the branch: audit-1 to audit-8, fix-clear, fix-sessions, fix-pinned, block4, block5 (and its tool),
block6 and drills-13 pass in full (634 checks). drills-20 (`check20.py`, needs a `rows.json` of the 20 rows built from
today's sheet) passes 27 of 30; the 3 left expect 54 + 20 exercises, the count of 18 Dec (87 today).

## Found and fixed on the branch (not published)

1. Menu: with the menu open, Tab went past its last link to the page behind the shade (every page).
   index.html, Enter on the menu button, Tab ×7: Home → … → Learning Path → (browser) → "Firebirds SC" → "Open menu".
   menu.js now makes the page behind inert while the menu is open; only what it made inert is released.
2. Build my session: Ctrl/Cmd+P before choosing how all players take part printed "Build a session first, then print it."
   sessions.html#build, U11-U12, 24 players, Build-up, 3 exercises, Build my session, Ctrl/Cmd+P (no organisation chosen).
   It now prints "Before printing, choose how all 24 players take part in exercise 1, 2, 3." like the note on screen.
3. Print: sessions.css and match-observation.css asked for Letter (@page size), so choosing A4 in Chrome's dialog still
   gave Letter (612 × 792 pt). Without it the printer's paper is used (Letter by default in the US, A4 elsewhere); the
   layout fits both. Separate commit, to decide.

## Seen, no change

- Sheet: "4v4+4 Overloads", Vídeo (link) holds the title "Session 10 Support and off-the-ball movements - FIFA Training
  Centre" instead of a link, so no video or page is offered. Candidate link (to confirm):
  https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/sessions/support-and-off-the-ball-movements.php
  (it would show as "Related page", not as a video).
- System of Play: the rows of the roles list answer the mouse only; the same choice is on the pitch players, which take
  Tab and Enter and show a yellow ring.
- Methodology pages and Home have no print layout: they print as on screen, closed sections included as closed.
- Sesiones: with the example hidden, no age group has a published weekly session today.

Revert: `git revert <commit>` for each of the three fixes; this folder is tests only.
