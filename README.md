# Qwerty

A personal scheduler that lives on your desktop. Keyboard-first: every action is one key away, and the shortcut legend opens itself on the first run.

Electron + React. Local only: no account, no login, no network calls. Your data is one JSON file on your machine.

---

## 1. Build the .exe (once, on your laptop)

You need **Node.js 20 or newer** (22 LTS is what this was built and tested on). Check with `node -v`. If it is missing, install the LTS from nodejs.org.

Then, in this folder:

```
build.bat
```

Or by hand:

```
npm install
npm run build
npm run dist
```

First run downloads Electron, about 2-3 minutes. When it finishes, `release\` holds:

| File | What it is |
| --- | --- |
| `Qwerty-Portable-2.1.2.exe` | Double click, runs straight away, nothing installed |
| `Qwerty-Setup-2.1.2.exe` | Installer, adds a Start menu and desktop shortcut |

Drag the portable one anywhere, or pin it to the taskbar. Both are the same app.

## 2. What is new in 2.2.0

- **Scan a scorecard.** Study -> Results on file -> Scan a scorecard. Pick a photo (or drop one, or paste a screenshot) of a marks card and Qwerty reads it on your machine, shows every subject it found with code, name, credits, grade and semester in editable fields, and writes nothing until you press Save. The rows land in Results, so SGPA and CGPA recompute the same way they always did.
- The reader is tuned for this layout: Subject Code / Subject Name / Credits / Grade / Study Period, with an SGPA and CGPA line after each semester block. Those footer lines are recognised as footers, never as subjects. Other layouts are read line by line as a best effort, and every row is marked so you check it.
- Anything it is unsure of is flagged on the row instead of being guessed: a code that does not look like a code, a grade it could not read, missing credits, a semester it could not see. Save stays disabled while a row still has no name or no semester.
- Each semester shows the SGPA printed on the card next to the SGPA its own rows add up to. When they disagree, a row was probably missed, and it says so.
- The OCR engine (tesseract.js) and the English model ship inside the app. No photo, no text and no result leaves the machine, and scanning works offline.

## 3. What is new in 2.1.2

- **Window buttons.** The window has no title bar, so the top bar now carries minimise, maximise/restore and close at its right edge. The button turns into restore when the window is maximised. The rest of the top bar drags the window; the buttons and the command bar stay clickable.
- **Skip setup.** The first-run panel has a "Skip for now" button. It starts Qwerty on college defaults - B.E. CSE, semester 5, CGPA target 9.00 - instead of leaving the app blank, and Settings shows a note saying those are defaults and every one of them is editable there (or run setup again from the same panel).
- The shortcut legend no longer opens behind the setup panel on a fresh install.

## 3. What is new in 2.1.1

- **It starts empty.** No subjects, no credits, no exam dates, no SGPAs, no projects, no sample tasks, no name. Setup asks, and everything else is added by you. The only defaults are neutral: the grade scale, the theme, and a credit field that suggests 3.
- **Export and import.** Settings -> Your data -> Export writes the whole file anywhere you like. Import reads one back, shows what is in it next to what you have now, and asks before replacing anything.
- **Empty is a real state.** Zero subjects, zero results and zero tasks render as empty states - no divide-by-zero, no placeholder numbers, no invented SGPA.

## 3. What was new in 2.1

- **Eleven themes, one gallery.** `Shift + G` opens the gallery; every card is a live preview rendered with that theme's own tokens. `Shift + T` cycles, and the command bar takes `theme paper`. Each theme is a design language - its own type pairing, colour system, border weight, radius, shadow behaviour and density - not an accent swap. All eleven are checked for text contrast in `npm test`.
- **Studio is the default.** Dark layered surfaces, rounded cards, big numerals, one blue accent used only for emphasis. The other ten design languages live in the gallery.
- **First-run setup.** Choose school or college, then provide a class or degree before continuing. Add the exam target, subjects, and target score; past results are optional and can be entered by hand.
- **Subjects you can edit.** Add, edit and delete a subject with credits, code, exam date and time.
- **Semesters 1 to 8.** Each keeps its own subjects; switching away and back never touches the other.
- **An improvement plan.** Enter SGPAs or marks and the Study view answers the question directly: what this exam needs to hit your target, which subject is dragging, and study blocks weighted toward it.
- **No OCR, no photo upload.** Past results are typed in by hand.

## 4. The interface

The app is named after a keyboard, so the keyboard is the design language rather than a logo:

- **Keycaps** are one physical primitive, reused everywhere it means something: the nav column, the checkboxes, the preset buttons, the primary action. They have a light top edge and a dark bottom wall, and they move down 2px when pressed.
- **The command bar** sits in the centre of the window as a long spacebar, `Ctrl + K` printed on the left key and `Enter` on the right. What the parser understood appears under it as a strip of keycap chips before you commit.
- **One accent.** Acid lime (`#CFFF3F`) on a deep navy-black case, warm cream text. Lime means "this is live or selected". Coral (`#FF5F45`) is reserved for one meaning only: overdue, or an exam inside two days. Nothing else uses either colour.
- **A condensed display face** (Big Shoulders Display) carries the day number, page titles and exam countdowns; JetBrains Mono carries every number, legend and label; Inter carries the reading text. All three are bundled locally as woff2, no CDN.
- **Motion snaps.** Views slide in 7px in 0.26s, rows land in 0.22s, a key press is 70ms. Everything is cancelled under `prefers-reduced-motion`.
- **The shortcut legend** is drawn as a keyboard, and the key for the view you are in is the one lit.

