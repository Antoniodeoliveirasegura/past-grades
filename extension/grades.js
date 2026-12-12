// PROTOTYPE: three ways an extension could show past grades on a class search page.
// Switch with ?variant=A|B|C, the bottom bar, or the left/right arrow keys. All data is fake (make-fake-data.mjs).
(() => {
  const root = document.documentElement;
  if (root.dataset.pastGrades) return; // the installed extension and demo.html's own copy must not both run
  root.dataset.pastGrades = globalThis.chrome?.runtime?.id ? 'extension' : 'page script';

  // Escape with a card open closes only the card. Purdue's dialogs close on Escape from a window capture listener;
  // this one is added at document_start, before the page's scripts, so it runs first and can stop theirs.
  let closeCard = () => false, swallowed = false; // closeCard is set by hoverCards; true if a card was open
  addEventListener('keydown', (e) => { swallowed = e.key === 'Escape' && closeCard(); if (swallowed) e.stopImmediatePropagation(); }, true);
  addEventListener('keyup', (e) => { if (e.key === 'Escape' && swallowed) e.stopImmediatePropagation(); }, true);

  // 1. Host adapters: the only code that knows each page's markup. instructorCells gives one element per name.
  const DEMO = {
    courses: () => [...document.querySelectorAll('.course')],
    heading: (course) => course.querySelector('h2'),
    code: (course) => course.querySelector('h2').textContent.match(/[A-Z]{2,4} \d{5}/)[0],
    instructorCells: (course) => [...course.querySelectorAll('td.instructor')].filter((td) => td.textContent.trim() !== 'TBA'),
  };

  // Purdue's Scheduling Assistant (UniTime 4.9), read signed in on 2026-12-11. Columns are found by header text
  // because UniTime lets a school hide and reorder them.
  const columns = (table, key) => {
    const head = [...table.rows].find((r) => [...r.cells].some((c) => c.textContent.trim() === key));
    return head ? Object.fromEntries([...head.cells].map((c, i) => [c.textContent.trim(), i])) : {};
  };
  const codeOf = (row, col) => {
    const subject = row.cells[col.Subject]?.textContent.trim();
    const number = row.cells[col.Course]?.textContent.trim().match(/^\d{5}(?=[A-Z]*$)/)?.[0]; // "27000DIST" is ME 27000 taught online
    return /^[A-Z]{2,5}$/.test(subject) && number ? `${subject} ${number}` : null;
  };
  // The schedule nests a small table per instructor (mail icon, then the name); the course finder uses a span per name.
  const names = (cell) => (cell ? [...cell.querySelectorAll('table.instructor td:last-child > div, .itemize > .item')] : []);
  const UNITIME = {
    courses() {
      const out = [];
      // Class Schedule: a course's first row has Subject and Course; its Rec and Lab rows under it leave both blank.
      for (const table of document.querySelectorAll('.unitime-ClassSchedulePanel table.unitime-WebTable')) {
        const col = columns(table, 'Instructor');
        let course = null;
        for (const row of table.rows) {
          const code = codeOf(row, col);
          if (code) out.push((course = { heading: row.cells[col.Course], code, instructors: [] }));
          course?.instructors.push(...names(row.cells[col.Instructor]));
        }
      }
      // Course finder dialog: the selected course, and the instructors in its "List of classes".
      const finder = document.querySelector('.unitime-CourseFinderDialog');
      const picked = finder?.querySelector('.course-table tr.unitime-TableRowSelected');
      const pickedCol = picked ? columns(picked.closest('table'), 'Subject') : {};
      const code = picked && codeOf(picked, pickedCol);
      if (code) {
        const classes = finder.querySelector('.course-details table.unitime-MainTable');
        const col = classes ? columns(classes, 'Instructor') : {};
        out.push({ heading: picked.cells[pickedCol.Course], code, instructors: classes ? [...classes.rows].flatMap((r) => names(r.cells[col.Instructor])) : [] });
      }
      return out;
    },
    heading: (course) => course.heading,
    code: (course) => course.code,
    instructorCells: (course) => course.instructors,
    // The header says "Session: Spring 2027 (PWL)": PWL is West Lafayette, PIN Indianapolis.
    campus: () => document.body.textContent.match(/Session:\s*[^()]*\((P[A-Z]+)\)/)?.[1],
  };
  const ON_PURDUE = location.hostname === 'timetable.mypurdue.purdue.edu';
  const HOST = ON_PURDUE ? UNITIME : DEMO;

  // Grade data writes "Sturm, Gregory D."; Purdue's page writes "G D Sturm". Same person when the last names match
  // and the first initials match, and the middle initials too if both names have one.
  const parseName = (s) => {
    if (s.includes(',')) {
      const [last, first = ''] = s.split(',');
      return { last: last.trim().toLowerCase(), initials: (first.match(/[A-Za-z]+/g) ?? []).map((w) => w[0].toUpperCase()) };
    }
    const words = s.trim().split(/\s+/);
    const k = Math.max(0, words.findIndex((w) => !/^[A-Z]\.?$/.test(w))); // leading single letters are initials
    return { last: words.slice(k).join(' ').toLowerCase(), initials: words.slice(0, k).map((w) => w[0]) };
  };
  const sameName = (a, b) => {
    [a, b] = [parseName(a), parseName(b)];
    return a.last === b.last && a.initials[0] === b.initials[0] && (!a.initials[1] || !b.initials[1] || a.initials[1] === b.initials[1]);
  };

  // 2. Stats: the same math as boilergrades.com, run on rows shaped like its /api/grades response.
  const PANDEMIC = new Set([202020, 202030, 202110, 202120]); // Spring 2020 to Spring 2021, left out
  const POINTS = { a_plus: 4, a: 4, a_minus: 3.7, b_plus: 3.3, b: 3, b_minus: 2.7, c_plus: 2.3, c: 2, c_minus: 1.7, d_plus: 1.3, d: 1, d_minus: 0.7, e: 0, f: 0, i_f: 0 };
  const BUCKETS = { A: ['a_plus', 'a', 'a_minus'], B: ['b_plus', 'b', 'b_minus'], C: ['c_plus', 'c', 'c_minus'], D: ['d_plus', 'd', 'd_minus'], F: ['e', 'f', 'i_f'], W: ['w', 'w_f', 'w_n', 'w_u'] };
  const pct = (v) => (v ? parseFloat(v) : 0);
  const sectionGPA = (r) => {
    let points = 0, graded = 0;
    for (const k in POINTS) { points += pct(r[k]) * POINTS[k]; graded += pct(r[k]); }
    return graded ? points / graded : null;
  };
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;

  // A plain mean over sections: the data has percentages but no class sizes.
  function summarize(rows) {
    rows = rows.filter((r) => !PANDEMIC.has(r.academic_period) && sectionGPA(r) != null);
    if (!rows.length) return null;
    const dist = {};
    for (const b in BUCKETS) dist[b] = mean(rows.map((r) => BUCKETS[b].reduce((s, k) => s + pct(r[k]), 0)));
    const byTerm = Map.groupBy(rows, (r) => r.academic_period);
    const latest = rows.reduce((a, r) => (r.academic_period > a.academic_period ? r : a));
    return {
      gpa: mean(rows.map(sectionGPA)),
      sections: rows.length,
      dist,
      last: latest.academic_period_desc,
      trend: [...byTerm.keys()].sort((a, b) => a - b).map((t) => mean(byTerm.get(t).map(sectionGPA))),
    };
  }

  // Purdue's page gets the real data (past-grades.js, compact: [term, instructor, ...grade %]); the demo, plain fake rows.
  const byCourse = window.FAKE_GRADES ? Map.groupBy(window.FAKE_GRADES, (r) => `${r.subject} ${r.course_num}`) : new Map();
  const rowsOf = (code) => {
    const real = window.PAST_GRADES;
    if (real && !byCourse.has(code)) { // expanded on first use, so a page load doesn't build 80,000 rows
      byCourse.set(code, (real.courses[code] ?? []).map(([term, who, ...values]) => ({ academic_period: term, academic_period_desc: real.terms[term],
        instructor: real.instructors[who], ...Object.fromEntries(values.map((v, i) => [real.keys[i], v])) })));
    }
    return byCourse.get(code) ?? [];
  };
  const courseStats = (code) => summarize(rowsOf(code));
  const instructorStats = (code, name) => summarize(rowsOf(code).filter((r) => r.instructor === name));
  const instructorsOf = (code) => [...new Set(rowsOf(code).map((r) => r.instructor))]
    .map((name) => ({ name, ...instructorStats(code, name) }))
    .filter((i) => i.gpa != null)
    .sort((a, b) => b.gpa - a.gpa);
  // The page's name as written in the grade data, or null when no past instructor of the course matches, or several
  // do: a blank beats the wrong person's grades.
  const pastName = (code, pageName) => {
    const hits = [...new Set(rowsOf(code).map((r) => r.instructor))].filter((n) => sameName(n, pageName));
    return hits.length === 1 ? hits[0] : null;
  };
  // Every course each instructor (named as the grade data writes them) taught, built on first use.
  let taughtBy = null;
  const taught = () => {
    if (!taughtBy) {
      taughtBy = new Map();
      const add = (who, code) => taughtBy.set(who, (taughtBy.get(who) ?? new Set()).add(code));
      const real = window.PAST_GRADES;
      if (real) for (const code in real.courses) for (const [, who] of real.courses[code]) add(real.instructors[who], code);
      else for (const [code, rows] of byCourse) for (const r of rows) add(r.instructor, code);
    }
    return taughtBy;
  };
  // Someone new to a course: the one past instructor of the same subject whose name matches, or null.
  const subjectName = (code, pageName) => {
    const subject = `${code.split(' ')[0]} `;
    const hits = [...taught()].filter(([n, codes]) => sameName(n, pageName) && [...codes].some((c) => c.startsWith(subject)));
    return hits.length === 1 ? hits[0][0] : null;
  };
  // Their other courses, most-taught first, each with the course's own average to compare against.
  const otherCourses = (code, who) => [...taught().get(who) ?? []].filter((c) => c !== code)
    .map((c) => ({ code: c, ...instructorStats(c, who), avg: courseStats(c)?.gpa }))
    .filter((c) => c.gpa != null)
    .sort((a, b) => b.sections - a.sections);
  const teachingNow = (course) => new Set(HOST.instructorCells(course).map((el) => pastName(HOST.code(course), el.textContent.trim())));

  // 3. Small drawing helpers shared by the variants.
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const color = (gpa) => `hsl(${Math.max(0, Math.min(120, (gpa - 2) * 60))} 60% 38%)`;
  const SHADES = { A: '#2e7d32', B: '#7cb342', C: '#f9a825', D: '#ef6c00', F: '#c62828', W: '#9e9e9e' };
  const pill = (s) => (s ? `<span class="pg-pill" style="background:${color(s.gpa)}">${s.gpa.toFixed(2)}</span>` : '<span class="pg-pill pg-none">new</span>');
  const strip = (dist) => `<span class="pg-strip" aria-hidden="true">${Object.entries(dist).map(([b, p]) => `<i style="width:${p}%;background:${SHADES[b]}"></i>`).join('')}</span>`;
  const histogram = (dist) => {
    const top = Math.max(...Object.values(dist));
    return `<div class="pg-hist">${Object.entries(dist).map(([b, p]) => `<div><span>${Math.round(p)}%</span><i style="height:${(p / top) * 100}%;background:${SHADES[b]}"></i><b>${b}</b></div>`).join('')}</div>`;
  };
  const sparkline = (trend) => { // y axis runs from GPA 2.0 (bottom) to 4.0 (top), midline at 3.0
    const pts = trend.map((g, i) => `${(i / Math.max(1, trend.length - 1)) * 300},${60 - Math.max(0, Math.min(1, (g - 2) / 2)) * 60}`).join(' ');
    return `<svg class="pg-spark" viewBox="-2 -2 304 64" role="img" aria-label="Average GPA by term"><line x1="0" x2="300" y1="30" y2="30"/><polyline points="${pts}"/></svg>`;
  };
  // RateMyProfessors row for an answer: { status: 'match', teacher } from the lookup or FAKE_RMP, else why there's none.
  const NO_MATCH = {
    none: 'No RateMyProfessors profile matched this name.',
    error: 'RateMyProfessors didn&rsquo;t answer.',
    unsupported: 'RateMyProfessors lookup covers West Lafayette and Indianapolis only.',
  };
  const rmpRow = (name, answer) => {
    // Purdue's page gives initials only ("M Murphy"): search the last name then, and let the student pick.
    const query = name.includes(', ') ? `${name.split(', ')[1].replace(/ [A-Z]\.$/, '')} ${name.split(', ')[0]}` : name.replace(/^([A-Z]\.? )+/, '');
    const search = `https://www.ratemyprofessors.com/search/professors/783?q=${encodeURIComponent(query)}`;
    const t = answer?.teacher;
    if (!t) return `<div class="pg-rmp pg-muted">${NO_MATCH[answer?.status] ?? NO_MATCH.none} <a href="${search}" target="_blank" rel="noopener">Search</a></div>`;
    const few = t.numRatings < 5;
    const who = t.firstName ? `${esc(t.firstName)} ${esc(t.lastName)}, ${esc(t.department)} &middot; ` : ''; // live answers say whom they matched
    const profile = t.legacyId ? `https://www.ratemyprofessors.com/professor/${Number(t.legacyId)}` : search;
    return `<div class="pg-rmp${few ? ' pg-few' : ''}"><b>${t.numRatings ? t.avgRating.toFixed(1) : '&ndash;'}</b><span>RateMyProfessors<small>${who}quality of 5 &middot; ${t.avgDifficulty.toFixed(1)} difficulty &middot; ${few ? 'only ' : ''}${t.numRatings} rating${t.numRatings === 1 ? '' : 's'}</small></span><a href="${profile}" target="_blank" rel="noopener">Profile</a></div>`;
  };
  const rmp = (name) => rmpRow(name, window.FAKE_RMP?.[name] && { status: 'match', teacher: window.FAKE_RMP[name] });
  // On Purdue's page the background worker looks the name up (background.js); the row fills in when it answers.
  let asks = 0;
  const rmpFor = (code, name, past) => {
    if (!ON_PURDUE || !globalThis.chrome?.runtime?.id) return rmp(past ?? name);
    const n = parseName(past ?? name), id = `pg-rmp-${++asks}`;
    const ask = { type: 'rmp', campus: HOST.campus(), subject: code.split(' ')[0], last: n.last,
      ...(past ? { first: past.split(', ')[1].split(/\s+/)[0] } : { initial: n.initials[0] }), middle: n.initials[1] };
    chrome.runtime.sendMessage(ask).catch(() => ({ status: 'error' })).then((answer) => {
      const row = document.getElementById(id); // gone if the card moved on
      if (row) row.outerHTML = rmpRow(past ?? name, answer);
    });
    return `<div class="pg-rmp pg-muted" id="${id}">Looking up RateMyProfessors&hellip;</div>`;
  };
  const html = (tag, cls, inner = '') => Object.assign(document.createElement(tag), { className: cls, innerHTML: inner });

  // Variant A: always-on badges. Zero clicks; the page gets busier.
  function inlineBadges() {
    for (const course of HOST.courses()) {
      const code = HOST.code(course);
      const s = courseStats(code);
      if (s) HOST.heading(course).insertAdjacentHTML('beforeend', `<span class="pg-inline">${pill(s)}${strip(s.dist)}<small>avg of ${s.sections} past sections</small></span>`);
      for (const td of HOST.instructorCells(course)) {
        const i = instructorStats(code, pastName(code, td.textContent.trim()));
        td.insertAdjacentHTML('beforeend', ` ${pill(i)}`);
        td.title = i ? `${i.gpa.toFixed(2)} avg GPA over ${i.sections} sections of ${code}, last taught ${i.last}. Fake data.` : `No past ${code} sections for this instructor.`;
      }
    }
  }

  // Variant B: a docked panel with the full story for one course. Page stays clean until you ask.
  function sidePanel() {
    const panel = html('aside', 'pg-panel');
    panel.setAttribute('aria-label', 'Past grades');
    document.body.append(panel);
    document.body.classList.add('pg-with-panel');
    const show = (course) => {
      const code = HOST.code(course);
      const s = courseStats(code);
      const now = teachingNow(course);
      panel.innerHTML = `<header><b>${code}</b><small>Past grades, fake demo data</small></header>` + (!s ? '<p>No past sections.</p>' : `
        <div class="pg-big" style="color:${color(s.gpa)}">${s.gpa.toFixed(2)}</div>
        <p class="pg-muted">average GPA over ${s.sections} sections, pandemic terms left out</p>
        ${histogram(s.dist)}
        <h3>Trend by term</h3>${sparkline(s.trend)}
        <h3>By instructor</h3>
        <ol class="pg-list">${instructorsOf(code).map((i) => `
          <li class="${now.has(i.name) ? 'pg-now' : ''}">${pill(i)}<div><b>${esc(i.name)}</b>
          <small>${i.sections} sections, last ${i.last}${now.has(i.name) ? ' &middot; teaching next term' : ''}</small>${strip(i.dist)}</div></li>`).join('')}
        </ol>`);
      for (const b of document.querySelectorAll('.pg-open')) b.setAttribute('aria-pressed', b.closest('.course') === course);
    };
    for (const course of HOST.courses()) {
      const button = html('button', 'pg-open', 'Past grades');
      button.onclick = () => show(course);
      HOST.heading(course).append(button);
    }
    show(HOST.courses()[0]);
  }

  // Variant C: nothing visible until you point at a course or instructor. Hover or keyboard focus opens a card.
  // The card is a popover pinned under the name, so the pointer can move into it and click its links.
  function hoverCards() {
    const card = html('div', 'pg-card');
    card.popover = 'manual';
    document.body.append(card);
    let owner = null, timer = 0;
    const hide = () => { clearTimeout(timer); if (card.matches(':popover-open')) card.hidePopover(); owner = null; };
    const hideSoon = () => { clearTimeout(timer); timer = setTimeout(hide, 250); }; // time to cross the gap into the card
    const open = (node, render) => {
      clearTimeout(timer);
      if (owner === node) return;
      hide();
      owner = node;
      // BoilerGrades has West Lafayette only: an Indianapolis card says so rather than pass it off as Indianapolis'.
      const source = HOST.campus?.() === 'PIN' ? 'West Lafayette grades, BoilerGrades' : 'grades: BoilerGrades';
      card.innerHTML = render() + `<footer>${ON_PURDUE ? `${source} &middot; ratings: RateMyProfessors` : 'fake demo data'}</footer>`;
      card.showPopover({ source: node }); // source: Tab from the name goes into the card's links next
      // Beside the name, not under it: under it, the card covered the next names in the list.
      const r = node.getBoundingClientRect(), w = card.offsetWidth;
      Object.assign(card.style, {
        left: `${r.right + 8 + w <= innerWidth - 8 ? r.right + 8 : Math.max(8, r.left - 8 - w)}px`,
        top: `${Math.max(8, Math.min(r.top - 12, innerHeight - card.offsetHeight - 8))}px`,
      });
    };
    card.addEventListener('mouseenter', () => clearTimeout(timer));
    card.addEventListener('mouseleave', hideSoon);
    card.addEventListener('focusout', (e) => { if (!card.contains(e.relatedTarget) && e.relatedTarget !== owner) hide(); });
    closeCard = () => {
      if (!owner) return false;
      if (card.contains(document.activeElement)) owner.focus(); // back to the name, card closes below
      hide();
      return true;
    };
    const bound = new WeakSet();
    const attach = (node, render) => {
      node.pgRender = render; // refreshed on every scan, in case the page reuses a cell for another course or name
      node.classList.add('pg-hoverable');
      node.tabIndex = 0;
      if (bound.has(node)) return;
      bound.add(node);
      node.addEventListener('mouseenter', () => open(node, node.pgRender));
      node.addEventListener('mouseleave', hideSoon);
      node.addEventListener('focus', () => open(node, node.pgRender));
      node.addEventListener('blur', (e) => { if (!card.contains(e.relatedTarget)) hide(); });
    };
    const scan = () => {
      for (const course of HOST.courses()) {
        const code = HOST.code(course);
        attach(HOST.heading(course), () => {
          const s = courseStats(code);
          if (!s) return `<b>${code}</b><p>No past sections.</p>`;
          const now = teachingNow(course);
          const ranked = instructorsOf(code).filter((i) => now.has(i.name));
          return `<b>${code}</b><div class="pg-big" style="color:${color(s.gpa)}">${s.gpa.toFixed(2)}</div>${histogram(s.dist)}
            ${ranked.length ? `<p class="pg-muted">Teaching next term, best past GPA first:</p>${ranked.map((i) => `<div>${pill(i)} ${esc(i.name)}</div>`).join('')}` : ''}`;
        });
        for (const el of HOST.instructorCells(course)) {
          const name = el.textContent.trim().replace(/,$/, ''); // the finder lists two instructors as "C Rebello, N S Rebello"
          attach(el, () => {
            const past = pastName(code, name);
            const i = instructorStats(code, past);
            if (!i) {
              const who = subjectName(code, name);
              const others = who ? otherCourses(code, who) : [];
              const line = (c) => `<div>${pill(c)} ${c.code} <small>${c.gpa - c.avg >= 0 ? '+' : ''}${(c.gpa - c.avg).toFixed(2)} vs avg, ${c.sections} section${c.sections === 1 ? '' : 's'}</small></div>`;
              return `<b>${esc(name)}</b><p>Has not taught ${code} before (or not in this data).</p>${others.length ? `<p class="pg-muted">Taught before, as ${esc(who)}:</p>${others.slice(0, 3).map(line).join('')}${others.length > 3 ? `<p class="pg-muted">and ${others.length - 3} more</p>` : ''}` : ''}${rmpFor(code, name, past)}`;
            }
            const diff = i.gpa - courseStats(code).gpa;
            return `<b>${esc(name)}</b><small> in ${code}</small><div class="pg-big" style="color:${color(i.gpa)}">${i.gpa.toFixed(2)}</div>
              <p class="pg-muted">${diff >= 0 ? '+' : ''}${diff.toFixed(2)} vs the course average &middot; ${i.sections} sections, last ${i.last}</p>${histogram(i.dist)}${rmpFor(code, name, past)}`;
          });
        }
      }
    };
    // Purdue's page draws itself after load and redraws on every search, so scan again once each change settles.
    let queued = 0;
    new MutationObserver(() => { queued ||= setTimeout(() => { queued = 0; scan(); }, 100); }).observe(document.body, { childList: true, subtree: true });
    scan();
  }

  // Prototype switcher: never part of the design being judged.
  const VARIANTS = { A: ['Inline badges', inlineBadges], B: ['Side panel', sidePanel], C: ['Hover cards', hoverCards] };
  const keys = Object.keys(VARIANTS);
  const asked = new URLSearchParams(location.search).get('variant');
  const current = keys.includes(asked) ? asked : 'C'; // C won (2026-12-08)
  const go = (step) => {
    const url = new URL(location.href);
    url.searchParams.set('variant', keys[(keys.indexOf(current) + step + keys.length) % keys.length]);
    location.href = url;
  };

  const start = () => {
    if (ON_PURDUE) return hoverCards(); // the real page gets the winner only: no switcher, no arrow-key shortcuts
    VARIANTS[current][1]();
    const bar = html('div', 'pg-switcher', `<button aria-label="Previous variant">&lsaquo;</button><span>${current} &middot; ${VARIANTS[current][0]}<small>prototype, fake data, running as ${root.dataset.pastGrades}</small></span><button aria-label="Next variant">&rsaquo;</button>`);
    const [prev, next] = bar.querySelectorAll('button');
    prev.onclick = () => go(-1);
    next.onclick = () => go(1);
    document.body.append(bar);
    document.addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
