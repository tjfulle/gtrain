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

## Change the cards

Edit `cards.js`. It holds the drills, doses, weekly goals and `CARDS_PER_DAY`. Drill history is filed under the drill's name, or its `id` if it has one, so renaming a drill without an `id` starts a new history.

An update shows up the second time the app is opened.

## Data

The log stays in the phone's browser storage. Nothing is sent anywhere. Copy a backup from Cards, Settings and backup.

## Run it locally

    python3 -m http.server
