# pomodoro

![](docs/screenshot.png)

a small pomodoro timer i built one weekend because the browser tabs i was using kept getting closed by accident. it does the usual 25/5 cycle, but also keeps a little stats panel so i can see if i actually focused this week or just told myself i did.

## what it does

- 25 minute work, 5 minute break, both configurable in the settings dialog
- big circular timer with a countdown ring, work is orange, break turns teal
- start, pause, reset, and a button to log interruptions
- a soft two-tone chime when a phase ends, generated through the Web Audio API so there is no audio file to ship
- stats stored in localStorage: pomodoros today, this week, all time
- streak counter that walks back day by day until it finds a missed day
- focus minutes today and this week
- a productivity ratio across the whole history

## the math bit

the productivity ratio is the part i actually wanted in here:

```
ratio = focused / (focused + breaks + interruptions)
```

every finished work block adds work-minutes to focused, every finished break adds to breaks, and the interruption button adds one to the count. it stays a number between 0 and 1 (shown as a percent) so you can compare weeks without the totals getting in the way.

streaks are detected by walking the date keys backwards from today. if today has no pomodoros yet, the count starts from yesterday so the streak does not look broken before lunch.

## running it

no build step, no dependencies. clone it and open the file.

```
git clone https://github.com/secanakbulut/pomodoro.git
cd pomodoro
open index.html
```

if you are on linux just `xdg-open index.html`, on windows double click it. that is the whole setup.

## files

- `index.html` is the whole layout
- `style.css` is the styling, dark theme with a tiny mobile breakpoint
- `app.js` runs the timer, audio, and stats. localStorage keys are `pom_settings` and `pom_stats`

## small notes

- the week is monday based, which felt right for me. easy to flip in `weekKeysFor` if you want sunday
- audio sometimes will not play until you have clicked once, that is a browser autoplay rule, not a bug here
- everything lives on your machine. nothing is sent anywhere

released under PolyForm Noncommercial 1.0.0, see LICENSE.
