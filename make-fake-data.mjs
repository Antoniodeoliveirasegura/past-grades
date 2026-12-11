// PROTOTYPE: makes fake grade data in BoilerGrades' row shape, plus the demo class search page.
// Run: node make-fake-data.mjs   (same seed, same output every time)
import { writeFileSync } from 'node:fs';

let seed = 1612;
const rand = () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

// Invented names, so no real instructor is ever shown next to made-up grades.
const FIRST = ['Avery', 'Blake', 'Casey', 'Dana', 'Emery', 'Finley', 'Gray', 'Harper', 'Indigo', 'Jules', 'Kendall', 'Linden', 'Marlo', 'Noel', 'Oakley', 'Parker', 'Quinn', 'Reese', 'Sage', 'Tatum', 'Vale', 'Wren', 'Yael', 'Zion'];
const LAST = ['Ashgrove', 'Brightwater', 'Cobblestone', 'Dunmore', 'Elderberry', 'Fernhollow', 'Glimmerton', 'Hollowell', 'Ironvale', 'Juniperson', 'Kettleby', 'Larkspur', 'Mossbank', 'Nettlefield', 'Oakhurst', 'Pebbleton', 'Quillfeather', 'Rookwood', 'Silverbirch', 'Thistlewood', 'Umberfield', 'Violetta', 'Willowmere', 'Yarrowby', 'Zephyrine', 'Applewhite', 'Bramblecote', 'Cinderford', 'Dovecote', 'Emberly'];

const SUBJECTS = {
  MA: 'MA-Mathematics', CS: 'CS-Computer Sciences', ECE: 'ECE-Electrical & Computer Engr', PHYS: 'PHYS-Physics',
  CHM: 'CHM-Chemistry', BIOL: 'BIOL-Biological Sciences', ENGL: 'ENGL-English', COM: 'COM-Communication',
  PSY: 'PSY-Psychological Sciences', ECON: 'ECON-Economics', STAT: 'STAT-Statistics', ENGR: 'ENGR-Engineering',
};
// [subject, number, title, base GPA, sections per term, class size, offered in summer]
const COURSES = [
  ['MA', 16100, 'Pl Anly Geo Calc I', 2.45, [5, 9], [30, 45], true],
  ['MA', 16200, 'Pl Anly Geo Calc II', 2.5, [4, 8], [30, 45], true],
  ['MA', 26100, 'Multivariate Calculus', 2.6, [3, 6], [30, 45], true],
  ['MA', 26500, 'Linear Algebra', 2.75, [3, 5], [30, 45], false],
  ['MA', 26600, 'Ord Diff Equations', 2.7, [3, 5], [30, 45], true],
  ['CS', 18000, 'Prob Solv & O-O Prog', 2.9, [1, 2], [250, 450], true],
  ['CS', 18200, 'Foundations Of Comp Sc', 2.6, [1, 2], [200, 350], false],
  ['CS', 24000, 'Prog In C', 2.85, [1, 2], [200, 350], true],
  ['CS', 25000, 'Comp Architecture', 2.7, [1, 2], [150, 300], false],
  ['CS', 25100, 'Data Struct & Algo', 2.75, [1, 2], [200, 350], false],
  ['CS', 25200, 'Systems Programming', 2.65, [1, 2], [150, 300], false],
  ['ECE', 20001, 'Elec Engr Fund I', 2.8, [2, 4], [80, 150], true],
  ['ECE', 20002, 'Elec Engr Fund II', 2.85, [2, 3], [80, 150], false],
  ['ECE', 27000, 'Intro Dig Sys Design', 2.95, [1, 3], [80, 160], false],
  ['PHYS', 17200, 'Modern Mechanics', 2.6, [2, 4], [150, 300], true],
  ['PHYS', 27200, 'Elec & Magnetic Inter', 2.55, [2, 3], [120, 250], true],
  ['CHM', 11500, 'General Chemistry', 2.5, [3, 5], [150, 350], true],
  ['CHM', 11600, 'General Chemistry', 2.6, [2, 4], [150, 300], true],
  ['BIOL', 11000, 'Fund Of Biology I', 2.9, [2, 3], [150, 300], false],
  ['ENGL', 10600, 'First-Year Composition', 3.45, [20, 35], [18, 24], true],
  ['COM', 11400, 'Fund Speech Comm', 3.35, [25, 40], [20, 26], true],
  ['PSY', 12000, 'Elem Psychology', 3.1, [2, 4], [150, 400], true],
  ['ECON', 25100, 'Microeconomics', 2.9, [2, 4], [150, 400], true],
  ['STAT', 35000, 'Intro To Statistics', 2.95, [3, 6], [60, 120], true],
  ['ENGR', 13100, 'Transform Ideas Innov I', 3.25, [10, 16], [100, 130], false],
  ['ENGR', 13200, 'Transform Ideas Innov II', 3.3, [10, 16], [100, 130], false],
];

