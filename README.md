# portfolio-builder

Portfolio Builder phone app (code only). An installable web app for planning portfolio work, tracking pieces and feedback, logging focus time and checking progress for Emily Carr and Capilano applications.

No entries or photos are stored here. This repository holds only the app's code.

## Install on Android

Open the app's link in Chrome, tap the ⋮ menu, then **Add to home screen** or **Install app**.

## Checks

Run `node tests/check.mjs` before each publish.

## Slices

1. Shell and install (0.1.0)
2. Plan and Today, kept on the phone (0.2.0)
3. Focus timer, session log and weekly goals (0.6.0)
4. Pieces with photos and the ready-to-submit checklist (0.6.0)
5. Feedback summary, reviews and notes (0.6.0)
6. Schools, backup and restore (0.6.0)
7. Portfolio Day feedback loaded (0.7.0); project slice worksheets in Plan (0.8.0)
8. Art teacher's rubric as the guide inside every piece; the class project is Piece 1 (0.12.0)

Entries are kept on the phone (localStorage), photos in IndexedDB. Live sharing with parents comes later.
