# Past Grades: privacy policy

Effective 2026-12-11. Past Grades is a Chrome extension that shows past grade distributions and RateMyProfessors
ratings on Purdue University's Scheduling Assistant, and can hand your class schedule link to BoilerIndy when you
ask it to. It is not affiliated with Purdue University, RateMyProfessors or BoilerGrades.

## What it reads

- On Purdue's Scheduling Assistant (`timetable.mypurdue.purdue.edu`): the course numbers and instructor names shown
  on the page, to know which card to show.
- On your Purdue Personal Schedule, only when you press **Add to BoilerIndy** in the Export iCalendar dialog: the
  iCalendar link in that dialog. It is never read otherwise.

## What it sends, and to whom

- **RateMyProfessors** (`www.ratemyprofessors.com`): when you open an instructor's card, that instructor's last name
  and a school ID, to find their ratings. Nothing about you is sent.
- **BoilerIndy** (`www.boilerindy.app`): your schedule link, only after you press Add to BoilerIndy. The extension
  hands it to BoilerIndy's setup page in your browser; BoilerIndy's servers receive it only when you then press
  Connect Schedule there. From then on BoilerIndy's privacy policy applies: https://www.boilerindy.app/privacy

The grade data ships inside the extension, so looking at grades sends nothing anywhere.

## What it stores

In your browser only:
- RateMyProfessors answers, in Chrome's local storage, for 7 days (a match) or 1 day (no match), so the same
  instructor isn't looked up again.
- Your schedule link, in Chrome's session storage, from your Add to BoilerIndy press until BoilerIndy's setup page
  takes it or you close the browser.

## What it doesn't do

No accounts, analytics, tracking, ads or remote code. It doesn't sell or share your data, or use it for anything
other than the two features above.

## Contact

Questions: open an issue at https://github.com/Antoniodeoliveirasegura/past-grades/issues. Changes to this policy
are dated above, and every earlier version is in that repository.