## 5. Keyboard map

The legend opens by itself the first time. `?` brings it back.

| Key | Action |
| --- | --- |
| `Ctrl + K` | Quick add - type it, press Enter |
| `N` | New task, full form |
| `F` | Start the focus timer |
| `/` | Search every task |
| `1` `2` `3` `4` `5` | Today, Week, Month, Study, All tasks |
| `T` | Jump to today |
| `Shift + T` | Next theme |
| `Shift + G` | Theme gallery |
| `left` `right` | Back or forward a day, week or month |
| `J` `K` or `up` `down` | Move the selection |
| `Space` / `X` | Tick the selected task off |
| `Enter` | Open the selected task |
| `Del` | Delete the selected task (with undo) |
| `Esc` | Close any panel |

Quick add understands plain English:

```
maths revision tomorrow 6pm #study !high
gym every day at 7am
submit assignment friday 11:59pm remind 30m
dsa practice in 3 days for 45m
```

It reads `today`, `tomorrow`, `tonight`, weekday names, `in 3 days`, `25 dec`, `21/12`, times like `6pm` / `18:00` / `at 9`, durations `for 45m`, repeats `every day` / `every monday` / `weekly` / `monthly`, priority `!high` / `!!` / `!low`, and `#category`. The preview under the box shows what it understood before you press Enter.

## 6. What it starts with: nothing

A fresh install is an empty app. There is no seed file, no sample week, and no built-in idea of who you are or what you are studying. Setup is the only thing that puts data in, and it asks rather than assumes.

The only defaults in the source are neutral: the grade scale (`O=10 · A+=9 · A=8 · B+=7 · B=6`), the Quiet theme, and a credit field that starts at 3.

Everything you enter lives in your own data file:

- subjects, credits, codes, exam dates and times, per semester
- past results: SGPA per semester, or marks per subject for school
- the target score and the exam you are pointing at
- projects, tasks, routine steps, focus sessions

**Moving data between machines.** Settings -> Your data:

- **Export** writes the whole file to a JSON you choose, named `qwerty-<date>.json` by default.
- **Import** reads a Qwerty JSON back. Before it writes anything it shows a small table - subjects, past results, tasks and projects in the file against what is in the app right now - and a single "Replace everything" button. There is no undo, so export first if you might want today's data back. A JSON that is not a Qwerty data file is refused, and a file that will not parse is reported, both without touching what you have.

To start from a state someone handed you, import their file. Nothing about any one person ships inside the app.

## 7. What it does

- **Today** - the day number as the headline, a dial showing how much of the day is done, the next task as a ticket with its time plate, overdue strip, hour timeline with a live now marker, morning routine checklist.
- **Week** - seven columns with per-day progress and exam badges.
- **Month** - calendar with exam markers, click a day to open it.
- **Study** - exam countdown cards, suggested study blocks weighted by credits and days left, subject table with focus minutes, deadlines per subject, classes, projects, CGPA.
- **Focus timer** - 15/25/50/90 minutes, tagged to a subject or project; logged sessions feed your streak and per-subject time.
- **Reminders** - a real Windows notification, N minutes before a task with a time. Default 10 minutes, changeable per task or in Settings.
- **Streak** - consecutive days with a finished task or a logged focus session.
- **Recurring tasks** - completing one creates the next occurrence (daily, weekly on a weekday, monthly).
- **Search and filters** - status, category, priority, free text over titles, notes, subjects and projects. Search lives in the filter row on the All tasks view.

## 8. Where your data lives

```
%APPDATA%\Qwerty\qwerty-data.json
```

Plain JSON, written atomically, with the previous version kept as `qwerty-data.json.bak`. Settings -> Show opens the folder, Export writes a copy wherever you like, and Import reads one back. Delete the file and you start clean.

Reminders only fire while the app is open - it is a desktop app, not a background service. Leave it running and minimise it.

## 9. Notes for the code

```
npm run dev      # Vite dev server in a browser tab, localStorage instead of the JSON file
npm run build    # renderer -> dist/
npm start        # build, then run the real Electron app
npm run dist     # Windows installer + portable exe -> release/
npm run shoot    # screenshots of every view at 1200 and 900 wide -> shots/
npm run e2e      # boots the app, checks a fresh install is empty, walks setup, types a task, restarts, adds subjects, exports and imports a data file, checks notifications
```

```
electron/main.cjs     window, menu, single instance
electron/ipc.cjs      data, window and notification IPC
electron/store.cjs    atomic JSON read/write, no database, no native modules
electron/preload.cjs  the only bridge into the renderer
src/lib/              dates, natural-language parsing, task model, subjects, academics, import/export
src/components/       views and panels
src/styles.css        the whole design system
```

Dependencies are pinned to exact versions (`package.json` + `package-lock.json`): Electron 33.4.11, React 18.3.1, Vite 5.4.11, electron-builder 25.1.8. Nothing native, so `npm install` cannot fail on a compiler.

Screenshots in `shots/` were taken from the running app on Linux, so the window buttons are the custom ones the app draws itself; on Windows they behave the same. Every view is captured at 1200 and 900 wide, plus the focus timer, the shortcut legend, the task drawer and settings.