// Spring 2019 .. Spring 2026, coded the way Purdue does it: Fall 2019 belongs to academic year 2020.
const TERMS = [];
for (let y = 2019; y <= 2025; y++) TERMS.push([y * 100 + 20, `Spring ${y}`], [y * 100 + 30, `Summer ${y}`], [(y + 1) * 100 + 10, `Fall ${y}`]);
TERMS.push([202620, 'Spring 2026']);
const PANDEMIC = new Set([202020, 202030, 202110, 202120]);

// Each subject gets its own instructors; each has a grading lean and a span of terms they taught.
const used = new Set();
const newName = () => {
  for (;;) {
    const name = `${pick(LAST)}, ${pick(FIRST)} ${String.fromCharCode(65 + int(0, 25))}.`;
    if (!used.has(name)) return used.add(name), name;
  }
};
const pool = {};
for (const s in SUBJECTS) {
  pool[s] = Array.from({ length: int(8, 14) }, () => {
    const start = rand() < 0.6 ? 0 : int(0, TERMS.length - 6);
    return { name: newName(), lean: normal() * 0.28, start, end: rand() < 0.7 ? TERMS.length - 1 : int(start + 4, TERMS.length - 1) };
  });
}

// Grade points per student -> letter, roughly keeping the section's mean.
const LETTERS = [[4.6, 'a_plus'], [3.85, 'a'], [3.5, 'a_minus'], [3.15, 'b_plus'], [2.85, 'b'], [2.5, 'b_minus'], [2.15, 'c_plus'], [1.85, 'c'], [1.5, 'c_minus'], [1.15, 'd_plus'], [0.85, 'd'], [0.5, 'd_minus'], [-Infinity, 'f']];
const GRADE_KEYS = ['a', 'a_minus', 'a_plus', 'au', 'b', 'b_minus', 'b_plus', 'c', 'c_minus', 'c_plus', 'd', 'd_minus', 'd_plus', 'e', 'f', 'i', 'n', 'p', 'p_i', 's', 's_i', 'u', 'w'];
const CSV_HEAD = 'Subject;Subject Desc;Course Number;Title;Academic Period;Academic Period Desc;Section;CRN;Instructor;A;A-;A+;AU;B;B-;B+;C;C-;C+;D;D-;D+;E;F;I;N;P;PI;S;SI;U;W';

const rows = [];
const courseInstructors = {};
let id = 1;
for (const [subject, num, title, base, secs, size, summer] of COURSES) {
  const mine = [...pool[subject]].sort(() => rand() - 0.5).slice(0, int(4, 8));
  courseInstructors[`${subject} ${num}`] = mine;
  TERMS.forEach(([period, desc], t) => {
    const isSummer = desc.startsWith('Summer');
    if (isSummer && !summer) return;
    const active = mine.filter((i) => i.start <= t && t <= i.end);
    const n = isSummer ? 1 : int(...secs);
    for (let s = 1; s <= n; s++) {
      const inst = pick(active.length ? active : mine);
      const students = int(...size);
      const target = base + inst.lean + normal() * 0.12 + (PANDEMIC.has(period) ? 0.22 : 0);
      const wRate = 0.03 + Math.max(0, 3 - base) * 0.05;
      const counts = {};
      for (let k = 0; k < students; k++) {
        const points = target + normal() * 0.85;
        const key = rand() < wRate ? 'w' : LETTERS.find(([min]) => points >= min)[1];
        counts[key] = (counts[key] || 0) + 1;
      }
      const row = { id: id++, subject, subject_desc: SUBJECTS[subject], course_num: num, title, academic_period: period, academic_period_desc: desc, section: String(s).padStart(3, '0'), crn: int(10000, 69999), instructor: inst.name };
      for (const k of GRADE_KEYS) if (counts[k]) row[k] = `${((counts[k] / students) * 100).toFixed(1)}%`;
      rows.push(row);
    }
  });
}

// Self-check: every section's percentages add up to 100, give or take rounding.
for (const r of rows) {
  const sum = GRADE_KEYS.reduce((s, k) => s + (r[k] ? parseFloat(r[k]) : 0), 0);
  if (Math.abs(sum - 100) > 1) throw new Error(`section ${r.id} adds up to ${sum}%`);
}

// 1. A CSV in BoilerGrades' column layout, to open in a spreadsheet.
const csv = [CSV_HEAD, ...rows.map((r) => [r.subject, r.subject_desc, r.course_num, r.title, r.academic_period, r.academic_period_desc, r.section, r.crn, r.instructor, ...GRADE_KEYS.map((k) => r[k] ?? '')].join(';'))];
writeFileSync('fake-grades.csv', csv.join('\n') + '\n');

