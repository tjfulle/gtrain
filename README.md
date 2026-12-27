# Training deck

Baseball training cards for a phone. Open it, do the top card, tap Done.

Static files, no build step and no server. GitHub Pages serves the repo root.

## Put it on a phone

Open the site, then add it to the home screen (iPhone: Share, Add to Home Screen). After that it opens full screen and works with no signal.

On iPhone the home screen app keeps its own storage, so add it before logging anything. Leave the ringer on to hear the timer beeps.

## Choosing

Tap any card at the top to do that one instead of the suggestion. Tap any drill on a card to start there. Next goes to the first drill you haven't finished, so nothing is lost by going out of order.

Weekly counts follow what was actually done, so the next suggestion adjusts.

## How it suggests a card

Each card has a weekly goal. The app suggests the card whose next session is due earliest in the week, `(done + 1) / goal`. Ties go to the card done longest ago, and no card is suggested twice in a day. A and B sides alternate. The week starts Monday.

After two cards it says "Done for today".

## Change the workouts

Edit `cards.js`, on GitHub or locally, and push. It holds the drills, doses, weekly goals and `CARDS_PER_DAY`. The new version shows up the second time the app is opened.

History is filed under each drill's `id`, which defaults to its name. To rename a drill and keep its history, add the old name's id:

    {n:'Back squat', id:'squat', ...}

Removing a drill or card keeps its past entries in the log.

## Data

The log lives in the phone's browser storage, so the app works with no signal.

For a long-term record, it can also save to a private GitHub repo as `log.json`, one line per entry, with a commit for each update. To turn it on:

1. Create a private repo.
2. Create a fine-grained token: only that repo, Contents read and write.
3. In the app: Cards, Settings and backup, Long-term record. Paste the token.

The token is stored on that phone. Never put it, or the log, in this repo, which is public.

Any phone set up with a token sees the same log.

## Run it locally

    python3 -m http.server
