// Self-check for the instructor card's "Taught before" line: someone new to a course, matched by name within the
// course's subject, and their other courses. Run: node check-also-taught.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

assert(Map.groupBy, `needs Node 21 or later, this is ${process.version} (grades.js uses Map.groupBy, as Chrome 117+ has)`);
const src =readFileSync(new URL('extension/grades.js', import.meta.url), 'utf8');
const names = src.slice(src.indexOf('  const parseName = '), src.indexOf('  // 2. Stats'));
const stats = src.slice(src.indexOf('  // 2. Stats'), src.indexOf('  const teachingNow = '));
const load = (data) => new Function('window', `${names}${stats}; return { subjectName, otherCourses };`)({ PAST_GRADES: data });

// Real data: J M Gerber teaches PHYS 27200 at Indianapolis, which he never taught in West Lafayette's data.
const window = {};
vm.runInNewContext(readFileSync(new URL('extension/past-grades.js', import.meta.url), 'utf8'), { window });
const real = load(window.PAST_GRADES);
assert.equal(real.subjectName('PHYS 27200', 'J M Gerber'), 'Gerber, Jeffrey M.');
const others = real.otherCourses('PHYS 27200', 'Gerber, Jeffrey M.');
assert.equal(others[0].code, 'PHYS 22000'); // his most-taught course
assert(others.every((c) => c.code !== 'PHYS 27200' && c.gpa > 0 && c.avg > 0 && c.sections > 0));

// Made-up data for the edges: the same initials in another subject don't count, and two matches give none.
const row = (who) => [202410, who, 40, 30, 20, 10, 0];
const fake = load({ keys: ['a', 'b', 'c', 'f', 'w'], terms: { 202410: 'Fall 2023' },
  instructors: ['Gerber, Jeffrey M.', 'Gerber, Jane', 'Gerber, Jordan'],
  courses: { 'PHYS 22000': [row(0)], 'CHM 11500': [row(1)], 'MA 16100': [row(0), row(2)] } });
assert.equal(fake.subjectName('PHYS 27200', 'J M Gerber'), 'Gerber, Jeffrey M.'); // Jane taught CHM only
assert.equal(fake.subjectName('CHM 11600', 'J Gerber'), 'Gerber, Jane');
assert.equal(fake.subjectName('MA 16200', 'J Gerber'), null); // Jeffrey and Jordan both taught MA
assert.deepEqual(fake.otherCourses('MA 16200', 'Gerber, Jeffrey M.').map((c) => c.code).sort(), ['MA 16100', 'PHYS 22000']);
console.log('also-taught ok');
