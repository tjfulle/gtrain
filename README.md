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
| `v-` | a recorded message: who, when it plays, and its file in `audio/` |
| `a-` | how the arm feels, asked outside a workout |

Each device works from its own copy and syncs when it has signal. Two devices can change different entries at the same time. If both change the same entry, the last to sync wins.

Exercises are hidden, not deleted, and keep their id when renamed, so history stays attached.

## Change the deck

Add or hide exercises and movements in admin. The athlete can also add an exercise from the dropdown while training.

`cards.js` holds the starting deck, weekly goals and card order. A movement's history is filed under its `id`, which defaults to its name. To rename one there, add its old id: `{n:'Bench', id:'chest-press', ...}`.

Code changes show up the second time the app is opened. Database changes show up as soon as it syncs.

## What it suggests

Each day is one main workout, then short throwing and hitting.

- **Main workouts** (speed, strength, catching, infield): the one whose next session is due earliest in the week, `(done + 1) / goal`. Ties go to the one done longest ago.
- **Throwing and hitting** are daily cards: 5-7 days a week, counted in days. The short version is the default. A full hitting session is suggested up to twice a week with a day between.
- Within a card, it suggests the version done longest ago. Anything can be chosen by hand.

The week starts Monday.

## Arm rules

These are defaults, not medical advice. They live at the top of "Looking after the arm" in `db.js`. Versions marked `hard` involve game-speed throwing. One is suggested only when:

- he threw at least 4 days in each of the last two weeks (weeks before the first full logged week count, since he was already throwing 4-6 days),
- there is a day since the last hard one, and fewer than 2 this week,
- his arm wasn't tired or sore in the last three days.

After throwing, catching or infield the app asks how the arm feels. It asks once more in the two days after a hard session, on the home screen or before the next throwing workout starts. Pain turns those cards off until he says it feels good.

## Warm-up sets

Sets marked as warm-ups are saved with `warm: true`. They are left out of charts, bests and the add-weight rule, which needs every working set on the card at the top of its range.

## Time

The clock runs from Start workout to Finish workout, phone locked or not. Only Pause, or starting another workout, stops it. If a workout wasn't timed, or it ran over two hours, the app asks how long it took. Times can be corrected in the admin log.

## Voices

Admin has a Voices page for recording short messages from family and coaches. The audio goes to the private data repo, never this one. A phone downloads each message once and keeps it for offline use. One plays when a workout finishes, and before the first workout of the day, always the one heard longest ago. None plays if he just reported arm pain.

## Files

| File | Does |
| --- | --- |
| `cards.js` | the starting deck |
| `db.js` | storage, sync scheduling and every question asked of the log |
| `art.js`, `body.js` | icons, pictures and the muscle map |
| `voices.js` | recording, storing and playing messages |
| `sync.js` | reads and writes `db.json` through the GitHub API |
| `ui.js` | dialogs, charts and settings shared by both sites |
| `app.js`, `admin.js` | the two sites |
| `sw.js` | offline copy of the files |

Run it locally with `python3 -m http.server`.