// 2. The host page: a stand-in class search for next term. It knows nothing about grades.
const DAYS = ['MWF', 'TTh', 'MW', 'MWF', 'TTh'];
const TIMES = ['8:30 - 9:20 am', '9:30 - 10:20 am', '10:30 - 11:45 am', '12:30 - 1:20 pm', '1:30 - 2:45 pm', '3:30 - 4:20 pm'];
const ON_PAGE = ['MA 16100', 'CS 18000', 'PHYS 17200', 'CHM 11500', 'ECE 20001', 'STAT 35000', 'ECON 25100', 'ENGL 10600'];
const courseHtml = ON_PAGE.map((code, ci) => {
  const c = COURSES.find(([s, n]) => `${s} ${n}` === code);
  const names = courseInstructors[code].slice(0, 4).map((i) => i.name);
  if (ci === 0) names.push('Newcombe, Riley T.'); // someone with no history, to show the empty state
  if (ci === 3) names.push('TBA');
  const sections = names.map((name, i) => `
          <tr><td>${int(10000, 69999)}</td><td>${String(i + 1).padStart(3, '0')}</td><td>Lecture</td><td>${pick(DAYS)}</td><td>${pick(TIMES)}</td><td class="instructor">${name}</td><td>${int(0, 40)}/40</td></tr>`).join('');
  return `
    <section class="course">
      <h2>${code} - ${c[2]}</h2>
      <table>
        <thead><tr><th>CRN</th><th>Sec</th><th>Type</th><th>Days</th><th>Time</th><th>Instructor</th><th>Seats</th></tr></thead>
        <tbody>${sections}
        </tbody>
      </table>
    </section>`;
}).join('');

writeFileSync('demo.html', `<!DOCTYPE html>
<!-- GENERATED by make-fake-data.mjs. A stand-in for the real class search page. -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Class Search (demo host page)</title>
  <style>
    body { font: 14px/1.4 system-ui, sans-serif; margin: 0; background: #f4f4f4; color: #222; }
    .top { background: #333; color: #fff; padding: 12px 24px; }
    .top small { color: #bbb; display: block; }
    main { max-width: 900px; margin: 0 auto; padding: 16px 24px 80px; }
    input { width: 100%; padding: 8px; font: inherit; margin-bottom: 8px; box-sizing: border-box; }
    .course { background: #fff; border: 1px solid #ddd; margin: 12px 0; padding: 8px 12px; }
    h2 { font-size: 16px; margin: 4px 0 8px; }
    table { border-collapse: collapse; width: 100%; }
    th, td { text-align: left; padding: 4px 8px; border-top: 1px solid #eee; white-space: nowrap; }
    th { font-weight: 600; color: #555; }
  </style>
</head>
<body>
  <div class="top"><b>Class Search - Spring 2027</b><small>Demo host page standing in for the real class-planning site. Everything on it is fake.</small></div>
  <main>
    <input placeholder="Search classes (decorative)" aria-label="Search classes">${courseHtml}
  </main>
  <!-- Standalone mode: runs the extension's scripts as page scripts, so the demo works without installing anything. -->
  <link rel="stylesheet" href="extension/grades.css">
  <script src="extension/fake-grades.js"></script>
  <script src="extension/grades.js"></script>
</body>
</html>
`);

// 3. Fake RateMyProfessors scores, in the field names RMP's GraphQL returns. Made last so the grades and page above don't shift.
// About 1 in 5 instructors gets no match, like a real lookup; easy graders tend to rate higher, as they do on the real site.
const clamp = (x) => Math.round(Math.min(5, Math.max(1, x)) * 10) / 10;
const ratings = {};
const taught = new Set(rows.map((r) => r.instructor));
for (const s in SUBJECTS) for (const inst of pool[s]) {
  if (!taught.has(inst.name) || rand() < 0.2) continue;
  ratings[inst.name] = {
    avgRating: clamp(3.5 + inst.lean * 2 + normal() * 0.5),
    avgDifficulty: clamp(3 - inst.lean * 2 + normal() * 0.4),
    numRatings: rand() < 0.12 ? int(1, 4) : int(5, 90),
  };
}

// 4. The grades and ratings for the extension. Grade rows are shaped like boilergrades.com/api/grades responses (empty grades left out).
writeFileSync('extension/fake-grades.js', `// GENERATED by make-fake-data.mjs. Fake data: every instructor name, grade and rating is invented.\nwindow.FAKE_GRADES = ${JSON.stringify(rows)};\nwindow.FAKE_RMP = ${JSON.stringify(ratings)};\n`);

console.log(`${rows.length} sections, ${COURSES.length} courses, ${new Set(rows.map((r) => r.instructor)).size} instructors (${Object.keys(ratings).length} with ratings), ${TERMS.length} terms`);
