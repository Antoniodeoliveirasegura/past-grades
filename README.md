# Past Grades

A Chrome extension for Purdue students. On Purdue's Scheduling Assistant, point at a course number or an
instructor's name:

- **Course card:** the average GPA over past West Lafayette sections, and the spread of grades, A through F and W.
- **Instructor card:** that instructor's past GPA in the course against the course average, and their
  RateMyProfessors rating.

On your Personal Schedule, choose Export, then Export iCalendar, and press **Add to BoilerIndy**:
[BoilerIndy](https://www.boilerindy.app)'s setup opens with your class schedule link filled in.

![An instructor card on the Scheduling Assistant](store/1-instructor-card.png)

## Install

Chrome Web Store: coming soon. Until then, download this repository, open `chrome://extensions`, turn on Developer
mode, choose "Load unpacked" and pick the `extension/` folder. Click the toolbar icon for the steps.

## Privacy

The grades ship inside the extension. Opening an instructor's card sends their last name to RateMyProfessors; your
schedule link goes to BoilerIndy only when you press Add to BoilerIndy. No accounts, tracking or analytics.
Details: [PRIVACY.md](PRIVACY.md). Questions and bugs: [issues](https://github.com/Antoniodeoliveirasegura/past-grades/issues).

## Credits

Grade data from [BoilerGrades](https://github.com/eduxstad/boiler-grades) by Erik Duxstad, from Purdue's public
records; ratings from RateMyProfessors. Not affiliated with Purdue University, RateMyProfessors or BoilerGrades.
Free software under the GPL-3.0 (see License below).

## Development

It began as a design prototype: what should a "past grades" extension look like on Purdue's class search page?
**Answer (2026-12-08):** variant C, hover cards. The page stays untouched until you point at a name.
The card's states (taught before, new, Indianapolis section, two names on a section, small sample,
course title) are on the design canvas: https://claude.ai/artifact/4atFhnDgU8t1fcLBme7CRf

On Purdue's Scheduling Assistant everything is real: past grades from BoilerGrades (80,262 West Lafayette sections,
Summer 2016 to Spring 2026, see "Grade data") and live RateMyProfessors scores (below).

The demo page stays fake: 2,366 generated sections, 26 real-looking course codes, 98 invented instructors
(names like "Ashgrove, Linden N." so nobody real is ever shown next to made-up grades), Spring 2019 to Spring 2026.
70 of the 98 also get fake RateMyProfessors scores; the rest show the "no profile matched" state.

### Run the demo

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/demo.html and flip variants with the bottom bar or the left/right arrow keys
(`?variant=A`, `B`, `C`). No install needed: the demo page runs the extension's scripts itself, even with the
extension installed, since the extension only runs on Purdue's Scheduling Assistant and BoilerIndy.
Publishing: `STORE.md`.

## Design

The extension has four parts. For the real version only parts 1 and 2 change.

| Part | Prototype | Real version |
|---|---|---|
| 1. Data | Demo: `extension/fake-grades.js`, rows shaped exactly like `boilergrades.com/api/grades`, plus `FAKE_RMP` ratings | Purdue's page: `extension/past-grades.js`, built from BoilerGrades' spreadsheet (below); later, Indianapolis data from our own records request. Ratings looked up live, see below |
| 2. Host adapter (`HOST` in `grades.js`) | `DEMO` for `demo.html`; `UNITIME` for Purdue's Scheduling Assistant, already written (below) | Unchanged |
| 3. Stats | Same math as boilergrades.com: GPA per section from letter-grade %, averaged over sections, pandemic terms (Spring 2020 to Spring 2021) left out | Unchanged |
| 4. UI | Three variants below | The winner |

Permissions: the pages it runs on (the demo, Purdue's Scheduling Assistant and Personal Schedule, and
BoilerIndy), `storage` and `https://www.ratemyprofessors.com/*` for the ratings lookup below. The grades ship
inside the extension. Purdue's directory would add `https://apps.it.purdue.edu/*`.

### BoilerIndy hand-off

Gets a student's registered classes into BoilerIndy (`www.boilerindy.app`) without copying and pasting a link.
Added 2026-12-11 (`extension/boilerindy.js`); BoilerIndy's side is issue #120, option B, and its
`docs/schedule-import.md` has the message contract.

1. On UniTime's Personal Schedule, Export, then Export iCalendar shows the student's feed link
   (`/Timetabling/export?x=…`). The extension adds an **Add to BoilerIndy** button to that dialog.
2. On that click the background worker checks it is a UniTime export link, keeps it in
   `chrome.storage.session` (memory only, gone when the browser closes) and opens `www.boilerindy.app/setup`.
3. `/setup` asks with `window.postMessage` once its paste box shows; the extension answers once and forgets the link.
   The page picks Schedule and fills the box. The student presses Connect, so BoilerIndy's own checks still run.

The link opens the student's whole schedule, so it is read only on that click and never put in a URL. Other
pages' Export iCalendar (Events, Rooms) gets no button: those feeds aren't the student's classes. The extension
stays a separate GPL-3.0 program; BoilerIndy (Apache-2.0) only exchanges those two messages with it.

### Grade data

From BoilerGrades (`eduxstad/boiler-grades` on GitHub, by Erik Duxstad), which got it from Purdue through public
records requests (its README has the request letter; Purdue took about two months). That repo is GPL-3.0, data
included, so this one is too (decided 2026-12-11, see License).

- **Source:** `boilergrades/grades.xlsx`, their spreadsheet, at the commit in `boilergrades/COMMIT`. It has every
  term they hold, one sheet each, Summer 2016 to Spring 2026; their per-term CSVs cover only some of those.
  West Lafayette only, and only sections with more than 10 students. Percentages per grade, no class sizes.
- **Build:** `python3 make-grades.py boilergrades/grades.xlsx` (needs `openpyxl`) writes `extension/past-grades.js`:
  80,262 sections, 5,756 courses, 9,029 instructors, 24 terms. The sheets differ (older ones put the grade
  letters in the row above a "% of Total" header), so each grade column takes the nearest letter above or beside it.
  Pandemic terms are left out, as the cards leave them out anyway, and only the grades the cards use are kept.
- **Shape:** compact, `courses["ME 27000"] = [[term, instructor index, ...grade %], ...]`, expanded into
  `/api/grades`-style rows when a card first asks for a course, so the stats code is unchanged. 4.3 MB
  (1.1 MB compressed), parsed in about 70 ms when the page loads. `node check-grades.mjs` checks it against
  values readable in their CSVs.
- **Indianapolis sessions** show the West Lafayette grades for the same course, and the card's footer says
  "West Lafayette grades".
- **Updating:** pull their newer spreadsheet into `boilergrades/`, write its commit to `COMMIT`, run the build.

### Purdue's Scheduling Assistant

The extension also runs on `https://timetable.mypurdue.purdue.edu/Timetabling/*` (UniTime 4.9, reached from myPurdue),
with real grade data, variant C only and no switcher. The markup was read signed in on 2026-12-11:

- **Class Schedule** (`.unitime-ClassSchedulePanel table.unitime-WebTable`): a course's first row has Subject and
  Course; its Rec and Lab rows under it leave both blank. Each instructor is a small `table.instructor` (mail icon, name).
- **Distance sections** are their own course row, "27000DIST": read as ME 27000, same grades.
- **Escape** closes Purdue's dialogs, from a listener that sees the key before the page does. With a card open,
  the extension's own listener runs first (it's added before the page's scripts load) and keeps Escape for the card.
- **Course finder dialog** (`.unitime-CourseFinderDialog`): the selected row of the course list, and one `.itemize > .item`
  per instructor in its "List of classes" tab.
- Columns are found by header text, since UniTime lets a school hide and reorder them.
- The page draws itself after load and redraws on every search, so the hover cards rescan after each change.
- **Names are initials** ("G D Sturm"), not BoilerGrades' "Sturm, Gregory D.": see known limits.
- **Campus** is in the header's session label: "Spring 2027 (PWL)" is West Lafayette, "(PIN)" Indianapolis. Only the
  ratings lookup uses it so far.

To try it: Load unpacked (above), open the Scheduling Assistant from myPurdue, hover a course number or a name.

### RateMyProfessors scores

Same approach as BoilerClasses (`boilerclasses/boilerclasses` on GitHub). RMP has no official API, so this uses
the GraphQL endpoint its own website calls. Built on 2026-12-11 (`extension/background.js`); the directory step
is still a plan.

- **Where it runs.** The background service worker POSTs to `https://www.ratemyprofessors.com/graphql`
  with the Basic auth token BoilerClasses takes from the `@mtucourses/rate-my-professors` package. A content
  script can't make that cross-site request, so the card shows "Looking up RateMyProfessors…", sends the worker
  a message, and fills the row in when it answers. One search per school ID, by last name, returns every
  candidate's name, department, ratings and `legacyId`.
- **When.** Only when a card opens, never on page load: a page lists 30+ instructors and RMP answers too
  many requests with 429.
- **Which school.** West Lafayette sections search the two Purdue school IDs BoilerClasses uses,
  `U2Nob29sLTc4Mw==` (School-783, Purdue West Lafayette) and `U2Nob29sLTE3NTk5` (School-17599, which RMP names
  Purdue University Global). RMP has no Purdue Indianapolis school, and Indianapolis instructors are scattered:
  J M Gerber (PHYS, PIN) is Jeffrey Gerber on the West Lafayette page. So Indianapolis sections search both of
  those and `U2Nob29sLTQ0Ng==` (School-446, the old IUPUI page) together, under the same one-candidate rule.
  Checked 2026-12-11: G D Sturm, C J Hack and Y Sun (ECE) aren't on 446 or on 19267 (IU Indianapolis), and
  the rules leave them unmatched at 783 (Jessica Sturm is in French; no Sun has the right initial). Other campus
  labels get "covers West Lafayette and Indianapolis only" and the Search link.

  Tested on the Spring 2027 PIN session, 2026-12-11: 15 instructors across 10 courses. 5 matched: J M Gerber,
  M H Borkowski (reviews say CS180), C Rebello (PHYS172), E F Price (one 2019 review, MA266) and F A Bipasha
  (no ratings yet). 9 correctly didn't: 8 have no profile of their own at these schools, and T Vo has two empty profiles
  (446 and 783). 1 was missed: N S Rebello goes by his middle name, Sanjay (Physics, PHYS172, 51 ratings), which
  led to the middle-initial step in rule 3 below. Every match was on the West Lafayette page.
- **Which full name.** Purdue's page gives initials only: it shows "J D Jones", whom RMP lists as James Jones
  (professor 133444). Matching needs a real first name, taken in this order:
  1. The grade data's name, when `pastName` matched the instructor to someone who taught the course before.
  2. Otherwise Purdue's directory (`apps.it.purdue.edu/Directory`), looked up by the email behind the
     instructor's mail icon. Only the Class Schedule table has that icon; the course finder lists bare names.
     Not built. Checked 2026-12-11, evening: it works without signing in (an instructor's email gives their
     full name, title, campus and department), but it is a Blazor Server app. Searches travel over its
     websocket; no URL or JSON endpoint returns results, so the extension would have to run the page in a hidden
     frame (no X-Frame-Options or CSP header forbids that today). And the gain was nil: it lists official names
     ("Nobel Rebello", whom RMP knows as Sanjay), and the schedule's three emailed instructors were already settled
     (Sun has no RMP profile, Hack's name comes from the grade data, Gerber matched on initials).
  3. Otherwise only the initials, matched with the department check below.
- **Matching a name.** Plain rules, no AI model: a model would cost money and time, send names to another
  service, and sometimes pick the wrong person with confidence. A blank is better than a wrong professor:
  BoilerClasses got faculty complaints about wrong matches (their commit a273ef3, Dec 4 2026).
  1. Search RMP by last name at the campus's school ID(s). Keep candidates whose last name matches exactly,
     word for word (two-word surnames count).
  2. With a full first name: keep candidates whose first name has a Levenshtein similarity of 0.8 or more, or
     where one name starts the other with at least 3 letters ("Matt" / "Matthew"), or that a small nickname
     list pairs ("Jim" / "James", "Bill" / "William").
  3. With only initials: the first initial must match, and the RMP department must fit the course's subject,
     from a small hand-made table (an ME course fits "Engineering"). This stops someone else's ratings showing
     when the real instructor has no RMP page but a same-initial namesake does.
  3b. If the first name (rule 2) or first initial (rule 3) finds nobody, the middle initial is tried as in rule 3,
     for instructors who go by their middle name: "N S Rebello", "Rebello, Nobel S." in the grade data, is Sanjay.
     The cost, accepted 2026-12-11: a "J D Jones" with no RMP page could show a David Jones from a fitting
     department. The card names the profile it matched, so that mistake is visible.
  4. Exactly one candidate left: show it. None or several: "No RateMyProfessors profile matched" and the search link.

  Checked 2026-12-11: RMP lists 12 Joneses at Purdue West Lafayette (school 783) and only one J (James,
  Engineering), so "J D Jones" in an ME course leaves one candidate. Department alone would not do: Irvin Jones
  is in Engineering too. RMP departments are loose ("Engineering", not "Mechanical Engineering"), so the
  subject table is the weakest part, and covers only the subjects seen so far. School-17599 has one Jones,
  DeAnn (Education). `node check-rmp.mjs` runs these rules on the 12 Joneses.

  Later, only if real data shows the rules leave many instructors unmatched: Jev, TypeSafe's decision model that
  boilerindy uses for campus events, could break those ties with a yes/no question ("Is RMP's James Jones,
  Engineering, the J D Jones teaching ME 27000?") answered with a probability. Add it the way boilerindy did:
  - The `TYPESAFE_API_KEY` stays on a server. An extension ships its code to every user, so a key inside it is
    public; this needs a small server, perhaps an endpoint on boilerindy's.
  - Pin the model (`jev-1.13.0`, not `jev-latest`) and accept only a high probability, tuned on evals first.
  - Run it in shadow mode first: store its answers without using them, and read them before they count.
  - Ask only about the cases the rules can't settle, once per instructor, and store the answer: never per hover.
- **What to show.** `avgRating`, `avgDifficulty` and `numRatings`, and a link to
  `https://www.ratemyprofessors.com/professor/<legacyId>`. Under 5 ratings the score turns grey and says "only N".
  The row names the profile it matched ("James Jones, Engineering"), so a wrong match is easy to spot. The
  card's footer names both sources: "grades: BoilerGrades · ratings: RateMyProfessors".
- **Cache.** `chrome.storage.local`, keyed by what was asked: 7 days for a match, 1 day for no match. Errors
  (a 429) aren't cached, so the next hover asks again, as BoilerClasses does. Requests already in flight for the
  same name are shared, not repeated.
- **The catch.** RMP's terms of use ban scraping and automated access without permission (Section 6) and allow
  personal, noncommercial use only (Section 4). BoilerClasses and other store extensions do it anyway, and the
  store version ships with live ratings; `STORE.md` says why and what happens if RMP objects.

### The three variants

- **A. Inline badges.** A colored GPA pill and grade strip next to every course and instructor, always on.
  Fastest to read, busiest page.
- **B. Side panel.** A "Past grades" button per course opens a docked panel: course GPA, A-to-W histogram,
  trend by term, and every past instructor ranked, with next term's instructors highlighted. Most information,
  costs a click and screen width.
- **C. Hover cards.** The page looks untouched except dotted underlines. Hovering (or tabbing to) a course or
  instructor opens a card with their GPA, histogram, and how they compare to the course average.
  The card opens beside the name (left of it near the right edge), so the names under it in a list stay reachable,
  and stays open while the pointer moves into it, so its RateMyProfessors links can be clicked; they open in a new
  tab. With the keyboard, Tab goes from the name into the card's link, then on to the next name; Escape closes the card.

Mixes are the usual answer ("pills from A, panel from B").

## Known limits to explain up front

- Averages treat every section equally because the data has percentages but no class sizes.
- BoilerGrades' real data is West Lafayette only. Indianapolis cards show it labeled "West Lafayette grades"
  until our own records request brings Indianapolis data.
- Purdue's page gives initials only, so a name matches when the last name and first initial agree (and the middle
  initials, if both have one). Two past instructors of one course with the same last name and initials show as no match.
  For the RateMyProfessors lookup, a full first name comes from the grade data or Purdue's directory (see "Which full name").

## Files

- `make-fake-data.mjs`: regenerates `fake-grades.csv`, `extension/fake-grades.js` (grades and ratings) and `demo.html` (seeded, same output every run)
- `check-names.mjs`: `node check-names.mjs` checks the name matching above
- `check-also-taught.mjs`: `node check-also-taught.mjs` checks the instructor card's "Taught before" line: someone
  new to a course is matched by name among past instructors of the same subject, and only when exactly one matches
- `check-rmp.mjs`: `node check-rmp.mjs` checks the RateMyProfessors matching rules
- `check-boilerindy.mjs`: `node check-boilerindy.mjs` checks which links the BoilerIndy hand-off accepts
- `make-grades.py`: builds `extension/past-grades.js` from `boilergrades/grades.xlsx` (see "Grade data")
- `check-grades.mjs`: `node check-grades.mjs` checks the built grade data
- `boilergrades/`: BoilerGrades' spreadsheet, its GPL-3.0 `LICENSE`, and the `COMMIT` it came from
- `make-icons.py`: draws `extension/icons/` (needs Pillow)
- `STORE.md`: the Chrome Web Store listing, permission answers, upload zip command and what to decide first
- `store/`: the listing's three 1280x800 screenshots
- `PRIVACY.md`: the extension's privacy policy
- `fake-grades.csv`: the fake data in BoilerGrades' CSV column layout, for opening in a spreadsheet
- `demo.html`: stand-in class search page for next term; knows nothing about grades
- `extension/`: the extension (`manifest.json`, `grades.js`, `grades.css`, `background.js` for the ratings
  lookup and the BoilerIndy hand-off, `boilerindy.js` for its two pages, `popup.html` for the toolbar button's
  steps and links, generated `past-grades.js` for Purdue's page and `fake-grades.js` for the demo)

## License

Copyright (C) 2026 the Past Grades authors. Past Grades is free software: you can redistribute it and/or modify it
under the terms of the GNU General Public License, version 3, as published by the Free Software Foundation
(`LICENSE` at the repo root). It is distributed WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the License for details.

The grade data is BoilerGrades', also GPL-3.0, converted by `make-grades.py` on 2026-12-11. Their notice and
license are in `boilergrades/`. Whether GPL binds grade percentages at all is a legal question; this repo follows it
either way.
