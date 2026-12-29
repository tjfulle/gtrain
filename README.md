# gtrain

Baseball training cards for a phone, with an admin site for the coach. Static files on GitHub Pages: no build step and no server.

- Athlete app: https://tjfulle.github.io/gtrain/
- Admin: https://tjfulle.github.io/gtrain/admin/

This repo is public and holds only code and the starting deck. The training data lives in a private repo as `db.json`. The admin page is public too, but it shows nothing until a device is connected with a token.

## Connect a device

1. Create a fine-grained GitHub token for the private data repo only, with Contents set to read and write.
2. In the app (Cards, Settings and backup) or admin (Settings), paste it under Database.

Each browser is connected once. On iPhone a home screen app keeps its own storage, so connect it from there, not from Safari. A connected device can read and change everything in the database.

## Data

`db.json` has one line per entry, and every sync is a commit, so any past state can be recovered.

| Key | Holds |
| --- | --- |
| `s-` | a finished session |
| `x-` | an exercise added or edited |
| `m-` | a movement added or hidden |
| `n-` | a coaching note |
| `season` | off-season or in-season |

Each device works from its own copy and syncs when it has signal. Two devices can change different entries at the same time. If both change the same entry, the last to sync wins.

Exercises are hidden, not deleted, and keep their id when renamed, so history stays attached.

## Change the deck

Add or hide exercises and movements in admin. The athlete can also add an exercise from the dropdown while training.

`cards.js` holds the starting deck, weekly goals, card order and `CARDS_PER_DAY`. A movement's history is filed under its `id`, which defaults to its name. To rename one there, add its old id: `{n:'Bench', id:'chest-press', ...}`.

Code changes show up the second time the app is opened. Database changes show up as soon as it syncs.

## How it suggests a card

It picks the card whose next session is due earliest in the week, `(done + 1) / goal`. Ties go to the card done longest ago, and no card is suggested twice in a day. Within a card it suggests the version (A, B and so on) done longest ago. Any version can be chosen on the card. The week starts Monday.

## Warm-up sets

Sets marked as warm-ups are saved with `warm: true`. They are left out of charts, bests and the add-weight rule, which needs every working set on the card at the top of its range.

## Time

The clock runs from Start workout to Finish workout, phone locked or not. Only Pause, or starting another workout, stops it. If a card is marked "Already did it", or it ran over two hours, the app asks how long it took. Times can be corrected in the admin log.

Cards with `list:1` in `cards.js` (warmup and throwing) are one screen to read, with the clock and no per-drill logging.

## Files

| File | Does |
| --- | --- |
| `cards.js` | the starting deck |
| `db.js` | storage, sync scheduling and every question asked of the log |
| `sync.js` | reads and writes `db.json` through the GitHub API |
| `ui.js` | dialogs, charts and settings shared by both sites |
| `app.js`, `admin.js` | the two sites |
| `sw.js` | offline copy of the files |

Run it locally with `python3 -m http.server`.
