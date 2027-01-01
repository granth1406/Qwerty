# Qwerty 3.0

A personal study scheduler that lives on your desktop. Keyboard first: every action is one key away, and the shortcut legend opens itself the first time.

Electron + React. Local only: no account, no login, no network calls. Everything you enter lives in one JSON file on your machine.

Qwerty is built for **college students** for now. That is what 3.0 is about: setup asks the three things a college student actually has to answer, and the app stops pretending to handle school boards and class 10 percentages. The interface is one palette - near-black, warm orange, tinted cards - with the dashboard, day, week, month and study views all built from the same card.

---

## What is new in 3.0

**Setup is three taps instead of six screens.** Course, target, subjects. No exam name, no date pickers, no past results form on first run.

- **Course.** Type your degree or tap one of the six usual ones, then pick a semester. Two clicks if you are on B.E. CSE, semester 5.
- **Target.** One CGPA chip (7.5 to 9.5) or type your own. Out of 10, nothing else to decide.
- **Subjects.** One box, one subject per line. `DBMS 4` sets four credits, `Operating Systems` counts as three, `DBMS, OS, CN` on one line becomes three subjects. It shows what it read before you finish, and you can leave the box empty and add subjects from the dashboard later.
- **Enter moves you on.** Every step but the subjects box advances with Enter, and Back never loses what you typed.
- **Skip for now** still works and lands on college defaults: B.E. CSE, semester 5, CGPA 9.00, all editable in Settings.

**College only, in the whole app.** The school option is gone from setup and from Settings, along with class, board and the percentage target. Your data file is untouched by the change: if it already says school, nothing is rewritten.

**Re-running setup keeps your past results.** The old flow rebuilt your semester list from its own form and quietly dropped what was there. 3.0 leaves existing SGPAs and marks exactly as they are.

**Version 3.0 is on screen.** Settings shows the running version in its footer.

---

## What it does

- **Today.** The day number as the headline, a dial showing how much of the day is left, the next task as a ticket with its time plate, an overdue strip, an hour timeline with a live now marker, and a morning routine checklist.
- **Week and Month.** Seven columns with per day progress and exam badges; a calendar with exam markers that opens the day you click.
- **Study.** Exam countdowns, study blocks weighted by credits, days left and the subject that is dragging, a subject table with focus minutes, deadlines per subject, projects, CGPA.
- **The answer, not the data.** Enter your SGPAs and Study tells you the SGPA this semester needs to land on your target, and which subject is eating it.
- **Focus timer.** 15, 25, 50 or 90 minutes, tagged to a subject or a project. Logged sessions feed your streak and the per subject minutes.
- **Reminders.** Real Windows notifications before a timed task. Default 10 minutes, changeable per task or in Settings.
- **Recurring tasks.** Finishing one creates the next occurrence: daily, weekly on a weekday, monthly.
- **Scan a scorecard.** Study, then Results on file, then Scan a scorecard. Pick or drop a photo of a marks card and Qwerty reads it on your machine, shows every row it found in editable fields, and writes nothing until you press Save. Anything it is unsure of is flagged instead of guessed.
- **One palette, one design language.** Studio: a near-black canvas, warm orange accent, tinted cards, rounded corners. No theme picker, nothing to switch.
- **Export and import.** Settings writes your whole file to JSON and reads one back, showing what is in the file against what you have before anything is replaced.

## Keyboard map

`?` opens this in the app.

| Key | Action |
| --- | --- |
| `Ctrl + K` | Quick add: type it, press Enter |
| `N` | New task, full form |
| `F` | Start the focus timer |
| `/` | Search every task |
| `0` | Overview, the dashboard |
| `1` - `5` | Today, Week, Month, Study, All tasks |
| `T` | Jump to today |
| `left` / `right` | Back or forward a day, week or month |
| `J` / `K` | Move down or up the list |
| `Space` | Tick the selected task off |
| `Enter` | Open the selected task |
| `Del` | Delete the selected task, with undo |
| `Esc` | Close any panel |

Quick add reads plain English:

```
maths revision tomorrow 6pm #study !high
gym every day at 7am
submit assignment friday 11:59pm remind 30m
dsa practice in 3 days for 45m
```

It understands `today`, `tomorrow`, weekday names, `in 3 days`, `25 dec`, times like `6pm` or `18:00`, durations `for 45m`, repeats `every day` / `every monday` / `weekly` / `monthly`, priority `!high`, and `#category`. The strip under the box shows what it understood before you commit.

## Build the .exe

You need Node.js 20 or newer (22 LTS is what this is built and tested on). Check with `node -v`.

```
npm install
```

```
npm run build
```

```
npm run dist
```

The first `npm install` downloads Electron, two to three minutes. `release\` then holds `Qwerty-Portable-3.0.0.exe` (double click, nothing installed) and `Qwerty-Setup-3.0.0.exe` (installer with Start menu and desktop shortcuts). `build.bat` does all three steps in one go.

## Run it from source

```
npm run dev
```

Opens the renderer in a browser tab on localStorage instead of your data file. To run the real desktop app instead:

```
npm start
```

## Where your data lives

```
%APPDATA%\Qwerty\qwerty-data.json
```

Plain JSON, written atomically, with the previous version kept as `qwerty-data.json.bak`. Settings, then Your data, opens the folder, exports a copy anywhere, or imports one back. Delete the file and you start clean.

Reminders only fire while the app is open. It is a desktop app, not a background service, so leave it running and minimised.

## Privacy

No account, no sync, no telemetry, no network calls. Photos you scan are read by the OCR engine bundled inside the app and never leave the machine. Scanning works offline.

## Layout

```
electron/main.cjs     window, menu, single instance
electron/ipc.cjs      data, window and notification IPC
electron/store.cjs    atomic JSON read/write, no database, no native modules
electron/preload.cjs  the only bridge into the renderer
src/lib/              dates, natural language parsing, task model, subjects, academics, import/export
src/components/       views and panels
src/styles.css        the whole design system
```

Dependencies are pinned to exact versions. Nothing native, so `npm install` cannot fail on a compiler.
