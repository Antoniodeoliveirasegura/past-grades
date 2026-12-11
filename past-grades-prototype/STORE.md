# Publishing to the Chrome Web Store

Prepared 2026-12-11. Everything to paste into the Developer Dashboard, and what has to be decided first.

## Decide before submitting

1. **RateMyProfessors' terms: decided 2026-12-11, ship with live ratings.** Their Terms of Use forbid automated
   access ("automated software, devices, scripts, robots", section 6) and displaying their material without written
   consent (section 4), and there is no official API. Extensions like AgRate (Texas A&M) and UW-Madison Course
   Search call the same GraphQL endpoint and are on the store. The one public takedown (Katal, about 2018) was a
   letter from RMP's owner, and its developer removed it. If a letter comes, ship an update the same day: the
   ratings row becomes the link to the professor's RateMyProfessors page, and the `ratemyprofessors.com` host
   permission goes away.
2. **Public source: done 2026-12-11.** The extension is GPL-3.0, and the store copy's grade data is built from
   `boilergrades/grades.xlsx` by `make-grades.py`; all of it is public at
   https://github.com/Antoniodeoliveirasegura/past-grades. That repo started from one fresh commit; the earlier
   history stays private in `past-grades-history`, because its commits carried a personal email.
3. **Privacy policy URL: done.**
   https://github.com/Antoniodeoliveirasegura/past-grades/blob/main/past-grades-prototype/PRIVACY.md. Questions
   go to the repo's issues, so no personal email is published.
4. **Developer account.** A one-time registration fee and identity check, done by the owner at
   https://chrome.google.com/webstore/devconsole.
5. **BoilerIndy#650 live** before the listing promises the link is filled in for you.
6. **Single purpose.** The store asks for one narrow purpose. Both features serve "plan your Purdue classes", but a
   reviewer may question the BoilerIndy button; the justification below says why it belongs.

## Package

```bash
cd past-grades-prototype && rm -f dist/past-grades-1.0.0.zip && mkdir -p dist && (cd extension && zip -q -r -X ../dist/past-grades-1.0.0.zip . -x fake-grades.js -x '.*')
```

1.1 MB. Leaves out `fake-grades.js`, which only the demo page uses. Bump `version` in `manifest.json` for every upload.

## Store listing tab

- **Name:** Past Grades
- **Summary:** the manifest's description (126 of 132 characters).
- **Category:** Education. **Language:** English.
- **Icon:** `extension/icons/icon-128.png` (in the zip too).
- **Screenshots:** `store/1-instructor-card.png`, `store/2-course-card.png`, `store/3-popup.png`, all 1280x800,
  in that order. The cards were taken in the Course Finder on the live Scheduling Assistant (Spring 2027, PIN), with
  the student's name, course requests and registered sections hidden on the page first.
- **Description:**

```text
See how a Purdue course has gone before you register.

On Purdue's Scheduling Assistant, point at a course number or an instructor's name:
- Course card: the average GPA over past sections and the spread of grades, A through F and W.
- Instructor card: that instructor's past GPA in the course against the course average, and their RateMyProfessors rating.

Your classes in BoilerIndy: on your Personal Schedule choose Export, then Export iCalendar, and press Add to BoilerIndy. BoilerIndy's setup opens with your schedule link filled in; press Connect Schedule.

Grades are Purdue West Lafayette sections with more than 10 students, Summer 2016 to Spring 2026, from BoilerGrades (Purdue public records). Pandemic terms are left out. Indianapolis sessions show the West Lafayette grades for the same course, labeled as such.

Not affiliated with Purdue University, RateMyProfessors or BoilerGrades. Free software under the GPL-3.0.
```

## Privacy practices tab

- **Single purpose:** Help Purdue students plan their classes: show a course's and an instructor's past grades and
  ratings on Purdue's scheduling pages, and send the student's own class schedule to BoilerIndy when they ask.
- **`storage`:** keeps RateMyProfessors answers for 7 days (1 day for no match) so an instructor isn't looked up
  again, and holds the schedule link the student chose to send until BoilerIndy's setup page takes it (session
  storage, cleared when the browser closes).
- **Host permission `https://www.ratemyprofessors.com/*`:** the background worker looks up an instructor's rating
  when the student opens that instructor's card. A content script can't make that cross-site request.
- **Content scripts on `timetable.mypurdue.purdue.edu/Timetabling/*`:** show the grade and rating cards on the
  Scheduling Assistant, and add the Add to BoilerIndy button to the Personal Schedule's Export iCalendar dialog.
- **Content scripts on `www.boilerindy.app/*`:** answer BoilerIndy's setup page with the schedule link the student
  just chose to send. Nothing else is read there.
- **Remote code:** No. All code ships in the package.
- **Data usage:** tick **Website content**: instructor names read from Purdue's page and sent to RateMyProfessors,
  and the schedule link from Purdue's Export dialog, given to BoilerIndy on the student's click. (The link opens the
  student's schedule like a key; ticking **Authentication information** too is the cautious choice.) Certify all
  three: not sold, not used for unrelated purposes, not used for creditworthiness or lending.
- **Privacy policy:** https://github.com/Antoniodeoliveirasegura/past-grades/blob/main/past-grades-prototype/PRIVACY.md
